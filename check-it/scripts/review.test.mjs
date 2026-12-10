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
const filesOf = (...results) => Object.fromEntries(results.filter((r) => r.file).map((r) => r.file));
const opt = (argv, key) => argv[argv.indexOf(key) + 1];
const started = (calls) => calls.map((a) => `${a[1]} ${opt(a, '--runner')}`);

test('review starts every named review at once, each on its row of the calling product\'s column, and passes the run\'s options through', async () => {
  const bug = ok('bug', 'codex', 0);
  const lens = ok('lens', 'claude', 0);
  const { deps, calls } = fakeDeps([{ review: 'bug', result: bug }, { review: 'lens', result: lens }], filesOf(bug, lens));
  const out = await run(['review', 'bug', 'lens', ...base, '--issue-file', '/i.md', '--sheet', '/s.md', '--child', '3'], deps);
  assert.deepEqual(calls.map((a) => [a[0], a[1], opt(a, '--runner'), opt(a, '--model'), a.includes('--effort') ? opt(a, '--effort') : null]), [
    ['run', 'bug', 'codex', 'gpt-6.1-sol', null],
    ['run', 'lens', 'claude', 'opus', 'high'],
  ]);
  for (const a of calls) {
    assert.equal(opt(a, '--caller'), 'claude');
    assert.equal(opt(a, '--child'), '3');
    assert.equal(opt(a, '--issue-file'), '/i.md');
    assert.equal(opt(a, '--sheet'), '/s.md');
    assert.equal(opt(a, '--run-folder'), '/run');
  }
  assert.match(out, /^report: bug \/run\/bug\.codex\.md$/m);
  assert.match(out, /^cost: bug on codex: 9 s$/m);
  assert.match(out, /^report: lens \/run\/lens\.claude\.md$/m);
});

test('a review on another product\'s runner that fails runs again on the calling product\'s own runner and model, and says it fell back', async () => {
  const back = ok('bug', 'claude', 0);
  const { deps, calls } = fakeDeps([
    { review: 'bug', runner: 'codex', result: { status: 4, stdout: '', stderr: 'check-it: Codex failed on bug, exit 2: line one\nline two: boom\n' } },
    { review: 'bug', runner: 'claude', result: back },
  ], filesOf(back));
  const out = await run(['review', 'bug', ...base], deps);
  assert.deepEqual(started(calls), ['bug codex', 'bug claude']);
  assert.deepEqual([opt(calls[1], '--runner'), opt(calls[1], '--model'), opt(calls[1], '--effort')], ['claude', 'opus', 'high']);
  assert.match(out, /^fell back: bug from codex: Codex failed on bug, exit 2: line one line two: boom$/m);
  assert.match(out, /^report: bug \/run\/bug\.claude\.md$/m);
});

test('a pairing no real run has verified runs on the calling product from the start, and says why', async () => {
  const back = ok('security', 'claude', 0);
  const { deps, calls } = fakeDeps([{ review: 'security', runner: 'claude', result: back }], filesOf(back));
  const out = await run(['review', 'security', ...base, '--row', 'security=agy:gemini-4-neon-high'], deps);
  assert.deepEqual(started(calls), ['security claude']);
  assert.deepEqual([opt(calls[0], '--model'), opt(calls[0], '--effort')], ['opus', 'high']);
  assert.match(out, /^fell back: security from agy: from Claude Code, security on Antigravity is a pairing no real run has verified \(#171\)/m);
});

test('a row for the proving agent on another product, from a product that keeps it on its own, runs it on its own (#218)', async () => {
  const bug = ok('bug', 'codex', 1);
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'bug', result: bug }, { review: 'proving', runner: 'claude', result: proving }], filesOf(bug, proving));
  const out = await run(['review', 'bug', ...base, '--row', 'proving=codex:gpt-6.1-sol:medium'], deps);
  assert.deepEqual(started(calls), ['bug codex', 'proving claude']);
  assert.match(out, /^report: proving /m);
});

test('a call the script refused on another product\'s runner, such as a model it does not list, is not run, and nothing runs in its place (#218)', async () => {
  const { deps, calls } = fakeDeps([{ review: 'bug', runner: 'codex', result: failedRun(1, 'Codex lists no model named bogus, so bug was not started') }]);
  const out = await run(['review', 'bug', ...base, '--row', 'bug=codex:bogus'], deps);
  assert.deepEqual(started(calls), ['bug codex']);
  assert.match(out, /^not run: bug: Codex lists no model named bogus, so bug was not started$/m);
});

test('a review that falls back starts again at once, without waiting for the others to end (#218)', async () => {
  let endLens;
  const lens = ok('lens', 'claude', 0);
  const back = ok('bug', 'claude', 0);
  const { deps, calls } = fakeDeps([
    { review: 'lens', result: () => new Promise((resolve) => { endLens = () => resolve(lens); }) },
    { review: 'bug', runner: 'codex', result: failedRun(3, 'Codex is out of usage') },
    { review: 'bug', runner: 'claude', result: back },
  ], filesOf(lens, back));
  const done = run(['review', 'lens', 'bug', ...base], deps);
  for (let i = 0; i < 20 && calls.length < 3; i += 1) await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started(calls), ['lens claude', 'bug codex', 'bug claude'], 'bug fell back while lens was still running');
  endLens();
  assert.match(await done, /^report: lens /m);
});

test('what review prints for a review that fell back or did not run says what happened and leaves the caller no step to do (#220)', async () => {
  const back = ok('bug', 'claude', 0);
  const security = ok('security', 'claude', 0);
  const { deps } = fakeDeps([
    { review: 'bug', runner: 'codex', result: failedRun(4, `Codex failed on bug, exit 2: boom. ${route('bug', 'claude', 'codex').fallBack}`) },
    { review: 'bug', runner: 'claude', result: back },
    { review: 'lens', result: failedRun(4, `Claude failed on lens, exit 1: no. ${route('lens', 'claude', 'claude').fallBack}`) },
    { review: 'security', runner: 'claude', result: security },
  ], filesOf(back, security));
  const out = await run(['review', 'bug', 'lens', 'security', ...base, '--row', 'security=agy:gemini-4-neon-high'], deps);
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
  const bug = ok('bug', 'codex', 2);
  const lens = ok('lens', 'claude', 0);
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'bug', result: bug }, { review: 'lens', result: lens }, { review: 'proving', result: proving }], filesOf(bug, lens, proving));
  const out = await run(['review', 'bug', 'lens', ...base], deps);
  assert.equal(calls.length, 3);
  const p = calls[2];
  assert.deepEqual([p[1], opt(p, '--runner'), opt(p, '--model'), opt(p, '--effort')], ['proving', 'claude', 'opus', 'medium']);
  assert.deepEqual(p.filter((_, i) => p[i - 1] === '--findings'), ['/run/bug.codex.md']);
  assert.match(out, /^report: proving \/run\/proving\.claude\.md$/m);
});

test('a report with no Findings line is taken to hold findings, so the proving agent is not skipped on a guess', async () => {
  const bug = ok('bug', 'codex');
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'bug', result: bug }, { review: 'proving', result: proving }], filesOf(bug, proving));
  await run(['review', 'bug', ...base], deps);
  assert.equal(calls[1][1], 'proving');
});

test('the proving agent a person removed does not start, whatever the reports hold (#218)', async () => {
  const bug = ok('bug', 'codex', 2);
  const { deps, calls } = fakeDeps([{ review: 'bug', result: bug }], filesOf(bug));
  const out = await run(['review', 'bug', ...base, '--without-proving'], deps);
  assert.deepEqual(started(calls), ['bug codex']);
  assert.match(out, /^proving: not run, removed by the person$/m);
});

test('with no finding to reproduce, the proving agent does not start, and the output says which reports found nothing', async () => {
  const bug = ok('bug', 'codex', 0);
  const spec = ok('spec-rules', 'claude', 3);
  const { deps, calls } = fakeDeps([{ review: 'bug', result: bug }, { review: 'spec-rules', result: spec }], filesOf(bug, spec));
  const out = await run(['review', 'bug', 'spec-rules', ...base, '--row', 'spec-rules=claude:opus:high'], deps);
  assert.equal(calls.length, 2);
  assert.match(out, /^proving: not needed, no finding to reproduce in \/run\/bug\.codex\.md$/m);
});

test('the spec and rules reviewer and comment-it go to the proving agent only where they ran on Codex', async () => {
  const spec = ok('spec-rules', 'codex', 1);
  const proving = ok('proving', 'claude');
  const { deps, calls } = fakeDeps([{ review: 'spec-rules', result: spec }, { review: 'proving', result: proving }], filesOf(spec, proving));
  await run(['review', 'spec-rules', ...base], deps);
  assert.equal(calls[1][1], 'proving');
});

test('review refuses what it cannot run before anything starts', async () => {
  const { deps, calls } = fakeDeps([]);
  const refuses = async (argv, pattern) => assert.rejects(() => run(argv, deps), (err) => err instanceof CheckItError && pattern.test(err.message));
  await refuses(['review', ...base], /review needs at least one review to run/);
  await refuses(['review', 'proving', ...base], /proving is not named to review: it runs after the reviews, where a report holds a finding/);
  await refuses(['review', 'pick', ...base], /pick is not named to review: run it with run pick/);
  await refuses(['review', 'nope', ...base], /no review named nope/);
  await refuses(['review', 'bug', '--issue', 'x', '--run-folder', '/r', '--ledger', '/l'], /needs --caller <product>/);
  await refuses(['review', 'bug', ...base, '--row', 'bug=codex'], /--row takes <review>=<runner>:<model>\[:<effort>\], given bug=codex/);
  await refuses(['review', 'bug', ...base, '--row', 'lens=claude:opus'], /--row names lens, which this review does not run/);
  await refuses(['review', 'bug', 'lens', 'bug', ...base], /bug is named twice/);
  assert.equal(calls.length, 0);
});

test('each calling product has a row for every review, and a row on another product\'s runner has its fallback on the caller\'s own', () => {
  const own = { claude: 'claude', codex: 'codex', antigravity: 'agy' };
  for (const [caller, rows] of Object.entries(ROWS)) {
    assert.deepEqual(Object.keys(rows).sort(), ['bug', 'comment-it', 'lens', 'pick', 'proving', 'refactoring', 'security', 'spec-rules'], caller);
    for (const [review, row] of Object.entries(rows)) {
      if (row.runner !== own[caller]) assert.ok(row.fallback?.model, `${caller} ${review}`);
    }
  }
});
