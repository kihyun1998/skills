import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asking, askingScreen, change, dataOf, finished, ordersMockup, question, removeFolder, scratchFolder, session } from './grilling-page.example.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const scratch = scratchFolder();
after(() => removeFolder(scratch));

let made = 0;
const fresh = () => {
  made += 1;
  return session(join(scratch, `s${made}`), { GRILLING_PAGE_CHROME: join(scratch, 'no-chrome') });
};
const refuses = (command, data, pattern, mockup = ordersMockup()) => {
  const s = fresh();
  s.mockup(mockup);
  const page = join(s.pages, 'grilling-20310506-0900-0a1b2c3d.html');
  const r = s.run(command, ...(command === 'done' ? ['--page', page] : []), s.json(data));
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, pattern);
  assert.equal(r.stdout, '');
  assert.equal(existsSync(s.pages), false, 'a refusal writes no page');
};

test('ask writes a page of its own in the folder of the run\'s pages and prints its path, and the same page is written again with --page', () => {
  const s = fresh();
  const page = s.page('ask', s.json(asking()));
  assert.equal(dirname(page), s.pages);
  assert.match(basename(page), /^grilling-\d{8}-\d{4}-[0-9a-f]{8}\.html$/);
  const html = readFileSync(page, 'utf8');
  assert.match(html, /<title>주문 내보내기: 정하는 중<\/title>/);
  assert.doesNotMatch(html, /__PAGE_/);
  assert.equal(s.page('ask', '--page', page, s.json(asking({ title: '다시 정합니다' }))), page);
  assert.equal(dataOf(page).title, '다시 정합니다');
  assert.equal(s.page('done', '--page', page, s.json(finished())), page);
  assert.match(readFileSync(page, 'utf8'), /<title>주문 내보내기: 정한 것<\/title>/);
  assert.deepEqual(readdirSync(s.pages), [basename(page)]);
  assert.notEqual(s.page('ask', s.json(asking())), page);
});

test('the page is readable by its owner only', { skip: process.platform === 'win32' && 'Windows keeps no such mode' }, () => {
  const s = fresh();
  const page = s.page('ask', s.json(asking()));
  assert.deepEqual([statSync(page).mode & 0o777, statSync(s.pages).mode & 0o777], [0o600, 0o700]);
});

test('the script runs through a link to its folder, as an installed skill is', { skip: process.platform === 'win32' && 'a link needs a privilege there' }, () => {
  const s = fresh();
  const link = join(s.home, 'linked');
  symlinkSync(here, link);
  const r = spawnSync(process.execPath, [join(link, 'grilling-page.mjs'), 'ask', s.json(asking())], { encoding: 'utf8', env: { ...process.env, HOME: s.home, USERPROFILE: s.home } });
  assert.match(r.stdout, /^page: /, r.stderr);
});

test('a page outside the pages folder, or one of another kind in it, is never written over', () => {
  const s = fresh();
  const given = s.json(asking());
  for (const page of [join(s.home, 'grilling-20310506-0900-0a1b2c3d.html'), join(s.pages, 'shop-20310506-0900-0a1b2c3d.html'), join(s.pages, '..', 'pages', 'x', 'grilling-20310506-0900-0a1b2c3d.html')]) {
    const r = s.run('ask', '--page', page, given);
    assert.equal(r.status, 1, page);
    assert.match(r.stderr, /is no page of a grilling session/);
    assert.equal(existsSync(page), false);
  }
});

test('where the page cannot be written, the command says to ask the round without it', () => {
  const s = fresh();
  writeFileSync(join(s.home, '.local'), 'a file in the way');
  const r = s.run('ask', s.json(asking()));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /the page could not be written .*: put the round without it/);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});

test('an option that opens a question the data does not hold is refused, by its name', () => {
  const data = asking();
  question(data, 'way').options[1].opens = ['sendr'];
  refuses('ask', data, /question way, option 2 opens sendr, which is no question of the data: add it, by its title alone where no more is known/);
});

test('a question of the round whose options open the same questions gets no consequences on the page', () => {
  const same = asking();
  question(same, 'who').options[1].opens = [];
  refuses('ask', same, /the options of who open no different questions, so it is asked without the page: leave its options out/);
  const reordered = asking();
  question(reordered, 'who').options.forEach((o, i) => { o.opens = i ? ['size', 'trace'] : ['trace', 'size']; });
  refuses('ask', reordered, /the options of who open no different questions/);
});

test('a round where no question has options gets no page', () => {
  refuses('ask', asking({ round: ['name'] }), /no question of this round has options that open different questions or are seen on a mock-up: put the round without a page/);
});

test('a round names questions of the data, once each and unanswered', () => {
  refuses('ask', asking({ round: [] }), /needs "round", the keys of the questions asked now/);
  refuses('ask', asking({ round: undefined }), /needs "round", the keys of the questions asked now/);
  refuses('ask', asking({ round: ['way', 'way'] }), /the round names way twice/);
  refuses('ask', change(asking(), 'way', { answer: 1 }), /way is in the round and has an answer: one put again has its old answer under "earlier"/);
});

test('data in another form is refused, and says where', () => {
  const s = fresh();
  const bad = s.run('ask', s.json('{"topic": '));
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /is not JSON/);
  assert.match(s.run('ask', join(s.home, 'none.json')).stderr, /could not read .*none\.json/);
  assert.match(s.run('show', s.json(asking())).stderr, /unknown command show[\s\S]*Usage/);
  assert.match(s.run('ask').stderr, /ask takes one JSON file/);
  assert.match(s.run('ask', '--pages', 'x', s.json(asking())).stderr, /ask takes no --pages/);
  refuses('ask', asking({ topic: ' ' }), /has no "topic"/);
  refuses('ask', asking({ title: undefined }), /has no "title"/);
  refuses('ask', asking({ questions: {} }), /needs "questions" as a list/);
  refuses('ask', asking({ settled: [] }), /holds settled, which is none of/);
  refuses('ask', change(asking(), 'name', { title: '' }), /question name has no "title"/);
  refuses('ask', change(asking(), 'name', { key: undefined }), /question 4 has no "key"/);
  refuses('ask', change(asking(), 'name', { key: 'way' }), /two questions have the key way/);
  refuses('ask', change(asking(), 'name', { next: [] }), /question name holds next, which is none of/);
  refuses('ask', change(asking(), 'way', { why: undefined }), /question way has options and no "why"/);
  refuses('ask', change(asking(), 'way', { options: [{ label: '하나', then: ['x'] }] }), /question way needs two options or more/);
  const empty = asking();
  question(empty, 'who').options[0].then = [];
  refuses('ask', empty, /question who, option 1 says nothing of what follows: give "then", "opens" or both/);
  const blank = asking();
  question(blank, 'who').options[0].then = ['', 'x'];
  refuses('ask', blank, /question who, option 1 needs "then" as a list of sentences/);
  const unnamed = asking();
  question(unnamed, 'who').options[0].label = '';
  refuses('ask', unnamed, /question who, option 1 has no "label"/);
});

test('an answer is the number of an option or the person\'s own words', () => {
  refuses('done', change(finished(), 'way', { answer: 4 }), /question way has 3 options, and 4 is none of them/);
  refuses('done', change(finished(), 'way', { answer: 0 }), /question way has 3 options, and 0 is none of them/);
  refuses('done', change(finished(), 'name', { answer: 1 }), /question name has no options, so its answer is written in words/);
  refuses('done', change(finished(), 'name', { answer: '' }), /question name has an empty answer/);
  refuses('done', change(finished(), 'way', { earlier: [{ answer: 2 }] }), /question way, earlier answer 1 has no "why"/);
  refuses('done', change(finished(), 'way', { earlier: [{ answer: 9, why: 'x' }] }), /question way has 3 options, and 9 is none of them/);
});

test('a session that made no page ends without one', () => {
  const s = fresh();
  const r = s.run('done', s.json(finished()));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /done needs --page <path>, the page ask printed: a session that made none ends without one/);
  assert.equal(existsSync(s.pages), false);
});

test('a finished session leaves no question out: one it asked, or one an answer opened, has an answer or says why it needs none', () => {
  refuses('done', change(finished(), 'size', { answer: undefined }), /no answer for size/);
  refuses('done', { ...change(finished(), 'name', { answer: undefined }), round: ['name'] }, /no answer for name/);
  const s = fresh();
  const page = s.page('ask', s.json(asking()));
  s.page('done', '--page', page, s.json(change(finished(), 'size', { answer: undefined, moot: '주문이 하루 열 건입니다' })));
  s.page('done', '--page', page, s.json(change(change(finished(), 'way', { answer: '당분간 내보내지 않기' }), 'columns', { from: null })));
  refuses('done', { ...finished(), questions: [...finished().questions, { key: 'price', title: '값을 받을까요?' }] }, /no answer for price/);
  refuses('done', change(finished(), 'sender', { from: 'way' }), /no answer for sender/);
  refuses('done', { ...finished(), round: ['sender'] }, /no answer for sender/);
  refuses('done', change(finished(), 'name', { from: 'nme' }), /question name comes from nme, which is no question of the data/);
  refuses('done', change(finished(), 'mask', { from: 'sender', answer: '가린다' }), /question mask comes from sender, which has no answer/);
  refuses('done', change(finished(), 'way', { from: 'who' }), /question way comes from who, which is not before it: "questions" is in the order asked/);
  refuses('done', finished({ questions: [{ key: 'a', title: 'A' }] }), /nothing was decided/);
});

test('after an answer in the person\'s own words, a question its options had opened says whether it still follows', () => {
  const own = () => change(finished(), 'way', { answer: '파일로 받되 날마다' });
  const pattern = /way was answered in the person's own words, and only its options open columns: give columns "from", way where it still follows or null where it follows from no question, or "moot" where its answer no longer holds/;
  refuses('done', own(), pattern);
  refuses('done', change(own(), 'way', { earlier: [{ answer: 1, why: '하루 한 번이면 됩니다.' }] }), pattern);
  const s = fresh();
  const page = s.page('ask', s.json(asking()));
  for (const more of [{ from: 'way' }, { from: null }, { moot: '칸을 고를 일이 없습니다' }]) s.page('done', '--page', page, s.json(change(own(), 'columns', more)));
});

test('a round that is no list of questions is refused at the end as while asking', () => {
  for (const command of ['ask', 'done']) {
    refuses(command, { ...finished(), round: 5 }, /needs "round" as a list of keys/);
    refuses(command, { ...finished(), round: ['whom'] }, /the round names whom, which is no question of the data/);
  }
});

test('the recommended option is one of the question\'s options', () => {
  for (const recommended of [0, 4, '1']) refuses('ask', change(asking(), 'way', { recommended }), /question way has 3 options, and .* is no number of one to recommend/);
  refuses('ask', change(asking(), 'name', { recommended: 1 }), /question name has no options to recommend one of/);
});

const NOT_CHECKED = 'mock-up not checked: no Chrome, Chromium or Edge in its usual place\n';

test('a round about one screen gets a page with its mock-up, and where there is no Chrome it says the mock-up was not checked', () => {
  const s = fresh();
  s.mockup();
  const r = s.run('ask', s.json(askingScreen()));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.endsWith(NOT_CHECKED), r.stdout);
  const data = dataOf(/^page: (.+)\n/.exec(r.stdout)[1]);
  assert.equal(data.screens.length, 1);
  assert.ok(data.screens[0].mockup.includes(ordersMockup()));
  assert.equal(s.run('ask', s.json(asking())).stdout.includes('mock-up'), false);
});

test('a round can mix a question seen on a mock-up with one whose options open different questions and one by its title alone', () => {
  const s = fresh();
  s.mockup();
  const mixed = asking({ screens: askingScreen().screens });
  mixed.questions.push(...askingScreen().questions.slice(1));
  mixed.round.push('menu', 'list');
  const { round } = dataOf(s.page('ask', s.json(mixed)));
  assert.deepEqual(round.map((q) => [q.key, q.screen]), [['way', null], ['who', null], ['name', null], ['menu', 'orders'], ['list', 'orders']]);
});

test('a screen gets a mock-up for two questions or more, and a later question about it goes on the same one alone', () => {
  const one = askingScreen({ round: ['menu'] });
  for (const key of ['list', 'detail']) change(one, key, { screen: undefined, options: undefined });
  refuses('ask', one, /only one question is about the screen orders: a mock-up is for two or more, so ask it without one/);
  const s = fresh();
  s.mockup();
  const other = askingScreen({ round: ['way'] });
  other.questions.push(...asking().questions.slice(1));
  assert.deepEqual(dataOf(s.page('ask', s.json(other))).screens, [], 'a screen the round does not ask about is not shown');
  const later = change(change(askingScreen({ round: ['detail'] }), 'menu', { answer: 2 }), 'list', { answer: '표로' });
  const [screen] = dataOf(s.page('ask', s.json(later))).screens;
  assert.match(screen.mockup, /<html lang="ko" data-menu="2" data-list="1" data-detail="1">/);
});

test('a question about a screen names one of the data, and has a key and options the mock-up can show', () => {
  refuses('ask', askingScreen({ screens: undefined }), /question menu is about the screen orders, which is none of "screens"/);
  refuses('ask', askingScreen({ screens: {} }), /the data needs "screens" as a list/);
  refuses('ask', askingScreen({ screens: [{ key: 'orders', title: '주문 화면' }] }), /screen 1 has no "mockup"/);
  refuses('ask', askingScreen({ screens: [...askingScreen().screens, ...askingScreen().screens] }), /two screens have the key orders/);
  refuses('ask', askingScreen({ screens: [{ ...askingScreen().screens[0], mockup: 'none.html' }] }), /could not read the mock-up of orders: .*none\.html/);
  refuses('ask', change(askingScreen({ round: ['Menu', 'list'] }), 'menu', { key: 'Menu' }), /question Menu is about a screen, so its key names an attribute of the mock-up/);
  refuses('ask', change(askingScreen({ round: ['menu', 'narrow'] }), 'narrow', { screen: 'orders' }), /narrow is about the screen orders and has no options to show on its mock-up/);
  const told = askingScreen();
  question(told, 'list').options[0].then = ['한 줄에 하나씩 보입니다'];
  refuses('ask', told, /question list, option 1 is seen on the mock-up: leave its "then" out/);
});

test('a mock-up that loads, runs or leads anywhere is refused, and so is one that does not say what each question changes', () => {
  const refused = (edit, pattern) => refuses('ask', askingScreen(), pattern, ordersMockup(edit));
  const withMore = (more) => (text) => `${text}${more}`;
  refused(withMore('<script>1</script>'), /the mock-up of orders has a <script>: no script runs in it: a press is a <details>/);
  refused(withMore('<button type="button" onclick="x()">열기</button>'), /has an onclick on a <button>: no script runs in it/);
  refused(withMore('<a href="#x">주문</a>'), /has a <a>: a link pressed there replaces the mock-up/);
  refused(withMore('<img alt="a > b" src="x.png">'), /has a <img>: nothing is loaded into it/);
  refused((text) => `<body>${text}</body>`, /has a <body>: the page puts it in a document of its own/);
  refused(withMore('<style>.a{background:url("https://example.invalid/x.png")}</style>'), /loads something with url\(\) or @import/);
  refused(withMore('<style>@media (prefers-color-scheme:dark){.a{color:red}}</style>'), /asks for prefers-color-scheme/);
  refused((text) => text.replaceAll(' data-changes="detail"', ''), /marks nothing that detail changes: give each part a question changes data-changes="<its key>"/);
  refused((text) => `<!-- <p data-changes="menu"></p> -->${text.replace(' data-changes="menu"', '')}`, /marks nothing that menu changes/);
  refused((text) => text.replace('data-changes="menu"', 'data-changes="menu lst"'), /marks lst on a <nav>, which is no question of that screen/);
  refused((text) => text.replace('<nav ', '<nav data-open="menu" '), /has data-open on a <nav>: it goes on what is pressed/);
  const s = fresh();
  s.mockup(ordersMockup(withMore('<style>/* a > b */ .x{fill:url( #g)}</style><details data-open="detail"><summary>onclick="주문"</summary></details><svg viewBox="0 0 1 1"><path d="M0 0"/></svg>')));
  s.page('ask', s.json(askingScreen()));
});
