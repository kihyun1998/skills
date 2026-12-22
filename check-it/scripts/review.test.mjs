import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckItError, run } from './assemble.mjs';
import { ROWS, route } from './runners.mjs';

const base = ['--caller', 'claude', '--issue', 'o/r#7', '--run-folder', '/run', '--ledger', '/run.made.md'];

function fakeDeps(rules, reports = {}) {
  const calls = [];
  const deps = {
    cwd: '/repo',
    readFile: (p) => {
      if (!(p in reports)) throw new Error(`no file ${p}`);
      return reports[p];
    },
    isFile: (p) => p in reports,
    runChildren: (jobs) => Promise.all(jobs.map(async (argv) => {
      calls.push(argv);
      const review = argv[1];
      const runner = argv[argv.indexOf('--runner') + 1];
      const rule = rules.find((r) => r.review === review && (r.runner === undefined || r.runner === runner));
      assert.ok(rule, `no rule for ${review} on ${runner}`);
      return typeof rule.result === 'function' ? rule.result() : rule.result;
    })),
  };
  return { deps, calls };
}

const ok = (review, runner, findings) => ({
  status: 0,
  stdout: `report: /run/${review}.${runner}.md\ncost: ${review} on ${runner}: 9 s\n`,
  stderr: '',
  file: [`/run/${review}.${runner}.md`, findings === undefined ? 'no findings line\n' : `x\nFindings: ${findings}\nrest\n`],
});
const failedRun = (code, said) => ({ status: code, stdout: '', stderr: `check-it: ${said}\n` });
const partialRun = (review, runner, findings, said = `${runner} read only part`) => ({
  status: 4,
  stdout: `partial: /run/failed/${review}.${runner}/report.part\n`,
  stderr: `check-it: ${said}\n`,
  file: [`/run/failed/${review}.${runner}/report.part`, `Unread: a.js\nFindings: ${findings}\n`],
});
const filesOf = (...results) => Object.fromEntries(results.filter((r) => r.file).map((r) => r.file));
const opt = (argv, key) => argv[argv.indexOf(key) + 1];
const started = (calls) => calls.map((a) => `${a[1]} ${opt(a, '--runner')}`);

test('review starts every named review at once, each on its row of the calling product\'s column, and passes the run\'s options through', async () => {
  const reviewer = ok('reviewer', 'codex', 0);
  const lens = ok('lens', 'claude', 0);
  const { deps, calls } = fakeDeps([{ review: 'reviewer', result: reviewer }, { review: 'lens', result: lens }], filesOf(reviewer, lens));
  const out = await run(['review', 'reviewer', 'lens', ...base, '--issue-file', '/i.md', '--sheet', '/s.md', '--child', '3'], deps);
  assert.deepEqual(calls.map((a) => [a[0], a[1], opt(a, '--runner'), opt(a, '--model'), a.includes('--effort') ? opt(a, '--effort') : null]), [
    ['run', 'reviewer', 'codex', 'gpt-6.1-sol', null],
    ['run', 'lens', 'claude', 'opus', 'high'],
  ]);
  for (const a of calls) {
    assert.equal(opt(a, '--caller'), 'claude');
    assert.equal(opt(a, '--child'), '3');
    assert.equal(opt(a, '--issue-file'), '/i.md');
    assert.equal(opt(a, '--sheet'), '/s.md');
    assert.equal(opt(a, '--run-folder'), '/run');
  }
  assert.match(out, /^report: reviewer \/run\/reviewer\.codex\.md$/m);
  assert.match(out, /^cost: reviewer on codex: 9 s$/m);
  assert.match(out, /^report: lens \/run\/lens\.claude\.md$/m);
});

test('review passes on that the tree changed under a review, and starts nothing again for it', async () => {
  const r = ok('reviewer', 'codex', 0);
  r.stdout += 'tree changed: reviewer: `src/a.js`\n';
  const { deps, calls } = fakeDeps([{ review: 'reviewer', result: r }], filesOf(r));
  const out = await run(['review', 'reviewer', ...base], deps);
  assert.match(out, /^report: reviewer \/run\/reviewer\.codex\.md$/m);
  assert.match(out, /^tree changed: reviewer: `src\/a\.js`$/m);
  assert.deepEqual(started(calls), ['reviewer codex']);
});

test('a review on another product\'s runner that fails runs again on the calling product\'s own runner and model, and says it fell back', async () => {
  const back = ok('reviewer', 'claude', 0);
  const { deps, calls } = fakeDeps([
    { review: 'reviewer', runner: 'codex', result: { status: 4, stdout: '', stderr: 'check-it: Codex failed on reviewer, exit 2: line one\nline two: boom\n' } },
    { review: 'reviewer', runner: 'claude', result: back },
  ], filesOf(back));
  const out = await run(['review', 'reviewer', ...base], deps);
  assert.deepEqual(started(calls), ['reviewer codex', 'reviewer claude']);
  assert.deepEqual([opt(calls[1], '--runner'), opt(calls[1], '--model'), opt(calls[1], '--effort')], ['claude', 'opus', 'high']);
  assert.match(out, /^fell back: reviewer from codex: Codex failed on reviewer, exit 2: line one line two: boom$/m);
  assert.match(out, /^report: reviewer \/run\/reviewer\.claude\.md$/m);
});

test('a pairing no real run has verified runs on the calling product from the start, and says why', async () => {
  const back = ok('lens', 'claude', 0);
  const { deps, calls } = fakeDeps([{ review: 'lens', runner: 'claude', result: back }], filesOf(back));
  const out = await run(['review', 'lens', ...base, '--row', 'lens=agy:gemini-4-neon-high'], deps);
  assert.deepEqual(started(calls), ['lens claude']);
  assert.deepEqual([opt(calls[0], '--model'), opt(calls[0], '--effort')], ['opus', 'high']);
  assert.match(out, /^fell back: lens from agy: from Claude Code, lens on Antigravity is a pairing no real run has verified \(#171\)/m);
});

test('a row for the proving agent on another product, from a product that keeps it on its own, runs it on its own (#218)', async () => {
  const reviewer = ok('reviewer', 'codex', 1);
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'reviewer', result: reviewer }, { review: 'proving', runner: 'claude', result: proving }], filesOf(reviewer, proving));
  const out = await run(['review', 'reviewer', ...base, '--row', 'proving=codex:gpt-6.1-sol:medium'], deps);
  assert.deepEqual(started(calls), ['reviewer codex', 'proving claude']);
  assert.match(out, /^report: proving /m);
});

test('a call the script refused on another product\'s runner, such as a model it does not list, is not run, and nothing runs in its place (#218)', async () => {
  const { deps, calls } = fakeDeps([{ review: 'reviewer', runner: 'codex', result: failedRun(1, 'Codex lists no model named bogus, so reviewer was not started') }]);
  const out = await run(['review', 'reviewer', ...base, '--row', 'reviewer=codex:bogus'], deps);
  assert.deepEqual(started(calls), ['reviewer codex']);
  assert.match(out, /^not run: reviewer: Codex lists no model named bogus, so reviewer was not started$/m);
});

test('a review that falls back starts again at once, without waiting for the others to end (#218)', async () => {
  let endLens;
  const lens = ok('lens', 'claude', 0);
  const back = ok('reviewer', 'claude', 0);
  const { deps, calls } = fakeDeps([
    { review: 'lens', result: () => new Promise((resolve) => { endLens = () => resolve(lens); }) },
    { review: 'reviewer', runner: 'codex', result: failedRun(3, 'Codex is out of usage') },
    { review: 'reviewer', runner: 'claude', result: back },
  ], filesOf(lens, back));
  const done = run(['review', 'lens', 'reviewer', ...base], deps);
  for (let i = 0; i < 20 && calls.length < 3; i += 1) await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started(calls), ['lens claude', 'reviewer codex', 'reviewer claude'], 'reviewer fell back while lens was still running');
  endLens();
  assert.match(await done, /^report: lens /m);
});

test('what review prints for a review that fell back or did not run says what happened and leaves the caller no step to do (#220)', async () => {
  const back = ok('reviewer', 'claude', 0);
  const refactoring = ok('refactoring', 'claude', 0);
  const { deps } = fakeDeps([
    { review: 'reviewer', runner: 'codex', result: failedRun(4, `Codex failed on reviewer, exit 2: boom. ${route('reviewer', 'claude', 'codex').fallBack}`) },
    { review: 'reviewer', runner: 'claude', result: back },
    { review: 'lens', result: failedRun(4, `Claude failed on lens, exit 1: no. ${route('lens', 'claude', 'claude').fallBack}`) },
    { review: 'refactoring', runner: 'claude', result: refactoring },
  ], filesOf(back, refactoring));
  const out = await run(['review', 'reviewer', 'lens', 'refactoring', ...base, '--row', 'refactoring=agy:gemini-4-neon-high'], deps);
  const lines = out.split('\n').filter((l) => /^(fell back|not run):/.test(l));
  assert.equal(lines.length, 3, out);
  for (const line of lines) assert.doesNotMatch(line, /\b(Run|again|say in the result|report \w+ as)\b/, line);
});

test('a review on the calling product\'s own runner that fails is reported not run, and nothing runs in its place', async () => {
  const { deps, calls } = fakeDeps([{ review: 'lens', result: failedRun(4, 'Claude failed on lens, exit 1: no') }]);
  const out = await run(['review', 'lens', ...base], deps);
  assert.equal(calls.length, 1);
  assert.match(out, /^not run: lens: Claude failed on lens, exit 1: no$/m);
  assert.doesNotMatch(out, /^report:/m);
  assert.doesNotMatch(out, /^proving:/m);
});

test('the proving agent runs only where a report it proves holds a finding, and is handed those reports', async () => {
  const reviewer = ok('reviewer', 'codex', 2);
  const lens = ok('lens', 'claude', 0);
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'reviewer', result: reviewer }, { review: 'lens', result: lens }, { review: 'proving', result: proving }], filesOf(reviewer, lens, proving));
  const out = await run(['review', 'reviewer', 'lens', ...base], deps);
  assert.equal(calls.length, 3);
  const p = calls[2];
  assert.deepEqual([p[1], opt(p, '--runner'), opt(p, '--model'), opt(p, '--effort')], ['proving', 'claude', 'opus', 'medium']);
  assert.deepEqual(p.filter((_, i) => p[i - 1] === '--findings'), ['/run/reviewer.codex.md']);
  assert.match(out, /^report: proving \/run\/proving\.claude\.md$/m);
});

test('a report with no Findings line is taken to hold findings, so the proving agent is not skipped on a guess', async () => {
  const reviewer = ok('reviewer', 'codex');
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'reviewer', result: reviewer }, { review: 'proving', result: proving }], filesOf(reviewer, proving));
  await run(['review', 'reviewer', ...base], deps);
  assert.equal(calls[1][1], 'proving');
});

test('the proving agent a person removed does not start, whatever the reports hold (#218)', async () => {
  const reviewer = ok('reviewer', 'codex', 2);
  const { deps, calls } = fakeDeps([{ review: 'reviewer', result: reviewer }], filesOf(reviewer));
  const out = await run(['review', 'reviewer', ...base, '--without-proving'], deps);
  assert.deepEqual(started(calls), ['reviewer codex']);
  assert.match(out, /^proving: not run, removed by the person$/m);
});

test('with no finding to reproduce, the proving agent does not start, and the output says which reports found nothing', async () => {
  const reviewer = ok('reviewer', 'codex', 0);
  const refactoring = ok('refactoring', 'claude', 0);
  const { deps, calls } = fakeDeps([{ review: 'reviewer', result: reviewer }, { review: 'refactoring', result: refactoring }], filesOf(reviewer, refactoring));
  const out = await run(['review', 'reviewer', 'refactoring', ...base], deps);
  assert.equal(calls.length, 2);
  assert.match(out, /^proving: not needed, no finding to reproduce in \/run\/reviewer\.codex\.md, \/run\/refactoring\.claude\.md$/m);
});

test('a finding goes to the proving agent whichever runner its review ran on', async () => {
  const refactoring = ok('refactoring', 'claude', 1);
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'refactoring', result: refactoring }, { review: 'proving', result: proving }], filesOf(refactoring, proving));
  await run(['review', 'refactoring', ...base], deps);
  assert.equal(calls[1][1], 'proving');
  assert.deepEqual(calls[1].filter((_, i) => calls[1][i - 1] === '--findings'), ['/run/refactoring.claude.md']);
});

test('a review that read only part runs again on the calling product, and a full second run drops the first one\'s findings', async () => {
  const partial = partialRun('reviewer', 'codex', 2);
  const back = ok('reviewer', 'claude', 0);
  const { deps, calls } = fakeDeps([{ review: 'reviewer', runner: 'codex', result: partial }, { review: 'reviewer', runner: 'claude', result: back }], filesOf(partial, back));
  const out = await run(['review', 'reviewer', ...base], deps);
  assert.deepEqual(started(calls), ['reviewer codex', 'reviewer claude']);
  assert.match(out, /^fell back: reviewer from codex: codex read only part$/m);
  assert.doesNotMatch(out, /^partial:/m);
  assert.match(out, /^proving: not needed/m);
});

test('a review that ends as not run prints each partial report that holds a finding, and the proving agent gets them', async () => {
  const first = partialRun('reviewer', 'codex', 2);
  const second = partialRun('reviewer', 'claude', 1);
  const lens = partialRun('lens', 'claude', 0);
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([
    { review: 'reviewer', runner: 'codex', result: first }, { review: 'reviewer', runner: 'claude', result: second },
    { review: 'lens', result: lens }, { review: 'proving', result: proving },
  ], filesOf(first, second, lens, proving));
  const out = await run(['review', 'reviewer', 'lens', ...base], deps);
  const both = ['/run/failed/reviewer.codex/report.part', '/run/failed/reviewer.claude/report.part'];
  assert.match(out, /^not run: reviewer: claude read only part$/m);
  assert.match(out, /^not run: lens: claude read only part$/m);
  assert.deepEqual(out.split('\n').filter((l) => l.startsWith('partial: ')), both.map((p) => `partial: reviewer ${p}`));
  assert.doesNotMatch(out, /^report: (reviewer|lens)/m);
  const p = calls.at(-1);
  assert.equal(p[1], 'proving');
  assert.deepEqual(p.filter((_, i) => p[i - 1] === '--findings'), both);
});

test('a partial report is still shown where the second run fails for another reason', async () => {
  const first = partialRun('reviewer', 'codex', 1);
  const { deps } = fakeDeps([{ review: 'reviewer', runner: 'codex', result: first }, { review: 'reviewer', runner: 'claude', result: failedRun(3, 'Claude is out of usage') }], filesOf(first));
  const out = await run(['review', 'reviewer', ...base, '--without-proving'], deps);
  assert.match(out, /^not run: reviewer: Claude is out of usage\npartial: reviewer \/run\/failed\/reviewer\.codex\/report\.part$/m);
});

test('review refuses what it cannot run before anything starts', async () => {
  const { deps, calls } = fakeDeps([]);
  const refuses = async (argv, pattern) => assert.rejects(() => run(argv, deps), (err) => err instanceof CheckItError && pattern.test(err.message));
  await refuses(['review', ...base], /review needs at least one review to run/);
  await refuses(['review', 'proving', ...base], /proving is not named to review: it runs after the reviews, where a report holds a finding/);
  await refuses(['review', 'pick', ...base], /no review named pick/);
  await refuses(['review', 'nope', ...base], /no review named nope/);
  await refuses(['review', 'reviewer', '--issue', 'x', '--run-folder', '/r', '--ledger', '/l'], /needs --caller <product>/);
  await refuses(['review', 'reviewer', ...base, '--row', 'reviewer=codex'], /--row takes <review>=<runner>:<model>\[:<effort>\], given reviewer=codex/);
  await refuses(['review', 'reviewer', ...base, '--row', 'lens=claude:opus'], /--row names lens, which this review does not run/);
  await refuses(['review', 'reviewer', 'lens', 'reviewer', ...base], /reviewer is named twice/);
  assert.equal(calls.length, 0);
});

test('each calling product has a row for every review, and a row on another product\'s runner has its fallback on the caller\'s own', () => {
  const own = { claude: 'claude', codex: 'codex', antigravity: 'agy' };
  for (const [caller, rows] of Object.entries(ROWS)) {
    assert.deepEqual(Object.keys(rows).sort(), ['lens', 'proving', 'refactoring', 'reviewer'], caller);
    for (const [review, row] of Object.entries(rows)) {
      if (row.runner !== own[caller]) assert.ok(row.fallback?.model, `${caller} ${review}`);
    }
  }
});
