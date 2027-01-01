import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { closing, clusterRun, git, removeFolder, scratchFolder, startRun } from './run-page.example.mjs';

const programs = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
const chrome = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ...programs.flatMap((dir) => [join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'), join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe')]),
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((path) => existsSync(path));
const skip = chrome ? false : 'no Chrome, Chromium or Edge in its usual place, so the page was not opened';

const scratch = scratchFolder();
const shots = process.env.RUN_PAGE_SHOTS;
let browser;
let socket;
let session;
let next = 0;
const waiting = new Map();
const requested = [];
const errors = [];

const send = (method, params = {}, sessionId = session) => new Promise((done, failed) => {
  next += 1;
  waiting.set(next, { done, failed });
  socket.send(JSON.stringify({ id: next, method, params, ...(sessionId && { sessionId }) }));
});
const js = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const until = async (ready, what) => {
  for (let i = 0; i < 200; i += 1) {
    const value = await ready();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`waited 10 s for ${what}`);
};
const view = (width, scheme = 'light') => Promise.all([
  send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }),
  send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }),
]);
const open = async (path, { width = 1280, scheme } = {}) => {
  await view(width, scheme);
  requested.length = 0;
  errors.length = 0;
  await send('Page.navigate', { url: pathToFileURL(path).href });
  await until(() => js('document.readyState === "complete" && location.protocol === "file:"'), 'the page');
};
const shot = async (name) => {
  if (!shots) return;
  const { contentSize } = await send('Page.getLayoutMetrics').then((m) => ({ contentSize: m.cssContentSize }));
  const { data } = await send('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: contentSize.width, height: contentSize.height, scale: 1 } });
  writeFileSync(join(shots, `${name}.png`), Buffer.from(data, 'base64'));
};
const press = (find) => js(`(() => { const b = ${find}; b.click(); return true; })()`);
const node = (text) => `[...document.querySelectorAll('.cd')].find((c) => c.textContent.includes(${JSON.stringify(text)}))`;
const under = (parent) => js(`[...${node(parent)}.parentElement.querySelectorAll(':scope > .kids > .nd > .cd')].map((c) => c.innerText.replace(/\\s+/g, ' ').trim())`);
const option = (place, text) => `[...document.querySelectorAll('${place} .op')].find((b) => b.textContent.includes(${JSON.stringify(text)}))`;

let cluster;
let one;
let plain;
let asked;
let loose;
const short = {};

before(async () => {
  if (skip) return;
  const many = clusterRun(join(scratch, 'many'), { evil: '</script><script>window.broken=1</script><img src="https://example.invalid/x.png" onerror="window.broken=1">' });
  many.at(112).go('page', many.json(closing));
  cluster = many.page;
  const alone = startRun(join(scratch, 'one'));
  alone.go('begin');
  alone.at(1).go('plan', alone.json({ issue: { id: '#7', title: '주문 검색' }, agreed: [['범위', '이름으로 찾기']] }));
  alone.go('step', 'write', '--issue', '#7');
  short.search = alone.at(20).commit('search').slice(0, 7);
  alone.go('page', alone.json({ done: '이름으로 주문을 찾습니다' }));
  one = alone.page;
  const few = startRun(join(scratch, 'plain'));
  few.go('begin');
  few.at(1).go('plan', few.json({ issue: { id: '#20', title: '주문 정리' }, children: [{ id: '#21', title: '지난 주문 숨기기' }, { id: '#22', title: '주문 묶기' }], agreed: [['범위', '#21, #22']] }));
  few.go('step', 'write', '--issue', '#21');
  short.hide = few.at(10).commit('hide old orders').slice(0, 7);
  short.label = few.at(12).commit('label old orders').slice(0, 7);
  few.go('step', 'write', '--issue', '#22');
  few.go('items', '--issue', '#22', few.json({ key: 'by', group: 'session', title: '무엇으로 묶을까?', evidence: [['코드', '날짜가 있습니다']], options: [['날짜', '새 서브이슈가 됩니다'], ['이름', '같은 이름이 섞입니다']] }));
  few.go('plan', few.json({ children: [{ id: '#23', title: '날짜 맞추기', from: '#22/by' }] }));
  few.go('step', 'write', '--issue', '#23');
  short.date = few.at(20).commit('align dates').slice(0, 7);
  git(few.repo, 'commit', '-q', '--allow-empty', '-m', 'notes');
  short.notes = git(few.repo, 'rev-parse', 'HEAD').slice(0, 7);
  few.at(22).go('commit', '--issue', '#20', short.notes);
  few.go('page', few.json({ done: '주문을 묶어 보여 줍니다' }));
  plain = few.page;
  const waits = startRun(join(scratch, 'asked'));
  waits.go('begin');
  waits.at(1).go('plan', waits.json({ issue: { id: '#8', title: '주문 지우기' }, agreed: [['범위', '한 건씩 지우기']] }));
  waits.go('ask', '--issue', '#8', waits.json({ key: 'undo', title: '되돌릴 수 있게 할까요?', evidence: [['이유', '지우면 남지 않습니다']], options: [['되돌리기', '하루 동안 남깁니다'], ['바로 지우기', '남기지 않습니다']] }));
  waits.go('page', waits.json({ done: '주문을 지웁니다' }));
  asked = waits.page;
  const rest = startRun(join(scratch, 'loose'));
  const settled = (key, group, more = {}) => rest.json({ key, group, title: `${key} 확인`, evidence: [['확인', '테스트로 보았습니다']], ...more });
  rest.go('begin');
  rest.at(1).go('plan', rest.json({ issue: { id: '#30', title: '주문 알림' }, children: [{ id: '#31', title: '알림 보내기' }, { id: '#32', title: '알림 고르기' }, { id: '#33', title: '알림 끄기' }], agreed: [['범위', '#31, #32, #33']] }));
  rest.go('step', 'write', '--issue', '#31');
  rest.go('items', '--issue', '#31', settled('sound', 'dropped'));
  short.send = rest.at(10).commit('send notices').slice(0, 7);
  short.shared = rest.at(12).commit('share the switch').slice(0, 7);
  rest.at(13).go('step', 'write', '--issue', '#32');
  rest.go('items', '--issue', '#32', settled('kinds', 'session', { options: [['종류별로', '새 서브이슈가 됩니다'], ['한꺼번에', '고를 수 없습니다']] }));
  short.pick = rest.at(20).commit('pick notices').slice(0, 7);
  rest.go('plan', rest.json({ children: [{ id: '#34', title: '종류 나누기', from: '#32/kinds' }] }));
  rest.at(21).go('step', 'write', '--issue', '#33');
  short.mute = rest.at(30).commit('mute notices').slice(0, 7);
  short.quiet = rest.at(32).commit('quiet hours').slice(0, 7);
  rest.go('items', '--issue', '#33', settled('night', 'dropped', { commit: short.mute }));
  rest.go('items', '--issue', '#33', settled('week', 'filed', { filed: '#40', commit: short.quiet }));
  rest.go('items', '--issue', '#33', settled('switch', 'fixed', { commit: short.shared }));
  git(rest.repo, 'commit', '-q', '--allow-empty', '-m', 'notes');
  short.about = git(rest.repo, 'rev-parse', 'HEAD').slice(0, 7);
  rest.at(34).go('items', '--issue', '#30', settled('name', 'dropped'));
  rest.go('commit', '--issue', '#30', short.about);
  rest.go('page', rest.json({ done: '주문 알림을 보냅니다' }));
  loose = rest.page;
  const profile = join(scratch, 'profile');
  mkdirSync(profile);
  browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-gpu', 'about:blank'], { stdio: 'ignore', windowsHide: true });
  const port = join(profile, 'DevToolsActivePort');
  const [number, path] = (await until(() => existsSync(port) && readFileSync(port, 'utf8').split('\n')[1] && readFileSync(port, 'utf8'), 'Chrome to start')).split('\n');
  socket = new WebSocket(`ws://127.0.0.1:${number}${path.trim()}`);
  await new Promise((done, failed) => {
    socket.onopen = done;
    socket.onerror = () => failed(new Error('could not reach Chrome'));
  });
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Network.requestWillBeSent') requested.push(m.params.request.url);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (!m.id) return;
    const { done, failed } = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) failed(new Error(m.error.message));
    else done(m.result);
  };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, null);
  ({ sessionId: session } = await send('Target.attachToTarget', { targetId, flatten: true }, null));
  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable'].map((m) => send(m)));
});

after(async () => {
  if (browser) {
    const ended = new Promise((done) => browser.once('exit', done));
    await Promise.race([send('Browser.close', {}, null), ended]).catch(() => browser.kill());
    await ended;
    socket.close();
  }
  removeFolder(scratch);
});

test('markup in the evidence is shown as text, and the page asks for nothing but itself', { skip }, async () => {
  await open(cluster);
  await press(node('환불한 주문은?'));
  const seen = await js('({ text: document.querySelector("#pop").textContent, images: document.images.length, broken: window.broken ?? null })');
  assert.match(seen.text, /<\/script><script>window\.broken=1<\/script><img src="https:\/\/example\.invalid\/x\.png"/);
  assert.deepEqual([seen.images, seen.broken], [0, null]);
  assert.deepEqual(requested.filter((url) => !url.startsWith('file:')), []);
  assert.equal(requested.length, 1);
  assert.deepEqual(errors, []);
});

test('the tree puts a sub-issue found during the run under the decision that led to it, and counts what was handled at once', { skip }, async () => {
  await open(cluster);
  assert.deepEqual(await under('합의'), ['#11 CSV로 내보내기', '#12 메일로 보내기']);
  assert.deepEqual(await under('#11'), ['쉼표가 든 이름을 어떻게 할까요? 정해 주세요', '취소한 주문 빼고 내보내기', '바로 고친 일 1건', '고칠 필요가 없던 일 1건']);
  assert.deepEqual(await under('취소한 주문빼고'), ['#15 새 서브이슈 취소한 주문 빼기']);
  assert.deepEqual(await under('#15'), ['환불한 주문은? 남기기']);
  assert.deepEqual(await js('[...document.querySelectorAll(".gh")].map((g) => [g.innerText.trim().replace(/\\s+/g, " "), g.getAttribute("aria-expanded")])'), [['직접 정한 일 1', 'true'], ['조사하고 대신 정한 일 2', 'true'], ['바로 고친 일 1', 'true'], ['고칠 필요가 없던 일 1', 'false']]);
  await shot('many-light');
});

test('choosing another option strikes out what followed, and the copied answers name the issue, the question and the option', { skip }, async () => {
  await open(cluster);
  await js('navigator.clipboard.writeText = (text) => { window.copied = text; return Promise.resolve(); }; true');
  assert.equal(await js('document.querySelector("#tray").hidden'), true);
  await press(option('#ask', '따옴표로 감싸기'));
  await press(node('취소한 주문빼고'));
  await press(option('#pop', '함께 내보내기'));
  assert.equal(await js('document.querySelector(".cd[aria-expanded=true]").innerText.split("\\n")[0].trim()'), '취소한 주문');
  const struck = await js('[...document.querySelectorAll(".cd")].filter((c) => c.closest(".off")).map((c) => c.innerText.replace(/\\s+/g, " ").trim())');
  assert.deepEqual(struck.slice(0, 2), ['#15 새 서브이슈 취소한 주문 빼기', '환불한 주문은? 남기기']);
  assert.ok(!struck.some((text) => text.includes('#12')));
  assert.equal(await js('document.querySelector("#tt").textContent'), '보낼 답 2개');
  await shot('many-changed');
  await press('document.querySelector("#copy")');
  assert.equal(await until(() => js('window.copied'), 'the copy'), '#11 취소한 주문도 내보낼까? → 함께 내보내기\n#11 쉼표가 든 이름을 어떻게 할까요? → 따옴표로 감싸기');
  await press(option('#pop', '빼고 내보내기'));
  assert.equal(await js('document.querySelectorAll(".off").length'), 0);
  assert.equal(await js('document.querySelector("#tt").textContent'), '보낼 답 1개');
});

test('an issue that has commits and nothing to decide or fix ends in its commits, in the shape a decision\'s result has', { skip }, async () => {
  await open(one);
  assert.deepEqual(await under('#7'), [`커밋 ${short.search}`]);
  await press(node(`커밋 ${short.search}`));
  assert.match(await js('document.querySelector("#pop").innerText'), new RegExp(`#7 주문 검색\\s+커밋\\s+${short.search}, 1개 파일`));
  await open(plain);
  assert.deepEqual(await under('합의'), [`커밋 ${short.notes}`, '#21 지난 주문 숨기기', '#22 주문 묶기']);
  assert.deepEqual(await under('#21'), [`커밋 ${short.hide}`, `커밋 ${short.label}`]);
  assert.deepEqual(await under('#22'), ['무엇으로 묶을까? 날짜']);
  assert.deepEqual(await under('#23'), [`커밋 ${short.date}`]);
  assert.equal(await js(`${node(`커밋 ${short.date}`)}.className`), 'cd end');
  assert.equal(await js('[...document.querySelectorAll("#mw path")].filter((p) => p.getAttribute("stroke") === "var(--blue)").length'), 1);
  await shot('plain-light');
  await press(node('무엇으로 묶을까?'));
  await press(option('#pop', '이름'));
  assert.deepEqual(await js('[...document.querySelectorAll(".off .cd")].map((c) => c.innerText.replace(/\\s+/g, " ").trim())'), ['#23 새 서브이슈 날짜 맞추기', `커밋 ${short.date}`]);
});

test('a commit no item shows is drawn from its issue, beside what the issue decided', { skip }, async () => {
  await open(loose);
  assert.deepEqual(await under('#31'), ['고칠 필요가 없던 일 1건', `커밋 ${short.send}`]);
  await press(node(`커밋 ${short.send}`));
  assert.match(await js('document.querySelector("#pop").innerText'), new RegExp(`#31 알림 보내기\\s+커밋\\s+${short.send}, 1개 파일`));
  await shot('loose-light');
});

test('a commit an item names and does not show is drawn from the issue: a decision with a sub-issue, a filed item, a dropped one', { skip }, async () => {
  await open(loose);
  assert.deepEqual(await under('#32'), ['kinds 확인 종류별로', `커밋 ${short.pick}`]);
  assert.deepEqual(await under('kinds 확인'), ['#34 새 서브이슈 종류 나누기']);
  assert.deepEqual(await under('#33'), ['바로 고친 일 1건', '이슈로 남긴 일 1건', '고칠 필요가 없던 일 1건', `커밋 ${short.mute}`, `커밋 ${short.quiet}`]);
});

test('a filed item\'s commit stays on its issue when another option is chosen for the item', { skip }, async () => {
  await open(loose);
  await press('document.querySelector("[data-group=filed]")');
  await press('[...document.querySelectorAll("#list [data-item]")].find((b) => b.textContent.includes("week 확인"))');
  await press(option('#list', '지금 고치기'));
  assert.deepEqual(await under('week 확인'), ['이슈 #40', '답을 보내면 반영합니다']);
  assert.deepEqual(await under('#33'), ['바로 고친 일 1건', 'week 확인 지금 고치기', '고칠 필요가 없던 일 1건', `커밋 ${short.mute}`, `커밋 ${short.quiet}`]);
});

test('a commit no item shows hangs from the agreement where the run\'s own issue has no steps', { skip }, async () => {
  await open(loose);
  assert.deepEqual(await under('합의'), ['고칠 필요가 없던 일 1건', `커밋 ${short.about}`, '#31 알림 보내기', '#32 알림 고르기', '#33 알림 끄기']);
});

test('each commit of the run is drawn once, one shown by another issue\'s item included', { skip }, async () => {
  const drawn = () => js('[...document.querySelectorAll(".cd b")].map((b) => b.textContent).filter((t) => t.startsWith("커밋 ")).map((t) => t.slice(3)).sort()');
  await open(loose);
  assert.deepEqual(await under('바로 고친 일'), [`커밋 ${short.shared}`]);
  assert.deepEqual(await drawn(), [short.send, short.shared, short.pick, short.mute, short.quiet, short.about].sort());
  await open(cluster);
  const once = await drawn();
  assert.equal(once.length, 3);
  assert.equal(new Set(once).size, 3);
});

test('what was handled is left out where nothing was, and stays while the list is narrowed to an issue with none', { skip }, async () => {
  const seen = () => js('({ isShown: document.querySelector("#lh").offsetParent !== null, title: document.querySelector("#lh").textContent, agreed: document.querySelector("#agr").innerText.replace(/\\s+/g, " ").trim() })');
  await open(one);
  assert.deepEqual([(await seen()).isShown, (await seen()).agreed], [false, '범위 이름으로 찾기']);
  await open(asked);
  assert.equal((await seen()).isShown, false);
  await press(option('#ask', '바로 지우기'));
  assert.equal((await seen()).isShown, false);
  await shot('asked-light');
  await open(plain);
  assert.deepEqual([(await seen()).isShown, (await seen()).title], [true, '처리한 일 1건']);
  await js('(() => { const s = document.querySelector("#flt"); s.value = "0"; s.dispatchEvent(new Event("change")); return s.selectedOptions[0].textContent; })()');
  assert.deepEqual([(await seen()).isShown, (await seen()).title], [true, '처리한 일 0건']);
});

test('pointing at a node keeps its path and dims the rest', { skip }, async () => {
  await open(cluster);
  const { x, y } = await js(`(() => { const r = ${node('#15')}.getBoundingClientRect(); scrollTo(0, r.top - 200); const s = ${node('#15')}.getBoundingClientRect(); return { x: s.left + 20, y: s.top + 10 }; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  const lit = await js('[...document.querySelectorAll(".cd.on")].map((c) => c.innerText.split("\\n")[0].trim())');
  assert.deepEqual(lit.slice(0, 5), ['합의', '#11', '취소한 주문', '#15 새 서브이슈', '환불한 주문은?']);
  assert.ok(!lit.includes('#12'));
});

test('a row of the progress opens into its steps, and a single issue shows them as the rows', { skip }, async () => {
  await open(cluster);
  const rows = () => js('[...document.querySelectorAll("#tb .tr .nm")].map((r) => r.innerText.replace(/\\s+/g, " ").trim())');
  assert.deepEqual(await rows(), ['#11 CSV로 내보내기', '#15 취소한 주문 빼기', '#12 메일로 보내기']);
  await press('document.querySelector("[data-row=\'#11\']")');
  assert.deepEqual((await rows()).slice(0, 7), ['#11 CSV로 내보내기', '작성', '테스트와 확인', '기본 리뷰', '빠진 것 찾기', '지적 재현', '고치고 다시 확인']);
  await open(one);
  assert.deepEqual(await rows(), ['작성']);
  assert.deepEqual(await js('[document.querySelector("#asks").hidden, document.querySelector("#flt").hidden]'), [true, true]);
  await shot('one-light');
});

test('a tree too wide for the window becomes the indented list instead of running off the side', { skip }, async () => {
  const seen = () => js('({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, wires: getComputedStyle(document.querySelector("#mw")).display })');
  await open(cluster, { width: 1100 });
  await press(node('환불한 주문은?'));
  await press(option('#pop', '빼기'));
  assert.deepEqual(await seen(), { over: 0, wires: 'none' });
  await view(1440);
  assert.deepEqual(await until(async () => { const now = await seen(); return now.wires !== 'none' && now; }, 'the tree to come back'), { over: 0, wires: 'block' });
});

const theme = (name) => `[...document.querySelectorAll('#theme button')].find((b) => b.getAttribute('aria-label') === '${name}')`;
const look = () => js(`(() => {
  const color = (s, of) => getComputedStyle(document.querySelector(s))[of];
  return { page: color('body', 'backgroundColor'), marked: [...document.querySelectorAll('#theme [aria-pressed=true]')].map((b) => b.getAttribute('aria-label')) };
})()`);
const marks = (name) => until(async () => (await look()).marked.join() === name, `the mark on ${name}`);
const white = 'rgb(255, 255, 255)';
const black = 'rgb(16, 17, 19)';

test('the page follows the system\'s light or dark setting, and marks the one in force', { skip }, async () => {
  await open(cluster, { scheme: 'dark' });
  assert.deepEqual(await look(), { page: black, marked: ['어둡게'] });
  await view(1280, 'light');
  await marks('밝게');
  assert.deepEqual(await look(), { page: white, marked: ['밝게'] });
  await view(1280, 'dark');
  await marks('어둡게');
  assert.deepEqual(await look(), { page: black, marked: ['어둡게'] });
});

test('a button changes the whole page, the tree\'s lines and the open popup included, and the system no longer decides until the page is opened again', { skip }, async () => {
  const whole = () => js(`(() => {
    const color = (s, of) => getComputedStyle(document.querySelector(s))[of];
    return { popup: color('#pop', 'backgroundColor'), isOpen: !document.querySelector('#pop').hidden, pinned: document.querySelectorAll('.cd[aria-expanded=true]').length, line: color('#mw path', 'stroke'), text: color('#t', 'color') };
  })()`);
  const light = { popup: white, isOpen: true, pinned: 1, line: 'rgb(180, 186, 197)', text: 'rgb(22, 24, 29)' };
  const dark = { popup: black, isOpen: true, pinned: 1, line: 'rgb(86, 93, 106)', text: 'rgb(236, 238, 241)' };
  await open(cluster, { scheme: 'light' });
  await press(node('환불한 주문은?'));
  assert.deepEqual(await whole(), light);
  await press(theme('어둡게'));
  assert.deepEqual([await look(), await whole()], [{ page: black, marked: ['어둡게'] }, dark]);
  await shot('many-dark-pressed');
  await press(theme('밝게'));
  assert.deepEqual([await look(), await whole()], [{ page: white, marked: ['밝게'] }, light]);
  await js('matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { window.systemChanged = true; }); true');
  await view(1280, 'dark');
  await until(() => js('window.systemChanged'), 'the system to change');
  assert.deepEqual([await look(), await whole()], [{ page: white, marked: ['밝게'] }, light]);
  await js('document.querySelector("#t").click()');
  assert.equal((await whole()).isOpen, false);
  await open(cluster, { scheme: 'dark' });
  assert.deepEqual(await look(), { page: black, marked: ['어둡게'] });
});

test('the light and dark buttons are reached and pressed by keyboard, keep the focus, and are named for a screen reader', { skip }, async () => {
  const key = async (name, code, text) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code, ...(text && { text }) });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name === ' ' ? 'Space' : name, windowsVirtualKeyCode: code });
  };
  const focused = async () => {
    const { result } = await send('Runtime.evaluate', { expression: 'document.activeElement' });
    const { nodes: [seen] } = await send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
    return [seen.role.value, seen.name.value, seen.properties.find((p) => p.name === 'pressed')?.value.value];
  };
  await open(cluster, { scheme: 'light' });
  await key('Tab', 9);
  assert.deepEqual(await focused(), ['button', '밝게', 'true']);
  await key('Tab', 9);
  assert.deepEqual(await focused(), ['button', '어둡게', 'false']);
  await key('Enter', 13, '\r');
  assert.deepEqual([await focused(), (await look()).page], [['button', '어둡게', 'true'], black]);
  await js(`${theme('밝게')}.focus()`);
  await key(' ', 32, ' ');
  assert.deepEqual([await focused(), (await look()).page], [['button', '밝게', 'true'], white]);
});

test('light and dark each keep the text readable', { skip }, async () => {
  const contrast = `(() => {
    const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    const light = (color) => { canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1); const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const page = light(getComputedStyle(document.body).backgroundColor);
    return { page, worst: Math.min(...['#t', '#sum', '.op small', '.li span'].map((s) => light(getComputedStyle(document.querySelector(s)).color)).map((l) => (Math.max(l, page) + 0.05) / (Math.min(l, page) + 0.05))) };
  })()`;
  await open(cluster, { scheme: 'light' });
  const light = await js(contrast);
  await open(cluster, { scheme: 'dark' });
  const dark = await js(contrast);
  await shot('many-dark');
  assert.ok(light.page > 0.9 && dark.page < 0.05, JSON.stringify({ light, dark }));
  assert.ok(light.worst >= 4.5 && dark.worst >= 4.5, JSON.stringify({ light, dark }));
});

test('at the width of a phone nothing runs off the side and the tree is an indented list', { skip }, async () => {
  await open(cluster, { width: 390 });
  await press('document.querySelector("[data-row=\'#11\']")');
  const seen = await js(`({
    width: document.documentElement.scrollWidth,
    off: [...document.querySelectorAll('.pg *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > 391 && !e.closest('.tk'); }).map((e) => e.className || e.tagName),
    wires: getComputedStyle(document.querySelector('#mw')).display,
    title: document.querySelector('#t').getBoundingClientRect().toJSON(),
    theme: document.querySelector('#theme').getBoundingClientRect().toJSON(),
    indents: ['#11', '취소한 주문빼고', '#15'].map((t) => [...document.querySelectorAll('.cd')].find((c) => c.textContent.includes(t)).getBoundingClientRect().left),
  })`);
  await shot('many-phone');
  assert.equal(seen.width, 390);
  assert.deepEqual(seen.off, []);
  assert.equal(seen.wires, 'none');
  assert.ok(seen.title.left >= 0 && seen.title.width >= 200 && seen.title.right <= seen.theme.left && seen.theme.right <= 390, JSON.stringify([seen.title, seen.theme]));
  assert.ok(seen.indents[0] < seen.indents[1] && seen.indents[1] < seen.indents[2], JSON.stringify(seen.indents));
});
