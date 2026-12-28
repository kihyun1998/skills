import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, delimiter, dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'worker.mjs');
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'thegraph-herdr-')));
after(() => rmSync(scratch, { recursive: true, force: true }));

const windows = process.platform === 'win32';
const exe = (name) => (windows ? `${name}.exe` : name);
const gitDir = (process.env.PATH ?? '').split(delimiter).find((d) => d !== '' && existsSync(join(d, exe('git'))));
const cliOnGitDir = gitDir && ['hc', 'codex', 'claude'].find((cli) => existsSync(join(gitDir, exe(cli))));
const csc = windows ? join(process.env.WINDIR ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe') : undefined;
const skip = !gitDir ? 'no git on PATH' : cliOnGitDir ? `${gitDir}, which holds git, also holds a real ${cliOnGitDir}` : false;
const codexSkip = skip || (windows && 'worker.mjs refuses a Codex worker on Windows before it starts anything');

const SHIM = `using System;
using System.Diagnostics;
using System.IO;

static class Shim {
  static int Main() {
    string line = Environment.CommandLine;
    bool quoted = false;
    int i = 0;
    for (; i < line.Length && (quoted || (line[i] != ' ' && line[i] != '\\t')); i++) if (line[i] == '"') quoted = !quoted;
    string script = Path.ChangeExtension(Process.GetCurrentProcess().MainModule.FileName, ".cjs");
    ProcessStartInfo start = new ProcessStartInfo(@"${process.execPath}", "\\"" + script + "\\"" + line.Substring(i));
    start.UseShellExecute = false;
    using (Process child = Process.Start(start)) {
      child.WaitForExit();
      return child.ExitCode;
    }
  }
}
`;

const shim = join(scratch, 'shim.exe');
if (windows && !skip) {
  assert.ok(existsSync(csc), `there is no ${csc} to build the .exe test doubles with, and without them nothing tests the Claude route on Windows`);
  writeFileSync(join(scratch, 'shim.cs'), SHIM);
  const built = spawnSync(csc, ['/nologo', '/target:exe', `/out:${shim}`, join(scratch, 'shim.cs')], { encoding: 'utf8', windowsHide: true });
  assert.equal(built.status, 0, `${built.stdout}${built.stderr}`);
}

const FAKE_HC = `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dir = process.env.HC_FAKE;
const file = path.join(dir, 'state.json');
const load = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { next: 1, terminals: {} });
const save = (s) => fs.writeFileSync(file, JSON.stringify(s, null, 2));
const err = (kind, message, code) => { process.stderr.write(JSON.stringify({ error: { kind, message, hint: '' } })); process.exit(code); };
const s = load();
const find = (t) => {
  const all = Object.values(s.terminals);
  const named = all.filter((x) => x.name === t);
  return all.find((x) => x.address === t) ?? named.find((x) => x.state === 'live') ?? named.at(-1);
};
const args = process.argv.slice(2);
fs.appendFileSync(path.join(dir, 'calls.log'), args.join(' ') + '\\n');
const cmd = args.shift();
const flag = (name) => { const i = args.indexOf(name); if (i === -1) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const bare = (name) => { const i = args.indexOf(name); if (i !== -1) args.splice(i, 1); };
if (cmd === 'run') {
  bare('--bg'); bare('--json');
  const name = flag('--name');
  const cwd = flag('--cwd');
  if (Object.values(s.terminals).some((x) => x.name === name && x.state === 'live')) err('name_taken', 'name taken', 1);
  const dirs = (process.env.FAKE_HC_PATH ?? process.env.PATH).split(path.delimiter);
  const program = process.platform === 'win32' ? args[0] + '.exe' : args[0];
  if (!dirs.some((d) => fs.existsSync(path.join(d, program)))) err('spawn_failed', 'cannot start "' + args[0] + '": No such file or directory (os error 2)', 1);
  const address = 't' + s.next++;
  const t = { address, name, argv: args, cwd, state: 'live', status: null, turn: 0, exit_code: null, screen: '', inbox: [] };
  s.terminals[address] = t;
  save(s);
  const r = spawnSync(args[0], args.slice(1), { cwd, encoding: 'utf8', windowsHide: true, env: { ...process.env, HC_TERMINAL_ID: address } });
  const after = load();
  const u = after.terminals[address];
  u.screen = (r.stdout ?? '') + (r.stderr ?? '');
  if (r.status === 0) { u.status = { app: args[0], state: 'working' }; u.turn = 1; }
  else if (r.status === 2) { u.status = null; u.turn = 0; }
  else if (r.status === 5) { u.status = { app: args[0], state: 'blocked' }; }
  else { u.state = 'finished'; u.exit_code = r.status; }
  const sequence = path.join(dir, 'statuses.json');
  if (fs.existsSync(sequence)) {
    u.statuses = JSON.parse(fs.readFileSync(sequence, 'utf8'));
    fs.unlinkSync(sequence);
    u.status = u.statuses.shift();
  }
  save(after);
  console.log(JSON.stringify({ address, name, state: 'live', turn: 0 }));
} else if (cmd === 'get') {
  bare('--json');
  const t = find(args[0]);
  if (!t) err('not_found', 'no terminal "' + args[0] + '"', 3);
  if (t.statuses?.length) { t.status = t.statuses.shift(); save(s); }
  console.log(JSON.stringify(t));
} else if (cmd === 'read') {
  flag('--lines');
  const t = find(args[0]);
  if (!t) err('not_found', 'no terminal', 3);
  process.stdout.write(t.screen);
} else if (cmd === 'send') {
  const [to, text] = args;
  const t = find(to);
  if (t) {
    if (t.state === 'finished') err('finished', 'finished', 11);
    if (t.status?.state === 'blocked') err('blocked', 'blocked', 9);
    t.inbox.push(text);
    save(s);
  } else {
    const me = Object.values(s.terminals).find((x) => x.address === process.env.HC_TERMINAL_ID);
    fs.appendFileSync(path.join(dir, 'to-' + to + '.log'), '<hc from="' + process.env.HC_TERMINAL_ID + ' ' + (me?.name ?? '') + '">' + text + '</hc>\\n');
  }
  console.log(JSON.stringify({ started: true }));
} else if (cmd === 'ls') {
  const all = args.includes('--all');
  const terminals = Object.values(s.terminals).filter((t) => all || t.state === 'live')
    .map(({ address, name, state, reason, exit_code }) => ({ address, name, state, reason, exit_code }));
  console.log(JSON.stringify({ hidden_finished: 0, terminals }));
} else if (cmd === 'kill') {
  const t = find(args[0]);
  if (!t) err('not_found', 'no terminal', 3);
  if (t.state === 'finished') err('finished', 'already finished', 11);
  t.state = 'finished'; t.reason = 'killed';
  save(s);
  console.log(JSON.stringify(t));
} else if (cmd === 'rm') {
  const t = find(args[0]);
  if (!t) err('not_found', 'no terminal', 3);
  if (t.state === 'live') err('live', 'still live', 1);
  if (!t.stays) delete s.terminals[t.address];
  save(s);
  console.log(JSON.stringify({ removed: t.address }));
} else {
  err('unknown', 'the hc test double has no ' + cmd, 1);
}
`;

const FAKE_GH = `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const at = path.join(process.env.HC_FAKE, 'gh.json');
const issues = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : {};
const issue = args[0] === 'issue' && args[1] === 'view' ? issues[args[args.indexOf('-R') + 1] + '#' + args[2]] : undefined;
if (!issue) { process.stderr.write(issues.unknown ? "GraphQL: Could not resolve to a Repository with the name 'group/project'. (repository)" : 'error connecting to api.github.com'); process.exit(1); }
console.log(JSON.stringify(issue));
`;

const FAKE_GLAB = `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const at = path.join(process.env.HC_FAKE, 'glab.json');
const issues = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : {};
const asked = /^projects\\/([^/]+)\\/issues\\/(\\d+)(\\/notes\\?.*)?$/.exec(args[1]);
const issue = args[0] === 'api' && asked ? issues[args[args.indexOf('--hostname') + 1] + ' ' + decodeURIComponent(asked[1]) + '#' + asked[2]] : undefined;
if (!issue || (asked[3] && issue.notesFail)) { process.stderr.write('Unauthenticated.'); process.exit(1); }
const { notes, ignoresFilter, ...own } = issue;
if (!asked[3]) { console.log(JSON.stringify(own)); process.exit(0); }
const query = new URLSearchParams(asked[3].split('?')[1]);
const kept = query.get('activity_filter') === 'only_comments' && !ignoresFilter ? notes.filter((n) => !n.system) : notes;
const size = Number(query.get('per_page') ?? 20);
const page = (n) => JSON.stringify(kept.slice((n - 1) * size, n * size));
const first = Number(query.get('page') ?? 1);
const last = args.includes('--paginate') ? Math.max(first, Math.ceil(kept.length / size)) : first;
for (let n = first; n <= last; n++) process.stdout.write(page(n));
`;

const FAKE_AGENT = (cli) => `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const args = process.argv.slice(2);
if (args[0] === 'debug' && args[1] === 'models') {
  console.log(JSON.stringify({ models: [{ slug: 'gpt-x', supported_reasoning_levels: [{ effort: 'medium' }, { effort: 'high' }] }] }));
  process.exit(0);
}
const dir = process.env.HC_FAKE;
fs.writeFileSync(path.join(dir, 'argv-${cli}.json'), JSON.stringify(args));
const brief = args[args.length - 1].match(/^Read (.+) and do what it says\\.$/)[1];
const text = fs.readFileSync(brief, 'utf8');
fs.writeFileSync(path.join(dir, 'brief-seen.md'), text);
const line = (key) => text.match(new RegExp('^' + key + ': (.+)$', 'm'))[1];
const conductor = line('Conductor terminal');
const report = line('Report file');
const scenario = process.env.FAKE_SCENARIO;
const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', windowsHide: true });
if (scenario === 'question') {
  fs.writeFileSync(report, '## Carried\\n\\n## Question\\nWhich name?\\n\\n## Result\\n');
  spawnSync('hc', ['send', conductor, 'question ' + report], { windowsHide: true });
} else if (scenario === 'done') {
  const started = git('rev-parse', 'HEAD').stdout.trim();
  fs.writeFileSync('feature.txt', 'made by the worker\\n');
  git('add', 'feature.txt');
  git('commit', '-q', '-m', 'the change');
  const hash = git('rev-parse', 'HEAD').stdout.trim();
  fs.writeFileSync(report, '## Carried\\n\\n## Question\\n\\n## Result\\nOn main ' + started.slice(0, 9) + ', check-it passed.\\nCommit: ' + hash.slice(0, 9) + '\\n');
  spawnSync('hc', ['send', conductor, 'done ' + report], { windowsHide: true });
} else if (scenario === 'dialog' && '${cli}' === 'claude') {
  console.log('Accessing workspace: ' + process.cwd() + '\\n Yes, I trust this folder');
  fs.writeFileSync(path.join(dir, 'statuses.json'), JSON.stringify([{ app: 'claude-code', kind: 'permission', msg: 'trust this folder', state: 'blocked' }]));
  process.exit(2);
} else if (scenario === 'dialog') {
  console.log('Hooks need review');
  process.exit(2);
} else if (scenario === 'starting' || scenario === 'unreported' || scenario === 'slow') {
  console.log('❯ ' + args[args.length - 1] + '\\n· Working…');
  const statuses = { starting: [{ app: '${cli}', state: 'idle' }], unreported: [], slow: [null, { app: '${cli}', state: 'idle' }, { app: '${cli}', state: 'working' }] };
  fs.writeFileSync(path.join(dir, 'statuses.json'), JSON.stringify(statuses[scenario]));
  process.exit(2);
} else if (scenario === 'crash') {
  console.error('boom: could not load its config');
  process.exit(1);
}
`;

const GIT = ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false'];
const git = (cwd, ...args) => {
  const r = spawnSync('git', [...GIT, ...args], { cwd, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};

let made = 0;
function world({ codex = true, claude = true } = {}) {
  made += 1;
  const root = join(scratch, `w${made}`);
  const bin = join(root, 'bin');
  const state = join(root, 'hc');
  const tree = join(root, 'tree');
  for (const d of [bin, state, tree]) mkdirSync(d, { recursive: true });
  const put = (name, body) => {
    if (windows) {
      writeFileSync(join(bin, `${name}.cjs`), body);
      copyFileSync(shim, join(bin, `${name}.exe`));
      return;
    }
    writeFileSync(join(bin, name), body);
    chmodSync(join(bin, name), 0o755);
  };
  put('hc', FAKE_HC);
  put('gh', FAKE_GH);
  put('glab', FAKE_GLAB);
  if (codex) put('codex', FAKE_AGENT('codex'));
  if (claude) put('claude', FAKE_AGENT('claude'));
  writeFileSync(join(tree, 'base.txt'), 'base\n');
  git(tree, 'init', '-q');
  git(tree, 'add', '.');
  git(tree, 'commit', '-q', '-m', 'base');
  const report = join(root, 'run.7.report.md');
  const brief = join(root, 'run.7.brief.md');
  writeFileSync(brief, `You are the worker for one issue of a /thegraph-herdr run.\n\nConductor terminal: t99\nReport file: ${report}\n`);
  const env = { ...process.env, PATH: `${bin}${delimiter}${gitDir}`, HC_FAKE: state };
  const call = (args, extra = {}) => spawnSync(process.execPath, [script, ...args], { cwd: tree, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024, env: { ...env, ...extra } });
  const hcState = () => (existsSync(join(state, 'state.json')) ? JSON.parse(readFileSync(join(state, 'state.json'), 'utf8')) : { terminals: {} });
  const setStatus = (name, status) => {
    const s = hcState();
    Object.values(s.terminals).find((t) => t.name === name).status = status;
    writeFileSync(join(state, 'state.json'), JSON.stringify(s));
  };
  const inbox = () => (existsSync(join(state, 'to-t99.log')) ? readFileSync(join(state, 'to-t99.log'), 'utf8').trim().split('\n') : []);
  const base = git(tree, 'rev-parse', 'HEAD');
  const runFolder = join(root, 'run.made');
  mkdirSync(runFolder);
  const recorded = spawnSync(process.execPath, [join(here, '..', '..', 'check-it', 'scripts', 'check-it.mjs'), 'record', '--run-folder', runFolder], { cwd: tree, encoding: 'utf8', windowsHide: true });
  assert.equal(recorded.status, 0, recorded.stderr);
  const issueFile = join(root, 'the-issue.md');
  const issue = join(root, 'run.7.tracker.md');
  writeFileSync(issueFile, 'Do the thing.\n');
  const savedIssue = call(['issue', '--source', issueFile, '--save', issue]);
  assert.equal(savedIssue.status, 0, savedIssue.stderr);
  let texts = 0;
  const textFile = (text) => {
    texts += 1;
    const file = join(root, `text-${texts}.txt`);
    writeFileSync(file, text);
    return file;
  };
  const note = (text) => call(['note', '--text-file', textFile(text), '--worker', NAME, '--report', report]);
  const send = (product, text) => call(['send', '--product', product, '--name', NAME, '--text-file', textFile(text)]);
  return { root, bin, state, tree, report, brief, issueFile, issue, call, hcState, setStatus, inbox, base, runFolder, note, send };
}

const NAME = 'tg-0123abcd-7';
const PRODUCTS = {
  claude: { name: 'Claude', model: 'opus', effort: 'medium', mode: 'skip', answersMidTurn: true, skip },
  codex: { name: 'Codex', model: 'gpt-x', effort: 'high', mode: 'on-request', answersMidTurn: false, skip: codexSkip },
};
const launchArgs = (w, product, extra = []) => {
  const { model, effort, mode } = PRODUCTS[product];
  const hooks = product === 'claude' ? ['--hooks', join(w.root, 'run.stop-hook.json')] : [];
  return ['launch', '--product', product, '--name', NAME, '--tree', w.tree, '--model', model, '--effort', effort, '--mode', mode, '--brief', w.brief, '--conductor', 't99', '--run-folder', w.runFolder, '--issue', w.issue, ...hooks, '--settle', '0', ...extra];
};
const json = (r) => JSON.parse(r.stdout.trim().split('\n')[0]);

test('a Codex worker starts on codex with --no-daemon, its trusted hooks and the brief as its first turn (test double for hc and codex)', { skip: codexSkip }, () => {
  const w = world();
  const r = w.call(launchArgs(w, 'codex'), { FAKE_SCENARIO: 'question' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(json(r).state, 'working');
  const argv = JSON.parse(readFileSync(join(w.state, 'argv-codex.json'), 'utf8'));
  const hook = `${process.execPath} ${join(here, 'codex-hook.mjs')} ${w.brief}`;
  assert.deepEqual(argv, [
    '--no-daemon', '-m', 'gpt-x', '-c', 'model_reasoning_effort="high"', '-a', 'on-request', '-s', 'workspace-write', '--add-dir', dirname(w.brief),
    '--dangerously-bypass-hook-trust',
    '-c', `hooks.Stop=[{hooks=[{type="command",command="hc send t99 'turn ended' >/dev/null"}]}]`,
    '-c', `hooks.PreToolUse=[{matcher="^(Bash|apply_patch)$",hooks=[{type="command",command="${hook}",timeout=30}]}]`,
    `Read ${w.brief} and do what it says.`,
  ]);
  assert.equal(readFileSync(join(w.state, 'brief-seen.md'), 'utf8'), readFileSync(w.brief, 'utf8'));
});


for (const product of Object.keys(PRODUCTS)) {
  test(`a question a ${PRODUCTS[product].name} worker relays reaches the conductor, and the answer is sent ${PRODUCTS[product].answersMidTurn ? 'even mid-turn' : 'only between turns'} (test double for hc and ${product})`, { skip: PRODUCTS[product].skip }, () => {
    const w = world();
    assert.equal(w.call(launchArgs(w, product), { FAKE_SCENARIO: 'question' }).status, 0);
    const [arrived] = w.inbox();
    assert.equal(arrived, `<hc from="t1 ${NAME}">question ${w.report}</hc>`);
    const n = w.note(arrived);
    assert.equal(n.status, 0, n.stderr);
    assert.deepEqual(json(n), { kind: 'question', from: 'worker', address: 't1', name: NAME, path: w.report, findings: { expected: join(w.root, 'run.7.findings.md'), there: false, elsewhere: [] }, problems: [] });

    if (!PRODUCTS[product].answersMidTurn) {
      const early = w.send(product, 'Name it widget.');
      assert.equal(early.status, 4);
      assert.match(early.stderr, /mid-turn/);
      assert.deepEqual(w.hcState().terminals.t1.inbox, []);
      w.setStatus(NAME, { app: product, state: 'done' });
    }
    const answered = w.send(product, 'Name it widget.');
    assert.equal(answered.status, 0, answered.stderr);
    assert.deepEqual(w.hcState().terminals.t1.inbox, ['Name it widget.']);
  });

  test(`a done report from a ${PRODUCTS[product].name} worker is checked against its commit and the tree before the worker is ended, and ending it twice is not reported as done (test double for hc and ${product})`, { skip: PRODUCTS[product].skip }, () => {
    const w = world();
    assert.equal(w.call(launchArgs(w, product), { FAKE_SCENARIO: 'done' }).status, 0);
    const [arrived] = w.inbox();
    const n = w.note(arrived);
    assert.equal(n.status, 0, n.stderr);
    assert.equal(json(n).kind, 'done');

    const head = git(w.tree, 'rev-parse', 'HEAD');
    const v = w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base, '--run-folder', w.runFolder]);
    assert.equal(v.status, 0, v.stderr);
    const { ok, commit, files, problems } = json(v);
    assert.deepEqual({ ok, commit, files, problems }, { ok: true, commit: head, files: ['feature.txt'], problems: [] });
    const noFolder = w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base]);
    assert.equal(noFolder.status, 1);
    assert.match(noFolder.stderr, /--run-folder is required/);

    writeFileSync(join(w.tree, 'stray.txt'), 'left behind\n');
    const dirty = w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base, '--run-folder', w.runFolder]);
    assert.equal(dirty.status, 1);
    assert.deepEqual(json(dirty).problems, ['the tree is not clean: stray.txt']);
    const runFolder = join(w.root, 'after-stray.made');
    mkdirSync(runFolder);
    const recorded = spawnSync(process.execPath, [join(here, '..', '..', 'check-it', 'scripts', 'check-it.mjs'), 'record', '--run-folder', runFolder], { cwd: w.tree, encoding: 'utf8', windowsHide: true });
    assert.equal(recorded.status, 0, recorded.stderr);
    const leftOut = w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base, '--run-folder', runFolder]);
    assert.equal(leftOut.status, 0, leftOut.stderr);
    writeFileSync(join(w.tree, 'another.txt'), 'after the record\n');
    const unrecorded = w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base, '--run-folder', runFolder]);
    assert.equal(unrecorded.status, 1);
    assert.deepEqual(json(unrecorded).problems, ['the tree is not clean: another.txt']);
    rmSync(join(w.tree, 'stray.txt'));
    rmSync(join(w.tree, 'another.txt'));

    const e = w.call(['end', '--name', NAME, '--run-folder', w.runFolder]);
    assert.equal(e.status, 0, e.stderr);
    assert.deepEqual(w.hcState().terminals, {});
    const again = w.call(['end', '--name', NAME, '--run-folder', w.runFolder]);
    assert.equal(again.status, 1);
    assert.match(again.stderr, /no terminal is named tg-0123abcd-7, live or finished; nothing was ended/);
  });

  test(`a ${PRODUCTS[product].name} worker that exits at startup, or waits at a startup dialog, is never reported as working, and Claude Code's folder-trust dialog is reported as the prompt hc says it is (test double for hc and ${product})`, { skip: PRODUCTS[product].skip }, () => {
    const w = world();
    const crashed = w.call(launchArgs(w, product), { FAKE_SCENARIO: 'crash' });
    assert.equal(crashed.status, 1);
    assert.equal(json(crashed).state, 'exited');
    assert.match(json(crashed).screen, /boom: could not load its config/);
    assert.match(crashed.stderr, /did not start: it exited \(exit 1\)/);
    assert.equal(w.call(['end', '--name', NAME, '--run-folder', w.runFolder]).status, 0);

    const waiting = w.call(launchArgs(w, product), { FAKE_SCENARIO: 'dialog' });
    if (product === 'claude') {
      assert.equal(waiting.status, 3, waiting.stderr);
      assert.equal(json(waiting).state, 'blocked');
      assert.deepEqual(json(waiting).status, { app: 'claude-code', kind: 'permission', msg: 'trust this folder', state: 'blocked' });
      assert.match(json(waiting).screen, /Yes, I trust this folder/);
      assert.match(waiting.stderr, /has not begun its brief: it waits at a prompt hc reports as blocked/);
    } else {
      assert.equal(waiting.status, 2, waiting.stderr);
      assert.equal(json(waiting).state, 'unknown');
      assert.match(json(waiting).screen, /Hooks need review/);
      assert.match(waiting.stderr, /has not reported a turn under way/);
    }
  });

  test(`a ${PRODUCTS[product].name} worker whose brief may be under way but whose status is not working at the end of the watch is reported as not known yet, with its screen, and never as a dialog (test double for hc and ${product})`, { skip: PRODUCTS[product].skip }, () => {
    const w = world();
    for (const [scenario, status] of [['starting', { app: product, state: 'idle' }], ['unreported', null]]) {
      const r = w.call(launchArgs(w, product), { FAKE_SCENARIO: scenario });
      assert.equal(r.status, 2, `${scenario}: ${r.stderr}`);
      assert.equal(json(r).state, 'unknown');
      assert.deepEqual(json(r).status, status);
      assert.match(json(r).screen, /Working…/);
      assert.doesNotMatch(r.stderr, /has not begun its brief|shows a startup dialog/);
      assert.match(r.stderr, /has not reported a turn under way within 0 s/);
      assert.match(r.stderr, /Do not send it the task line while its turn may be under way/);
      assert.match(r.stderr, /put the screen above and the address to the person now/);
      assert.equal(w.call(['end', '--name', NAME, '--run-folder', w.runFolder]).status, 0);
    }
    const slow = w.call(launchArgs(w, product, ['--settle', '5']), { FAKE_SCENARIO: 'slow' });
    assert.equal(slow.status, 0, slow.stderr);
    assert.equal(json(slow).state, 'working');
  });

  test(`worker text with quotes in it reaches a ${PRODUCTS[product].name} worker as written and runs nothing (test double for hc and ${product})`, { skip: PRODUCTS[product].skip }, () => {
    const w = world();
    assert.equal(w.call(launchArgs(w, product), { FAKE_SCENARIO: 'question' }).status, 0);
    w.setStatus(NAME, { app: product, state: 'done' });
    const quoted = `it said 'a' got '$(touch ${join(w.root, 'ran')})' and "b"`;
    const sent = w.send(product, quoted);
    assert.equal(sent.status, 0, sent.stderr);
    assert.deepEqual(w.hcState().terminals.t1.inbox, [quoted]);
    assert.ok(!existsSync(join(w.root, 'ran')));
  });

  test(`a --settle that is not a number of seconds starts no ${PRODUCTS[product].name} worker (test double for hc and ${product})`, { skip: PRODUCTS[product].skip }, () => {
    const w = world();
    for (const settle of ['nope', '-1']) {
      const r = w.call([...launchArgs(w, product).slice(0, -2), '--settle', settle], { FAKE_SCENARIO: 'question' });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /--settle takes a number of seconds; nothing was started/);
      assert.equal(r.stdout, '');
      assert.deepEqual(w.hcState().terminals, {});
    }
  });
}

test('no Codex worker starts where codex is missing, from this PATH or from the one hc starts programs with, or where its model, effort or permission mode is not Codex\'s own (test double for hc and codex)', { skip: codexSkip }, () => {
  const missing = world({ codex: false });
  const r = missing.call(launchArgs(missing, 'codex'));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /codex is not on PATH, so no Codex worker can start; nothing was started/);
  assert.deepEqual(missing.hcState().terminals, {});

  const w = world();
  const elsewhere = join(w.root, 'daemon-bin');
  mkdirSync(elsewhere);
  const hidden = w.call(launchArgs(w, 'codex'), { FAKE_HC_PATH: elsewhere, FAKE_SCENARIO: 'question' });
  assert.equal(hidden.status, 1);
  assert.match(hidden.stderr, /spawn_failed: .* codex is not on the PATH hc starts programs with/);
  assert.deepEqual(w.hcState().terminals, {});

  for (const [args, said] of [
    [['--model', 'gpt-nope'], /Codex lists no model named gpt-nope, so the worker was not started, and no other is put in its place; it lists gpt-x/],
    [['--effort', 'ultra'], /Codex's gpt-x takes no effort ultra, so the worker was not started, and no other is put in its place; it takes medium, high/],
    [['--mode', 'auto'], /Codex has no permission mode named auto, and nothing is mapped onto it from another product. Codex's choices: yolo \(--yolo\); approve-for-me \(--approve-for-me\); on-request \(-a on-request -s workspace-write\); what each does is thegraph-herdr\/SKILL\.md's permission table/],
  ]) {
    const refused = w.call([...launchArgs(w, 'codex'), ...args]);
    assert.equal(refused.status, 1, args.join(' '));
    assert.match(refused.stderr, said);
    assert.deepEqual(w.hcState().terminals, {});
  }
});

test('no Claude worker starts where claude is missing from the PATH hc starts programs with (test double for hc)', { skip }, () => {
  const w = world({ codex: false, claude: false });
  const r = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /spawn_failed: .* claude is not on the PATH hc starts programs with/);
  if (windows) assert.match(r.stderr, /claude\.exe\.nvm-retired-.*nvm reshim.*docs\/environment\/windows\.md.*Nothing is running/s);
  else assert.doesNotMatch(r.stderr, /reshim/);
  assert.deepEqual(w.hcState().terminals, {});
});

test('a worker that exits mid-run, and a report that is missing, empty, names no commit of its own or names another path, are each reported as what they are and never as done (test double for hc)', { skip }, () => {
  const w = world();
  const exit = w.note(`<hc>t1 ${NAME} exited (exit 3). Last lines:\nbye\nRead: hc read t1</hc>`);
  assert.equal(exit.status, 0, exit.stderr);
  assert.deepEqual(json(exit), { kind: 'exit', from: 'hc', address: 't1', name: NAME, problems: [] });
  const stray = w.note(`<hc from="t1 ${NAME}">done /tmp/elsewhere.md</hc>`);
  assert.equal(stray.status, 1);
  assert.match(json(stray).problems[0], /names \/tmp\/elsewhere\.md, not the brief's report/);
  const other = w.note(`<hc from="t2 tg-0123abcd-8">done ${w.report}</hc>`);
  assert.equal(other.status, 1);
  assert.match(json(other).problems[0], /comes from tg-0123abcd-8, not tg-0123abcd-7/);
  const chatter = w.note(`<hc from="t1 ${NAME}">all good, finished</hc>`);
  assert.equal(chatter.status, 2);
  assert.equal(json(chatter).kind, 'unknown');

  const verify = () => w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base, '--run-folder', w.runFolder]);
  const none = verify();
  assert.equal(none.status, 1);
  assert.match(none.stderr, /there is no report at/);
  writeFileSync(w.report, '## Carried\n\n## Result\n\n');
  assert.equal(verify().status, 1);
  assert.match(verify().stderr, /no ## Result to check/);
  writeFileSync(w.report, '## Result\nI committed it, honest.\n');
  assert.deepEqual(json(verify()).problems, ['its ## Result has no line of its own `Commit: <hash>`']);
  writeFileSync(w.report, `## Result\nCommitted ${w.base}.\n`);
  assert.deepEqual(json(verify()).problems, ['its ## Result has no line of its own `Commit: <hash>`']);
  writeFileSync(w.report, `## Result\nBase Commit: ${w.base}\n`);
  assert.deepEqual(json(verify()).problems, ['its ## Result has no line of its own `Commit: <hash>`']);
  writeFileSync(w.report, '## Result\nCommit: 0123456789abcdef\n');
  const unknown = json(verify());
  assert.deepEqual(unknown.problems, ['its ## Result line `Commit: 0123456789abcdef` names no commit this repository has']);
  assert.equal(unknown.commit, null);
  writeFileSync(w.report, `## Result\nCommit: ${w.base.slice(0, 7)}\n`);
  const earlier = verify();
  assert.equal(earlier.status, 1);
  assert.match(json(earlier).problems[0], /does not come after .*, where this worker started, so it is not this worker's/);
  git(w.tree, 'checkout', '-q', '-b', 'side');
  writeFileSync(join(w.tree, 'side.txt'), 'side\n');
  git(w.tree, 'add', 'side.txt');
  git(w.tree, 'commit', '-q', '-m', 'side');
  const side = git(w.tree, 'rev-parse', 'HEAD');
  git(w.tree, 'checkout', '-q', '-');
  writeFileSync(w.report, `## Result\nCommit: ${side}\n`);
  assert.match(json(verify()).problems[0], /is not on the run's branch/);
});

test('the Claude route runs through the same script: the hooks file is the one SKILL.md shows and claude starts as before (test double for hc and claude)', { skip }, () => {
  const w = world({ codex: false });
  const hooks = join(w.root, 'run.stop-hook.json');
  const r = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'done' });
  assert.equal(r.status, 0, r.stderr);
  const shown = readFileSync(join(here, '..', 'SKILL.md'), 'utf8').match(/```json\r?\n\s*(\{"hooks".*\})\r?\n\s*```/)[1].replaceAll('<$HC_TERMINAL_ID>', 't99').replaceAll('<node>', windows ? process.execPath.replaceAll('\\', '/') : process.execPath).replaceAll('<brief>', windows ? w.brief.replaceAll('\\', '/') : w.brief);
  assert.deepEqual(JSON.parse(readFileSync(hooks, 'utf8')), JSON.parse(shown));
  const guard = JSON.parse(readFileSync(hooks, 'utf8')).hooks.PreToolUse[0].hooks[0].command;
  const home = join(w.root, 'home');
  mkdirSync(join(home, '.claude', 'skills'), { recursive: true });
  symlinkSync(join(here, '..', '..', 'check-it'), join(home, '.claude', 'skills', 'check-it'), 'junction');
  const shell = windows ? [join(gitDir, '..', '..', 'bin', 'bash.exe'), join(gitDir, '..', 'bin', 'bash.exe')].find((p) => existsSync(p)) : 'bash';
  assert.ok(shell, `no Git Bash beside ${gitDir}, the shell Claude Code runs a hook command in on Windows`);
  const guarded = (command) => spawnSync(shell, ['-c', guard], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8', windowsHide: true, env: { ...process.env, HOME: home } });
  const plain = guarded('git status');
  assert.equal(plain.status, 0, plain.stderr);
  assert.equal(guarded('taskkill //F //IM python.exe').status, 2);
  assert.equal(guarded('npm test').status, 2);
  writeFileSync(w.brief, `${readFileSync(w.brief, 'utf8')}\nTest suite and lanes the person agreed to: \`npm test\`\n`);
  assert.equal(guarded('npm test').status, 0);
  assert.equal(guarded('cargo test --workspace').status, 2);
  assert.deepEqual(JSON.parse(readFileSync(join(w.state, 'argv-claude.json'), 'utf8')), [
    '--model', 'opus', '--effort', 'medium', '--dangerously-skip-permissions', '--settings', hooks, `Read ${w.brief} and do what it says.`,
  ]);
  for (const [mode, flags] of [['auto', ['--permission-mode', 'auto']], ['manual', ['--permission-mode', 'manual']]]) {
    const other = world({ codex: false });
    assert.equal(other.call(['launch', '--product', 'claude', '--name', NAME, '--tree', other.tree, '--model', 'opus', '--effort', 'medium', '--mode', mode, '--brief', other.brief, '--conductor', 't99', '--run-folder', other.runFolder, '--issue', other.issue, '--hooks', hooks, '--settle', '0'], { FAKE_SCENARIO: 'question' }).status, 0);
    assert.deepEqual(JSON.parse(readFileSync(join(other.state, 'argv-claude.json'), 'utf8')).slice(4, 4 + flags.length), flags);
  }
  const yolo = w.call(['launch', '--product', 'claude', '--name', 'tg-0123abcd-9', '--tree', w.tree, '--model', 'opus', '--effort', 'medium', '--mode', 'yolo', '--brief', w.brief, '--conductor', 't99', '--run-folder', w.runFolder, '--issue', w.issue, '--hooks', hooks]);
  assert.equal(yolo.status, 1);
  assert.match(yolo.stderr, /Claude Code has no permission mode named yolo/);

  const [arrived] = w.inbox();
  assert.equal(json(w.note(arrived)).kind, 'done');
  assert.equal(w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base, '--run-folder', w.runFolder]).status, 0);

  w.setStatus(NAME, { app: 'claude', state: 'done' });
  const s = w.hcState();
  s.terminals.t1.screen = '❯ Message @proving-agent…';
  writeFileSync(join(w.state, 'state.json'), JSON.stringify(s));
  const toAgent = w.send('claude', 'yes');
  assert.equal(toAgent.status, 4);
  assert.match(toAgent.stderr, /input line reads Message @proving-agent…, so a send would reach that subagent/);
  assert.deepEqual(w.hcState().terminals.t1.inbox, []);
  assert.equal(w.call(['end', '--name', NAME, '--run-folder', w.runFolder]).status, 0);
});

const held = (w, ...terminals) => {
  const s = w.hcState();
  s.next = 50;
  for (const t of terminals) s.terminals[t.address] = { name: NAME, argv: [], cwd: w.tree, status: null, turn: 1, exit_code: null, screen: '', inbox: [], ...t };
  writeFileSync(join(w.state, 'state.json'), JSON.stringify(s));
};

test('end kills and removes by address every terminal under the worker\'s name, finished and live, and leaves other names alone (test double for hc)', { skip }, () => {
  const w = world();
  held(w,
    { address: 't6c', state: 'finished', reason: 'stopped_by_restart' },
    { address: 't6d', state: 'live', status: { app: 'claude', state: 'done' } },
    { address: 't6e', name: 'tg-0123abcd-8', state: 'live' });
  const e = w.call(['end', '--name', NAME, '--run-folder', w.runFolder]);
  assert.equal(e.status, 0, e.stderr);
  assert.deepEqual(json(e), { ended: NAME, removed: ['t6c', 't6d'] });
  const calls = readFileSync(join(w.state, 'calls.log'), 'utf8').trim().split('\n');
  assert.deepEqual(calls.filter((c) => /^(kill|rm) /.test(c)), ['rm t6c', 'kill t6d', 'rm t6d']);
  assert.deepEqual(Object.keys(w.hcState().terminals), ['t6e']);
  assert.equal(w.hcState().terminals.t6e.state, 'live');
});

const checkItCommit = (w, ...args) => {
  const message = join(w.runFolder, 'message.txt');
  writeFileSync(message, 'a doc\n');
  return spawnSync(process.execPath, [join(here, '..', '..', 'check-it', 'scripts', 'check-it.mjs'), 'commit', '--run-folder', w.runFolder, '-F', message, ...args], {
    cwd: w.tree, encoding: 'utf8', windowsHide: true,
    env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'commit.gpgsign', GIT_CONFIG_VALUE_0: 'false' },
  });
};

test('while a worker is under way a commit names its paths or says --all, so the conductor takes none of the worker\'s files, and end lifts it (test double for hc and claude)', { skip }, () => {
  const w = world({ codex: false });
  assert.equal(w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' }).status, 0);
  writeFileSync(join(w.tree, 'base.txt'), 'the worker is not done\n');
  writeFileSync(join(w.tree, 'half.txt'), 'the worker is not done\n');
  writeFileSync(join(w.tree, 'doc.md'), 'the conductor wrote this\n');
  const bare = checkItCommit(w);
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, /tg-0123abcd-7 is under way/);
  assert.equal(git(w.tree, 'rev-parse', 'HEAD'), w.base);
  const checkIt = (...args) => spawnSync(process.execPath, [join(here, '..', '..', 'check-it', 'scripts', 'check-it.mjs'), ...args], { cwd: w.tree, encoding: 'utf8', windowsHide: true });
  const misplaced = checkIt('name', 'findings', '--run-folder', w.runFolder);
  assert.equal(misplaced.status, 1);
  assert.match(misplaced.stderr, /tg-0123abcd-7 is under way with this run folder.*--sheet/);
  assert.equal(checkIt('name', 'findings', '--sheet', join(w.root, 'run.7.md')).stdout.trim(), join(w.root, 'run.7.findings.md'));
  const named = checkItCommit(w, 'doc.md');
  assert.equal(named.status, 0, named.stderr);
  assert.equal(git(w.tree, 'show', '--name-only', '--format=', 'HEAD'), 'doc.md');
  const whole = checkItCommit(w, '--all');
  assert.equal(whole.status, 0, whole.stderr);
  assert.equal(git(w.tree, 'show', '--name-only', '--format=', 'HEAD'), 'base.txt\nhalf.txt');
  assert.equal(w.call(['end', '--name', NAME, '--run-folder', w.runFolder]).status, 0);
  writeFileSync(join(w.tree, 'base.txt'), 'after\n');
  assert.equal(checkItCommit(w).status, 0);
});

test('a worker that did not start leaves no mark, and end clears the mark of one hc no longer lists (test double for hc and claude)', { skip }, () => {
  const none = world({ codex: false, claude: false });
  assert.equal(none.call(launchArgs(none, 'claude')).status, 1);
  writeFileSync(join(none.tree, 'base.txt'), 'changed\n');
  assert.equal(checkItCommit(none).status, 0);

  const w = world({ codex: false });
  assert.equal(w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' }).status, 0);
  rmSync(join(w.state, 'state.json'));
  assert.equal(w.call(['end', '--name', NAME, '--run-folder', w.runFolder]).status, 1);
  writeFileSync(join(w.tree, 'base.txt'), 'changed\n');
  assert.equal(checkItCommit(w).status, 0);
});

test('launch and end need the run folder, and launch one that is there (test double for hc)', { skip }, () => {
  const w = world();
  assert.match(w.call(['end', '--name', NAME]).stderr, /--run-folder is required/);
  const gone = w.call([...launchArgs(w, 'claude'), '--run-folder', join(w.root, 'gone.made')]);
  assert.equal(gone.status, 1);
  assert.match(gone.stderr, /the run folder .*gone\.made is not a folder; nothing was started/);
  assert.deepEqual(w.hcState().terminals, {});
});

const onGitHub = (w, issues) => writeFileSync(join(w.state, 'gh.json'), JSON.stringify(issues));
const comment = (body, createdAt = '2026-01-02T00:00:00Z') => ({ author: { login: 'someone' }, createdAt, body });
const nothingStarted = (w) => {
  assert.deepEqual(w.hcState().terminals, {});
  assert.equal(existsSync(join(w.root, 'run.stop-hook.json')), false);
  assert.equal(existsSync(join(w.state, 'argv-claude.json')), false);
};

test('launch starts a worker on an issue and a parent that read as they were saved, and on neither where the title, the body, the state or a comment of one changed (test double for hc, gh and claude)', { skip }, () => {
  const child = { title: 'the child', state: 'OPEN', body: 'Do A.\r\nDo B.', comments: [comment('decided: A first')] };
  const parent = { title: 'the parent', state: 'OPEN', body: 'Children.', comments: [] };
  const w = world({ codex: false });
  const both = { 'o/r#7': child, 'o/r#1': parent };
  onGitHub(w, both);
  const saved = w.call(['issue', '--source', 'o/r#7', '--source', 'o/r#1', '--save', w.issue]);
  assert.equal(saved.status, 0, saved.stderr);
  const text = readFileSync(w.issue, 'utf8');
  for (const part of ['the child', 'Do A.\nDo B.', 'decided: A first', 'the parent', 'Children.']) assert.ok(text.includes(part), part);

  const changes = {
    title: [{ ...both, 'o/r#7': { ...child, title: 'another title' } }, /\+.*another title/],
    body: [{ ...both, 'o/r#7': { ...child, body: 'Do A.' } }, /^-Do B\.$/m],
    state: [{ ...both, 'o/r#7': { ...child, state: 'CLOSED' } }, /\+.*CLOSED/],
    'a new comment': [{ ...both, 'o/r#7': { ...child, comments: [...child.comments, comment('B moves away')] } }, /^\+B moves away$/m],
    'an edited comment': [{ ...both, 'o/r#7': { ...child, comments: [comment('decided: B first')] } }, /^\+decided: B first$/m],
    'the parent': [{ ...both, 'o/r#1': { ...parent, comments: [comment('all of it waits')] } }, /^\+all of it waits$/m],
  };
  for (const [what, [issues, shown]] of Object.entries(changes)) {
    onGitHub(w, issues);
    const r = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
    assert.equal(r.status, 4, `${what}: ${r.stderr}`);
    assert.equal(json(r).state, 'issue changed', what);
    assert.match(json(r).diff, shown, what);
    assert.match(r.stderr, /Nothing was started/, what);
    nothingStarted(w);
    assert.equal(readFileSync(w.issue, 'utf8'), text, what);
  }

  onGitHub(w, { ...both, 'o/r#7': { ...child, body: 'Do A.\nDo B.', labels: ['new'] } });
  const same = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
  assert.equal(same.status, 0, same.stderr);
});

test('saving a changed issue again shows what it replaces, and launch then starts the worker (test double for hc, gh and claude)', { skip }, () => {
  const w = world({ codex: false });
  const issue = { title: 't', state: 'OPEN', body: 'Do A and B.', comments: [] };
  onGitHub(w, { 'o/r#7': issue });
  const first = w.call(['issue', '--source', 'o/r#7', '--save', join(w.root, 'new.md')]);
  assert.equal(json(first).diff, null);
  assert.equal(w.call(['issue', '--source', 'o/r#7', '--save', w.issue]).status, 0);
  onGitHub(w, { 'o/r#7': { ...issue, body: 'Do A.' } });
  assert.equal(w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' }).status, 4);
  const again = w.call(['issue', '--source', 'o/r#7', '--save', w.issue]);
  assert.equal(again.status, 0, again.stderr);
  assert.match(json(again).diff, /^-Do A and B\.$/m);
  assert.equal(w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' }).status, 0);
});

const onGitLab = (w, issues) => writeFileSync(join(w.state, 'glab.json'), JSON.stringify(issues));
const note = (body, system = false) => ({ author: { username: 'someone' }, created_at: '2026-01-02T00:00:00Z', body, system });

test('an issue on GitLab is given by its URL and compared the same way, every page of its comments included and the notes GitLab writes itself left out (test double for hc, glab and claude)', { skip }, () => {
  const url = 'https://git.example.com/group/sub/project/-/issues/7';
  const key = 'git.example.com group/sub/project#7';
  const issue = { title: 'the child', state: 'opened', description: 'Do A.', notes: Array.from({ length: 150 }, (_, i) => note(`comment ${i}`)) };
  const w = world({ codex: false });
  onGitLab(w, { [key]: issue });
  const saved = w.call(['issue', '--source', url, '--save', w.issue]);
  assert.equal(saved.status, 0, saved.stderr);
  const text = readFileSync(w.issue, 'utf8');
  for (const part of ['the child', 'State: opened', 'Do A.', 'Comment by someone', 'comment 149']) assert.ok(text.includes(part), part);

  const changes = {
    title: [{ title: 'another title' }, /\+.*another title/],
    body: [{ description: 'Do B.' }, /^\+Do B\.$/m],
    state: [{ state: 'closed' }, /\+.*closed/],
    'the last comment': [{ notes: [...issue.notes.slice(0, -1), note('edited')] }, /^\+edited$/m],
    'a new comment': [{ notes: [...issue.notes, note('B moves away')] }, /^\+B moves away$/m],
  };
  for (const [what, [change, shown]] of Object.entries(changes)) {
    onGitLab(w, { [key]: { ...issue, ...change } });
    const r = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
    assert.equal(r.status, 4, `${what}: ${r.stderr}`);
    assert.match(json(r).diff, shown, what);
    nothingStarted(w);
  }

  for (const unread of [{}, { [key]: { ...issue, notesFail: true } }]) {
    onGitLab(w, unread);
    const r = w.call(launchArgs(w, 'claude'));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /issues\/7 could not be read: Unauthenticated\..*nothing was started/s);
    nothingStarted(w);
  }

  const labelled = { ...issue, notes: [...Array.from({ length: 100 }, () => note('added ~bug label', true)), ...issue.notes] };
  for (const ignoresFilter of [false, true]) {
    onGitLab(w, { [key]: { ...labelled, ignoresFilter } });
    const same = w.call(['issue', '--source', url, '--save', w.issue]);
    assert.equal(same.status, 0, same.stderr);
    assert.equal(readFileSync(w.issue, 'utf8'), text);
  }
  const same = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
  assert.equal(same.status, 0, same.stderr);
});

test('a GitLab URL copied from a comment, or with no description behind it, is read (test double for hc and glab)', { skip }, () => {
  const w = world({ codex: false });
  onGitLab(w, { 'git.example.com:8443 g/p#7': { title: 'bare', state: 'opened', description: null, notes: [] } });
  for (const tail of ['issues/7#note_12', 'issues/7/', 'work_items/7?x=1']) {
    const r = w.call(['issue', '--source', `https://git.example.com:8443/g/p/-/${tail}`, '--save', w.issue]);
    assert.equal(r.status, 0, `${tail}: ${r.stderr}`);
    assert.match(readFileSync(w.issue, 'utf8'), /bare/, tail);
  }
});

test('an issue GitHub has no repository for is told how one on GitLab is given (test double for hc and gh)', { skip }, () => {
  const w = world({ codex: false });
  onGitHub(w, { unknown: true });
  const r = w.call(['issue', '--source', 'group/project#7', '--save', w.issue]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Could not resolve to a Repository.*by its whole URL, https:.*\/-\/issues\//);
});

test('a change of several megabytes is still shown (test double for hc)', { skip }, () => {
  const w = world({ codex: false });
  writeFileSync(w.issueFile, 'a line of a long issue\n'.repeat(100000));
  const r = w.call(['issue', '--source', w.issueFile, '--save', w.issue]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(json(r).diff.length > 2_000_000);
});

test('an issue kept as a file is compared the same way (test double for hc and claude)', { skip }, () => {
  const w = world({ codex: false });
  writeFileSync(w.issueFile, 'Do another thing.\n');
  const r = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
  assert.equal(r.status, 4, r.stderr);
  assert.match(json(r).diff, /^\+Do another thing\.$/m);
  nothingStarted(w);
});

test('launch starts nothing where the issue cannot be read or no saved text is given, and a failed save leaves the saved text (test double for hc and gh)', { skip }, () => {
  const w = world({ codex: false });
  onGitHub(w, { 'o/r#7': { title: 't', state: 'OPEN', body: 'b', comments: [] } });
  assert.equal(w.call(['issue', '--source', 'o/r#7', '--save', w.issue]).status, 0);
  const text = readFileSync(w.issue, 'utf8');
  rmSync(join(w.state, 'gh.json'));
  const unread = w.call(launchArgs(w, 'claude'));
  assert.equal(unread.status, 1);
  assert.match(unread.stderr, /o\/r#7 could not be read.*error connecting.*nothing was started/is);
  const failed = w.call(['issue', '--source', 'o/r#7', '--save', w.issue]);
  assert.equal(failed.status, 1);
  assert.equal(readFileSync(w.issue, 'utf8'), text);
  const args = launchArgs(w, 'claude');
  args.splice(args.indexOf('--issue'), 2);
  const without = w.call(args);
  assert.equal(without.status, 1);
  assert.match(without.stderr, /--issue is required.*worker\.mjs issue/);
  writeFileSync(w.issue, 'written by hand\n');
  const byHand = w.call(launchArgs(w, 'claude'));
  assert.equal(byHand.status, 1);
  assert.match(byHand.stderr, /is not a text worker\.mjs issue saved/);
  for (const source of ['7', '#7', 'r#7', 'o/r', 'notes.md', 'https://git.example.com/-/issues/7', 'https://github.com/o/r/issues/7']) assert.match(w.call(['issue', '--source', source, '--save', w.issue]).stderr, /is neither/, source);
  nothingStarted(w);
});

test('end exits 1 naming the address and state of a terminal hc still lists under the name after its removal (test double for hc)', { skip }, () => {
  const w = world();
  held(w,
    { address: 't1m7', state: 'finished', reason: 'stopped_by_restart', stays: true },
    { address: 't1mj', state: 'live' });
  const e = w.call(['end', '--name', NAME, '--run-folder', w.runFolder]);
  assert.equal(e.status, 1);
  assert.match(e.stderr, /still lists t1m7 \(finished\) under tg-0123abcd-7/);
  assert.doesNotMatch(e.stderr, /t1mj/);
  assert.deepEqual(Object.keys(w.hcState().terminals), ['t1m7']);
});

test('launch refuses a name a live terminal holds, names its address and what reaches it, and starts and writes nothing (test double for hc)', { skip }, () => {
  const w = world();
  held(w,
    { address: 't6c', state: 'finished', reason: 'stopped_by_restart' },
    { address: 't1p3', state: 'live', status: { app: 'claude', state: 'done' } });
  const r = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /tg-0123abcd-7 is held by the live terminal t1p3: worker\.mjs send --product claude --name tg-0123abcd-7 --text-file <file> reaches it, and worker\.mjs end --name tg-0123abcd-7 --run-folder <run folder> frees the name\. Nothing was started/);
  assert.deepEqual(Object.keys(w.hcState().terminals), ['t6c', 't1p3']);
  assert.equal(existsSync(join(w.root, 'run.stop-hook.json')), false);
  assert.deepEqual(w.inbox(), []);
});

test('send reaches the live terminal a restored worker left beside its finished one, as hc 0.1.23 resolves a shared name (test double for hc)', { skip }, () => {
  const w = world();
  held(w,
    { address: 't8w', state: 'finished', reason: 'exited', exit_code: 0 },
    { address: 't8x', state: 'live', status: { app: 'claude', state: 'done' } });
  const r = w.send('claude', 'go on');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(w.hcState().terminals.t8x.inbox, ['go on']);
  assert.deepEqual(w.hcState().terminals.t8w.inbox, []);
});

for (const reason of ['host_shutdown', 'stopped_by_restart']) {
  test(`launch refuses a name only a finished terminal holds (${reason}), with its reason and the end of its screen, and end clears it for a new launch (test double for hc and claude)`, { skip }, () => {
    const w = world();
    held(w, { address: 't1ny', state: 'finished', reason, exit_code: 1, screen: `claude starting\nSettings file not found: ${join(w.root, 'run.stop-hook.json')}\n\n\n` });
    const refused = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
    assert.equal(refused.status, 1);
    assert.equal(refused.stdout, '');
    assert.match(refused.stderr, new RegExp(`tg-0123abcd-7 is held by finished terminals only: t1ny \\(${reason}\\), whose screen ends:\n {2}claude starting\n {2}Settings file not found: `));
    assert.match(refused.stderr, /worker\.mjs end --name tg-0123abcd-7 --run-folder <run folder> clears them\. Nothing was started/);
    assert.equal(existsSync(join(w.root, 'run.stop-hook.json')), false);
    assert.equal(w.call(['end', '--name', NAME, '--run-folder', w.runFolder]).status, 0);
    const started = w.call(launchArgs(w, 'claude'), { FAKE_SCENARIO: 'question' });
    assert.equal(started.status, 0, started.stderr);
    assert.equal(json(started).state, 'working');
    assert.equal(existsSync(join(w.root, 'run.stop-hook.json')), true);
  });
}

test("the Codex worker's PreToolUse hook refuses a kill by image name with Codex's deny answer and lets an ordinary command through", () => {
  const hook = (command) => spawnSync(process.execPath, [join(here, 'codex-hook.mjs')], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: scratch }), encoding: 'utf8', windowsHide: true });
  const killed = hook('pkill codex');
  assert.equal(killed.status, 0, killed.stderr);
  const answer = JSON.parse(killed.stdout).hookSpecificOutput;
  assert.equal(answer.hookEventName, 'PreToolUse');
  assert.equal(answer.permissionDecision, 'deny');
  assert.match(answer.permissionDecisionReason, /^thegraph-herdr worker on Codex: this command kills processes by image name \(pkill\)/);
  const plain = hook('git status');
  assert.equal(plain.status, 0, plain.stderr);
  assert.equal(plain.stdout, '');
});

test('a Claude worker that ends a turn while its check-it review runs in the background wakes no one, and any other turn end does', () => {
  const script = join(here, 'waits-on-review.mjs');
  const waits = (input) => spawnSync(process.execPath, [script], { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', windowsHide: true }).status;
  const shell = (command) => ({ id: 'b1', type: 'shell', status: 'running', description: 'x', command });
  assert.equal(waits({ hook_event_name: 'Stop', background_tasks: [shell('npm run dev'), shell('node "C:/x y/check-it/scripts/check-it.mjs" review reviewer --caller claude')] }), 0);
  assert.equal(waits({ hook_event_name: 'Stop', background_tasks: [shell('node ~/.claude/skills/check-it/scripts/check-it.mjs review reviewer')] }), 0);
  for (const input of [
    { hook_event_name: 'Stop', background_tasks: [] }, { hook_event_name: 'Stop' }, '', 'not json', 'null',
    { hook_event_name: 'Stop', background_tasks: [shell('npm run dev')] },
    { hook_event_name: 'Stop', background_tasks: [shell('node /x/check-it.mjs range --run-folder /y/review')] },
    { hook_event_name: 'Stop', background_tasks: [{ id: 'a', type: 'subagent', status: 'running', description: 'check-it.mjs review' }] },
  ]) assert.equal(waits(input), 1, JSON.stringify(input));
});

const reported = (w, { files = {}, message = 'add things\n', brief = 'none', sections = '' } = {}) => {
  writeFileSync(w.brief, `Conductor terminal: t99\n${brief === null ? '' : `Human checks: ${brief}\n`}`);
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(join(w.tree, name)), { recursive: true });
    writeFileSync(join(w.tree, name), body);
  }
  git(w.tree, 'add', '-A');
  git(w.tree, 'commit', '-q', '--allow-empty', '-m', message);
  writeFileSync(w.report, `${sections}\n## Result\nCommit: ${git(w.tree, 'rev-parse', 'HEAD')}\n`);
  return w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', w.base, '--run-folder', w.runFolder]);
};

test('verify names each new or moved file whose home the report does not hold, and the run goes on', { skip }, () => {
  const w = world();
  const r = reported(w, {
    files: { 'src/a b.js': 'a\n', 'src/c.js': 'c\n', 'c.js': 'other\n', 'src/한글.js': 'k\n' },
    sections: '## New files\n- `src/a b.js`: beside its caller\n- src/c.js\n\n## Human checks\nnone\n',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(json(r).ok, true);
  assert.deepEqual(json(r).notes, ['no home is written under ## New files for: c.js, src/한글.js']);

  const moved = world();
  git(moved.tree, 'mv', 'base.txt', 'moved.txt');
  assert.deepEqual(json(reported(moved, { sections: '## New files\nnone\n## Human checks\nnone\n' })).notes, ['no home is written under ## New files for: moved.txt']);

  const edited = world();
  const plain = reported(edited, { files: { 'base.txt': 'changed\n' }, sections: '## New files\nnone\n## Human checks\nnone\n' });
  assert.deepEqual([plain.status, json(plain).notes, json(plain).humanChecks], [0, [], []]);

  const silent = world();
  assert.deepEqual(json(reported(silent, { files: { 'base.txt': 'changed\n' }, sections: '## Human checks\nnone\n' })).notes, ['the report has no ## New files, or it is empty: none is written where there is none']);
});

test('verify stops on a commit that closes an issue whose human check is open, and on a report that does not say', { skip }, () => {
  const none = '## New files\nnone\n';
  const open = reported(world(), { message: 'fix it\n\nCloses #7\n', brief: 'measure on macOS', sections: `${none}## Human checks\n- measure on macOS\n` });
  assert.equal(open.status, 1);
  assert.deepEqual(json(open).humanChecks, ['measure on macOS']);
  assert.match(json(open).problems[0], /closes its issue \(`Closes #7`\) while a human check is open: measure on macOS/);

  const kept = reported(world(), { message: 'fix it\n\nRefs #7\n', brief: 'measure on macOS', sections: `${none}## Human checks\n- measure on macOS\n- open: look at the icon\n` });
  assert.equal(kept.status, 0, kept.stderr);
  assert.deepEqual(json(kept).humanChecks, ['measure on macOS', 'look at the icon']);

  const done = reported(world(), { message: 'fix it\n\nCloses #7\n', brief: 'measure on macOS', sections: `${none}## Human checks\n- done: measure on macOS, 12 ms\n` });
  assert.equal(done.status, 0, done.stderr);
  assert.deepEqual(json(done).humanChecks, []);

  const denied = reported(world(), { brief: 'measure on macOS', sections: `${none}## Human checks\nnone\n` });
  assert.equal(denied.status, 1);
  assert.match(json(denied).problems[0], /does not hold, in the brief's own words: measure on macOS$/);

  const partly = reported(world(), { message: 'fix it\n\nCloses #7\n', brief: 'measure on macOS; look at the icon', sections: `${none}## Human checks\n- done: measure on macOS, 12 ms\n` });
  assert.equal(partly.status, 1);
  assert.match(json(partly).problems[0], /does not hold, in the brief's own words: look at the icon$/);

  for (const [brief, text] of [
    ['measure on macOS', "- done: measure on macOS,\n  12 ms on the maintainer's machine"], ['measure on macOS', '- [x] done: Measure on `macOS`, 12 ms'], ['measure on macOS', '- **done:** measure on macOS, 12 ms'],
    ['none', 'none: the tests cover it'], ['none, the tests cover it', 'none'],
  ]) {
    const r = reported(world(), { message: 'fix it\n\nCloses #7\n', brief, sections: `${none}## Human checks\n${text}\n` });
    assert.deepEqual([r.status, json(r).humanChecks], [0, []], `${text}: ${r.stderr}`);
  }

  for (const sections of [none, `${none}## Human checks\n\n`]) {
    const silent = reported(world(), { sections });
    assert.equal(silent.status, 1);
    assert.match(json(silent).problems[0], /has no ## Human checks, or it is empty/);
  }

  const older = reported(world(), { brief: null, sections: none });
  assert.equal(older.status, 0, older.stderr);
  assert.deepEqual(json(older).notes, ['the brief has no line Human checks:, so whether one is open was not checked']);
});

test('a question says whether the findings report is where the conductor reads it, and where one is otherwise', { skip }, () => {
  const w = world();
  const ask = () => { const r = w.note(`<hc from="t1 ${NAME}">question ${w.report}</hc>`); assert.equal(r.status, 0, r.stderr); return json(r).findings; };
  const expected = join(w.root, 'run.7.findings.md');
  assert.deepEqual(ask(), { expected, there: false, elsewhere: [] });
  mkdirSync(join(w.runFolder, 'ab'));
  for (const f of [join(w.runFolder, 'check-it.findings.md'), join(w.runFolder, 'ab', 'check-it.findings.md')]) writeFileSync(f, 'x');
  assert.deepEqual(ask(), { expected, there: false, elsewhere: [join(w.runFolder, 'ab', 'check-it.findings.md'), join(w.runFolder, 'check-it.findings.md')] });
  writeFileSync(expected, 'x');
  assert.deepEqual(ask(), { expected, there: true, elsewhere: [] });
});

test("the Codex worker's PreToolUse hook denies every call, naming the file, where check-it's rules do not load (#211)", () => {
  const copy = mkdtempSync(join(scratch, 'hook-load-'));
  const scripts = join(copy, 'check-it', 'scripts');
  mkdirSync(scripts, { recursive: true });
  mkdirSync(join(copy, 'thegraph-herdr', 'scripts'), { recursive: true });
  for (const name of ['model-run-check.mjs', 'runners.mjs', 'hook-load.mjs']) copyFileSync(join(here, '..', '..', 'check-it', 'scripts', name), join(scripts, name));
  copyFileSync(join(here, 'codex-hook.mjs'), join(copy, 'thegraph-herdr', 'scripts', 'codex-hook.mjs'));
  writeFileSync(join(scripts, 'model-run-check.mjs'), `${readFileSync(join(scripts, 'model-run-check.mjs'), 'utf8')}\nconst broken = input?..file_path;\n`);
  const r = spawnSync(process.execPath, [join(copy, 'thegraph-herdr', 'scripts', 'codex-hook.mjs')], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: scratch }), encoding: 'utf8', windowsHide: true });
  const answer = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(answer.permissionDecision, 'deny');
  assert.match(answer.permissionDecisionReason, /could not load its rules \(\S*model-run-check\.mjs:\d+/);
});

test('a report path with a space and hc\'s own blocked note are each read as what they are (test double for hc)', { skip }, () => {
  const w = world();
  const spaced = '/tmp/my run/7.report.md';
  const textFile = join(w.root, 'spaced.txt');
  writeFileSync(textFile, `<hc from="t1 ${NAME}">done ${spaced}</hc>`);
  const done = w.call(['note', '--text-file', textFile, '--worker', NAME, '--report', spaced]);
  assert.equal(done.status, 0, done.stderr);
  assert.deepEqual(json(done), { kind: 'done', from: 'worker', address: 't1', name: NAME, path: spaced, problems: [] });
  const blocked = w.note(`<hc>t1 ${NAME} is blocked (question)</hc>`);
  assert.equal(blocked.status, 0, blocked.stderr);
  assert.deepEqual(json(blocked), { kind: 'blocked', from: 'hc', address: 't1', name: NAME, problems: [] });
});

test('a report path spelled another way for the same file is the brief\'s report, and another file is not (test double for hc)', { skip }, () => {
  const w = world();
  let spellings = 0;
  const spelled = (path, report = w.report) => {
    spellings += 1;
    const file = join(w.root, `spelled-${spellings}.txt`);
    writeFileSync(file, `<hc from="t1 ${NAME}">done ${path}</hc>`);
    return w.call(['note', '--text-file', file, '--worker', NAME, '--report', report]);
  };
  const folder = dirname(w.report);
  const name = basename(w.report);
  for (const same of [`${folder}${sep}.${sep}${name}`, `${folder}${sep}${sep}${name}`]) {
    const r = spelled(same);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(json(r), { kind: 'done', from: 'worker', address: 't1', name: NAME, path: same, problems: [] });
  }
  const sibling = spelled(join(folder, 'run.8.report.md'));
  assert.equal(sibling.status, 1);
  assert.match(json(sibling).problems[0], /names .*run\.8\.report\.md, not the brief's report/);
  const relativeFile = join(w.root, 'relative.txt');
  writeFileSync(relativeFile, `<hc from="t1 ${NAME}">done ${name}</hc>`);
  const relative = spawnSync(process.execPath, [script, 'note', '--text-file', relativeFile, '--worker', NAME, '--report', w.report], { cwd: folder, encoding: 'utf8', windowsHide: true });
  assert.equal(relative.status, 1, relative.stderr);
  assert.match(json(relative).problems[0], /not the brief's report/);
  const upper = spelled(join(folder, name.toUpperCase()));
  assert.equal(upper.status, windows ? 0 : 1, upper.stderr);
  if (windows) {
    const slashed = w.report.replaceAll('\\', '/');
    const backslashed = spelled(w.report, slashed);
    assert.equal(backslashed.status, 0, backslashed.stderr);
    assert.equal(json(backslashed).path, w.report);
    const drive = w.report[0].toUpperCase() === 'Z' ? 'Y' : 'Z';
    const otherDrive = spelled(`${drive}${w.report.slice(1)}`, slashed);
    assert.equal(otherDrive.status, 1);
  }
});

test('verify refuses a commit made before the worker started that came in through a merge (test double for hc)', { skip }, () => {
  const w = world();
  git(w.tree, 'checkout', '-q', '-b', 'older');
  writeFileSync(join(w.tree, 'older.txt'), 'older\n');
  git(w.tree, 'add', 'older.txt');
  git(w.tree, 'commit', '-q', '-m', 'older');
  const older = git(w.tree, 'rev-parse', 'HEAD');
  git(w.tree, 'checkout', '-q', '-');
  writeFileSync(join(w.tree, 'main.txt'), 'main\n');
  git(w.tree, 'add', 'main.txt');
  git(w.tree, 'commit', '-q', '-m', 'where the worker starts');
  const base = git(w.tree, 'rev-parse', 'HEAD');
  git(w.tree, 'merge', '-q', '--no-edit', 'older');
  writeFileSync(w.report, `## Result\nCommit: ${older}\n`);
  const v = w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', base, '--run-folder', w.runFolder]);
  assert.equal(v.status, 1);
  assert.deepEqual(json(v).problems, [`${older.slice(0, 7)} does not come after ${base.slice(0, 7)}, where this worker started, so it is not this worker's`]);
  const merge = git(w.tree, 'rev-parse', 'HEAD');
  const marked = (line) => {
    writeFileSync(w.report, `## Result\nOn main ${base.slice(0, 9)}, after ${older.slice(0, 9)}.\n${line}\n- check-it passed.\n`);
    return w.call(['verify', '--report', w.report, '--tree', w.tree, '--base', base, '--run-folder', w.runFolder]);
  };
  for (const line of [`Commit: \`${merge.slice(0, 9)}\``, `- Commit: ${merge.slice(0, 9)} (merge older)`, `* Commit: \`${merge.slice(0, 9)}\`.`]) {
    const v = marked(line);
    assert.equal(v.status, 0, `${line}: ${v.stderr}`);
    assert.equal(json(v).commit, merge);
  }
  for (const line of [`Commit: ${merge.slice(0, 9)}zz`, `+ Commit: ${merge.slice(0, 9)}`]) {
    assert.deepEqual(json(marked(line)).problems, ['its ## Result has no line of its own `Commit: <hash>`'], line);
  }
});

test("the Codex worker's hook reads apply_patch's file paths through the ledger rule", () => {
  const ledger = join(scratch, 'kihyun-skills-20261201-1858-b54f0144.md.made.md');
  const patch = (body) => spawnSync(process.execPath, [join(here, 'codex-hook.mjs')], { input: JSON.stringify({ tool_name: 'apply_patch', tool_input: { command: body }, cwd: scratch }), encoding: 'utf8', windowsHide: true });
  const onLedger = patch(`*** Begin Patch\n*** Update File: src/a.js\n@@\n-a\n+b\n*** Update File: ${ledger}\n@@\n-x\n+y\n*** End Patch\n`);
  assert.equal(onLedger.status, 0, onLedger.stderr);
  const answer = JSON.parse(onLedger.stdout).hookSpecificOutput;
  assert.equal(answer.permissionDecision, 'deny');
  assert.match(answer.permissionDecisionReason, /^thegraph-herdr worker on Codex: .*ledger/);
  const plain = patch('*** Begin Patch\n*** Add File: src/b.js\n+b\n*** End Patch\n');
  assert.equal(plain.status, 0, plain.stderr);
  assert.equal(plain.stdout, '');
  const empty = spawnSync(process.execPath, [join(here, 'codex-hook.mjs')], { input: JSON.stringify({ tool_name: 'apply_patch', tool_input: {}, cwd: scratch }), encoding: 'utf8', windowsHide: true });
  assert.equal(JSON.parse(empty.stdout).hookSpecificOutput.permissionDecision, 'deny');
});

let fetched = 0;
function remoteWorld() {
  fetched += 1;
  const root = join(scratch, `f${fetched}`);
  mkdirSync(root);
  const repo = (name, ...files) => {
    const bare = join(root, `${name}.git`);
    git(root, 'init', '-q', '--bare', '-b', 'main', bare);
    const seed = join(root, `${name}-seed`);
    git(root, '-c', 'protocol.file.allow=always', 'clone', '-q', bare, seed);
    for (const f of files) writeFileSync(join(seed, f), `${f}\n`);
    git(seed, 'add', '.');
    git(seed, 'commit', '-q', '-m', `${name} base`);
    git(seed, 'push', '-q', 'origin', 'HEAD:main');
    return { bare, seed };
  };
  const push = (seed, count) => {
    for (let i = 0; i < count; i += 1) git(seed, 'commit', '-q', '--allow-empty', '-m', `upstream ${i}`);
    git(seed, 'push', '-q', 'origin', 'HEAD:main');
  };
  const clone = (bare, name) => {
    const dir = join(root, name);
    git(root, 'clone', '-q', bare, dir);
    return dir;
  };
  const call = (args) => spawnSync(process.execPath, [script, 'fetch', ...args], { encoding: 'utf8', windowsHide: true });
  return { root, repo, push, clone, call };
}

const top = (path) => git(path, 'rev-parse', '--show-toplevel');
const entry = (r, path) => json(r).repositories.find((e) => e.path === top(path));

test('fetch reports a branch behind its remote with the count and exits 2, and one up to date or ahead with exit 0, pulling nothing (local bare remotes)', { skip: !gitDir && 'no git on PATH' }, () => {
  const f = remoteWorld();
  const main = f.repo('main', 'a.txt');
  const tree = f.clone(main.bare, 'tree');
  const head = git(tree, 'rev-parse', 'HEAD');
  const even = f.call(['--tree', tree]);
  assert.equal(even.status, 0, even.stderr);
  assert.deepEqual(entry(even, tree), { path: top(tree), branch: 'main', upstream: 'origin/main', behind: 0, ahead: 0 });
  f.push(main.seed, 3);
  git(tree, 'commit', '-q', '--allow-empty', '-m', 'local');
  const behind = f.call(['--tree', tree]);
  assert.equal(behind.status, 2, behind.stderr);
  assert.deepEqual(entry(behind, tree), { path: top(tree), branch: 'main', upstream: 'origin/main', behind: 3, ahead: 1 });
  assert.equal(json(behind).repositories.length, 1);
  assert.match(behind.stderr, /main is 3 behind origin\/main/);
  assert.equal(git(tree, 'rev-list', '--count', `${head}..HEAD`), '1');
  git(tree, 'reset', '-q', '--hard', 'origin/main');
  git(tree, 'commit', '-q', '--allow-empty', '-m', 'ahead');
  const ahead = f.call(['--tree', tree]);
  assert.equal(ahead.status, 0, ahead.stderr);
  assert.deepEqual(entry(ahead, tree), { path: top(tree), branch: 'main', upstream: 'origin/main', behind: 0, ahead: 1 });
});

test('fetch fetches a branch with no upstream or a detached HEAD and says it has none, says a fetch that fails and an upstream it cannot compare with, with git\'s message, and none makes it fail (local bare remotes)', { skip: !gitDir && 'no git on PATH' }, () => {
  const f = remoteWorld();
  const main = f.repo('main', 'a.txt');
  const tree = f.clone(main.bare, 'tree');
  git(tree, 'checkout', '-q', '-b', 'local-only');
  f.push(main.seed, 1);
  const none = f.call(['--tree', tree]);
  assert.equal(none.status, 0, none.stderr);
  assert.deepEqual(entry(none, tree), { path: top(tree), branch: 'local-only', upstream: null });
  assert.equal(git(tree, 'rev-parse', 'origin/main'), git(main.seed, 'rev-parse', 'HEAD'));
  git(tree, 'checkout', '-q', '--detach');
  f.push(main.seed, 1);
  assert.deepEqual(entry(f.call(['--tree', tree]), tree), { path: top(tree), branch: null, upstream: null });
  assert.equal(git(tree, 'rev-parse', 'origin/main'), git(main.seed, 'rev-parse', 'HEAD'));
  git(tree, 'checkout', '-q', 'main');
  git(tree, 'remote', 'set-url', 'origin', join(f.root, 'gone.git'));
  const offline = f.call(['--tree', tree]);
  assert.equal(offline.status, 0, offline.stderr);
  const e = entry(offline, tree);
  assert.equal(e.branch, 'main');
  assert.equal(e.upstream, 'origin/main');
  assert.match(e.fetch_failed, /gone\.git/);
  assert.equal(e.behind, undefined);
  git(tree, 'remote', 'set-url', 'origin', main.bare);
  git(tree, 'config', 'branch.main.merge', 'refs/heads/nowhere');
  const gone = f.call(['--tree', tree]);
  assert.equal(gone.status, 0, gone.stderr);
  const g = entry(gone, tree);
  assert.equal(g.upstream, 'origin/nowhere');
  assert.match(g.compare_failed, /could not compare main with origin\/nowhere/);
  assert.equal(g.fetch_failed, undefined);
});

test('fetch fetches each git submodule of the tree and each --repo, and reports a submodule behind its remote with exit 2 (local bare remotes)', { skip: !gitDir && 'no git on PATH' }, () => {
  const f = remoteWorld();
  const sub = f.repo('sub', 's.txt');
  const other = f.repo('other', 'o.txt');
  const main = f.repo('main', 'a.txt');
  git(main.seed, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', '-b', 'main', sub.bare, 'deps/sub');
  git(main.seed, 'commit', '-q', '-m', 'add sub');
  git(main.seed, 'push', '-q', 'origin', 'HEAD:main');
  const tree = f.clone(main.bare, 'tree');
  git(tree, '-c', 'protocol.file.allow=always', 'submodule', 'update', '-q', '--init');
  const inTree = join(tree, 'deps', 'sub');
  git(inTree, 'checkout', '-q', 'main');
  const otherTree = f.clone(other.bare, 'other');
  const even = f.call(['--tree', tree, '--repo', otherTree]);
  assert.equal(even.status, 0, even.stderr);
  assert.equal(json(even).repositories.length, 3);
  f.push(sub.seed, 11);
  f.push(other.seed, 2);
  const behind = f.call(['--tree', tree, '--repo', otherTree, '--repo', inTree]);
  assert.equal(behind.status, 2, behind.stderr);
  assert.equal(json(behind).repositories.length, 3);
  assert.deepEqual(entry(behind, inTree), { path: top(inTree), branch: 'main', upstream: 'origin/main', behind: 11, ahead: 0 });
  assert.equal(entry(behind, otherTree).behind, 2);
  assert.equal(entry(behind, tree).behind, 0);
  assert.equal(git(inTree, 'rev-list', '--count', 'HEAD'), '1');
});

test('fetch exits 1 naming what is wrong where the tree or a --repo is missing or no git repository, and fetches nothing (local bare remotes)', { skip: !gitDir && 'no git on PATH' }, () => {
  const f = remoteWorld();
  const main = f.repo('main', 'a.txt');
  const tree = f.clone(main.bare, 'tree');
  const plain = join(f.root, 'plain');
  mkdirSync(plain);
  for (const [args, message] of [
    [[], /--tree is required/],
    [['--tree', join(f.root, 'nowhere')], /is not a folder/],
    [['--tree', plain], /is not in a git repository/],
    [['--tree', tree, '--repo', plain], /is not in a git repository/],
    [['--tree', tree, '--repo', join(f.root, 'nowhere')], /is not a folder/],
  ]) {
    const r = f.call(args);
    assert.equal(r.status, 1, `${args.join(' ')}: ${r.stderr}`);
    assert.match(r.stderr, message);
    assert.equal(r.stdout, '');
  }
});

test("the Codex worker's PreToolUse hook refuses the whole suite until the brief it is given names the command", () => {
  const brief = join(scratch, 'suite.brief.md');
  const hook = (command, ...args) => spawnSync(process.execPath, [join(here, 'codex-hook.mjs'), ...args], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: scratch }), encoding: 'utf8', windowsHide: true });
  writeFileSync(brief, 'Test suite and lanes the person agreed to: none\n');
  for (const args of [[], [brief], [join(scratch, 'missing.md')]]) {
    assert.match(JSON.parse(hook('cargo test --workspace', ...args).stdout).hookSpecificOutput.permissionDecisionReason, /names no test, so it runs the whole suite/);
  }
  writeFileSync(brief, 'Test suite and lanes the person agreed to: `cargo test --workspace`\n');
  assert.equal(hook('cargo test --workspace', brief).stdout, '');
});
