import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome, openChrome, until } from './grilling-page.chrome.mjs';
import { asking, askingScreen, change, finished, finishedScreen, ordersMockup, question, removeFolder, scratchFolder, session } from './grilling-page.example.mjs';

const chrome = findChrome();
const skip = chrome ? false : 'no Chrome, Chromium or Edge in its usual place, so the page was not opened';

const scratch = scratchFolder();
const shots = process.env.GRILLING_PAGE_SHOTS;
let chromeNow;
const requested = [];
const errors = [];
let blocked = 0;
const send = (...args) => chromeNow.send(...args);
const js = (expression) => chromeNow.js(expression);
const view = (width, scheme = 'light') => Promise.all([
  send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }),
  send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] }),
]);
const open = async (path, { width = 1280, scheme } = {}) => {
  await view(width, scheme);
  requested.length = 0;
  blocked = 0;
  errors.length = 0;
  await send('Page.navigate', { url: pathToFileURL(path).href });
  await until(() => js('document.readyState === "complete" && location.protocol === "file:"'), 'the page');
  assert.deepEqual(errors, []);
};
const shot = async (name) => {
  if (!shots) return;
  const { cssContentSize: size } = await send('Page.getLayoutMetrics');
  const { data } = await send('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.width, height: size.height, scale: 1 } });
  writeFileSync(join(shots, `${name}.png`), Buffer.from(data, 'base64'));
};

const pages = session(join(scratch, 'made'), { GRILLING_PAGE_CHROME: join(scratch, 'no-chrome') });
const askPage = (data) => pages.page('ask', pages.json(data));
const donePage = (data) => pages.page('done', '--page', askPage(asking()), pages.json(data));

const flat = '.innerText.replace(/\\s+/g, " ").trim()';
const texts = (selector) => js(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.checkVisibility()).map((e) => e${flat})`);
const press = (selector, text) => js(`[...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.textContent.includes(${JSON.stringify(text)})).click()`);
const count = () => js(`document.querySelector('#sum')${flat}`);
const treeNow = () => js(`(() => {
  const read = (nd) => { const kids = [...nd.querySelectorAll(':scope > .kids > .nd')].map(read); const name = nd.querySelector(':scope > .cd')${flat} + (nd.classList.contains('off') ? ' (off)' : ''); return kids.length ? [name, kids] : name; };
  return read(document.querySelector('#map > .nd'));
})()`);
const color = (selector, of = 'color') => js(`getComputedStyle(document.querySelector(${JSON.stringify(selector)}))[${JSON.stringify(of)}]`);
const blue = 'rgb(42, 99, 232)';
const white = 'rgb(255, 255, 255)';
const black = 'rgb(16, 17, 19)';

before(async () => {
  if (skip) return;
  const profile = join(scratch, 'profile');
  mkdirSync(profile);
  chromeNow = await openChrome(chrome, profile, (m) => {
    if (m.method === 'Network.requestWillBeSent') requested.push(m.params.request.url);
    if (m.method === 'Network.loadingFailed' && m.params.blockedReason === 'csp') blocked += 1;
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  });
});

after(async () => {
  await chromeNow?.close();
  removeFolder(scratch);
});

test('a round shows each question with the recommended option chosen and what follows from it', { skip }, async () => {
  await open(askPage(asking()));
  assert.equal(await js('document.querySelector("#t").textContent'), '주문을 어떻게 내보낼지 정합니다');
  assert.deepEqual(await texts('.q h3'), ['주문을 어떻게 내보낼까요?', '누가 내보낼 수 있을까요?', '버튼 이름은 무엇으로 할까요?']);
  assert.deepEqual(await texts('.op'), ['파일로 받기 권함', '메일로 보내기', '다른 프로그램에 바로 넣기', '가게 주인만 권함', '모든 직원']);
  assert.deepEqual(await texts('.op[aria-pressed=true]'), ['파일로 받기 권함', '가게 주인만 권함']);
  assert.deepEqual(await texts('.q:first-child .then > *'), ['주문 화면에 받기 버튼이 생깁니다', '이어서 정할 것 어떤 칸을 넣을까요?', '이어서 정할 것 주문이 많으면 나눌까요?']);
  assert.deepEqual(await texts('.q:first-child .why'), ['가게마다 쓰는 프로그램이 다릅니다.']);
  assert.deepEqual(await texts('.q:nth-child(3)'), ['버튼 이름은 무엇으로 할까요? 질문 창에서 정합니다']);
  assert.deepEqual(await texts('.row'), ['주문은 어디에 쌓이나요? 가게 데이터베이스 하나']);
  assert.equal(await count(), '지금 정할 것 3개, 이대로 고르면 이어서 정할 것 2개');
  await shot('ask-light');
});

test('choosing another option replaces what follows, its lines and the count, where a question two chosen options open is one', { skip }, async () => {
  await open(askPage(asking()));
  const lines = () => js('[...document.querySelectorAll(".q")].map((q) => q.querySelectorAll(".w path").length)');
  assert.deepEqual(await lines(), [3, 1, 0]);
  await press('.op', '모든 직원');
  assert.deepEqual(await texts('.op[aria-pressed=true]'), ['파일로 받기 권함', '모든 직원']);
  assert.deepEqual(await texts('.q:nth-child(2) .then > *'), ['버튼이 모두에게 보입니다', '이어서 정할 것 누가 내보냈는지 남길까요?', '이어서 정할 것 주문이 많으면 나눌까요?']);
  assert.equal(await count(), '지금 정할 것 3개, 이대로 고르면 이어서 정할 것 3개');
  assert.deepEqual(await lines(), [3, 3, 0]);
  assert.equal(await js('document.activeElement.textContent.includes("모든 직원") || document.activeElement === document.body'), true);
  await press('.op', '메일로 보내기');
  await press('.op', '가게 주인만');
  assert.equal(await count(), '지금 정할 것 3개, 이대로 고르면 이어서 정할 것 1개');
  const joined = await js(`(() => {
    const q = document.querySelector('.q');
    const box = q.querySelector('.w').getBoundingClientRect();
    const mid = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
    return [...q.querySelectorAll('.w path')].map((p, i) => {
      const a = p.getPointAtLength(0), b = p.getPointAtLength(p.getTotalLength());
      const to = q.querySelectorAll('.then > *')[i];
      return [a.y + box.top - mid(q.querySelector('.op[aria-pressed=true]')), b.y + box.top - mid(to), b.x + box.left - to.getBoundingClientRect().left].map(Math.round);
    });
  })()`);
  assert.deepEqual(joined, [[0, 0, 0], [0, 0, 0]]);
});

test('a question already settled or asked in this round is not counted as one still to come', { skip }, async () => {
  const data = asking();
  question(data, 'way').options[0].opens = ['store', 'who', 'columns'];
  await open(askPage(data));
  assert.deepEqual(await texts('.q:first-child .nx'), ['이미 정한 것 주문은 어디에 쌓이나요?', '지금 함께 정할 것 누가 내보낼 수 있을까요?', '이어서 정할 것 어떤 칸을 넣을까요?']);
  assert.equal(await count(), '지금 정할 것 3개, 이대로 고르면 이어서 정할 것 1개');
});

test('a question put again shows its earlier answer and why it is asked again', { skip }, async () => {
  const data = change(asking(), 'way', { earlier: [{ answer: 2, why: '손님 가게는 메일을 쓰지 않습니다.' }] });
  await open(askPage(data));
  assert.deepEqual(await texts('.q:first-child .was'), ['전에는 ‘메일로 보내기’로 정했습니다. 손님 가게는 메일을 쓰지 않습니다.']);
});

test('a question whose recommendation changed keeps its options in place, so an earlier answer still names the same one', { skip }, async () => {
  const again = { recommended: 2, earlier: [{ answer: 1, why: '파일을 열 프로그램이 없습니다.' }] };
  await open(askPage(change(asking(), 'way', again)));
  assert.deepEqual(await texts('.q:first-child .op'), ['파일로 받기', '메일로 보내기 권함', '다른 프로그램에 바로 넣기']);
  assert.deepEqual(await texts('.q:first-child .op[aria-pressed=true]'), ['메일로 보내기 권함']);
  assert.deepEqual(await texts('.q:first-child .was'), ['전에는 ‘파일로 받기’로 정했습니다. 파일을 열 프로그램이 없습니다.']);
  assert.deepEqual(await texts('.q:first-child .nx'), ['이어서 정할 것 어느 주소로 보낼까요?']);
  assert.equal(await count(), '지금 정할 것 3개, 이대로 고르면 이어서 정할 것 1개');
  await open(donePage(change(change(finished(), 'way', { ...again, answer: 2 }), 'sender', { answer: '가게 주소' })));
  assert.deepEqual((await texts('.cd.ch')).filter((t) => t.includes('내보내는 방법')), []);
  assert.match((await texts('.cmp .op'))[1], /^메일로 보내기 고름 권함/);
});

test('an answer that no longer holds is not listed as settled while asking, and its question can come again', { skip }, async () => {
  const data = change(asking({ round: ['who'] }), 'way', { answer: 2, earlier: [{ answer: 1, why: '파일을 열 프로그램이 없습니다.' }] });
  change(data, 'columns', { answer: '모두' });
  change(data, 'name', { answer: '주문 받기', moot: '버튼이 없습니다' });
  question(data, 'who').options[0].opens = ['columns', 'name'];
  await open(askPage(data));
  assert.deepEqual(await texts('.row'), ['주문은 어디에 쌓이나요? 가게 데이터베이스 하나', '주문을 어떻게 내보낼까요? 메일로 보내기']);
  assert.deepEqual(await texts('.nx'), ['이어서 정할 것 어떤 칸을 넣을까요?', '이미 정한 것 버튼 이름은 무엇으로 할까요?']);
});

test('a decision made before the one whose option names it stays where it was made, whatever that one is answered later', { skip }, async () => {
  const data = change(finished(), 'way', { answer: 2, earlier: [{ answer: 1, why: '파일을 열 프로그램이 없습니다.' }] });
  question(data, 'way').options[0].opens.push('store');
  change(data, 'sender', { answer: '가게 주소' });
  await open(donePage(data));
  assert.equal((await treeNow())[1][0], '주문은 어디에 쌓이나요? 가게 데이터베이스 하나');
});

test('a decision two answers opened hangs off the one that still holds', { skip }, async () => {
  await open(donePage(change(finished(), 'way', { moot: '주문을 내보내지 않습니다' })));
  const [, tops] = await treeNow();
  assert.deepEqual(tops.slice(1, 3), [['내보내는 방법 파일로 받기 (off)', ['넣을 칸 이름과 금액만, 나머지는 나중에 (off)']], ['내보내는 사람 모든 직원', ['나누기 한 파일에 모두', '누가 내보냈는지 남길까요? 남긴다']]]);
});

test('a question that needed no answer keeps the options it was shown with, and the note on answers alone stays where nothing was worked out', { skip }, async () => {
  const data = change(finished(), 'who', { answer: undefined, moot: '주인이 혼자 일합니다' });
  change(change(data, 'trace', { answer: undefined }), 'way', { answer: '당분간 내보내지 않기' });
  change(data, 'columns', { moot: '내보내지 않습니다' });
  change(data, 'size', { from: null });
  await open(donePage(data));
  await press('.row button', '주문을 어떻게 내보낼까요?');
  await press('.row button', '누가 내보낼 수 있을까요?');
  assert.deepEqual(await texts('.cmp .op'), ['가게 주인만 권함 다른 직원에게는 버튼이 보이지 않습니다', '모든 직원 버튼이 모두에게 보입니다 이어지는 질문: 누가 내보냈는지 남길까요? 이어지는 질문: 주문이 많으면 나눌까요?']);
  assert.deepEqual(await texts('.only'), ['직접 적은 답과 결과를 미리 적지 않은 결정 4개는 아래 ‘정한 것’에만 있습니다.']);
});

test('the finished tree is what was asked, with an answer in the person\'s own words in it', { skip }, async () => {
  await open(donePage(finished()));
  assert.deepEqual(await treeNow(), ['주문 내보내기', [
    '주문은 어디에 쌓이나요? 가게 데이터베이스 하나',
    ['내보내는 방법 파일로 받기', ['넣을 칸 이름과 금액만, 나머지는 나중에', '나누기 한 파일에 모두']],
    ['내보내는 사람 모든 직원', ['누가 내보냈는지 남길까요? 남긴다']],
    '버튼 이름은 무엇으로 할까요? 주문 받기',
  ]]);
  assert.equal(await count(), '7개를 정했습니다. 남은 질문은 없습니다.');
  assert.deepEqual(await texts('.cd.ch'), ['넣을 칸 이름과 금액만, 나머지는 나중에', '내보내는 사람 모든 직원']);
  assert.equal(await color('.cd.ch b'), blue);
  assert.equal(await js('document.querySelectorAll("#map > .w path").length'), 7);
  assert.deepEqual(await texts('.plan li'), ['주문 화면에 받기 버튼이 생깁니다 내보내는 방법', '버튼이 모두에게 보입니다 내보내는 사람']);
  assert.equal(await color('.plan .ch'), blue);
  assert.deepEqual(await texts('.only'), ['직접 적은 답과 결과를 미리 적지 않은 결정 5개는 아래 ‘정한 것’에만 있습니다.']);
  await shot('done-light');
});

test('a finished decision opens to its options side by side, and pressing one there changes nothing', { skip }, async () => {
  await open(donePage(finished()));
  const shown = () => texts('.cmp .op');
  const ways = ['파일로 받기 고름 권함 주문 화면에 받기 버튼이 생깁니다 이어지는 질문: 어떤 칸을 넣을까요? 이어지는 질문: 주문이 많으면 나눌까요?', '메일로 보내기 날마다 아침에 보냅니다 이어지는 질문: 어느 주소로 보낼까요?', '다른 프로그램에 바로 넣기 프로그램마다 연결을 따로 만듭니다 이어지는 질문: 로그인 정보는 어디에 둘까요? 이어지는 질문: 주문이 많으면 나눌까요?'];
  assert.deepEqual(await shown(), ways);
  const tops = await js('[...document.querySelectorAll(".cmp .op")].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().top)');
  assert.equal(new Set(tops).size, 1);
  const before = [await treeNow(), await texts('.plan li'), await count()];
  await press('.cmp .op', '메일로 보내기');
  assert.deepEqual([await treeNow(), await texts('.plan li'), await count()], before);
  assert.deepEqual(await shown(), ways);
  assert.equal(await js('document.querySelectorAll(".cmp button").length'), 0);
  await press('.row button', '주문을 어떻게 내보낼까요?');
  assert.deepEqual(await shown(), []);
  await press('.row button', '어떤 칸을 넣을까요?');
  assert.deepEqual(await shown(), ['모든 칸 권함 연락처도 들어갑니다 이어지는 질문: 연락처를 가릴까요?', '고른 칸만 받을 때마다 고릅니다']);
  assert.deepEqual(await texts('.row button'), ['주문을 어떻게 내보낼까요? 파일로 받기', '누가 내보낼 수 있을까요? 모든 직원', '어떤 칸을 넣을까요? 이름과 금액만, 나머지는 나중에']);
  assert.deepEqual(await texts('.row .fx'), ['주문은 어디에 쌓이나요? 가게 데이터베이스 하나', '버튼 이름은 무엇으로 할까요? 주문 받기', '주문이 많으면 나눌까요? 한 파일에 모두', '누가 내보냈는지 남길까요? 남긴다']);
});

test('a question put again keeps its earlier answer, and what only that answer opened is struck out with all under it', { skip }, async () => {
  const data = change(finished(), 'way', { answer: 2, earlier: [{ answer: 1, why: '파일을 열 프로그램이 없습니다.' }] });
  change(data, 'columns', { answer: 1 });
  change(data, 'mask', { answer: '가린다' });
  change(data, 'sender', { answer: '가게 주소' });
  await open(donePage(data));
  assert.deepEqual(await treeNow(), ['주문 내보내기', [
    '주문은 어디에 쌓이나요? 가게 데이터베이스 하나',
    ['내보내는 방법 메일로 보내기', [['넣을 칸 모든 칸 (off)', ['연락처를 가릴까요? 가린다 (off)']], '어느 주소로 보낼까요? 가게 주소']],
    ['내보내는 사람 모든 직원', ['나누기 한 파일에 모두', '누가 내보냈는지 남길까요? 남긴다']],
    '버튼 이름은 무엇으로 할까요? 주문 받기',
  ]]);
  assert.match(await color('.nd.off .cd b', 'textDecorationLine'), /line-through/);
  assert.equal(await count(), '7개를 정했습니다. 남은 질문은 없습니다.');
  assert.deepEqual(await texts('.plan li'), ['날마다 아침에 보냅니다 내보내는 방법', '버튼이 모두에게 보입니다 내보내는 사람']);
  assert.deepEqual(await texts('.row .was'), ['전에는 ‘파일로 받기’로 정했습니다. 파일을 열 프로그램이 없습니다.']);
  await shot('done-again');
});

test('a question that came from elsewhere hangs off the one it names, and one that needs no answer says why', { skip }, async () => {
  const data = change(finished(), 'name', { from: 'who' });
  change(data, 'size', { answer: undefined, moot: '주문이 하루 열 건입니다' });
  change(data, 'trace', { moot: '직원이 한 명입니다' });
  change(data, 'columns', { from: 'name' });
  await open(donePage(data));
  const [, tops] = await treeNow();
  assert.deepEqual(tops.slice(0, 2), ['주문은 어디에 쌓이나요? 가게 데이터베이스 하나', '내보내는 방법 파일로 받기']);
  assert.deepEqual(tops[2], ['내보내는 사람 모든 직원', [['버튼 이름은 무엇으로 할까요? 주문 받기', ['넣을 칸 이름과 금액만, 나머지는 나중에']], '누가 내보냈는지 남길까요? 남긴다 (off)']]);
  assert.deepEqual((await texts('.row')).filter((t) => t.includes('필요 없음')), ['주문이 많으면 나눌까요? 필요 없음 주문이 하루 열 건입니다', '누가 내보냈는지 남길까요? 남긴다 필요 없음 직원이 한 명입니다']);
  assert.equal(await count(), '5개를 정했습니다. 남은 질문은 없습니다.');
});

test('questions that open each other are each shown once, while asking and when finished', { skip }, async () => {
  const loop = (data) => {
    question(data, 'way').options[0].opens = ['who', 'way', 'columns', 'size'];
    question(data, 'who').options[1].opens = ['way', 'trace'];
    return data;
  };
  await open(askPage(loop(asking())));
  await press('.op', '모든 직원');
  assert.equal(await count(), '지금 정할 것 3개, 이대로 고르면 이어서 정할 것 3개');
  await open(donePage(loop(finished())));
  const tree = JSON.stringify(await treeNow());
  assert.deepEqual([tree.split('내보내는 방법').length, tree.split('내보내는 사람').length], [2, 2]);
});

test('markup in the data is shown as text, and the page asks for nothing but itself', { skip }, async () => {
  const evil = '</script><script>window.broken=1</script><img src="https://example.invalid/x.png" onerror="window.broken=1">__PAGE_DATA__';
  const asked = change(asking({ topic: evil, title: evil }), 'columns', { title: evil });
  const over = change(finished({ topic: evil, title: evil }), 'name', { answer: evil });
  for (const page of [askPage(asked), donePage(over)]) {
    await open(page);
    assert.deepEqual(await js('[document.title.startsWith(document.querySelector("#t").textContent), document.querySelector("#t").textContent, document.images.length, window.broken ?? null]'), [true, evil, 0, null]);
    assert.ok((await js('document.querySelector("#main").textContent')).includes(evil));
    assert.equal(requested.length, 1);
    assert.match(requested[0], /^file:/);
  }
});

test('the page starts in the system\'s light or dark, and a button changes it, lines included', { skip }, async () => {
  const theme = (name) => js(`document.querySelector('#theme [aria-label="${name}"]').click()`);
  const marked = () => js('[...document.querySelectorAll("#theme [aria-pressed=true]")].map((b) => b.getAttribute("aria-label")).join()');
  const look = async () => [await color('body', 'backgroundColor'), await marked()];
  for (const page of [askPage(asking()), donePage(finished())]) {
    await open(page, { scheme: 'dark' });
    assert.deepEqual(await look(), [black, '어둡게']);
    const dark = await color('.w path', 'stroke');
    await view(1280, 'light');
    await until(async () => await marked() === '밝게', 'the mark to follow the system');
    assert.deepEqual(await look(), [white, '밝게']);
    assert.notEqual(await color('.w path', 'stroke'), dark);
    await theme('어둡게');
    assert.deepEqual(await look(), [black, '어둡게']);
    assert.equal(await color('.w path', 'stroke'), dark);
    await js('matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { window.changes = (window.changes ?? 0) + 1; }); true');
    await theme('밝게');
    await view(1280, 'dark');
    await until(() => js('window.changes === 1'), 'the system to change');
    assert.deepEqual(await look(), [white, '밝게']);
  }
});

test('light and dark each keep the text readable', { skip }, async () => {
  const worst = `(() => {
    const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    const light = (c) => { canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const page = light(getComputedStyle(document.body).backgroundColor);
    return Math.min(...[...document.querySelectorAll('.pg *')].filter((e) => !e.closest('.root, svg, .off') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => light(getComputedStyle(e).color)).map((l) => (Math.max(l, page) + 0.05) / (Math.min(l, page) + 0.05)));
  })()`;
  for (const scheme of ['light', 'dark']) {
    for (const [name, page] of [['ask', askPage(asking())], ['done', donePage(finished())]]) {
      await open(page, { scheme });
      const seen = await js(worst);
      assert.ok(seen >= 4.5, `${name} ${scheme}: ${seen}`);
      if (scheme === 'dark') await shot(`${name}-dark`);
    }
  }
});

test('at the width of a phone nothing runs off the side, and the lines give way to an indented list', { skip }, async () => {
  const off = '[...document.querySelectorAll(".pg *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > 391 || r.left < 0); }).map((e) => e.className || e.tagName)';
  const phone = async () => [await js('document.documentElement.scrollWidth'), await js(off), await js('[...document.querySelectorAll(".w")].every((w) => getComputedStyle(w).display === "none")')];
  await open(askPage(asking()), { width: 390 });
  assert.deepEqual(await phone(), [390, [], true]);
  const [left, top] = await js('(() => { const q = document.querySelector(".q"); const a = q.querySelector(".ops").getBoundingClientRect(), b = q.querySelector(".then > *").getBoundingClientRect(); return [b.left - a.left, b.top - a.bottom]; })()');
  assert.ok(left > 0 && top > 0, `${left} ${top}`);
  await shot('ask-phone');
  await open(donePage(finished()), { width: 390 });
  assert.deepEqual(await phone(), [390, [], true]);
  const indents = await js('["주문 내보내기", "내보내는 방법", "넣을 칸"].map((t) => [...document.querySelectorAll(".cd")].find((c) => c.textContent.includes(t)).getBoundingClientRect().left)');
  assert.ok(indents[0] < indents[1] && indents[1] < indents[2], JSON.stringify(indents));
  await shot('done-phone');
});

test('a tree too deep for the window becomes the indented list, and comes back where it fits', { skip }, async () => {
  const deep = finished();
  deep.questions = deep.questions.slice(0, 3);
  deep.questions[2] = { key: 'who', title: '단계 1', answer: '답', from: 'way' };
  change(deep, 'way', { options: undefined, answer: '답' });
  for (let i = 2; i < 5; i += 1) deep.questions.push({ key: `d${i}`, title: `단계 ${i}`, answer: '답', from: i === 2 ? 'who' : `d${i - 1}` });
  const seen = () => js('({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, wires: getComputedStyle(document.querySelector("#map > .w")).display })');
  await open(donePage(deep));
  assert.deepEqual(await seen(), { over: 0, wires: 'none' });
  deep.questions.splice(-2);
  await open(donePage(deep), { width: 900 });
  assert.deepEqual(await seen(), { over: 0, wires: 'none' });
  await view(1280);
  assert.deepEqual(await until(async () => { const now = await seen(); return now.wires !== 'none' && now; }, 'the tree to come back'), { over: 0, wires: 'block' });
});

const frame = (expression) => js(`((doc) => ${expression})(document.querySelector('.ui iframe').contentDocument)`);
const answers = () => frame('["menu", "list", "detail"].map((k) => doc.documentElement.getAttribute(`data-${k}`)).join("")');
const framed = (selector) => frame(`[...doc.querySelectorAll(${JSON.stringify(selector)})].filter((e) => e.checkVisibility()).map((e) => e${flat})`);
const openScreen = async (data = askingScreen(), how) => {
  pages.mockup();
  await open(askPage(data), how);
  await until(() => frame('doc.readyState === "complete" && Boolean(doc.querySelector(".app"))'), 'the mock-up');
};

test('a round about one screen shows one mock-up that takes every answer, beside the questions', { skip }, async () => {
  await openScreen();
  assert.equal(await js('document.querySelectorAll("iframe").length'), 1);
  assert.deepEqual(await texts('.ui h3'), ['메뉴는 어디에 둘까요?', '주문은 어떤 모양으로 보여 줄까요?', '주문을 누르면 어디에 열까요?']);
  assert.deepEqual(await texts('.op[aria-pressed=true]'), ['왼쪽 권함', '줄 목록 권함', '옆에 펼치기 권함']);
  assert.equal(await answers(), '111');
  assert.equal(await count(), '지금 정할 것 3개, 이대로 고르면 이어서 정할 것 1개. 고르는 대로 화면이 바뀝니다.');
  const navTop = () => frame('doc.querySelector("nav").getBoundingClientRect().top');
  assert.equal(await navTop(), 0);
  await press('.op', '아래');
  await press('.op', '카드');
  assert.equal(await answers(), '321');
  assert.ok(await navTop() > 400);
  assert.equal(await frame('getComputedStyle(doc.querySelector(".orders")).display'), 'grid');
  const [ops, stage] = await js('[".ui .ops", ".stage"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.right]; })');
  assert.ok(ops[1] < stage[0]);
  await shot('screen-light');
});

const clickIn = async (selector) => {
  const at = await js(`(() => {
    const frame = document.querySelector('.ui iframe');
    frame.scrollIntoView({ block: 'center' });
    const box = frame.getBoundingClientRect(), scale = box.width / frame.offsetWidth;
    const r = frame.contentDocument.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: box.left + (r.left + r.width / 2) * scale, y: box.top + (r.top + r.height / 2) * scale };
  })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount: 1 });
};

test('the part a choice changed is outlined for a moment, and no other part', { skip }, async () => {
  await openScreen();
  const outlined = () => frame('[...doc.querySelectorAll("*")].filter((e) => e.checkVisibility() && getComputedStyle(e).outlineStyle === "solid").map((e) => e.getAttribute("data-changes"))');
  assert.deepEqual(await outlined(), []);
  await press('.op', '위');
  assert.deepEqual(await outlined(), ['menu']);
  await press('.op', '그 자리에');
  assert.deepEqual(await outlined(), ['detail']);
  await until(async () => (await outlined()).length === 0, 'the outline to go');
});

test('a press in the mock-up opens what the chosen option says, and a choice made after it is always seen', { skip }, async () => {
  await openScreen();
  const more = () => framed('.more h4');
  assert.deepEqual(await more(), []);
  await clickIn('.order:nth-child(2) label');
  assert.deepEqual(await more(), ['주문 1041']);
  await press('.op', '새 화면으로');
  assert.deepEqual(await more(), ['주문 1042']);
  const covers = () => frame('doc.querySelector("input:checked ~ .more").getBoundingClientRect().width === doc.querySelector(".body").clientWidth');
  assert.equal(await covers(), true);
  await press('.op', '카드');
  assert.deepEqual([await more(), await answers()], [[], '123']);
  await clickIn('.order:nth-child(3) label');
  assert.deepEqual(await more(), ['주문 1040']);
  await clickIn('.order:nth-child(3) .back');
  assert.deepEqual(await more(), []);
  await press('.op', '그 자리에');
  assert.deepEqual(await more(), ['주문 1042']);
  assert.equal(await covers(), false);
});

test('the questions a choice opens are listed under the mock-up', { skip }, async () => {
  await openScreen();
  assert.deepEqual(await texts('.follow .nx'), ['이어서 정할 것 창이 좁아지면 옆 칸을 어떻게 할까요?']);
  await press('.op', '그 자리에');
  assert.deepEqual(await texts('.follow .nx'), []);
  assert.match(await count(), /^지금 정할 것 3개, 이대로 고르면 이어서 정할 것 없음\./);
  await press('.op', '새 화면으로');
  assert.deepEqual(await texts('.follow .nx'), ['이어서 정할 것 돌아왔을 때 보던 위치를 기억할까요?']);
  const [stage, next] = await js('[".mock", ".follow .nx"].map((s) => document.querySelector(s).getBoundingClientRect()).map((r) => [r.top, r.bottom])');
  assert.ok(stage[1] < next[0]);
  const both = askingScreen();
  question(both, 'menu').options[0].opens = ['narrow'];
  await openScreen(both);
  assert.equal((await texts('.follow .nx')).length, 1, 'one that two choices open is listed once');
});

test('no script runs in the mock-up, and nothing in it sends or leaves', { skip }, async () => {
  const page = askPage((pages.mockup(), askingScreen()));
  const html = readFileSync(page, 'utf8');
  const evil = '<script>top.broken=1</script><img src="https://example.invalid/x.png" onerror="top.broken=1"><form action="https://example.invalid/"><button id="go">보내기</button></form><a id="away" target="_top" href="https://example.invalid/">이동</a>';
  writeFileSync(page, html.replace('\\u003cdiv class=\\"app\\">', (at) => JSON.stringify(evil).slice(1, -1).replaceAll('<', '\\u003c') + at));
  await open(page);
  await until(() => frame('Boolean(doc.querySelector("#go"))'), 'the mock-up');
  await clickIn('#go');
  await clickIn('#away');
  await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(await js('[window.broken ?? null, location.protocol, document.querySelectorAll(".op").length]'), [null, 'file:', 8]);
  assert.equal(requested.filter((url) => !/^(file|about):/.test(url)).length, blocked, 'the page\'s policy blocked each');
});

test('the light and dark button changes the mock-up too', { skip }, async () => {
  await openScreen(askingScreen(), { scheme: 'dark' });
  const ground = () => frame('getComputedStyle(doc.body).backgroundColor');
  assert.equal(await ground(), black);
  await js('document.querySelector("#theme [data-theme=light]").click()');
  assert.equal(await ground(), white);
  await js('document.querySelector("#theme [data-theme=dark]").click()');
  assert.equal(await ground(), black);
  await press('.op', '카드');
  assert.equal(await ground(), black);
  await shot('screen-dark');
});

test('the mock-up stays in view beside the questions, goes below them on a phone, and never leaves the page', { skip }, async () => {
  const place = () => js('(() => { const [ops, mock] = [".ui > div", ".mock"].map((s) => document.querySelector(s).getBoundingClientRect()); return { below: mock.top >= ops.bottom, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, right: mock.right <= document.documentElement.clientWidth, inner: document.querySelector("iframe").contentWindow.innerWidth }; })()');
  await openScreen(change(askingScreen(), 'menu', { why: '메뉴가 세 개뿐입니다. '.repeat(120) }));
  assert.deepEqual(await place(), { below: false, over: 0, right: true, inner: 728 });
  for (const [width, below, inner] of [[1040, false, 728], [820, true, 728], [500, true, 354], [390, true, 354], [340, true, 354]]) {
    await view(width);
    await until(async () => await js('innerWidth') === width, 'the width');
    await js('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
    assert.deepEqual(await place(), { below, over: 0, right: true, inner }, String(width));
    if (width === 390) await shot('screen-phone');
  }
  await view(1280);
  await js('window.scrollTo(0, 200)');
  await js('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  assert.ok(await js('document.querySelector(".stage").getBoundingClientRect().top') >= 0);
});

const doneScreen = async (data) => {
  pages.mockup();
  await open(donePage(data));
  await until(() => frame('doc.readyState === "complete" && Boolean(doc.querySelector(".app"))'), 'the mock-up');
};

test('the finished page shows the mock-up as it was decided, and it can be pressed there too', { skip }, async () => {
  await doneScreen(finishedScreen());
  assert.equal(await answers(), '221');
  assert.deepEqual(await texts('.ui h2, .ui .g'), ['정한 화면: 주문 화면', '메뉴는 어디에 둘까요? 위', '주문은 어떤 모양으로 보여 줄까요? 카드', '주문을 누르면 어디에 열까요? 옆에 펼치기']);
  assert.equal(await js('document.querySelectorAll(".ui button").length'), 0);
  await clickIn('.order:nth-child(2) label');
  assert.deepEqual(await framed('.more h4'), ['주문 1041']);
  assert.deepEqual(await texts('.only'), ['직접 적은 답과 결과를 미리 적지 않은 결정 2개는 아래 ‘정한 것’에만 있습니다.']);
  await shot('screen-done');
});

test('the finished page says where an answer is not in the mock-up, and what is drawn in its place', { skip }, async () => {
  const data = change(change(finishedScreen(), 'menu', { answer: '양쪽에 나누기' }), 'list', { moot: '주문은 늘 하나입니다' });
  await doneScreen(data);
  assert.equal(await answers(), '121');
  assert.deepEqual(await texts('.ui .g'), [
    '메뉴는 어디에 둘까요? 양쪽에 나누기 직접 적은 답이라 이 화면에 없습니다. 화면에 그린 것: 왼쪽',
    '주문은 어떤 모양으로 보여 줄까요? 카드 필요 없어진 질문입니다. 화면에 그린 것: 카드',
    '주문을 누르면 어디에 열까요? 옆에 펼치기',
  ]);
});

test('an option nobody chose is not drawn without saying so, while asking and when finished', { skip }, async () => {
  const withOptions = (data) => change(data, 'narrow', { screen: 'orders', why: '창을 줄여 쓰는 사람이 있습니다.', options: [{ label: '아래로 내리기' }, { label: '숨기기' }] });
  const marked = (text) => text.replace('data-changes="detail"', 'data-changes="detail narrow"');
  pages.mockup(ordersMockup(marked));
  await open(donePage(withOptions(change(change(finishedScreen(), 'detail', { answer: 2 }), 'narrow', { answer: undefined }))));
  assert.equal((await texts('.ui .g')).at(-1), '창이 좁아지면 옆 칸을 어떻게 할까요? 필요 없어진 질문입니다. 화면에 그린 것: 아래로 내리기');
  const later = change(change(askingScreen({ round: ['detail'] }), 'menu', { answer: 2 }), 'list', { answer: '표로' });
  await open(askPage(withOptions(later)));
  assert.deepEqual(await texts('.follow .why'), ['주문은 어떤 모양으로 보여 줄까요? 직접 적은 답이라 이 화면에 없습니다. 화면에 그린 것: 줄 목록', '창이 좁아지면 옆 칸을 어떻게 할까요? 아직 정하지 않았습니다. 화면에 그린 것: 아래로 내리기']);
});

test('a later question on the screen asked without options is listed beside the finished mock-up as not in it', { skip }, async () => {
  await doneScreen(change(finishedScreen(), 'narrow', { screen: 'orders' }));
  assert.deepEqual((await texts('.ui .g')).at(-1), '창이 좁아지면 옆 칸을 어떻게 할까요? 아래로 내리기 직접 적은 답이라 이 화면에 없습니다.');
});

test('a decision whose option only opened a question is counted among those listed below', { skip }, async () => {
  const data = finished();
  question(data, 'who').options[1].then = undefined;
  await open(donePage(data));
  assert.deepEqual(await texts('.plan li'), ['주문 화면에 받기 버튼이 생깁니다 내보내는 방법']);
  assert.match((await texts('.only'))[0], /결정 6개는/);
});
