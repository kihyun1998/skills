import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEWS } from '../../check-it/scripts/assemble.mjs';
import { REVIEW_LABELS, Stop } from './run-page.mjs';
import { closing, clusterRun, git, removeFolder, scratchFolder, startRun } from './run-page.example.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const scratch = scratchFolder();
after(() => removeFolder(scratch));

let made = 0;
const fresh = () => {
  made += 1;
  return startRun(scratch, `shop-20310506-0900-${String(made).padStart(8, '0')}`);
};
const single = () => {
  const r = fresh();
  r.go('begin');
  r.go('plan', r.json({ issue: { id: '#7', title: '주문 검색' }, agreed: [['범위', '이름으로 찾기']] }));
  return r;
};
const stops = (fn, pattern) => assert.throws(fn, (err) => err instanceof Stop && pattern.test(err.message) || assert.fail(err.message));
const item = (n, more = {}) => ({ n, group: 'dropped', title: `t${n}`, from: [`reviewer ${n}`], evidence: [['확인', 'x']], ...more });
const question = { key: 'limit', title: '몇 개까지 보여 줄까요?', evidence: [['이유', '화면이 좁습니다']], options: [['20개', '한 화면'], ['50개', '더 길어집니다']] };
const done = (r) => r.go('page', r.json({ done: '이름으로 주문을 찾습니다' }));
const issue = (r, id = '#7') => r.data().issues.find((w) => w.id === id);

test('steps are timed by the script, and each ends where the next begins or at the commit that closed it', () => {
  const r = single();
  r.at(3).go('step', 'write', '--issue', '7');
  r.at(13).go('step', 'check', '--issue', '#7');
  r.review('reviewer', 14, 20, 0);
  r.at(22).go('step', 'fix', '--issue', 'owner/shop#7', '--label', '이름 정리');
  r.at(30).commit('search');
  r.at(36);
  assert.equal(done(r), `page: ${r.page}\n`);
  assert.deepEqual(issue(r).steps.map((s) => [s.name, s.kind, s.a, s.b]), [
    ['작성', 'write', 3, 13], ['테스트와 확인', 'check', 13, 22], ['기본 리뷰', 'check', 14, 20], ['이름 정리', 'fix', 22, 30],
  ]);
  assert.equal(r.data().minutes, 36);
});

test('time spent waiting for the person is left out of the length and of every later time, and a review that ran meanwhile is not', () => {
  const r = single();
  r.at(5).go('step', 'write', '--issue', '#7');
  r.at(10).go('ask');
  r.at(70).go('answer');
  r.at(80).go('step', 'check', '--issue', '#7');
  r.at(85).go('ask');
  r.review('lens', 85, 95, 0);
  r.at(105).go('step', 'fix', '--issue', '#7');
  r.at(110);
  done(r);
  assert.equal(r.data().minutes, 40);
  assert.deepEqual(issue(r).steps.map((s) => [s.name, s.a, s.b]), [['작성', 5, 20], ['테스트와 확인', 20, 35], ['빠진 것 찾기', 25, 35], ['고치고 다시 확인', 35, 40]]);
});

test('a run picked up again leaves out the time nobody worked on it', () => {
  const r = single();
  r.at(5).go('step', 'write', '--issue', '#7');
  r.at(300);
  assert.match(r.go('begin'), /continued\n$/);
  r.at(310);
  done(r);
  assert.equal(r.data().minutes, 15);
});

test('a run moved to another sheet carries the record over', () => {
  const r = single();
  r.at(5).go('step', 'write', '--issue', '#7');
  const next = fresh();
  next.at(60).go('begin', '--from', r.runFolder);
  next.at(65);
  done(next);
  assert.deepEqual([next.data().minutes, issue(next).steps.length], [10, 1]);
  const old = fresh();
  assert.match(fresh().go('begin', '--from', old.runFolder), /^no record: the earlier attempt began without one/);
});

test('a run that began without a record records nothing and ends with its text report', () => {
  const r = fresh();
  assert.match(r.go('step', 'write', '--issue', '#7'), /^no record: .*nothing was recorded\n$/);
  assert.match(r.go('page'), /^no record: .*ends with its text report\n$/);
  assert.deepEqual([existsSync(r.record), existsSync(r.page)], [false, false]);
});

test('a run picked up that had begun without a record is given none half way', () => {
  const r = fresh();
  writeFileSync(join(r.runFolder, 'check-it.untracked.json'), '{}');
  assert.match(r.go('begin'), /^no record: this run began without one/);
  assert.equal(existsSync(r.record), false);
});

test('a worktree run\'s own run folder records into the run\'s one record', () => {
  const r = single();
  r.go('step', 'write', '--run-folder', join(r.runFolder, 'wt'), '--issue', '#7');
  r.at(4);
  done(r);
  assert.equal(issue(r).steps.length, 1);
});

test('each finding of the report goes on the page once: one left out, given twice or not in the report is refused, and nothing is recorded', () => {
  const r = single();
  r.go('step', 'check', '--issue', '#7');
  const report = r.report(7, 3);
  const before = readFileSync(r.record, 'utf8');
  const give = (...items) => r.go('items', '--issue', '#7', '--report', report, r.json(items));
  stops(() => give(item(1), item(3)), /^finding 2 of .*findings\.md is not among the items of #7/);
  stops(() => give(item(1), item(2), item(2), item(3)), /^#7\/2 is given twice, as items 2 and 3/);
  stops(() => give(item(1), item(2), item(3), item(4)), /^item 4 of #7 is no finding of .*which has 3/);
  assert.equal(readFileSync(r.record, 'utf8'), before);
  assert.equal(give(item(1), item(2), item(3)), 'recorded: 3\n');
  done(r);
  assert.deepEqual(issue(r).items.map((i) => i.key), ['#7/1', '#7/2', '#7/3']);
});

test('a findings report the script cannot count is refused with the form it reads', () => {
  const r = single();
  const report = r.report(7, 2);
  const with_ = (text) => {
    writeFileSync(report, text);
    return () => r.go('items', '--issue', '#7', '--report', report, r.json([item(1), item(2)]));
  };
  stops(with_('1. a\n2. b\n'), /has no "Findings: <n>" line.*each finding on a line that starts with its number/);
  stops(with_('Findings: 2\n\n1. a\n- b\n'), /says Findings: 2, and no line starts with 2/);
  stops(with_('Findings: 2\n\n1. a\n2. b\n\n## Recheck\n\n1. ran\n'), /1 starts more than one line/);
  stops(with_('Findings: 2\n\n1. a\n2. b\n3. c\n'), /3 is past the count/);
  with_('Findings: 2\n\n**1.** a\n   1. a part of it\n\n```\n1. printed\n```\n2. b\n')();
});

test('a finding of a review that no line of the gathered report names is refused, and so is a number the review never held', () => {
  const r = single();
  r.go('step', 'check', '--issue', '#7');
  r.review('reviewer', 0, 5, 2);
  r.review('lens', 0, 6, 1);
  r.review('proving', 6, 8, 3);
  const give = (...from) => r.go('items', '--issue', '#7', '--report', r.report(7, 2), r.json(from.map((f, i) => item(i + 1, { from: f }))));
  stops(() => give(['reviewer 1'], ['lens 1']), /^reviewer 2 is named by no finding/);
  stops(() => give(['reviewer 1', 'reviewer 2'], ['lens 1', 'lens 2']), /^lens 2 is named by a finding of #7, and that lens report never held so many/);
  stops(() => give(['reviewer 1', 'reviewer 2', 'lens 1'], []), /^finding 2 of #7 does not say which review/);
  give(['reviewer 1', 'lens 1'], ['reviewer 2', 'lens 1']);
});

test('a review that ran again has its new findings named by its run, so an old number does not stand for one', () => {
  const r = single();
  r.go('step', 'check', '--issue', '#7');
  r.review('reviewer', 0, 5, 2);
  const give = (...from) => r.go('items', '--issue', '#7', '--report', r.report(7, from.length), r.json(from.map((f, i) => item(i + 1, { from: [f] }))));
  give('reviewer 1', 'reviewer 2');
  r.review('reviewer', 6, 9, 1);
  stops(() => done(r), /^reviewer 2\.1 is named by no finding/);
  stops(() => give('reviewer 1', 'reviewer 2'), /^reviewer 2\.1 is named by no finding/);
  stops(() => give('reviewer 1', 'reviewer 2.1', 'reviewer 2.2'), /^reviewer 2\.2 is named by a finding of #7, and that reviewer report never held so many/);
  stops(() => give('reviewer 1', 'reviewer 2.1', 'reviewer 3.1'), /^reviewer 3\.1 is named by a finding of #7/);
  give('reviewer 1', 'reviewer 2', 'reviewer 2.1');
  done(r);
  assert.deepEqual(issue(r).items[2].from, ['기본 리뷰']);
});

test('the page knows every review check-it has, and a number past any of them is refused', () => {
  assert.deepEqual(Object.keys(REVIEW_LABELS).sort(), Object.keys(REVIEWS).sort());
});

test('the page is refused while a findings report is not recorded, or changed after it was', () => {
  const r = single();
  const report = r.report(7, 1);
  stops(() => done(r), /^the findings of .*7\.findings\.md are not recorded/);
  r.go('items', '--issue', '#7', '--report', report, r.json([item(1)]));
  r.report(7, 2);
  stops(() => done(r), /^finding 2 of .* is not among the items of #7/);
  assert.equal(existsSync(r.page), false);
  rmSync(report);
  done(r);
  assert.equal(issue(r).items.length, 1);
});

test('the page is refused where a review gave findings and no findings report is recorded', () => {
  const r = single();
  r.go('step', 'check', '--issue', '#7');
  r.review('reviewer', 0, 5, 2);
  r.review('reviewer', 6, 9, 1);
  r.review('lens', 6, 9, null);
  stops(() => done(r), /^the reviews of #7 gave findings \(reviewer 1, lens with no count\) and no findings report is recorded for it/);
  r.review('reviewer', 10, 12, 0);
  stops(() => done(r), /\(lens with no count\)/);
  r.review('lens', 13, 14, 0);
  done(r);
});

test('findings on the options of an open decision ask for no findings report', () => {
  const r = single();
  r.note({ kind: 'review', review: 'lens', start: r.deps.now(), findings: 2, isOfOptions: true });
  done(r);
  assert.deepEqual(issue(r).steps.map((s) => s.name), ['빠진 것 찾기']);
});

test('a check run again replaces the findings of the one before', () => {
  const r = single();
  r.go('items', '--issue', '#7', '--report', r.report(7, 3), r.json([item(1, { group: 'filed', filed: '#9' }), item(2), item(3)]));
  r.go('items', '--issue', '#7', '--report', r.report(7, 2), r.json([item(1), item(2)]));
  done(r);
  assert.deepEqual(issue(r).items.map((i) => [i.key, i.group, i.filed]), [['#7/1', 'dropped', null], ['#7/2', 'dropped', null]]);
});

test('a finding left open is fixed or filed later by giving only what changed', () => {
  const r = single();
  r.go('step', 'check', '--issue', '#7');
  r.at(5).go('items', '--issue', '#7', '--report', r.report(7, 2), r.json([item(1, { group: 'open' }), item(2, { group: 'open' })]));
  done(r);
  assert.deepEqual(issue(r).items.map((i) => [i.group, i.chosen, i.options.map(([o]) => o)]), Array(2).fill(['open', null, ['이번에 고치기', '이슈로 남기기', '그대로 두기']]));
  const hash = r.at(9).commit('fix it');
  r.go('items', '--issue', '#7', r.json([{ n: 1, group: 'fixed' }, { n: 2, group: 'filed', filed: '#9' }]));
  done(r);
  assert.deepEqual(issue(r).items.map((i) => [i.title, i.group, i.commit, i.filed, i.evidence]), [['t1', 'fixed', hash.slice(0, 7), null, [['확인', 'x']]], ['t2', 'filed', null, '#9', [['확인', 'x']]]]);
  stops(() => r.go('items', '--issue', '#7', r.json({ n: 2, group: 'filed', filed: '' })), /is filed and does not name the issue/);
  stops(() => r.go('items', '--issue', '#7', r.json(item(3))), /#7\/3 is no finding of a report recorded/);
});

test('what was fixed is shown with the first commit that came after it', () => {
  const r = single();
  r.go('items', '--issue', '#7', '--report', r.report(7, 2), r.json([item(1, { group: 'fixed' }), item(2)]));
  const hash = r.at(3).commit('fix it');
  r.at(5).commit('something later');
  done(r);
  assert.deepEqual(issue(r).items.map((i) => i.commit), [hash.slice(0, 7), null]);
});

test('a fix recorded after its commit names it, and without one shows none rather than another\'s', () => {
  const r = single();
  r.go('items', '--issue', '#7', '--report', r.report(7, 2), r.json([item(1, { group: 'open' }), item(2, { group: 'open' })]));
  const first = r.at(3).commit('fix one');
  r.at(5).commit('fix two');
  r.at(6).go('items', '--issue', '#7', r.json([{ n: 1, group: 'fixed', commit: first }, { n: 2, group: 'fixed' }]));
  done(r);
  assert.deepEqual(issue(r).items.map((i) => i.commit), [first.slice(0, 7), null]);
});

test('what the person decided shows a commit only where one was given', () => {
  const r = single();
  r.go('items', '--issue', '#7', '--report', r.report(7, 2), r.json([item(1, { group: 'open' }), item(2, { group: 'open' })]));
  r.at(1).go('answer', '--issue', '#7', '1=1', '2=3');
  const hash = r.at(3).commit('fix one');
  r.go('items', '--issue', '#7', r.json({ n: 1, commit: hash }));
  done(r);
  assert.deepEqual(issue(r).items.map((i) => [i.options[i.chosen][0], i.commit]), [['이번에 고치기', hash.slice(0, 7)], ['그대로 두기', null]]);
});

test('a call filed later is shown as filed, whichever option had been chosen', () => {
  for (const chosen of [2, 3]) {
    const r = single();
    r.go('items', '--issue', '#7', r.json({ ...question, group: 'session', options: [...question.options, ['모두', '느립니다']], chosen }));
    r.go('items', '--issue', '#7', r.json({ key: 'limit', group: 'filed', filed: '#20' }));
    done(r);
    const [i] = issue(r).items;
    assert.equal(i.options[i.chosen][0], '#20에 두기');
  }
});

test('a call put back to the person drops the option the run had chosen', () => {
  const r = single();
  r.go('items', '--issue', '#7', r.json({ ...question, group: 'session', chosen: 2 }));
  r.go('items', '--issue', '#7', r.json({ key: 'limit', group: 'open' }));
  r.go('items', '--issue', '#7', r.json({ key: 'limit', group: 'session' }));
  done(r);
  assert.equal(issue(r).items[0].chosen, 0);
});

test('a question at the confirm stop is recorded once the issue is, and its wait is left out', () => {
  const r = fresh();
  r.go('begin');
  stops(() => r.go('ask', '--issue', '#7', r.json(question)), /^no issue is recorded yet, so #7 is unknown: run plan with "issue" first/);
  r.go('plan', r.json({ issue: { id: '#7', title: '주문 검색' } }));
  r.at(2).go('ask', '--issue', '#7', r.json(question));
  r.at(62).go('answer', '--issue', '#7', 'limit=1');
  stops(() => done(r), /what was agreed is not recorded/);
  r.go('plan', r.json({ agreed: [['범위', '이름으로 찾기']] }));
  r.at(72);
  done(r);
  assert.deepEqual([r.data().minutes, issue(r).items[0].group], [12, 'person']);
});

test('what the person answered is theirs, as a number, in their own words or over a call the session made, and stays theirs', () => {
  const r = single();
  r.go('items', '--issue', '#7', r.json({ ...question, key: 'order', group: 'session' }));
  r.at(1).go('ask', '--issue', '#7', r.json([question, { ...question, key: 'font' }]));
  done(r);
  assert.deepEqual(issue(r).items.map((i) => [i.group, i.chosen]), [['session', 0], ['open', null], ['open', null]]);
  r.at(2).go('answer', '--issue', '#7', 'limit=2', 'font=본문과 같게', '#7/order=2');
  done(r);
  assert.deepEqual(issue(r).items.map((i) => [i.group, i.options[i.chosen][0], i.options.length]), [['person', '50개', 2], ['person', '50개', 2], ['person', '본문과 같게', 3]]);
  stops(() => r.go('answer', '--issue', '#7', 'limit=3'), /#7\/limit has 2 options, and 3 is none of them/);
  stops(() => r.go('answer', '--issue', '#7', 'size=1'), /#7\/size is no item/);
  stops(() => r.go('items', '--issue', '#7', r.json({ key: 'limit', group: 'dropped' })), /#7\/limit was decided by the person/);
  r.go('items', '--issue', '#7', r.json({ key: 'limit', filed: '#9' }));
  done(r);
  assert.deepEqual(issue(r).items[1].filed, '#9');
});

test('an item that would leave the page without its reason or its options is refused', () => {
  const r = single();
  const give = (more) => () => r.go('items', '--issue', '#7', r.json({ ...question, group: 'session', ...more }));
  stops(give({ evidence: [] }), /#7\/limit needs its evidence/);
  stops(give({ options: [['20개', '한 화면']] }), /#7\/limit is session and needs two options/);
  stops(give({ group: 'auto' }), /has the group "auto"/);
  stops(give({ chosen: 3 }), /names option 3 as chosen, and it has 2/);
  stops(give({ title: ' ' }), /has no title/);
  stops(give({ reason: 'x' }), /holds reason, which is none of/);
  stops(give({ key: '3' }), /needs "n", its number in the findings report, or "key"/);
  stops(() => r.go('items', '--issue', '#8', r.json(question)), /^#8 is not an issue of this run, which has #7/);
});

test('a sub-issue found during the run is tied to the decision that led to it, and one tied to nothing is refused', () => {
  const r = clusterRun(join(scratch, 'tree'));
  r.at(112).go('page', r.json(closing));
  const { issues } = r.data();
  assert.deepEqual(issues.map((w) => [w.id, w.from]), [['#11', null], ['#12', null], ['#15', '#11/2']]);
  assert.ok(issues[0].items.some((i) => i.key === '#11/2'));
  stops(() => r.go('plan', r.json({ children: [{ id: '#16', title: 'x', from: '#11/9' }] })), /#16 is said to come from #11\/9, and no such item is recorded/);
  stops(() => r.go('plan', r.json({ children: [{ id: '#11', title: 'x', from: '#15/refunds' }] })), /each came from the next, so the tree has no start/);
});

test('a commit amended or rebased since is shown under the hash it has now, with what it changed and whether it was pushed', () => {
  const r = single();
  r.at(1).go('step', 'write', '--issue', '#7');
  const first = r.at(2).commit('search');
  git(r.repo, 'commit', '-q', '--amend', '-m', 'search by name');
  const second = git(r.repo, 'rev-parse', 'HEAD');
  assert.notEqual(first, second);
  r.go('items', '--issue', '#7', r.json({ ...question, group: 'session', commit: first.slice(0, 7) }));
  done(r);
  assert.deepEqual(issue(r).commits, [{ hash: second.slice(0, 7), text: '1개 파일, +1 −1', at: 2 }]);
  assert.equal(issue(r).items[0].commit, second.slice(0, 7));
  assert.deepEqual([r.data().commits, r.data().pushed], [1, 0]);
  git(r.repo, 'update-ref', 'refs/remotes/origin/main', second);
  r.go('commit', second.slice(0, 8));
  done(r);
  assert.deepEqual([r.data().commits, r.data().pushed], [1, 1]);
  stops(() => r.go('commit', 'abcdef1'), /abcdef1 is no commit/);
  r.go('items', '--issue', '#7', r.json({ key: 'limit', commit: 'abcdef1' }));
  stops(() => done(r), /^#7\/limit names the commit abcdef1, which the run did not record/);
});

test('the page holds its evidence after the run\'s files are gone, asks for nothing outside itself and cannot be broken out of', () => {
  const evil = '</script><script>window.broken=1</script><img src="https://example.invalid/x.png">$& \u2028';
  const r = clusterRun(join(scratch, 'evil'), { evil });
  r.at(112).go('page', r.json(closing));
  const html = readFileSync(r.page, 'utf8');
  assert.equal(html.match(/<\/script>/g).length, 2);
  assert.ok(r.data().issues[2].items[0].evidence[0][1].endsWith(evil));
  assert.match(html, /<title>#10 주문 &lt;내보내기&gt; &amp; 보내기<\/title>/);
  const code = html.replace(/<script type="application\/json"[\s\S]*?<\/script>/, '');
  assert.doesNotMatch(code, /https?:|\bsrc=|\bhref=|@import|url\(|fetch\(/);
  assert.match(code, /http-equiv="Content-Security-Policy" content="default-src 'none'/);
  assert.equal(dirname(r.page), join(r.sheets, 'pages'));
});

test('the page needs the plan and the sentence on what was done, and is made again with what changed', () => {
  const r = fresh();
  r.go('begin');
  stops(() => done(r), /the run's issue is not recorded/);
  r.go('plan', r.json({ issue: { id: '#7', title: '주문 검색' }, agreed: [['범위', '이름으로 찾기']] }));
  stops(() => r.go('page'), /what was done is not given/);
  done(r);
  r.go('page', r.json({ closed: ['#7'], results: { 7: '찾기를 확인했습니다' } }));
  assert.deepEqual([r.data().done, r.data().closed, issue(r).result], ['이름으로 주문을 찾습니다', ['#7'], '찾기를 확인했습니다']);
});

test('the script runs through an installed link, and a refusal is a message and exit 1', () => {
  const link = join(scratch, 'installed');
  symlinkSync(here, link, 'junction');
  after(() => existsSync(link) && unlinkSync(link));
  const r = fresh();
  const call = (...args) => spawnSync(process.execPath, [join(link, 'run-page.mjs'), ...args], { cwd: r.repo, encoding: 'utf8', windowsHide: true });
  const began = call('begin', '--run-folder', r.runFolder);
  assert.deepEqual([began.status, began.stdout], [0, `record: ${r.record}\n`]);
  const refused = call('step', 'paint', '--run-folder', r.runFolder, '--issue', '#7');
  assert.deepEqual([refused.status, refused.stdout], [1, '']);
  assert.match(refused.stderr, /^run-page: there is no step paint: one of write, check, fix, end\n$/);
  const elsewhere = call('begin', '--run-folder', r.repo);
  assert.equal(elsewhere.status, 1);
  assert.match(elsewhere.stderr, /is no run folder/);
});
