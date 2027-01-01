import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckItError, OutOfUsage, REVIEWS, RunnerFailed, SKILLS, run } from './assemble.mjs';
import { decide } from './model-run-check.mjs';
import { spawnSync } from 'node:child_process';
import { CALLERS, RUNNERS, VERIFIED, agyVerdict, claudeVerdict, codexVerdict, hookCommand, locateAgy, locateClaude, locateCodex, readAgyModels, readClaudeResult, readEvents, readAgyStream, readModels, route, spawnRunner } from './runners.mjs';

const REPO = resolve('/work/repo');
const RUN = resolve('/work/run');
const CHECK_IT = join(SKILLS, 'check-it');
const REPORT = join(RUN, 'check-it.reviewer.md');
const NODE = 'C:/node/node.exe';
const HOOK = join(CHECK_IT, 'scripts', 'codex-hook.mjs');

const event = (e) => `${JSON.stringify(e)}\n`;
const completed = (input, cached, output) => event({ type: 'turn.completed', usage: { input_tokens: input, cached_input_tokens: cached, output_tokens: output } });

const level = (effort) => ({ effort, description: effort });
const CATALOG = JSON.stringify({ models: [
  { slug: 'gpt-6.1-sol', supported_reasoning_levels: ['low', 'medium', 'high', 'xhigh'].map(level) },
  { slug: 'gpt-6-luna', supported_reasoning_levels: ['low', 'medium', 'high'].map(level) },
] });
const isListing = (args) => args.at(-1) === 'models';

const endOf = (input) => /End of this brief: check-it\.[a-z-]+\.[0-9a-f]{16}/.exec(input ?? '')?.[0];
const opening = (review) => `End of this brief: check-it.${review}.0000000000000001\n${review === 'proving' ? '' : 'Unread: none\n'}`;
const quoting = (line, unread) => (text) => (line === undefined || text.trim() === '' ? text : `${line}\n${line.includes('.proving.') || unread === null ? '' : `${unread}\n`}${text}`);
function signed(args, files, stdout, line, unread) {
  const sign = quoting(line, unread);
  const out = args.indexOf('-o');
  if (out >= 0 && typeof files[args[out + 1]] === 'string') files[args[out + 1]] = sign(files[args[out + 1]]);
  return stdout.split('\n').map((l) => {
    let e;
    try {
      e = JSON.parse(l);
    } catch {
      return l;
    }
    if (typeof e?.result?.response === 'string') e.result.response = sign(e.result.response);
    else if (e?.type === 'result' && typeof e.result === 'string') e.result = sign(e.result);
    else return l;
    return JSON.stringify(e);
  }).join('\n');
}

const unsigned = (text) => text.replace(/End of this brief: check-it\.[a-z-]+\.[0-9a-f]{16}\n$/, '');
const printedBrief = (args, deps) => deps.readFile(run(args, deps).trimEnd());
const asRunSends = (text) => text
  .replace(/^(- Your own folder: `.*[\\/][a-z-]+\.)[0-9a-f]{16}`/m, '$1<token>`');

function fakeDeps({ located = { command: 'codex', args: [] }, locatedBy, outcome, listing = () => ({ stdout: CATALOG }), realParts = false, quotes = true, unread = 'Unread: none' } = {}) {
  const files = realParts ? {} : {
    [join(CHECK_IT, 'reviewers/brief.md')]: 'BRIEF repo={{repo}} issue={{issue}}\nchange: {{change}}',
    [join(CHECK_IT, 'reviewers/reviewer.md')]: 'REVIEWER PART',
    [join(CHECK_IT, 'reviewers/refactoring.md')]: 'REFACTORING PART',
    [join(CHECK_IT, 'reviewers/proving.md')]: 'PROVING PART',
    [join(CHECK_IT, 'reviewers/proving-copy.md')]: 'COPY PART tree={{copy_tree}} folder={{copy_folder}}',
    [join(CHECK_IT, 'SKILL.md')]: '# check-it\n\n## Whose is it\n\nWHOSE\n\n## Next\n',
  };
  const dirs = new Set([RUN]);
  const ledger = [];
  const copied = [];
  const listed = [];
  const spawned = [];
  const moved = [];
  const removed = [];
  let clock = 1_000;
  let tokens = 0;
  const deps = {
    cwd: resolve('/work'),
    skills: SKILLS,
    token: () => (++tokens).toString(16).padStart(16, '0'),
    readFile: (p) => {
      if (p in files) return files[p];
      if (realParts && p.startsWith(SKILLS)) return readFileSync(p, 'utf8');
      throw new Error(`ENOENT: ${p}`);
    },
    isDir: (p) => dirs.has(p),
    isFile: (p) => p in files,
    exists: (p) => p in files || dirs.has(p),
    realPath: (p) => p,
    hash: () => null,
    stamp: () => 'as it was',
    listDir: () => [],
    git: (dir, args) => {
      if (args[0] === 'rev-parse') return `${REPO}\n`;
      if (args[0] === 'diff') return 'src/a.js\0';
      if (args[0] === 'ls-files') return args.includes('-z') ? 'src/a.js\0README.md\0' : '';
      throw new Error(`unexpected git ${args.join(' ')}`);
    },
    locate: (runner) => (locatedBy ? locatedBy[runner] : runner === 'codex' || runner === 'agy' ? located : undefined),
    platform: process.platform,
    node: NODE,
    spawn: (command, args, opts) => {
      if (isListing(args)) {
        listed.push({ command, args, opts });
        const l = listing();
        return { status: l.status ?? 0, stdout: l.stdout ?? '', stderr: l.stderr ?? '', ...(l.error && { error: l.error }) };
      }
      spawned.push({ command, args, opts, copyThere: [...dirs].filter((d) => d.startsWith(join(RUN, 'proving'))), hooks: Object.entries(files).filter(([p]) => p.endsWith('hooks.json')) });
      const o = outcome({ args, files, input: opts.input });
      clock += o.ms ?? 0;
      const stdout = quotes ? signed(args, files, o.stdout ?? '', endOf(opts.input), unread) : (o.stdout ?? '');
      return { status: o.error ? null : (o.status ?? 0), stdout, stderr: o.stderr ?? '', ...(o.error && { error: o.error }) };
    },
    now: () => clock,
    writeFile: (p, text) => {
      if (p in files) throw new Error(`EEXIST: ${p}`);
      files[p] = text;
    },
    saveFile: (p, text) => {
      files[p] = text;
    },
    moveFile: (from, to) => {
      moved.push([from, to]);
      files[to] = files[from];
      delete files[from];
    },
    removeFile: (p) => {
      removed.push(p);
      delete files[p];
    },
    makeDir: (p) => dirs.add(p),
    appendFile: (p, text) => ledger.push([p, text]),
    copyEntry: (from, to) => copied.push([from, to]),
    makeFolder: (p) => {
      if (dirs.has(p)) return false;
      dirs.add(p);
      return true;
    },
    removeTree: (p) => {
      for (const d of [...dirs]) if (d === p || d.startsWith(`${p}${sep}`)) dirs.delete(d);
      return 2048;
    },
  };
  return { deps, spawned, listed, moved, removed, files, dirs, ledger, copied };
}

const outFile = (args) => args[args.indexOf('-o') + 1];
const writes = (text, stdout, extra = {}) => ({ args, files }) => {
  if (text !== undefined) files[outFile(args)] = text;
  return { stdout, ...extra };
};

const base = ['--issue', 'owner/repo#7', '--run-folder', RUN, '--ledger', '/work/run.md'];
const runBug = (deps, extra = []) => run(['run', 'reviewer', '--caller', 'claude', '--runner', 'codex', '--model', 'gpt-6.1-sol', ...base, ...extra], deps);
const throwsCheck = (fn, pattern) => assert.throws(fn, (err) => err instanceof CheckItError && pattern.test(err.message));

test('a Codex review is codex exec with read-only files and the network on, no token variables, no sub-agents, under the hook, with the prompt on stdin, in the repository', () => {
  const { deps, spawned, files } = fakeDeps({ outcome: writes('REPORT', completed(100, 40, 7)) });
  runBug(deps);
  assert.equal(spawned.length, 1);
  const { command, args, opts } = spawned[0];
  assert.equal(command, 'codex');
  assert.deepEqual(args, [
    'exec', '-c', 'windows.sandbox="unelevated"',
    '-c', 'default_permissions="check-it-review"', '-c', 'permissions.check-it-review.extends=":read-only"',
    '-c', 'permissions.check-it-review.network.enabled=true',
    '-c', 'shell_environment_policy.inherit="core"', '--disable', 'multi_agent', '--disable', 'apps', '-c', 'approval_policy="never"',
    '-c', `hooks.PreToolUse=[{matcher="^Bash$",hooks=[{type="command",command=${JSON.stringify(`${NODE} ${HOOK}`)},timeout=30}]}]`,
    '--dangerously-bypass-hook-trust',
    '--ephemeral', '--ignore-user-config', '-m', 'gpt-6.1-sol', '-C', REPO, '--json', '-o', `${REPORT}.part`,
  ]);
  assert.equal(opts.cwd, REPO);
  assert.equal(opts.timeout, 30 * 60 * 1000);
  const sent = join(RUN, 'check-it.reviewer.0000000000000001.prompt.md');
  assert.equal(files[sent], opts.input);
  assert.ok(opts.input.endsWith('\nEnd of this brief: check-it.reviewer.0000000000000001\n'));
  assert.equal(unsigned(opts.input), unsigned(printedBrief(['prompt', 'reviewer', ...base], deps)));
});

test('a report that does not quote its brief\'s end line is a review that did not read its brief: no report is saved, and it fails as a run that did not finish (test doubles for codex, agy and claude)', () => {
  const runs = {
    codex: [{ outcome: writes('A FULL-LOOKING REPORT', completed(1, 0, 1)) }, ['--caller', 'claude', '--runner', 'codex', '--model', 'gpt-6.1-sol'], 'Codex'],
    agy: [{ located: AGY, listing: () => ({ stdout: AGY_LISTING }), outcome: answers(result('SUCCESS', 'A FULL-LOOKING REPORT')) }, ['--caller', 'claude', '--runner', 'agy', '--model', 'gemini-4-neon-high', '--unverified'], 'Antigravity'],
    claude: [{ locatedBy: { claude: CLAUDE }, outcome: () => ({ stdout: claudeResult({ result: 'A FULL-LOOKING REPORT' }) }) }, ['--caller', 'codex', '--runner', 'claude', '--model', 'opus', '--effort', 'high', '--unverified'], 'Claude'],
  };
  for (const [runner, [options, args, name]] of Object.entries(runs)) {
    const line = 'End of this brief: check-it.reviewer.0000000000000001';
    const unread = fakeDeps({ ...options, quotes: false });
    assert.throws(() => run(['run', 'reviewer', ...args, ...base], unread.deps), (err) => err instanceof RunnerFailed && err.exitCode === 4
      && err.message.startsWith(`${name}'s report on reviewer does not quote its brief's end line, \`${line}\`, so the review did not read its brief ${join(RUN, 'check-it.reviewer.0000000000000001.prompt.md')} to its end. `), runner);
    assert.equal(unread.files[REPORT], undefined, runner);
    assert.equal(unread.files[`${REPORT}.part`], undefined, runner);
    const guessed = fakeDeps({ ...options, quotes: false, outcome: runner === 'codex' ? writes('End of this brief: check-it.reviewer.ffffffffffffffff\nR', completed(1, 0, 1))
      : runner === 'agy' ? answers(result('SUCCESS', 'End of this brief: check-it.reviewer.ffffffffffffffff\nR')) : () => ({ stdout: claudeResult({ result: 'End of this brief: check-it.reviewer.ffffffffffffffff\nR' }) }) });
    assert.throws(() => run(['run', 'reviewer', ...args, ...base], guessed.deps), (err) => err instanceof RunnerFailed && /does not quote its brief's end line/.test(err.message), runner);
    assert.equal(guessed.files[REPORT], undefined, runner);
    const read = fakeDeps(options);
    assert.match(run(['run', 'reviewer', ...args, ...base], read.deps), /^report: /, runner);
    assert.equal(read.files[REPORT], `${opening('reviewer')}A FULL-LOOKING REPORT`, runner);
  }
});

test('a review that ran goes on the run\'s record with when it began and ended and how many findings it gave, and one that failed does not', () => {
  const MADE = resolve('/work/sheet.made');
  const RECORD = resolve('/work/sheet.record.jsonl');
  const at = (folder) => ['run', 'reviewer', '--caller', 'claude', '--runner', 'codex', '--model', 'gpt-6.1-sol', '--issue', 'owner/repo#7', '--run-folder', folder, '--ledger', '/work/run.md'];
  for (const folder of [MADE, join(MADE, 'wt')]) {
    const f = fakeDeps({ outcome: writes('Findings: 3\nREPORT', completed(1, 0, 1), { ms: 90_000 }) });
    f.dirs.add(folder);
    f.files[RECORD] = '';
    run(at(folder), f.deps);
    assert.deepEqual(f.ledger.filter(([p]) => p === RECORD).map(([, line]) => [line.endsWith('\n'), JSON.parse(line)]), [
      [true, { at: 91_000, kind: 'review', review: 'reviewer', start: 1_000, findings: 3 }],
    ], folder);
  }
  const failing = fakeDeps({ outcome: () => ({ status: 1, stderr: 'broke' }) });
  failing.dirs.add(MADE);
  failing.files[RECORD] = '';
  assert.throws(() => run(at(MADE), failing.deps), RunnerFailed);
  assert.deepEqual(failing.ledger.filter(([p]) => p === RECORD), []);
});

test('lens over the options of an open decision is marked so on the record, since its findings are no change\'s', () => {
  const MADE = resolve('/work/sheet.made');
  const RECORD = resolve('/work/sheet.record.jsonl');
  const CHANGE = resolve('/work/options.md');
  const f = fakeDeps({ realParts: true, outcome: writes('Findings: 3\nREPORT', completed(1, 0, 1)) });
  f.dirs.add(MADE);
  f.files[RECORD] = '';
  f.files[CHANGE] = 'the options';
  run(['run', 'lens', '--caller', 'claude', '--runner', 'codex', '--model', 'gpt-6.1-sol', '--issue', 'owner/repo#7', '--run-folder', MADE, '--ledger', '/work/run.md', '--change', CHANGE], f.deps);
  assert.deepEqual(f.ledger.filter(([p]) => p === RECORD).map(([, line]) => JSON.parse(line).isOfOptions), [true]);
});

test('a run with no record beside its run folder gets none from a review', () => {
  const MADE = resolve('/work/sheet.made');
  const f = fakeDeps({ outcome: writes('Findings: 3\nREPORT', completed(1, 0, 1)) });
  f.dirs.add(MADE);
  run(['run', 'reviewer', '--caller', 'claude', '--runner', 'codex', '--model', 'gpt-6.1-sol', '--issue', 'owner/repo#7', '--run-folder', MADE, '--ledger', '/work/run.md'], f.deps);
  assert.deepEqual(f.ledger, []);
});

test('a report that names something unread, or has no Unread line, is a failed run: exit 4, no report saved, and the kept report named for its findings', () => {
  const kept = join(RUN, 'failed', 'reviewer.0000000000000001', 'report.part');
  for (const [unread, why] of [
    ['Unread: src/big.js, cut twice', /^Codex's report on reviewer says it did not read src\/big\.js, cut twice, so /],
    ['- `Unread: AGENTS.md`', /says it did not read AGENTS\.md, so /],
    [null, /^Codex's report on reviewer has no Unread: line, so /],
    ['Unread:', /has no Unread: line, so /],
  ]) {
    const f = fakeDeps({ unread, outcome: writes('Findings: 0\nTHE REPORT', completed(1, 0, 1)) });
    assert.throws(() => runBug(f.deps), (err) => err instanceof RunnerFailed && err.exitCode === 4 && why.test(err.message)
      && /reviewer falls back to Claude Code/.test(err.message) && err.partial === kept, String(unread));
    assert.equal(f.files[REPORT], undefined, String(unread));
    assert.match(f.files[kept], /THE REPORT/, String(unread));
  }
});

test('an Unread: none line passes with the marks reports put around their opening lines', () => {
  for (const unread of ['Unread: none', '- Unread: none', '- `Unread: none`', '3. Unread: none', '**Unread:** none', 'Unread: None.']) {
    const f = fakeDeps({ unread, outcome: writes('R', completed(1, 0, 1)) });
    assert.match(runBug(f.deps), /^report: /, unread);
  }
});

test('the first Unread line is the report\'s own, so a finding that quotes another does not fail it', () => {
  const f = fakeDeps({ outcome: writes('Findings: 1\nUnread: src/a.js', completed(1, 0, 1)) });
  assert.match(runBug(f.deps), /^report: /);
});

test('a run that fails for another reason names no partial report', () => {
  const f = fakeDeps({ outcome: writes('HALF', completed(1, 0, 1), { status: 1 }) });
  assert.throws(() => runBug(f.deps), (err) => err instanceof RunnerFailed && err.partial === undefined);
});

test('the hook command is node and the script unquoted, and none where either path would need quotes', () => {
  assert.equal(hookCommand('C:\\node\\node.exe', 'D:\\s\\codex-hook.mjs'), 'C:\\node\\node.exe D:\\s\\codex-hook.mjs');
  for (const node of ['C:\\Program Files\\nodejs\\node.exe', 'C:\\a"b\\node.exe', 'C:\\a;b\\node.exe', 'C:\\a$b\\node.exe']) assert.equal(hookCommand(node, 'D:\\s\\h.mjs'), undefined, node);
  assert.equal(hookCommand('C:\\node.exe', 'C:\\Users\\A B\\h.mjs'), undefined);
});

test('a node or skills path that would need quotes falls back before codex starts', () => {
  const { deps, spawned } = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  deps.node = 'C:\\Program Files\\nodejs\\node.exe';
  assert.throws(() => runBug(deps), (err) => err instanceof RunnerFailed && /would need quotes/.test(err.message) && /Claude model/.test(err.message));
  assert.equal(spawned.length, 0);
});

const hookInput = (command, toolName = 'Bash') => JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: { command }, cwd: SKILLS });

test('the Codex hook denies by JSON what the review rules refuse, and says nothing to a read', () => {
  const denied = JSON.parse(codexVerdict(hookInput('codex exec hi'), { platform: 'linux', env: {} }));
  assert.equal(denied.hookSpecificOutput.hookEventName, 'PreToolUse');
  assert.equal(denied.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(denied.hookSpecificOutput.permissionDecisionReason, /^check-it on Codex: a review starts no model run/);
  assert.equal(codexVerdict(hookInput('git status'), { platform: 'linux', env: {} }), '');
  assert.equal(JSON.parse(codexVerdict('not json', { platform: 'linux', env: {} })).hookSpecificOutput.permissionDecision, 'deny');
});

test('on Windows the Codex hook reads the command as PowerShell, which Codex runs it in though it names it Bash', () => {
  const out = join(tmpdir(), 'check-it-copy');
  const command = `Set-Location ${out} -ErrorAction Stop; Remove-Item x.txt`;
  assert.equal(codexVerdict(hookInput(command), { platform: 'win32', env: {} }), '');
  assert.match(codexVerdict(hookInput(command), { platform: 'linux', env: {} }), /"deny"/);
});

test('the Codex hook judges the repository Codex runs in, not one an inherited CLAUDE_PROJECT_DIR names', () => {
  const elsewhere = { CLAUDE_PROJECT_DIR: tmpdir() };
  assert.match(codexVerdict(hookInput('Remove-Item README.md'), { platform: 'win32', env: elsewhere }), /"deny"/);
});

test('the located launcher goes first, so a Windows npm install runs through node', () => {
  const { deps, spawned } = fakeDeps({ located: { command: 'node.exe', args: ['C:/npm/codex.js'] }, outcome: writes('R', completed(1, 0, 1)) });
  runBug(deps);
  assert.equal(spawned[0].command, 'node.exe');
  assert.deepEqual(spawned[0].args.slice(0, 2), ['C:/npm/codex.js', 'exec']);
});

test('the report is moved to the name check-it gives it, and the cost line sums every turn with the wall time', () => {
  const stdout = event({ type: 'thread.started', thread_id: 't' }) + completed(100, 40, 7) + 'not json\n' + completed(36, 5, 3);
  const { deps, files, moved } = fakeDeps({ outcome: writes('THE REPORT', stdout, { ms: 61_400 }) });
  const out = runBug(deps);
  assert.deepEqual(moved, [[`${REPORT}.part`, REPORT]]);
  assert.equal(files[REPORT], `${opening('reviewer')}THE REPORT`);
  assert.equal(out, `report: ${REPORT}\ncost: reviewer on Codex gpt-6.1-sol: 61 s, 136 input tokens (45 cached), 10 output tokens\n`);
});

test('with --sheet the report goes beside the run sheet, as name prints it', () => {
  const { deps, files } = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  const out = runBug(deps, ['--sheet', '/work/sheet.md']);
  assert.ok(files[resolve('/work/sheet.reviewer.md')] === `${opening('reviewer')}R`, out);
  assert.match(out, /^report: .*sheet\.reviewer\.md\n/);
});

test('out of usage is its own failure, exit 3, naming the fallback, and leaves no report', () => {
  for (const message of [
    "You've hit your usage limit. Upgrade to Pro (https://chatgpt.com/explore/pro), or try again at 4:05 PM.",
    'You\u2019ve hit your usage limit.',
    'Quota exceeded. Check your plan and billing details.',
    "Usage limit reached. You've reached your usage limit. Increase your limits to continue using codex.",
    "You're out of credits. Your workspace is out of credits. Add credits to continue using Codex.",
    'You hit your spend cap set in your workspace. Increase your spend cap to continue.',
  ]) {
    const stdout = event({ type: 'error', message }) + event({ type: 'turn.failed', error: { message } });
    const { deps, files } = fakeDeps({ outcome: writes('', stdout, { status: 1 }) });
    assert.throws(() => runBug(deps), (err) => err instanceof OutOfUsage && err.exitCode === 3
      && err.message.includes(message) && /Claude model/.test(err.message), message);
    assert.ok(!(REPORT in files));
    assert.ok(!(`${REPORT}.part` in files));
  }
});

test('another failure is exit 4, carrying what codex said and naming the fallback, not out of usage', () => {
  const stdout = event({ type: 'turn.failed', error: { message: 'stream disconnected before completion' } });
  const { deps } = fakeDeps({ outcome: writes(undefined, stdout, { status: 1, stderr: 'some stderr' }) });
  assert.throws(() => runBug(deps), (err) => err instanceof RunnerFailed && !(err instanceof OutOfUsage) && err.exitCode === 4
    && /stream disconnected before completion/.test(err.message) && /exit 1/.test(err.message) && /Claude model/.test(err.message));
});

test('a run that failed after its runner started keeps its brief and what the runner printed in the run folder\'s failed/, named in the failure', () => {
  const stdout = event({ type: 'turn.failed', error: { message: 'stream disconnected before completion' } });
  const f = fakeDeps({ outcome: writes(undefined, stdout, { status: 1, stderr: 'some stderr' }) });
  const { deps, files, dirs } = f;
  let said = '';
  assert.throws(() => runBug(deps), (err) => {
    said = err.message;
    return err instanceof RunnerFailed;
  });
  const kept = join(RUN, 'failed', 'reviewer.0000000000000001');
  assert.deepEqual(f.ledger.map(([, text]) => text), [`${kept} | check-it run reviewer | failed run's brief and output | run end, the person asked first\n`], 'its line in the ledger, written as it is made (#218)');
  assert.ok(dirs.has(kept));
  assert.match(files[join(kept, 'prompt.md')], /REVIEWER PART/);
  assert.ok(!(join(RUN, 'check-it.reviewer.0000000000000001.prompt.md') in files));
  assert.match(files[join(kept, 'output.txt')], /stream disconnected before completion[\s\S]*some stderr/);
  assert.ok(said.includes(`Its brief and output are kept in ${kept}`), said);
});

test('a Codex report that fails its end-line check is kept beside its brief, not deleted with the .part (#218)', () => {
  const f = fakeDeps({ quotes: false, outcome: writes('THE REVIEW REPORT WITHOUT ITS END LINE', completed(5, 0, 5)) });
  assert.throws(() => runBug(f.deps), (err) => err instanceof RunnerFailed);
  assert.equal(f.files[join(RUN, 'failed', 'reviewer.0000000000000001', 'report.part')], 'THE REVIEW REPORT WITHOUT ITS END LINE');
});

test('a run that never started its runner keeps nothing in failed/', () => {
  const gone = fakeDeps({ located: null, outcome: writes('R', completed(1, 0, 1)) });
  assert.throws(() => runBug(gone.deps), (err) => err instanceof RunnerFailed && !/kept in/.test(err.message));
  assert.ok(![...gone.dirs].some((d) => d.includes(`${sep}failed`)));
});

test('run with neither --runner nor --model takes the calling product\'s row from ROWS', () => {
  const { deps, spawned } = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  const out = run(['run', 'reviewer', '--caller', 'codex', ...base], deps);
  assert.equal(spawned.length, 1);
  assert.ok(spawned[0].args.includes('gpt-6.1-sol'), spawned[0].args.join(' '));
  assert.match(out, /^cost: reviewer on Codex gpt-6\.1-sol high/m);
});

test('a .part an earlier run left is removed before codex starts, so it is never taken as this run\'s report', () => {
  const { deps, files } = fakeDeps({ outcome: writes(undefined, completed(1, 0, 1)) });
  files[`${REPORT}.part`] = 'STALE PREVIOUS REVIEW';
  assert.throws(() => runBug(deps), (err) => err instanceof RunnerFailed && /wrote no report/.test(err.message));
  assert.ok(!(REPORT in files));
  assert.ok(!(`${REPORT}.part` in files));
});

test('a run past the time limit, or one that cannot start, falls back and leaves no .part', () => {
  const late = fakeDeps({ outcome: writes('HALF', '', { error: Object.assign(new Error('spawnSync codex ETIMEDOUT'), { code: 'ETIMEDOUT' }) }) });
  assert.throws(() => runBug(late.deps), (err) => err instanceof RunnerFailed && /did not finish reviewer in 30 min/.test(err.message));
  assert.ok(!(`${REPORT}.part` in late.files) && !(REPORT in late.files));
  const unstarted = fakeDeps({ outcome: writes('HALF', '', { error: Object.assign(new Error('spawn EACCES'), { code: 'EACCES' }) }) });
  assert.throws(() => runBug(unstarted.deps), (err) => err instanceof RunnerFailed && /could not be started/.test(err.message));
  assert.ok(!(`${REPORT}.part` in unstarted.files));
});

test('out of usage said only on stderr is still out of usage', () => {
  const { deps } = fakeDeps({ outcome: writes(undefined, '', { status: 1, stderr: "ERROR: You've hit your usage limit." }) });
  assert.throws(() => runBug(deps), (err) => err instanceof OutOfUsage);
});

test('a run that exits 0 with an empty report, or no completed turn, is not a review', () => {
  const empty = fakeDeps({ outcome: writes('  \n', completed(1, 0, 1)) });
  assert.throws(() => runBug(empty.deps), (err) => err instanceof RunnerFailed && /wrote no report/.test(err.message));
  assert.ok(!(REPORT in empty.files));
  const missing = fakeDeps({ outcome: writes(undefined, completed(1, 0, 1)) });
  assert.throws(() => runBug(missing.deps), (err) => err instanceof RunnerFailed && /wrote no report/.test(err.message));
  const noTurn = fakeDeps({ outcome: writes('R', event({ type: 'thread.started' })) });
  assert.throws(() => runBug(noTurn.deps), (err) => err instanceof RunnerFailed && /no turn\.completed/.test(err.message));
});

test('the proving agent does not run on another runner', () => {
  const { deps, spawned } = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  for (const review of ['proving']) {
    throwsCheck(() => run(['run', review, '--caller', 'claude', '--runner', 'codex', '--model', 'm', ...base], deps), /runs only on Claude/);
  }
  assert.equal(spawned.length, 0);
});

test('the runner and the model are required, and an unknown runner or a missing codex stops before anything runs', () => {
  const { deps, spawned } = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  throwsCheck(() => run(['run', 'reviewer', '--caller', 'claude', '--model', 'm', ...base], deps), /needs --runner/);
  throwsCheck(() => run(['run', 'reviewer', '--caller', 'claude', '--runner', 'codex', ...base], deps), /needs --model/);
  throwsCheck(() => run(['run', 'reviewer', '--caller', 'claude', '--runner', 'gemini', '--model', 'm', ...base], deps), /no runner named gemini; one of codex, agy, claude/);
  const gone = fakeDeps({ located: null, outcome: writes('R', completed(1, 0, 1)) });
  assert.throws(() => runBug(gone.deps), (err) => err instanceof RunnerFailed && /codex is not on PATH/.test(err.message));
  assert.equal(spawned.length + gone.spawned.length, 0);
});

test('readEvents sums usage across turns and keeps every error message, skipping lines that are not JSON', () => {
  const r = readEvents(completed(2, 1, 3) + '{bad\n' + event({ type: 'error', message: 'a' }) + event({ type: 'turn.failed', error: { message: 'b' } }) + completed(4, 0, 5));
  assert.deepEqual(r, { usage: { input: 6, cached: 1, output: 8 }, errors: ['a', 'b'] });
  assert.deepEqual(readEvents(''), { usage: undefined, errors: [] });
});

test('codex is located as the shell would find it, and an npm install on Windows runs its codex.js through node', () => {
  const dirs = ['C:/a', 'C:/npm'];
  const has = (...files) => (p) => files.includes(p.replaceAll('\\', '/'));
  assert.deepEqual(locateCodex({ platform: 'linux', pathDirs: dirs, isFile: has(), execPath: 'node' }), { command: 'codex', args: [] });
  assert.deepEqual(
    locateCodex({ platform: 'win32', pathDirs: dirs, isFile: has('C:/npm/codex.cmd', 'C:/npm/node_modules/@openai/codex/bin/codex.js'), execPath: 'N' }),
    { command: 'N', args: [join('C:/npm', 'node_modules', '@openai', 'codex', 'bin', 'codex.js')] },
  );
  assert.deepEqual(
    locateCodex({ platform: 'win32', pathDirs: dirs, isFile: has('C:/a/codex.exe', 'C:/npm/codex.cmd', 'C:/npm/node_modules/@openai/codex/bin/codex.js'), execPath: 'N' }),
    { command: join('C:/a', 'codex.exe'), args: [] },
  );
  assert.equal(locateCodex({ platform: 'win32', pathDirs: dirs, isFile: has('C:/npm/codex.cmd'), execPath: 'N' }), undefined);
});

test('a runner entry carries how it is found, started and read, so another CLI is one more entry', () => {
  assert.deepEqual(Object.keys(RUNNERS), ['codex', 'agy', 'claude']);
  assert.equal(RUNNERS.codex.locate, locateCodex);
  assert.equal(RUNNERS.codex.read, readEvents);
  assert.equal(typeof RUNNERS.codex.args, 'function');
  assert.equal(typeof RUNNERS.codex.outOfUsage, 'function');
  assert.equal(RUNNERS.codex.hook({ node: 'C:\\n\\node.exe', skills: 'D:\\s' }), `C:\\n\\node.exe ${join('D:\\s', 'check-it', 'scripts', 'codex-hook.mjs')}`);
});

test('a timed-out run leaves no process behind on Windows, where codex.js starts codex.exe as a child', { skip: process.platform !== 'win32' && 'codex.js execs codex.exe in place elsewhere' }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'check-it-spawn-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  const pidFile = join(dir, 'grandchild.pid');
  const parent = join(dir, 'parent.cjs');
  writeFileSync(parent, `const { spawn } = require('node:child_process');
const c = spawn('ping.exe', ['-n', '600', '127.0.0.1'], { stdio: 'ignore', windowsHide: true });
require('node:fs').writeFileSync(${JSON.stringify(pidFile)}, String(c.pid));
setTimeout(() => {}, 600000);`);
  const r = spawnRunner(process.execPath, [parent], { cwd: dir, input: '', timeout: 3000 });
  assert.equal(r.error?.code, 'ETIMEDOUT');
  const pid = Number(readFileSync(pidFile, 'utf8'));
  let alive = true;
  try {
    process.kill(pid, 0);
  } catch {
    alive = false;
  }
  if (alive) process.kill(pid);
  assert.equal(alive, false, `grandchild ${pid} outlived the timeout`);
});

const FINDINGS = resolve('/work/run.reviewer.md');
const COPY = join(RUN, 'proving');
const NEEDS = { proving: ['--findings', FINDINGS] };
const fromCodex = (deps, review, extra = []) => run(['run', review, '--caller', 'codex', '--runner', 'codex', '--model', 'gpt-6.1-sol', '--effort', 'high', ...base, ...(NEEDS[review] ?? []), ...extra], deps);
const withInputs = (f) => {
  f.files[FINDINGS] = 'BUG FINDING ONE';
  return f;
};
const CLAUDE_WORDS = /Agent|Skill|Claude|opus|sonnet|haiku|fable|~\/\.claude/i;

test('from Codex, every review and the proving agent, runs as codex exec through the script, from the real briefs (test double for codex)', () => {
  for (const review of Object.keys(REVIEWS)) {
    const f = withInputs(fakeDeps({ realParts: true, outcome: writes(`REPORT OF ${review}`, completed(10, 0, 2)) }));
    const out = fromCodex(f.deps, review);
    assert.equal(f.spawned.length, 1, review);
    const { args, opts } = f.spawned[0];
    assert.equal(args[0], 'exec', review);
    assert.deepEqual(args.slice(args.indexOf('-m'), args.indexOf('-m') + 4), ['-m', 'gpt-6.1-sol', '-c', 'model_reasoning_effort="high"'], review);
    assert.ok(args.includes('permissions.check-it-review.extends=":read-only"'), review);
    assert.ok(args.includes('--dangerously-bypass-hook-trust'), review);
    assert.ok(opts.input.startsWith('# How you work'), review);
    const report = join(RUN, `check-it.${review}.md`);
    assert.equal(f.files[report], `${opening(review)}REPORT OF ${review}`, review);
    assert.equal(out, `report: ${report}\ncost: ${review} on Codex gpt-6.1-sol high: 0 s, 10 input tokens (0 cached), 2 output tokens\n`, review);
  }
});

test('from Codex, a failed run is reported as not run, never as passed, with no other product named to fall back to (test double for codex)', () => {
  const said = (message) => event({ type: 'turn.failed', error: { message } });
  const cases = [
    ['out of usage', {}, writes(undefined, said("You've hit your usage limit."), { status: 1 }), OutOfUsage, 3, /Codex is out of usage/],
    ['another failure', {}, writes(undefined, said('stream disconnected before completion'), { status: 1 }), RunnerFailed, 4, /failed on reviewer, exit 1: stream disconnected/],
    ['no codex on PATH', { located: null }, writes('R', completed(1, 0, 1)), RunnerFailed, 4, /codex is not on PATH/],
    ['a listing codex cannot give', { listing: () => ({ status: 1, stderr: 'not logged in' }) }, writes('R', completed(1, 0, 1)), RunnerFailed, 4, /could not list its models with debug models \(exit 1: not logged in\)/],
    ['a listing that is not a catalog', { listing: () => ({ stdout: 'hello' }) }, writes('R', completed(1, 0, 1)), RunnerFailed, 4, /is not a model catalog/],
    ['no report', {}, writes(undefined, completed(1, 0, 1)), RunnerFailed, 4, /wrote no report/],
    ['an empty report', {}, writes(' \n', completed(1, 0, 1)), RunnerFailed, 4, /wrote no report/],
    ['no completed turn, so no cost', {}, writes('R', event({ type: 'thread.started' })), RunnerFailed, 4, /no turn\.completed/],
    ['the time limit', {}, writes('HALF', '', { error: Object.assign(new Error('spawnSync codex ETIMEDOUT'), { code: 'ETIMEDOUT' }) }), RunnerFailed, 4, /did not finish reviewer in 30 min/],
  ];
  for (const [name, options, outcome, kind, exitCode, pattern] of cases) {
    const f = fakeDeps({ ...options, outcome });
    assert.throws(() => fromCodex(f.deps, 'reviewer'), (err) => err instanceof kind && err.exitCode === exitCode && pattern.test(err.message)
      && err.message.endsWith('Codex has no other product to fall back to, so reviewer did not run')
      && !CLAUDE_WORDS.test(err.message), name);
    assert.ok(!(join(RUN, 'check-it.reviewer.md') in f.files), name);
    assert.ok(!(join(RUN, 'check-it.reviewer.md.part') in f.files), name);
  }
});

test('a model or an effort Codex does not list falls back from Claude Code, before codex starts (test double for codex)', () => {
  for (const [review, model, effort, says] of [
    ['reviewer', 'gpt-9-sol', [], 'Codex lists no model named gpt-9-sol, so reviewer did not run on Codex; it lists gpt-6.1-sol, gpt-6-luna. '],
    ['refactoring', 'gpt-6-luna', ['--effort', 'xhigh'], "Codex's gpt-6-luna takes no effort xhigh, so refactoring did not run on Codex; it takes low, medium, high. "],
  ]) {
    const f = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
    assert.throws(() => run(['run', review, '--caller', 'claude', '--runner', 'codex', '--model', model, ...effort, ...base], f.deps), (err) => err instanceof RunnerFailed && err.exitCode === 4
      && err.message === `${says}${review} falls back to Claude Code, with --runner claude on its Claude model in check-it's table`, review);
    assert.equal(f.spawned.length, 0, review);
  }
});

test('a model or an effort Codex does not list is refused from Codex itself, and none is put in its place (test double for codex)', () => {
  const unknown = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  assert.throws(() => run(['run', 'reviewer', '--caller', 'codex', '--runner', 'codex', '--model', 'gpt-9-sol', ...base], unknown.deps), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed)
    && err.message === 'Codex lists no model named gpt-9-sol, so reviewer was not started, and no other is put in its place; it lists gpt-6.1-sol, gpt-6-luna');
  assert.equal(unknown.listed.length, 1);
  assert.equal(unknown.spawned.length, 0);
  const effort = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  assert.throws(() => run(['run', 'refactoring', '--caller', 'codex', '--runner', 'codex', '--model', 'gpt-6-luna', '--effort', 'xhigh', ...base], effort.deps), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed)
    && err.message === "Codex's gpt-6-luna takes no effort xhigh, so refactoring was not started, and no other is put in its place; it takes low, medium, high");
  assert.equal(effort.spawned.length, 0);
});

test('the proving agent on Codex reproduces in a copy the script makes, the one folder its sandbox may write, and the copy goes with its ledger lines whether the run passed or failed (test double for codex)', () => {
  const ledgerFile = resolve('/work/run.md');
  for (const [name, outcome, passes] of [['passed', writes('PROVEN', completed(1, 0, 1)), true], ['failed', writes(undefined, '', { status: 2 }), false]]) {
    const f = withInputs(fakeDeps({ outcome }));
    if (passes) fromCodex(f.deps, 'proving');
    else assert.throws(() => fromCodex(f.deps, 'proving'), (err) => err instanceof RunnerFailed && /proving did not run$/.test(err.message), name);
    const { args, opts, copyThere } = f.spawned[0];
    assert.ok(args.includes(`permissions.check-it-review.filesystem={${JSON.stringify(COPY)}="write"}`), name);
    assert.equal(args.filter((a) => a.includes('="write"')).length, 1, name);
    assert.equal(args[args.indexOf('-C') + 1], REPO, name);
    assert.deepEqual(copyThere.sort(), [COPY, join(COPY, 'tree')], name);
    assert.deepEqual(f.copied, [[join(REPO, 'src/a.js'), join(COPY, 'tree', 'src/a.js')], [join(REPO, 'README.md'), join(COPY, 'tree', 'README.md')]], name);
    assert.ok(opts.input.includes(`COPY PART tree=${join(COPY, 'tree')} folder=${COPY}`), name);
    assert.ok(opts.input.indexOf('PROVING PART') < opts.input.indexOf('COPY PART') && opts.input.indexOf('COPY PART') < opts.input.indexOf('WHOSE'), name);
    assert.ok(![...f.dirs].some((d) => d.startsWith(COPY)), name);
    const kept = passes ? [] : [`${join(RUN, 'failed', 'proving.0000000000000001')} | check-it run proving | failed run's brief and output | run end, the person asked first\n`];
    assert.deepEqual(f.ledger.map(([p, text]) => (assert.equal(p, ledgerFile), text)).sort(), [`${COPY} | check-it run proving | copy | step end\n`, `${COPY} | deleted, 2.0K\n`, ...kept].sort(), name);
  }
});

test('a proving folder an earlier run left is not taken over or deleted: the run stops before anything starts (test double for codex)', () => {
  const f = withInputs(fakeDeps({ outcome: writes('R', completed(1, 0, 1)) }));
  f.dirs.add(COPY);
  assert.throws(() => fromCodex(f.deps, 'proving'), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed) && /proving is already there/.test(err.message));
  assert.equal(f.spawned.length, 0);
  assert.ok(f.dirs.has(COPY));
  assert.deepEqual(f.ledger, []);
});

test('no review but the proving agent gets a folder to write, and the proving prompt Claude is handed has no copy in it (test double for codex)', () => {
  const f = withInputs(fakeDeps({ outcome: writes('R', completed(1, 0, 1)) }));
  fromCodex(f.deps, 'reviewer');
  assert.ok(!f.spawned[0].args.some((a) => a.includes('="write"')));
  assert.deepEqual(f.copied, []);
  assert.ok(!run(['prompt', 'proving', ...base, '--findings', FINDINGS], f.deps).includes('COPY PART'));
});

test('the calling product is required, Claude Code runs its own reviews through the script, and a pairing no real run has verified is refused before anything starts', () => {
  const { deps, spawned, listed } = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  throwsCheck(() => run(['run', 'reviewer', '--runner', 'codex', '--model', 'gpt-6.1-sol', ...base], deps), /needs --caller <product>, the product running check-it, one of claude, codex, antigravity/);
  throwsCheck(() => run(['run', 'reviewer', '--caller', 'gemini', '--runner', 'codex', '--model', 'gpt-6.1-sol', ...base], deps), /no calling product named gemini; one of claude, codex, antigravity/);
  for (const [caller, runner, model, onOwn] of [
    ['claude', 'agy', 'gemini-4-neon-high', 'with --runner claude on its Claude model'],
    ['codex', 'claude', 'opus', 'with --runner codex on its Codex model'],
    ['codex', 'agy', 'gemini-4-neon-high', 'with --runner codex on its Codex model'],
    ['antigravity', 'claude', 'opus', 'with --runner agy on its Antigravity model'],
    ['antigravity', 'codex', 'gpt-6.1-sol', 'with --runner agy on its Antigravity model'],
  ]) {
    const from = CALLERS[caller].name;
    const on = RUNNERS[runner].name;
    throwsCheck(() => run(['run', 'reviewer', '--caller', caller, '--runner', runner, '--model', model, ...base], deps), new RegExp(`^from ${from}, reviewer on ${on} is a pairing no real run has verified, so it is unsupported and was not started\\. reviewer falls back to ${from}, ${onOwn} in check-it's table; only a verification run passes --unverified$`));
  }
  assert.equal(spawned.length + listed.length, 0);
  assert.deepEqual(VERIFIED, { claude: ['codex'] });
  assert.equal(route('reviewer', 'claude', 'codex').refused, undefined);
  assert.equal(route('proving', 'codex', 'codex').refused, undefined);
  assert.match(route('proving', 'claude', 'codex').refused, /runs only on Claude Code itself/);
  assert.match(route('proving', 'claude', 'codex', { unverified: true }).refused, /runs only on Claude Code itself/);
  assert.match(route('reviewer', 'claude', 'codex').fallBack, /^reviewer falls back to Claude Code, with --runner claude on its Claude model in check-it's table$/);
  assert.equal(route('reviewer', 'claude', 'claude').refused, undefined);
  assert.equal(route('proving', 'claude', 'claude').runner, RUNNERS.claude);
  assert.equal(route('reviewer', 'claude', 'claude').fallBack, 'Claude Code has no other product to fall back to, so reviewer did not run');
  assert.equal(route('reviewer', 'codex', 'codex').fallBack, 'Codex has no other product to fall back to, so reviewer did not run');
  assert.equal(route('proving', 'antigravity', 'agy').refused, undefined);
  assert.equal(route('reviewer', 'antigravity', 'agy').fallBack, 'Antigravity has no other product to fall back to, so reviewer did not run');
  assert.equal(route('reviewer', 'codex', 'claude', { unverified: true }).fallBack, "reviewer falls back to Codex, with --runner codex on its Codex model in check-it's table");
  assert.equal(route('reviewer', 'antigravity', 'codex', { unverified: true }).fallBack, "reviewer falls back to Antigravity, with --runner agy on its Antigravity model in check-it's table");
  assert.deepEqual(Object.keys(CALLERS), ['claude', 'codex', 'antigravity']);
});

test('readModels reads each slug with its efforts, and anything that is not a catalog as none', () => {
  assert.deepEqual(readModels(CATALOG), new Map([['gpt-6.1-sol', ['low', 'medium', 'high', 'xhigh']], ['gpt-6-luna', ['low', 'medium', 'high']]]));
  assert.deepEqual(readModels(JSON.stringify({ models: [{ slug: 'a', supported_reasoning_levels: ['low'] }, { name: 'no slug' }, { slug: 'b' }] })), new Map([['a', ['low']], ['b', []]]));
  for (const text of ['', 'not json', 'null', '{"models":{}}', '[]']) assert.equal(readModels(text), undefined, text);
});

test('in a cluster a review saves its report under the child\'s name, as name puts it with --child (#218, test double for codex)', () => {
  const f = withInputs(fakeDeps({ outcome: writes('R', completed(1, 0, 1)) }));
  assert.match(fromCodex(f.deps, 'reviewer', ['--sheet', '/work/sheet.md', '--child', '#12']), new RegExp(`^report: ${resolve('/work/sheet').replace(/[\\\\.]/g, '\\$&')}\\.12\\.reviewer\\.md$`, 'm'));
});

test('a proving folder another run makes between the look and the make is not shared: making it is the check, and the run stops (test double for codex)', () => {
  const f = withInputs(fakeDeps({ outcome: writes('R', completed(1, 0, 1)) }));
  f.deps.exists = () => false;
  const make = f.deps.makeFolder;
  f.deps.makeFolder = (p) => {
    if (p === COPY) f.dirs.add(COPY);
    return make(p);
  };
  assert.throws(() => fromCodex(f.deps, 'proving'), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed) && /proving is already there, made by another proving run/.test(err.message));
  assert.equal(f.spawned.length, 0);
  assert.ok(f.dirs.has(COPY));
  assert.deepEqual(f.ledger, []);
});

test('a copy the script cannot delete is named in what it prints, its ledger line left open, and the review\'s outcome kept (test double for codex)', () => {
  const ledgerFile = resolve('/work/run.md');
  const stuck = () => {
    throw new Error('EACCES: permission denied');
  };
  const ok = withInputs(fakeDeps({ outcome: writes('PROVEN', completed(1, 0, 1)) }));
  ok.deps.removeTree = stuck;
  const out = fromCodex(ok.deps, 'proving');
  assert.match(out, /^report: .*check-it\.proving\.md\ncost: .*\nleft: Its copy .*proving could not be deleted \(EACCES: permission denied\), so delete it as its line in the ledger says\.\n$/);
  assert.equal(ok.files[join(RUN, 'check-it.proving.md')], 'End of this brief: check-it.proving.0000000000000001\nPROVEN');
  assert.deepEqual(ok.ledger, [[ledgerFile, `${COPY} | check-it run proving | copy | step end\n`]]);
  const bad = withInputs(fakeDeps({ outcome: writes(undefined, '', { status: 2 }) }));
  bad.deps.removeTree = stuck;
  assert.throws(() => fromCodex(bad.deps, 'proving'), (err) => err instanceof RunnerFailed && err.exitCode === 4
    && /did not run\. Its copy .*proving could not be deleted \(EACCES: permission denied\)/.test(err.message));
});

const AGY_LISTING = [
  'gemini-4-neon-high             Gemini 4 Neon (High)',
  'gemini-4-neon-medium           Gemini 4 Neon (Medium)',
  'gemini-4-hydrogen-medium       Gemini 4 Hydrogen (Medium)',
  '...',
  '',
].join('\n');
const AGY = { command: '/bin/agy', args: [] };
const AGY_HOOK = join(CHECK_IT, 'scripts', 'agy-hook.mjs');
const usage = { input_tokens: 100, output_tokens: 7, thinking_tokens: 3, cache_read_tokens: 40, total_tokens: 107 };
const init = event({ event: 'init', conversation_id: 'c', init: { cwd: '/x', tools: ['run_command'], permission_mode: 'request-review' } });
const result = (status, response, extra = {}) => event({ event: 'result', result: { conversation_id: 'c', status, response, duration_seconds: 1, num_turns: 1, usage, ...extra } });
const answers = (stdout, extra = {}) => () => ({ stdout, ...extra });
const agyDeps = (options = {}) => fakeDeps({ located: AGY, listing: () => ({ stdout: AGY_LISTING }), ...options });
const fromAgy = (deps, review, extra = []) => run(['run', review, '--caller', 'antigravity', '--runner', 'agy', '--model', 'gemini-4-neon-high', ...base, ...(NEEDS[review] ?? []), ...extra], deps);
const hookFolder = (review) => join(RUN, `check-it.${review}.agy`);
const hooksFile = (folder, writable = []) => JSON.stringify({
  'check-it-review': { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: [NODE, AGY_HOOK, REPO, folder, RUN, resolve('/work/run.md'), ...writable].join(' '), timeout: 30 }] }] },
}, null, 2) + '\n';
const NOT_RUN = (review) => `Antigravity has no other product to fall back to, so ${review} did not run`;

test('from Antigravity, every review and the proving agent, runs as agy in plan mode through the script, under a deny hook written for the run, with the prompt on stdin (test double for agy)', () => {
  const ledgerFile = resolve('/work/run.md');
  for (const review of Object.keys(REVIEWS)) {
    const f = withInputs(agyDeps({ realParts: true, outcome: answers(init + result('SUCCESS', `REPORT OF ${review}`)) }));
    const out = fromAgy(f.deps, review);
    assert.deepEqual(f.listed.map((l) => l.args), [['models']], review);
    assert.equal(f.spawned.length, 1, review);
    const { command, args, opts, hooks } = f.spawned[0];
    const folder = hookFolder(review);
    const writable = review === 'proving' ? [COPY] : [];
    assert.equal(command, '/bin/agy', review);
    assert.deepEqual(args, ['--mode', 'plan', '--input-format', 'stream-json', '--output-format', 'stream-json', '--model', 'gemini-4-neon-high', '--add-dir', REPO, ...writable.flatMap((w) => ['--add-dir', w])], review);
    assert.equal(opts.cwd, folder, review);
    assert.equal(opts.timeout, 30 * 60 * 1000, review);
    const [line, rest, ...more] = opts.input.split('\n');
    assert.deepEqual([rest, more], ['', []], review);
    const sent = JSON.parse(line);
    assert.deepEqual(Object.keys(sent), ['event', 'message'], review);
    assert.equal(sent.event, 'user', review);
    assert.ok(sent.message.content.startsWith('# How you work'), review);
    assert.equal(sent.message.content, f.files[join(RUN, `check-it.${review}.0000000000000001.prompt.md`)], review);
    if (review !== 'proving') assert.equal(asRunSends(unsigned(sent.message.content)), asRunSends(unsigned(printedBrief(['prompt', review, ...base, ...(NEEDS[review] ?? [])], f.deps))), review);
    assert.deepEqual(hooks, [[join(folder, '.agents', 'hooks.json'), hooksFile(folder, writable)]], review);
    const report = join(RUN, `check-it.${review}.md`);
    assert.equal(f.files[report], `${opening(review)}REPORT OF ${review}`, review);
    assert.equal(out, `report: ${report}\ncost: ${review} on Antigravity gemini-4-neon-high: 0 s, 100 input tokens (40 cached), 7 output tokens\n`, review);
    assert.ok(![...f.dirs].some((d) => d.startsWith(folder) || d.startsWith(COPY)), review);
    const lines = f.ledger.map(([p, text]) => (assert.equal(p, ledgerFile), text));
    assert.ok(lines.includes(`${folder} | check-it run ${review} | hook folder | step end\n`) && lines.includes(`${folder} | deleted, 2.0K\n`), review);
    assert.equal(lines.length, review === 'proving' ? 4 : 2, review);
  }
});

test('from Antigravity, a failed run is reported as not run, never as passed, with no other product named to fall back to, and its hook folder goes (test double for agy)', () => {
  const late = Object.assign(new Error('spawnSync /bin/agy ETIMEDOUT'), { code: 'ETIMEDOUT' });
  const unstarted = Object.assign(new Error('spawn /bin/agy EACCES'), { code: 'EACCES' });
  const cases = [
    ['no agy on PATH', { located: null }, answers(result('SUCCESS', 'R')), RunnerFailed, 4, /agy is not on PATH/],
    ['a listing agy cannot give', { listing: () => ({ status: 1, stderr: 'authentication required' }) }, answers(result('SUCCESS', 'R')), RunnerFailed, 4, /could not list its models with models \(exit 1: authentication required\)/],
    ['a listing that is not one', { listing: () => ({ stdout: 'Welcome to Antigravity\n' }) }, answers(result('SUCCESS', 'R')), RunnerFailed, 4, /is not a model catalog/],
    ['a startup that fails', {}, answers('', { error: unstarted }), RunnerFailed, 4, /could not be started as \/bin\/agy: spawn \/bin\/agy EACCES/],
    ['an error result', {}, answers(init + result('ERROR', '', { error: 'invalid model selection' }), { status: 1 }), RunnerFailed, 4, /failed on reviewer, exit 1: status ERROR: invalid model selection/],
    ['a run left waiting on input', {}, answers(init + result('WAITING', 'Here is my implementation plan')), RunnerFailed, 4, /exited 0 on reviewer but gave no report \(status WAITING\)/],
    ['an empty report', {}, answers(init + result('SUCCESS', ' \n')), RunnerFailed, 4, /exited 0 on reviewer but gave no report/],
    ['no result event', {}, answers(init), RunnerFailed, 4, /exited 0 on reviewer but gave no report/],
    ['a result with no usage, so no cost', {}, answers(result('SUCCESS', 'R', { usage: undefined })), RunnerFailed, 4, /printed no result event with its usage on reviewer/],
    ['a result whose usage carries no token counts, so no cost', {}, answers(result('SUCCESS', 'R', { usage: {} })), RunnerFailed, 4, /printed no result event with its usage on reviewer/],
    ['the time limit', {}, answers('', { error: late }), RunnerFailed, 4, /did not finish reviewer in 30 min/],
  ];
  for (const [name, options, outcome, kind, exitCode, pattern] of cases) {
    const f = agyDeps({ ...options, outcome });
    assert.throws(() => fromAgy(f.deps, 'reviewer'), (err) => err instanceof kind && err.exitCode === exitCode && pattern.test(err.message)
      && err.message.endsWith(NOT_RUN('reviewer')) && !CLAUDE_WORDS.test(err.message), name);
    assert.ok(!(join(RUN, 'check-it.reviewer.md') in f.files), name);
    assert.ok(!(join(RUN, 'check-it.reviewer.md.part') in f.files), name);
    assert.ok(![...f.dirs].some((d) => d.startsWith(hookFolder('reviewer'))), name);
  }
});

test('a model the agy listing does not name, or any effort, is refused before agy starts, and none is put in its place (test double for agy)', () => {
  const unknown = agyDeps({ outcome: answers(result('SUCCESS', 'R')) });
  assert.throws(() => run(['run', 'reviewer', '--caller', 'antigravity', '--runner', 'agy', '--model', 'gemini-9-neon-high', ...base], unknown.deps), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed)
    && err.message === 'Antigravity lists no model named gemini-9-neon-high, so reviewer was not started, and no other is put in its place; it lists gemini-4-neon-high, gemini-4-neon-medium, gemini-4-hydrogen-medium');
  const effort = agyDeps({ outcome: answers(result('SUCCESS', 'R')) });
  assert.throws(() => run(['run', 'reviewer', '--caller', 'antigravity', '--runner', 'agy', '--model', 'gemini-4-neon-high', '--effort', 'high', ...base], effort.deps), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed)
    && err.message === "Antigravity's gemini-4-neon-high takes no effort high, so reviewer was not started, and no other is put in its place; it takes none");
  for (const f of [unknown, effort]) {
    assert.equal(f.spawned.length, 0);
    assert.deepEqual(f.ledger, []);
    assert.ok(![...f.dirs].some((d) => d.startsWith(hookFolder('reviewer'))));
  }
});

test('a hook folder already there is not taken over, and a path that would need quotes stops the run, both before agy starts (test double for agy)', () => {
  const there = agyDeps({ outcome: answers(result('SUCCESS', 'R')) });
  there.dirs.add(hookFolder('reviewer'));
  assert.throws(() => fromAgy(there.deps, 'reviewer'), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed) && /check-it\.reviewer\.agy is already there/.test(err.message));
  assert.deepEqual(there.ledger, []);
  const quoted = agyDeps({ outcome: answers(result('SUCCESS', 'R')) });
  quoted.deps.node = '/Applications/My Node/node';
  assert.throws(() => fromAgy(quoted.deps, 'reviewer'), (err) => err instanceof RunnerFailed && /would need quotes/.test(err.message) && err.message.endsWith(NOT_RUN('reviewer')));
  for (const f of [there, quoted]) assert.equal(f.spawned.length, 0);
});

test('a proving folder already there stops the run, and the hook folder made before it goes with both its ledger lines (test double for agy)', () => {
  const ledgerFile = resolve('/work/run.md');
  const folder = hookFolder('proving');
  const f = withInputs(agyDeps({ outcome: answers(result('SUCCESS', 'R')) }));
  f.dirs.add(COPY);
  assert.throws(() => fromAgy(f.deps, 'proving'), (err) => err instanceof CheckItError && !(err instanceof RunnerFailed) && /proving is already there/.test(err.message));
  assert.equal(f.spawned.length, 0);
  assert.ok(f.dirs.has(COPY));
  assert.ok(![...f.dirs].some((d) => d.startsWith(folder)));
  assert.deepEqual(f.ledger, [[ledgerFile, `${folder} | check-it run proving | hook folder | step end\n`], [ledgerFile, `${folder} | deleted, 2.0K\n`]]);
  const stuck = withInputs(agyDeps({ outcome: answers(result('SUCCESS', 'R')) }));
  stuck.dirs.add(COPY);
  stuck.deps.removeTree = () => {
    throw new Error('EACCES: permission denied');
  };
  assert.throws(() => fromAgy(stuck.deps, 'proving'), (err) => err instanceof CheckItError && /proving is already there/.test(err.message)
    && /Its hook folder .*check-it\.proving\.agy could not be deleted \(EACCES: permission denied\), so delete it as its line in the ledger says\./.test(err.message));
  assert.deepEqual(stuck.ledger, [[ledgerFile, `${folder} | check-it run proving | hook folder | step end\n`]]);
});

test('a path that would need quotes in the hook command is refused as measured on Codex, and as not yet measured on Antigravity (test double for codex and agy)', () => {
  const codex = fakeDeps({ outcome: writes('R', completed(1, 0, 1)) });
  codex.deps.node = '/Applications/My Node/node';
  assert.throws(() => runBug(codex.deps), (err) => err instanceof RunnerFailed && /Codex runs its hook command through a shell that a quoted path breaks/.test(err.message));
  const agy = agyDeps({ outcome: answers(result('SUCCESS', 'R')) });
  agy.deps.node = '/Applications/My Node/node';
  assert.throws(() => fromAgy(agy.deps, 'reviewer'), (err) => err instanceof RunnerFailed && !/a shell that a quoted path breaks/.test(err.message)
    && /whether Antigravity runs a hook command with a quoted path in it is not measured/.test(err.message));
});

function hookPlace(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'check-it-agy-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const repo = join(root, 'repo');
  mkdirSync(join(repo, '.git'), { recursive: true });
  writeFileSync(join(repo, 'a.txt'), 'a');
  const folder = join(root, 'run', 'check-it.reviewer.agy');
  mkdirSync(join(folder, '.agents'), { recursive: true });
  const copy = join(root, 'run', 'proving');
  mkdirSync(join(copy, 'tree'), { recursive: true });
  symlinkSync(repo, join(copy, 'tree', 'escape'), 'junction');
  return { root, repo, folder, copy };
}
const hookCall = (name, args) => JSON.stringify({ toolCall: { name, args }, stepIdx: 3, conversationId: 'c', workspacePaths: ['/w'], modelName: 'gemini-4-neon-high' });

test('the Antigravity hook approves reads and allowed commands, and hard-denies a write, a model run, a sub-agent and any tool it does not know (test double for agy\'s hook input)', (t) => {
  const { repo, folder, copy } = hookPlace(t);
  const verdict = (name, args, writable) => JSON.parse(agyVerdict(hookCall(name, args), { platform: process.platform, repo, folder, writable }));
  const approved = [
    ['view_file', { AbsolutePath: join(repo, 'a.txt') }],
    ['list_dir', { DirectoryPath: repo }],
    ['find_by_name', { SearchDirectory: repo, Pattern: '*.md' }],
    ['grep_search', { SearchPath: repo, Query: 'x' }],
    ['search_web', { query: 'x' }],
    ['read_url_content', { Url: 'https://example.com' }],
    ['run_command', { CommandLine: 'git diff HEAD', Cwd: repo }],
    ['run_command', { CommandLine: 'ls' }],
    ['manage_task', { Action: 'status', TaskId: '1' }],
  ];
  for (const [name, args] of approved) assert.deepEqual(verdict(name, args), { decision: 'auto_approve' }, name);
  const denied = [
    ['write_to_file', { TargetFile: join(repo, 'a.txt'), CodeContent: 'x' }, /writes no file/],
    ['write_to_file', { TargetFile: join(copy, 'tree', 'x.txt'), CodeContent: 'x' }, /writes no file/],
    ['replace_file_content', { TargetFile: join(folder, '.agents', 'hooks.json') }, /writes no file/],
    ['multi_replace_file_content', { TargetFile: join(repo, 'a.txt') }, /writes no file/],
    ['run_command', { CommandLine: 'agy -p "review this"', Cwd: repo }, /starts no model run/],
    ['run_command', { CommandLine: 'claude -p x', Cwd: copy }, /starts no model run/],
    ['run_command', { CommandLine: 'rm a.txt', Cwd: repo }, /inside the reviewed repository/],
    ['run_command', { CommandLine: `echo x > ${join(folder, '.agents', 'hooks.json')}`, Cwd: copy }, /holds this review's hook/],
    ['invoke_subagent', { Subagents: [{ Prompt: 'x', Role: 'r', TypeName: 't' }] }, /the tool invoke_subagent is refused/],
    ['define_subagent', { name: 'x' }, /the tool define_subagent is refused/],
    ['manage_task', { Action: 'send_input', TaskId: '1', Input: 'rm -rf .' }, /the tool manage_task is refused/],
    ['ask_permission', { Action: 'write_file', Target: repo }, /the tool ask_permission is refused/],
    ['schedule', { Prompt: 'x' }, /the tool schedule is refused/],
    ['browser_click', {}, /the tool browser_click is refused/],
    ['github_create_issue', { title: 'x' }, /the tool github_create_issue is refused/],
  ];
  for (const [name, args, pattern] of denied) {
    const v = verdict(name, args);
    assert.equal(v.decision, 'deny', name);
    assert.match(v.reason, /^check-it on Antigravity: /, name);
    assert.match(v.reason, pattern, name);
  }
  for (const text of ['not json', '{}', JSON.stringify({ toolCall: {} })]) {
    const v = JSON.parse(agyVerdict(text, { platform: process.platform, repo, folder }));
    assert.equal(v.decision, 'deny', text);
  }
});

test('the proving agent on Antigravity writes only under its copy, never through a link out of it, nor by a relative or climbing path (test double for agy\'s hook input)', (t) => {
  const { repo, folder, copy } = hookPlace(t);
  const verdict = (target) => JSON.parse(agyVerdict(hookCall('write_to_file', { TargetFile: target, CodeContent: 'x' }), { platform: process.platform, repo, folder, writable: copy })).decision;
  assert.equal(verdict(join(copy, 'tree', 'x.txt')), 'auto_approve');
  assert.equal(verdict(join(copy, 'new', 'deep', 'x.txt')), 'auto_approve');
  for (const target of [join(copy, 'tree', 'escape', 'a.txt'), `${copy}${sep}..${sep}elsewhere.txt`, `${join(copy, 'tree', 'escape')}${sep}..${sep}x.txt`, `${join(copy, 'tree')}${sep}..${sep}tree${sep}x.txt`, 'x.txt', join(repo, 'a.txt'), join(folder, '.agents', 'hooks.json'), copy]) {
    assert.equal(verdict(target), 'deny', target);
  }
});

test('the Antigravity hook reads ~ and $VAR from its own environment, and still judges the repository it was given, not one CLAUDE_PROJECT_DIR names (test double for agy\'s hook input)', { skip: process.platform === 'win32' && 'the commands are read as a POSIX shell reads them (platform darwin), and these paths are Windows ones' }, (t) => {
  const { root, repo, folder } = hookPlace(t);
  const env = { HOME: join(root, 'home'), TMPDIR: join(root, 'tmp'), CLAUDE_PROJECT_DIR: join(root, 'elsewhere') };
  const verdict = (command, cwd) => JSON.parse(agyVerdict(hookCall('run_command', { CommandLine: command, Cwd: cwd }), { platform: 'darwin', repo, folder, env })).decision;
  assert.equal(verdict('echo hi > ~/probe-x.txt', root), 'auto_approve');
  assert.equal(verdict('mkdir -p $TMPDIR/probe-y', root), 'auto_approve');
  assert.equal(verdict('cd $TMPDIR && touch probe-z', root), 'auto_approve');
  assert.equal(verdict('rm a.txt', repo), 'deny');
});

test('the Antigravity hook holds the hook folder and the repository under their real paths too, whatever name it was given them by (test double for agy\'s hook input)', (t) => {
  const { root, repo, folder } = hookPlace(t);
  symlinkSync(join(root, 'run'), join(root, 'runlink'), 'junction');
  symlinkSync(repo, join(root, 'repolink'), 'junction');
  const named = { repo: join(root, 'repolink'), folder: join(root, 'runlink', 'check-it.reviewer.agy') };
  const verdict = (command, cwd) => JSON.parse(agyVerdict(hookCall('run_command', { CommandLine: command, Cwd: cwd }), { platform: process.platform, ...named, env: {} }));
  for (const [command, cwd] of [
    [`echo {} > ${join(folder, '.agents', 'hooks.json')}`, root],
    [`rm -rf ${folder}`, root],
    ['echo {} > .agents/hooks.json', folder],
    [`echo {} > ${join(named.folder, '.agents', 'hooks.json')}`, root],
    [`echo x > ${join(repo, 'a.txt')}`, root],
    ['echo x > a.txt', repo],
    ['git commit -am x', repo],
  ]) {
    const v = verdict(command, cwd);
    assert.equal(v.decision, 'deny', `${command} in ${cwd}`);
  }
  assert.equal(verdict('git diff HEAD', repo).decision, 'auto_approve');
});

test('the Antigravity hook refuses a command whose working directory is not an absolute path, since where it runs cannot be told (test double for agy\'s hook input)', (t) => {
  const { repo, folder } = hookPlace(t);
  const verdict = (command, cwd) => JSON.parse(agyVerdict(hookCall('run_command', { CommandLine: command, Cwd: cwd }), { platform: process.platform, repo, folder, env: {} }));
  for (const cwd of ['.', '..', '~', 'check-it', '$HOME']) {
    for (const command of ['echo x > README.md', 'git commit -am x', 'ls']) {
      const v = verdict(command, cwd);
      assert.equal(v.decision, 'deny', `${command} in ${cwd}`);
      assert.match(v.reason, /^check-it on Antigravity: the working directory .* is not an absolute path/, `${command} in ${cwd}`);
    }
  }
  assert.equal(verdict('ls', repo).decision, 'auto_approve');
  assert.equal(verdict('ls').decision, 'auto_approve');
});

test('the hook script agy runs reads its call on stdin and answers in JSON on stdout (test double for agy\'s hook input)', (t) => {
  const { root, repo, folder } = hookPlace(t);
  const hook = (input) => spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'agy-hook.mjs'), repo, folder, join(root, 'run'), join(root, 'run.md')], { input, encoding: 'utf8', windowsHide: true });
  const denied = hook(hookCall('run_command', { CommandLine: 'agy -p hi', Cwd: repo }));
  assert.equal(denied.status, 0, denied.stderr);
  assert.equal(JSON.parse(denied.stdout).decision, 'deny');
  assert.equal(JSON.parse(hook(hookCall('write_to_file', { TargetFile: join(repo, 'a.txt') })).stdout).decision, 'deny');
  assert.equal(JSON.parse(hook(hookCall('view_file', { AbsolutePath: join(repo, 'a.txt') })).stdout).decision, 'auto_approve');
  assert.equal(JSON.parse(hook('garbage').stdout).decision, 'deny');
  const withEnv = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'agy-hook.mjs'), repo, folder, join(root, 'run'), join(root, 'run.md')], {
    input: hookCall('run_command', { CommandLine: process.platform === 'win32' ? 'mkdir -p $env:TMPDIR/probe-y' : 'mkdir -p $TMPDIR/probe-y', Cwd: root }), encoding: 'utf8', windowsHide: true, env: { ...process.env, TMPDIR: join(root, 'run') },
  });
  assert.equal(JSON.parse(withEnv.stdout).decision, 'auto_approve', withEnv.stdout);
});

test('readAgyStream takes the result event: its usage, its response only on SUCCESS, and any other status as an error', () => {
  assert.deepEqual(readAgyStream(init + 'not json\n' + result('SUCCESS', 'THE REPORT')), { usage: { input: 100, cached: 40, output: 7 }, errors: [], report: 'THE REPORT' });
  assert.deepEqual(readAgyStream(result('WAITING', 'a plan')), { usage: { input: 100, cached: 40, output: 7 }, errors: ['status WAITING'], report: undefined });
  assert.deepEqual(readAgyStream(result('ERROR', '', { error: 'boom' })), { usage: { input: 100, cached: 40, output: 7 }, errors: ['status ERROR: boom'], report: undefined });
  assert.deepEqual(readAgyStream(''), { usage: undefined, errors: [], report: undefined });
  for (const u of [{}, { input_tokens: 5 }, { output_tokens: 5 }, { input_tokens: '5', output_tokens: 1 }, 'none']) {
    assert.equal(readAgyStream(result('SUCCESS', 'R', { usage: u })).usage, undefined, JSON.stringify(u));
  }
  assert.deepEqual(readAgyStream(result('SUCCESS', 'R', { usage: { input_tokens: 5, output_tokens: 1 } })).usage, { input: 5, cached: 0, output: 1 });
});

test('readAgyModels reads each slug agy models lists, its effort in the slug, and anything else as no listing', () => {
  assert.deepEqual(readAgyModels(AGY_LISTING), new Map([['gemini-4-neon-high', []], ['gemini-4-neon-medium', []], ['gemini-4-hydrogen-medium', []]]));
  assert.deepEqual(readAgyModels('gemini-pro-orchestrator        Orchestrator (Carbon)\r\n'), new Map([['gemini-pro-orchestrator', []]]));
  for (const text of ['', 'Welcome to Antigravity\n', '...\n', 'error: authentication required\n']) assert.equal(readAgyModels(text), undefined, text);
});

test('agy is located on PATH, and on Windows also where its installer puts it', () => {
  const has = (...files) => (p) => files.includes(p.replaceAll('\\', '/'));
  assert.deepEqual(locateAgy({ platform: 'darwin', pathDirs: ['/a', '/b'], isFile: has('/b/agy'), env: {} }), { command: join('/b', 'agy'), args: [] });
  assert.equal(locateAgy({ platform: 'linux', pathDirs: ['/a'], isFile: has(), env: {} }), undefined);
  assert.deepEqual(locateAgy({ platform: 'win32', pathDirs: ['C:/a'], isFile: has('C:/a/agy.exe'), env: { LOCALAPPDATA: 'C:/L' } }), { command: join('C:/a', 'agy.exe'), args: [] });
  assert.deepEqual(locateAgy({ platform: 'win32', pathDirs: ['C:/a'], isFile: has('C:/L/agy/bin/agy.exe'), env: { LOCALAPPDATA: 'C:/L' } }), { command: join('C:/L', 'agy', 'bin', 'agy.exe'), args: [] });
  assert.equal(locateAgy({ platform: 'win32', pathDirs: ['C:/a'], isFile: has('C:/a/agy'), env: {} }), undefined);
});

const CLAUDE = { command: '/bin/claude', args: [] };
const CLAUDE_HOOK = join(CHECK_IT, 'scripts', 'claude-hook.mjs');
const modelUsage = { 'claude-opus-5-5': { inputTokens: 30, outputTokens: 9, cacheReadInputTokens: 50, cacheCreationInputTokens: 20, costUSD: 0.1 } };
const claudeResult = (extra = {}) => `${JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'CLAUDE REPORT', modelUsage, usage: {}, total_cost_usd: 0.1, ...extra })}\n`;
const claudeDeps = (options = {}) => fakeDeps({ locatedBy: { claude: CLAUDE }, ...options });
const fromCodexOnClaude = (deps, review, extra = []) => run(['run', review, '--caller', 'codex', '--runner', 'claude', '--model', 'opus', '--effort', 'high', '--unverified', ...base, ...(NEEDS[review] ?? []), ...extra], deps);
const claudeSettings = (...writable) => JSON.stringify({
  disableAllHooks: false,
  hooks: { PreToolUse: [{ matcher: 'Bash|PowerShell|Write|Edit|NotebookEdit', hooks: [{ type: 'command', command: NODE, args: [CLAUDE_HOOK, RUN, resolve('/work/run.md'), ...writable], timeout: 30, onFailure: 'block' }] }] },
});
const claudeArgs = ({ tools, writable = [], extra = [], effort = ['--effort', 'high'] }) => [
  '-p', '--output-format', 'json', '--no-session-persistence', '--model', 'opus', ...effort,
  '--permission-mode', 'dontAsk', '--tools', tools, '--allowedTools', ...READ_TOOLS,
  '--disallowedTools', 'mcp__*', '--strict-mcp-config', '--setting-sources', 'user', '--settings', claudeSettings(...writable), ...extra,
];
const READ_TOOLS = ['Read', 'Grep', 'Glob', 'Bash', ...(process.platform === 'win32' ? ['PowerShell'] : []), 'WebFetch', 'WebSearch'];

test('a Claude review is claude -p as a fresh process: its tools cut by the CLI to reading, searching and the shell, its hook on every shell call and file write, nothing kept, the prompt on stdin, in the repository (test double for claude)', () => {
  for (const review of Object.keys(REVIEWS)) {
    const f = withInputs(claudeDeps({ realParts: true, outcome: () => ({ stdout: claudeResult() }) }));
    const out = fromCodexOnClaude(f.deps, review);
    assert.equal(f.listed.length, 0, review);
    assert.equal(f.spawned.length, 1, review);
    const { command, args, opts } = f.spawned[0];
    assert.equal(command, '/bin/claude', review);
    const proving = review === 'proving';
    assert.deepEqual(args, claudeArgs(proving
      ? { tools: [...READ_TOOLS, 'Write', 'Edit'].join(','), writable: [COPY], extra: ['--add-dir', COPY] }
      : { tools: READ_TOOLS.join(',') }), review);
    assert.ok(!args.some((a) => /Agent|Skill/.test(a) && !a.startsWith('{')), review);
    assert.equal(opts.cwd, REPO, review);
    assert.equal(opts.timeout, 30 * 60 * 1000, review);
    assert.ok(opts.input.startsWith('# How you work'), review);
    assert.equal(opts.input, f.files[join(RUN, `check-it.${review}.0000000000000001.prompt.md`)], review);
    if (!proving) assert.equal(asRunSends(unsigned(opts.input)), asRunSends(unsigned(printedBrief(['prompt', review, ...base, ...(NEEDS[review] ?? [])], f.deps))), review);
    const report = join(RUN, `check-it.${review}.md`);
    assert.equal(f.files[report], `${opening(review)}CLAUDE REPORT`, review);
    assert.equal(out, `report: ${report}\ncost: ${review} on Claude opus high (ran as claude-opus-5-5): 0 s, 100 input tokens (50 cached), 9 output tokens\n`, review);
  }
});

const shellCall = (command, cwd) => JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd });
const fileCall = (tool, path) => JSON.stringify({ tool_name: tool, tool_input: { file_path: path, content: 'x' } });

test('the hook a Claude review runs under holds every shell call and file write, runs with no shell, blocks when it fails, and refuses every shell call the review rules refuse (test double for claude)', (t) => {
  const hooks = JSON.parse(claudeSettings()).hooks.PreToolUse;
  assert.equal(hooks[0].matcher, 'Bash|PowerShell|Write|Edit|NotebookEdit');
  assert.equal(hooks[0].hooks[0].onFailure, 'block');
  const { root, repo } = hookPlace(t);
  const env = { CLAUDE_PROJECT_DIR: repo };
  for (const [command, cwd, code] of [
    ['claude -p hi', root, 2], ['codex exec hi', root, 2], ['pkill -f node', root, 2], ['gh issue comment 1 -b x', root, 2],
    ['echo x > a.txt', repo, 2], [`rm ${join(repo, 'a.txt')}`, root, 2], ['git diff HEAD', repo, 0], ['ls', root, 0],
  ]) {
    const input = shellCall(command, cwd);
    assert.equal(decide(input, { env }).code, code, command);
    const v = claudeVerdict(input, { env });
    assert.equal(v.code, code, command);
    if (code) assert.match(v.message, /^check-it on Claude: /, command);
  }
  const notebook = claudeVerdict(JSON.stringify({ tool_name: 'NotebookEdit', cwd: repo, tool_input: { notebook_path: join(root, 'n.ipynb'), new_source: 'x' } }), { env, writable: root });
  assert.equal(notebook.code, 2, 'a NotebookEdit, which a Claude review on the script is never given, is refused even inside its copy');
  assert.match(notebook.message, /^check-it on Claude: .*NotebookEdit/);
});

test('on Windows a Claude review also gets the PowerShell tool, which its hook reads (test double for claude)', () => {
  const f = withInputs(claudeDeps({ outcome: () => ({ stdout: claudeResult() }) }));
  f.deps.platform = 'win32';
  fromCodexOnClaude(f.deps, 'reviewer');
  const { args } = f.spawned[0];
  assert.equal(args[args.indexOf('--tools') + 1], 'Read,Grep,Glob,Bash,PowerShell,WebFetch,WebSearch');
});

test('a proving copy whose path has a space, a pattern character or a quote in it goes to the hook as one argument, unchanged, and the run starts (test double for claude)', () => {
  for (const name of ['run [1]', "it's *?"]) {
    const f = withInputs(claudeDeps({ outcome: () => ({ stdout: claudeResult() }) }));
    const odd = resolve('/work', name);
    f.dirs.add(odd);
    run(['run', 'proving', '--caller', 'codex', '--runner', 'claude', '--model', 'opus', '--unverified', '--issue', 'o/r#7', '--run-folder', odd, '--ledger', '/work/run.md', '--findings', FINDINGS], f.deps);
    const { args } = f.spawned[0];
    const hook = JSON.parse(args[args.indexOf('--settings') + 1]).hooks.PreToolUse[0].hooks[0];
    assert.deepEqual(hook.args, [CLAUDE_HOOK, odd, resolve('/work/run.md'), join(odd, 'proving')], name);
    assert.deepEqual(args.slice(-2), ['--add-dir', join(odd, 'proving')], name);
  }
});

test('the proving agent on Claude writes with Write or Edit only under its copy, by its real path whatever name reaches it, never through a link out of it, nor by a relative or climbing path, and no other review writes a file (test double for claude\'s hook input)', (t) => {
  const { root, repo, copy } = hookPlace(t);
  symlinkSync(join(root, 'run'), join(root, 'runlink'), 'junction');
  const named = join(root, 'runlink', 'proving');
  for (const [writable, via] of [[copy, 'its real path'], [named, 'a link, as /var reaches /private/var on macOS']]) {
    const verdict = (tool, target) => claudeVerdict(fileCall(tool, target), { writable });
    for (const tool of ['Write', 'Edit']) {
      for (const target of [join(copy, 'tree', 'x.txt'), join(named, 'tree', 'x.txt'), join(copy, 'new', 'deep', 'x.txt')]) {
        const v = verdict(tool, target);
        assert.equal(v.code, 0, `${tool} ${target} given ${via}`);
        assert.deepEqual(JSON.parse(v.allow), { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow' } }, `${tool} ${target}`);
      }
      for (const target of [join(copy, 'tree', 'escape', 'a.txt'), `${copy}${sep}..${sep}elsewhere.txt`, `${join(copy, 'tree')}${sep}..${sep}tree${sep}x.txt`, 'x.txt', join(repo, 'a.txt'), join(root, 'run', 'other.txt'), copy, undefined]) {
        const v = verdict(tool, target);
        assert.equal(v.code, 2, `${tool} ${target} given ${via}`);
        assert.equal(v.allow, undefined, `${tool} ${target}`);
        assert.match(v.message, new RegExp(`^check-it on Claude: a review writes no file outside its copy .*, so this ${tool} on `), `${tool} ${target}`);
      }
    }
  }
  const none = claudeVerdict(fileCall('Write', join(copy, 'tree', 'x.txt')), {});
  assert.equal(none.code, 2);
  assert.match(none.message, /^check-it on Claude: a review writes no file, so this Write on /);
});

test('both hooks refuse a write to a link, a dangling one included, and a network path before looking anything up, so no Windows host is reached (test double for claude\'s and agy\'s hook input)', (t) => {
  const { repo, folder, copy } = hookPlace(t);
  symlinkSync(join(repo, 'new.txt'), join(copy, 'tree', 'dangling'));
  writeFileSync(join(copy, 'tree', 'kept.txt'), 'k');
  symlinkSync(join(copy, 'tree', 'kept.txt'), join(copy, 'tree', 'inside'));
  const claude = (target, look) => claudeVerdict(fileCall('Write', target), { writable: copy, ...look }).code;
  const agy = (target, look) => JSON.parse(agyVerdict(hookCall('write_to_file', { TargetFile: target }), { platform: process.platform, repo, folder, writable: copy, ...look })).decision;
  for (const target of [join(copy, 'tree', 'dangling'), join(copy, 'tree', 'inside')]) {
    assert.equal(claude(target), 2, target);
    assert.equal(agy(target), 'deny', target);
  }
  assert.equal(claude(join(copy, 'tree', 'kept.txt')), 0);
  for (const target of ['//evilhost/share/x', '\\\\evilhost\\share\\x', '\\\\?\\C:\\x', '//./pipe/x']) {
    const looked = [];
    const look = {
      realPath: (p) => (looked.push(p), p),
      isLink: (p) => (looked.push(p), false),
    };
    assert.equal(claude(target, look), 2, target);
    assert.equal(agy(target, look), 'deny', target);
    assert.deepEqual(looked, [], target);
  }
});

test('the hook script claude runs reads its call on stdin, approves a write in the copy on stdout, and refuses anything else with exit 2 and its reason on stderr (test double for claude\'s hook input)', (t) => {
  const { root, repo, copy } = hookPlace(t);
  const ledger = join(root, 'run.md');
  const hook = (input, ...writable) => spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'claude-hook.mjs'), join(root, 'run'), ledger, ...writable], { input, encoding: 'utf8', windowsHide: true, env: { ...process.env, CLAUDE_PROJECT_DIR: repo } });
  const inCopy = hook(fileCall('Write', join(copy, 'tree', 'x.txt')), copy);
  assert.equal(inCopy.status, 0, inCopy.stderr);
  assert.equal(JSON.parse(inCopy.stdout).hookSpecificOutput.permissionDecision, 'allow');
  for (const [input, writable] of [[fileCall('Edit', join(repo, 'a.txt')), [copy]], [fileCall('Write', join(copy, 'tree', 'x.txt')), []], [shellCall('claude -p hi', root), []], ['garbage', [copy]]]) {
    const r = hook(input, ...writable);
    assert.equal(r.status, 2, input);
    assert.equal(r.stdout, '', input);
    assert.match(r.stderr, /^check-it on Claude: /, input);
  }
  const read = hook(shellCall('ls', root));
  assert.equal(read.status, 0, read.stderr);
  assert.equal(read.stdout + read.stderr, '');
  const slash = (p) => `'${p.replaceAll('\\', '/')}'`;
  assert.equal(hook(shellCall(`echo x > ${slash(join(root, 'run', 'a.txt'))} && echo x >> ${slash(ledger)}`, root)).status, 0);
  assert.match(hook(shellCall(`echo > ${slash(join(root, 'x'))}`, root)).stderr, /^check-it on Claude: .*outside the places this review may write/);
  assert.equal(hook(shellCall(`echo x > ${slash(join(copy, 'tree', 'b.txt'))}`, root), copy).status, 0);
  assert.equal(hook(shellCall(`echo x > ${slash(join(root, 'run', 'a.txt'))}`, root), copy).status, 2, 'the proving agent writes only under its copy');
});

test('both hooks take the run folder by its real path and by the name they were given (test double for claude\'s and agy\'s hook input)', (t) => {
  const { root, repo, folder } = hookPlace(t);
  symlinkSync(join(root, 'run'), join(root, 'runlink'), 'junction');
  const places = { runFolder: join(root, 'runlink'), ledger: join(root, 'run.md') };
  const slash = (p) => `'${p.replaceAll('\\', '/')}'`;
  for (const [target, passes] of [[join(root, 'run', 'a.txt'), true], [join(root, 'runlink', 'a.txt'), true], [join(root, 'run.md.made.md'), false], [join(root, 'x'), false]]) {
    const command = `echo x > ${slash(target)}`;
    assert.equal(claudeVerdict(shellCall(command, root), { env: { CLAUDE_PROJECT_DIR: repo }, ...places }).code, passes ? 0 : 2, target);
    assert.equal(JSON.parse(agyVerdict(hookCall('run_command', { CommandLine: command, Cwd: root }), { platform: process.platform, repo, folder, ...places, env: {} })).decision, passes ? 'auto_approve' : 'deny', target);
  }
});

test('a Claude model is one of the aliases Agent takes and an effort one claude --effort takes, checked before claude starts, and none is put in its place (test double for claude)', () => {
  for (const [model, effort, pattern] of [
    ['claude-opus-5-5', 'high', /Claude takes no model named claude-opus-5-5, so reviewer was not started, and no other is put in its place; it takes opus, sonnet, haiku, fable/],
    ['opus', 'extreme', /Claude's opus takes no effort extreme, so reviewer was not started, and no other is put in its place; it takes low, medium, high, xhigh, max/],
  ]) {
    const f = claudeDeps({ outcome: () => ({ stdout: claudeResult() }) });
    throwsCheck(() => run(['run', 'reviewer', '--caller', 'claude', '--runner', 'claude', '--model', model, '--effort', effort, ...base], f.deps), pattern);
    assert.equal(f.spawned.length, 0);
  }
  const bare = claudeDeps({ outcome: () => ({ stdout: claudeResult() }) });
  run(['run', 'reviewer', '--caller', 'antigravity', '--runner', 'claude', '--model', 'sonnet', '--unverified', ...base], bare.deps);
  assert.ok(!bare.spawned[0].args.includes('--effort'));
});

test('a failed Claude run is out of usage, exit 3, where claude says a limit is hit, and exit 4 otherwise, falling back to the calling product either way (test double for claude)', () => {
  const fallBack = "reviewer falls back to Codex, with --runner codex on its Codex model in check-it's table";
  const spent = (text) => claudeResult({ is_error: true, result: text });
  const cases = [
    ["You've hit your session limit · resets 3pm", { stdout: spent("You've hit your session limit · resets 3pm"), status: 1 }, OutOfUsage, 3],
    ['You\u2019ve hit your weekly limit', { stdout: spent('You\u2019ve hit your weekly limit · resets Mon 9am'), status: 1 }, OutOfUsage, 3],
    ["You've hit your Opus limit", { stdout: spent("You've hit your Opus limit"), status: 1 }, OutOfUsage, 3],
    ["You've hit your monthly spend limit", { stdout: spent("You've hit your monthly spend limit"), status: 1 }, OutOfUsage, 3],
    ['Credit balance is too low', { stdout: spent('Credit balance is too low'), status: 1 }, OutOfUsage, 3],
    ['an API error', { stdout: spent('API Error: 529 Overloaded'), status: 1 }, RunnerFailed, 4],
    ['an error subtype', { stdout: claudeResult({ subtype: 'error_during_execution', is_error: true, result: undefined, errors: ['tool loop broke'] }), status: 1 }, RunnerFailed, 4],
    ['an error said with exit 0', { stdout: spent('API Error: 500'), status: 0 }, RunnerFailed, 4],
    ['an empty result', { stdout: claudeResult({ result: ' \n' }) }, RunnerFailed, 4],
    ['no result at all', { stdout: '', stderr: 'Error: Invalid API key', status: 1 }, RunnerFailed, 4],
    ['no usage, so no cost', { stdout: claudeResult({ modelUsage: {} }) }, RunnerFailed, 4],
  ];
  for (const [name, outcome, kind, exitCode] of cases) {
    const f = claudeDeps({ outcome: () => outcome });
    assert.throws(() => fromCodexOnClaude(f.deps, 'reviewer'), (err) => err instanceof kind && err.exitCode === exitCode && err.message.endsWith(fallBack), name);
    assert.ok(!(join(RUN, 'check-it.reviewer.md') in f.files), name);
    assert.ok(!(join(RUN, 'check-it.reviewer.md.part') in f.files), name);
  }
});

test('readClaudeResult takes the last result line, or the whole output where it is one result printed over several lines: its text only on success, its errors otherwise, its tokens and the models it ran on summed from modelUsage', () => {
  const two = { ...modelUsage, 'claude-haiku-5-5': { inputTokens: 5, outputTokens: 1, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 } };
  assert.deepEqual(readClaudeResult(`noise\n${claudeResult({ result: 'FIRST' })}${claudeResult({ modelUsage: two })}`), {
    usage: { input: 105, cached: 50, output: 10 }, errors: [], report: 'CLAUDE REPORT', models: ['claude-opus-5-5', 'claude-haiku-5-5'],
  });
  assert.deepEqual(readClaudeResult(claudeResult({ is_error: true, result: 'API Error: 500' })).errors, ['API Error: 500']);
  assert.deepEqual(readClaudeResult(claudeResult({ subtype: 'error_max_turns', is_error: true, result: undefined, errors: ['a', 'b'] })), {
    usage: { input: 100, cached: 50, output: 9 }, errors: ['error_max_turns: a; b'], report: undefined, models: ['claude-opus-5-5'],
  });
  const pretty = JSON.stringify(JSON.parse(claudeResult()), null, 2);
  assert.deepEqual(readClaudeResult(pretty), { usage: { input: 100, cached: 50, output: 9 }, errors: [], report: 'CLAUDE REPORT', models: ['claude-opus-5-5'] });
  assert.deepEqual(readClaudeResult(JSON.stringify({ type: 'system' }, null, 2)), { usage: undefined, errors: [], report: undefined, models: [] });
  assert.deepEqual(readClaudeResult(''), { usage: undefined, errors: [], report: undefined, models: [] });
  assert.equal(readClaudeResult(claudeResult({ modelUsage: { x: { inputTokens: 'many' } } })).usage, undefined);
});

test('claude is located on PATH, and on Windows also where its installer puts it', () => {
  const has = (...files) => (p) => files.includes(p.replaceAll('\\', '/'));
  assert.deepEqual(locateClaude({ platform: 'darwin', pathDirs: ['/a', '/b'], isFile: has('/b/claude'), env: {} }), { command: join('/b', 'claude'), args: [] });
  assert.equal(locateClaude({ platform: 'linux', pathDirs: ['/a'], isFile: has(), env: {} }), undefined);
  assert.deepEqual(locateClaude({ platform: 'win32', pathDirs: ['C:/a'], isFile: has('C:/a/claude.exe'), env: { USERPROFILE: 'C:/U' } }), { command: join('C:/a', 'claude.exe'), args: [] });
  assert.deepEqual(locateClaude({ platform: 'win32', pathDirs: ['C:/a'], isFile: has('C:/U/.local/bin/claude.exe'), env: { USERPROFILE: 'C:/U' } }), { command: join('C:/U', '.local', 'bin', 'claude.exe'), args: [] });
  assert.equal(locateClaude({ platform: 'win32', pathDirs: ['C:/a'], isFile: has('C:/a/claude.cmd'), env: {} }), undefined);
  assert.deepEqual(
    locateClaude({ platform: 'win32', pathDirs: ['C:/npm'], isFile: has('C:/npm/claude.cmd', 'C:/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe'), env: {} }),
    { command: join('C:/npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'), args: [] },
  );
  assert.equal(locateClaude({ platform: 'win32', pathDirs: ['C:/npm'], isFile: has('C:/npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe'), env: {} }), undefined);
});

test('a runner is started without ANTHROPIC_API_KEY, so a Claude review uses the subscription login, not a key in the environment', (t) => {
  const was = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = 'sk-test';
  t.after(() => {
    if (was === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = was;
  });
  const r = spawnRunner(process.execPath, ['-e', 'process.stdout.write(JSON.stringify([process.env.ANTHROPIC_API_KEY ?? null, process.env.PATH !== undefined]))'], { input: '', timeout: 30000 });
  assert.deepEqual(JSON.parse(r.stdout), [null, true]);
});

const OUTCOMES = {
  codex: { model: ['--model', 'gpt-6.1-sol', '--effort', 'high'], ok: writes('PAIR REPORT', completed(10, 0, 2)), ran: 'Codex gpt-6.1-sol high' },
  agy: { model: ['--model', 'gemini-4-neon-high'], ok: answers(result('SUCCESS', 'PAIR REPORT')), ran: 'Antigravity gemini-4-neon-high' },
  claude: { model: ['--model', 'opus', '--effort', 'high'], ok: () => ({ stdout: claudeResult({ result: 'PAIR REPORT' }) }), ran: 'Claude opus high (ran as claude-opus-5-5)' },
};
const LOCATED = { codex: { command: '/bin/codex', args: [] }, agy: AGY, claude: CLAUDE };
const LISTINGS = { '/bin/codex': CATALOG, '/bin/agy': AGY_LISTING };
const PAIRINGS = [['claude', 'codex'], ['claude', 'agy'], ['codex', 'claude'], ['codex', 'agy'], ['antigravity', 'claude'], ['antigravity', 'codex']];
const ON_OWN = {
  claude: 'Claude Code, with --runner claude on its Claude model',
  codex: 'Codex, with --runner codex on its Codex model',
  antigravity: 'Antigravity, with --runner agy on its Antigravity model',
};

function pairDeps(runner, state) {
  const f = fakeDeps({ locatedBy: state === 'absent' ? {} : LOCATED, outcome: state === 'failing' ? () => ({ status: 1, stderr: 'it broke' }) : OUTCOMES[runner].ok });
  const listingSpawn = f.deps.spawn;
  f.deps.spawn = (command, args, opts) => (isListing(args) ? (f.listed.push({ command, args }), { status: 0, stdout: LISTINGS[command], stderr: '' }) : listingSpawn(command, args, opts));
  return f;
}

test('each of the six caller and other-product pairings runs on the runner chosen where it is there, and falls back to the calling product where it is missing or fails (test double for codex, agy and claude)', () => {
  for (const [caller, runner] of PAIRINGS) {
    const name = `${caller} -> ${runner}`;
    const args = ['run', 'reviewer', '--caller', caller, '--runner', runner, ...OUTCOMES[runner].model, ...base];
    const verified = VERIFIED[caller]?.includes(runner) ? [] : ['--unverified'];
    const fallBack = `reviewer falls back to ${ON_OWN[caller]} in check-it's table`;

    const present = pairDeps(runner, 'present');
    const out = run([...args, ...verified], present.deps);
    assert.deepEqual(present.spawned.map((s) => s.command), [LOCATED[runner].command], name);
    assert.equal(present.files[REPORT], `${opening('reviewer')}PAIR REPORT`, name);
    assert.match(out, new RegExp(`^report: .*\\ncost: reviewer on ${OUTCOMES[runner].ran.replace(/[()]/g, '\\$&')}: `), name);

    const absent = pairDeps(runner, 'absent');
    assert.throws(() => run([...args, ...verified], absent.deps), (err) => err instanceof RunnerFailed && err.exitCode === 4
      && err.message.startsWith(`${runner} is not on PATH, so reviewer did not run on ${RUNNERS[runner].name}. `) && err.message.endsWith(fallBack), name);
    assert.equal(absent.spawned.length, 0, name);

    const failing = pairDeps(runner, 'failing');
    assert.throws(() => run([...args, ...verified], failing.deps), (err) => err instanceof RunnerFailed && err.exitCode === 4
      && err.message.includes('it broke') && err.message.endsWith(fallBack), name);
    assert.ok(!(REPORT in failing.files) && !(`${REPORT}.part` in failing.files), name);
  }
});

test('only Claude Code calling Codex is verified, so it alone runs without --unverified, and the flag is only that (test double for codex)', () => {
  assert.deepEqual(PAIRINGS.filter(([c, r]) => VERIFIED[c]?.includes(r)), [['claude', 'codex']]);
  const f = pairDeps('codex', 'present');
  run(['run', 'reviewer', '--caller', 'claude', '--runner', 'codex', ...OUTCOMES.codex.model, '--unverified', ...base], f.deps);
  assert.equal(f.spawned.length, 1);
  throwsCheck(() => run(['run', 'reviewer', '--caller', 'codex', '--runner', 'claude', '--unverified', 'yes', '--model', 'opus', ...base], f.deps), /unexpected argument|yes/);
  throwsCheck(() => run(['prompt', 'reviewer', '--unverified', ...base], f.deps), /--unverified/);
});
