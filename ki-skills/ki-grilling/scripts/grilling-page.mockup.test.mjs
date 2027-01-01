import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { findChrome, until } from './grilling-page.chrome.mjs';
import { askingScreen, change, finishedScreen, ordersMockup, removeFolder, scratchFolder, session } from './grilling-page.example.mjs';

const skip = findChrome() ? false : 'no Chrome, Chromium or Edge in its usual place, so no mock-up was checked';
const scratch = scratchFolder();
after(() => removeFolder(scratch));
const temp = join(scratch, 'temp');
mkdirSync(temp);

let made = 0;
const fresh = (edit, env) => {
  made += 1;
  const s = session(join(scratch, `s${made}`), { TMPDIR: temp, TEMP: temp, TMP: temp, ...env });
  s.mockup(ordersMockup(edit));
  return s;
};
const run = async (edit, { data = askingScreen(), command = 'ask', env } = {}) => {
  const s = fresh(edit, env);
  return { ...await s.later(command, s.json(data)), hasPage: existsSync(s.pages) };
};
const withStyle = (style) => (text) => `${text}<style>${style}</style>`;
const refused = async (edit, ...patterns) => {
  const r = await run(edit);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  for (const pattern of patterns) assert.match(r.stderr, pattern);
  assert.equal(r.hasPage, false, 'a refusal writes no page');
  return r.stderr;
};

describe('a mock-up opened in Chrome', { skip, concurrency: 4 }, () => {
  test('one that holds in every combination passes', async () => {
    const r = await run();
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^page: .+\n$/);
  });

  test('text wider than its frame at the width of a phone is refused, with the combination it happens in', async () => {
    const said = await refused(withStyle('html[data-list="2"][data-menu="3"] .list>h4{letter-spacing:300px;white-space:nowrap}'), /"주문" .*354 px wide/, /data-menu="3" data-list="2"/);
    assert.doesNotMatch(said, /728 px wide/);
  });

  test('a box that leaves the frame is refused, below it too', async () => {
    await refused(withStyle('html[data-menu="2"] .app{margin-left:-20px}'), /<nav> runs off the frame.*data-menu="2"/, /"주문" runs off the frame/);
    await refused((text) => text.replace('.app{height:100vh;', '.app{height:110vh;'), /runs off the frame/);
  });

  test('text a container cuts is refused, with an ellipsis too', async () => {
    await refused(withStyle('.order label span:nth-child(2){width:30px;overflow:hidden;white-space:nowrap}'), /"원두 1kg" is cut/);
    await refused(withStyle('.order label span:nth-child(2){width:30px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.order label{width:120px}.order label span:nth-child(3){display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden;width:20px;overflow-wrap:anywhere}'), /"드리퍼 세트" is cut/, /"42,000원" is cut/);
    await refused(withStyle('nav{height:30px!important;overflow:hidden}'), /"고객" is cut/);
  });

  test('text that has to be scrolled sideways is refused, unless the part is meant to scroll so', async () => {
    const wide = 'nav{flex-direction:row!important;width:110px!important;height:60px}';
    await refused(withStyle(`${wide}nav{overflow-x:auto}`), /"고객" is cut/);
    const r = await run(withStyle(`${wide}nav{overflow-x:scroll}`));
    assert.doesNotMatch(r.stderr, /고객/);
  });

  test('two texts drawn over each other are refused, and a sheet over the list is not', async () => {
    await refused(withStyle('.order label span:nth-child(4){margin-left:-60px}'), /"28,000원" and "배송 중" overlap/);
    const r = await run(withStyle('.more{position:absolute!important;inset:auto 0 0!important;width:auto!important;border-top:1px solid var(--line);background:var(--soft)!important}html[data-detail="2"] .more{height:200px}html[data-detail="3"] .more{height:100%}'));
    assert.doesNotMatch(r.stderr, /overlap/);
  });

  test('what only a press brings out is looked at too', async () => {
    await refused((text) => text.replace('<dd>종이 필터</dd>', '<dd><span style="white-space:nowrap">종이 필터 백 장 묶음, 두 상자를 사면 배송비가 없습니다. 세 상자부터는 가게로 전화해 주세요. 네 상자는 직접 받으러 오셔야 합니다.</span></dd>'), /"종이 필터 백 장.*after a press/);
  });

  test('a part that moves in is looked at where it comes to rest', async () => {
    const r = await run(withStyle('@keyframes up{from{transform:translateY(100%)}}.more{animation:up 3s}@keyframes turn{to{rotate:1deg}}h4{animation:turn 1s infinite}'));
    assert.equal(r.status, 0, r.stderr);
  });

  test('an option that looks like another one is refused, and so is a choice that cannot be seen once made', async () => {
    await refused((text) => text.replace('html[data-menu="3"] .app{flex-direction:column-reverse}', 'html[data-menu="3"] .app{flex-direction:column}'), /options 2 and 3 of menu look the same/);
    await refused((text) => text.replace(' data-open="detail"', ''), /nothing marked data-changes="detail" is seen/);
    await refused((text) => text.replaceAll('data-open="detail"', 'data-open="detail list"'), /nothing marked data-changes="list" is seen.*data-detail="3"/);
  });

  test('check says the same without a page', async () => {
    const good = await run(undefined, { command: 'check' });
    assert.deepEqual([good.status, good.stdout, good.hasPage], [0, 'the mock-up holds in every combination\n', false], good.stderr);
    const bad = await run(withStyle('.app{margin-left:-20px}'), { command: 'check' });
    assert.match(bad.stderr, /<nav> runs off the frame/);
    const unchecked = await run(undefined, { command: 'check', env: { GRILLING_PAGE_CHROME: join(scratch, 'none') } });
    assert.deepEqual([unchecked.status, unchecked.stdout], [0, 'mock-up not checked: no Chrome, Chromium or Edge in its usual place\n']);
    const broken = await run(undefined, { command: 'check', env: { GRILLING_PAGE_CHROME: process.execPath } });
    assert.match(broken.stdout, /^mock-up not checked: /);
  });

  test('the finished page is refused where the mock-up as decided does not hold', async () => {
    const page = join('.local', 'state', 'thegraph', 'pages', 'grilling-20310506-0900-0a1b2c3d.html');
    const done = async (menu) => {
      const s = fresh(withStyle(`html[data-menu="${menu}"] .app{margin-left:-20px}`));
      return s.later('done', '--page', join(s.home, page), s.json(finishedScreen()));
    };
    const [broken, held] = await Promise.all([done(2), done(3)]);
    assert.match(broken.stderr, /<nav> runs off the frame: data-menu="2" data-list="2" data-detail="1", 728 px wide/);
    assert.equal(held.status, 0, held.stderr);
  });

  test('a question already answered stays as it was answered', async () => {
    const r = await run(withStyle('html[data-menu="3"] .app{margin-left:-20px}'), { data: change(askingScreen({ round: ['list', 'detail'] }), 'menu', { answer: 2 }) });
    assert.equal(r.status, 0, r.stderr);
  });

  test('options told apart by wording alone, or by where the text stands, are not taken for the same', async () => {
    const worded = (text) => `${text.replace('<h4>주문</h4>', '<h4 data-changes="list"><span class="one">완료</span><span class="two">저장</span></h4>')}<style>html[data-list="1"] .two,html[data-list="2"] .one{display:none}html .order>label,html .orders{all:unset}</style>`;
    const moved = withStyle('html .app{flex-direction:column!important}html nav{width:auto!important;flex-direction:row!important}html[data-menu="2"] nav span{padding:6px 5px 6px 15px}html[data-menu="3"] nav span{padding:6px 15px 6px 5px}');
    for (const edit of [worded, moved]) assert.doesNotMatch((await run(edit)).stderr, /look the same/);
  });

  test('text that something covers before any press is refused, and text scrolled under a bar is not', async () => {
    await refused(withStyle('html[data-menu="2"] nav{position:absolute;z-index:1;inset:0 0 auto;height:110px}'), /"주문" is covered.*data-menu="2"/);
    const r = await run(withStyle('html .order>label{height:150px;align-content:start}html .app nav{position:absolute;z-index:1;inset:auto 0 0;width:auto;height:60px;flex-direction:row}'));
    assert.doesNotMatch(r.stderr, /is covered/);
  });

  test('a command that is interrupted takes its browser and its folder with it', { skip: process.platform === 'win32' && 'Windows ends a process without a word to it' }, async () => {
    for (const signal of ['SIGINT', 'SIGTERM']) {
      const own = join(scratch, `temp-${signal}`);
      mkdirSync(own);
      const s = fresh(undefined, { TMPDIR: own });
      const command = s.start('check', s.json(askingScreen()));
      const ended = new Promise((done) => command.once('exit', done));
      await until(() => readdirSync(own).some((name) => existsSync(join(own, name, 'profile', 'DevToolsActivePort'))), 'Chrome to start');
      command.kill(signal);
      await ended;
      await until(() => !spawnSync('ps', ['-eo', 'args='], { encoding: 'utf8' }).stdout.includes(own), 'the browser to go');
      assert.deepEqual(readdirSync(own), []);
    }
  });

  test('a Node with no WebSocket of its own says the mock-up was not checked', async () => {
    const r = await run(undefined, { command: 'check', env: { NODE_OPTIONS: '--no-experimental-websocket' } });
    assert.deepEqual([r.status, r.stdout], [0, 'mock-up not checked: this Node has no WebSocket: it needs Node 22 or later\n']);
  });

  after(() => assert.deepEqual(readdirSync(temp), [], 'no browser and no folder is left behind'));
});
