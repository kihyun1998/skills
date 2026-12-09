import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKER_RULES, decide } from './model-run-check.mjs';

const script = (file) => fileURLToPath(new URL('./' + file, import.meta.url));
const repo = fileURLToPath(new URL('../..', import.meta.url));
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;
const input = (command, cwd = repo) => JSON.stringify({ tool_name: 'Bash', cwd, tool_input: { command } });
const run = (path, stdin) => spawnSync(process.execPath, [path], { input: stdin, encoding: 'utf8', env, windowsHide: true });

test('the reviewer hook refuses each of the three rules with exit 2 and the reason, and lets a read through with exit 0', () => {
  for (const command of ['claude -p x', 'codex exec x', 'cargo clean', 'taskkill /IM node.exe']) {
    const refused = run(script('no-model-run.mjs'), input(command));
    assert.equal(refused.status, 2, command);
    assert.equal(refused.stderr.trim(), decide(input(command), { env }).message, command);
  }
  const allowed = run(script('no-model-run.mjs'), input('git status'));
  assert.equal(allowed.status, 0);
  assert.equal(allowed.stderr, '');
  assert.equal(allowed.stdout, '');
});

test('the worker hook refuses a kill by image name and lets the reviewer-only rules through', () => {
  const refused = run(script('no-image-kill.mjs'), input('Stop-Process -Name node'));
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /^thegraph-herdr worker: .*#144/);
  for (const command of ['cargo clean', 'claude -p x', 'Stop-Process -Id 1234']) {
    const allowed = run(script('no-image-kill.mjs'), input(command));
    assert.equal(allowed.status, 0, command);
    assert.equal(allowed.stderr, '', command);
  }
});

test('the hooks still refuse when they are run through a link, as the installed agent and settings run them', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'no-model-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [file, command] of [['no-model-run.mjs', 'claude -p x'], ['no-image-kill.mjs', 'pkill node']]) {
    const link = join(dir, file);
    symlinkSync(script(file), link);
    const refused = run(link, input(command));
    assert.equal(refused.status, 2, file);
    assert.equal(refused.stderr.trim(), decide(input(command), file === 'no-model-run.mjs' ? { env } : { env, rules: WORKER_RULES, who: 'thegraph-herdr worker' }).message, file);
  }
});

test('both hooks refuse a Write, an Edit or a shell rewrite of the run ledger, and let an append through', () => {
  const ledger = join(tmpdir(), 'thegraph', 'kubeckup-20261128-0912-1a2b3c4d.md.made.md');
  const write = (tool_name) => JSON.stringify({ tool_name, cwd: repo, tool_input: { file_path: ledger, content: 'x' } });
  for (const [file, who] of [['no-model-run.mjs', 'check-it-reviewer'], ['no-image-kill.mjs', 'thegraph-herdr worker']]) {
    for (const stdin of [write('Write'), write('Edit'), input(`echo x > "${ledger}"`, tmpdir())]) {
      const refused = run(script(file), stdin);
      assert.equal(refused.status, 2, file + ' ' + stdin);
      assert.match(refused.stderr, new RegExp('^' + who + ': .*#138'), file);
    }
    const appended = run(script(file), input(`echo x >> "${ledger}"`, tmpdir()));
    assert.equal(appended.status, 0, file + ' ' + appended.stderr);
  }
});

const reviewerAgent = readFileSync(fileURLToPath(new URL('../agents/check-it-reviewer.md', import.meta.url)), 'utf8');
const reviewerHook = reviewerAgent.match(/^ +command: '((?:[^']|'')*)'\r?$/m)[1].replaceAll("''", "'");
const shell = process.platform === 'win32' ? 'bash' : 'sh';
const forward = (path) => path.replaceAll('\\', '/');

function reviewerHome(t, { node = forward(process.execPath), checkIt = fileURLToPath(new URL('..', import.meta.url)) } = {}) {
  const home = mkdtempSync(join(tmpdir(), 'reviewer-hook-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  mkdirSync(join(home, '.claude', 'skills'), { recursive: true });
  symlinkSync(checkIt, join(home, '.claude', 'skills', 'check-it'), 'junction');
  if (node !== null) writeFileSync(join(home, '.claude', 'check-it-node'), node + '\n');
  return home;
}

const withoutNode = (home, script, stdin = '', nodeDir) => spawnSync(shell, ['-c', 'PATH="/no-node-here${NODE_DIR:+:$(cygpath -u "$NODE_DIR" 2>/dev/null || echo "$NODE_DIR")}"; ' + script], {
  input: stdin, encoding: 'utf8', windowsHide: true, env: { ...env, HOME: home, ...(nodeDir === undefined ? {} : { NODE_DIR: nodeDir }) },
});
const reviewerRun = (home, command, nodeDir) => withoutNode(home, reviewerHook, input(command), nodeDir);

test('the reviewer hook reaches no-model-run.mjs through the node the install recorded, where PATH holds no node', (t) => {
  const home = reviewerHome(t);
  assert.notEqual(withoutNode(home, 'command -v node').status, 0, 'node is still on the PATH the hook is run with');
  const allowed = reviewerRun(home, 'git status');
  assert.equal(allowed.status, 0, allowed.stderr);
  assert.equal(allowed.stderr, '');
  const refused = reviewerRun(home, 'claude -p x');
  assert.equal(refused.status, 2, refused.stderr);
  assert.equal(refused.stderr.trim(), decide(input('claude -p x'), { env }).message);
});

test('where the recorded node is gone, the reviewer hook takes node from PATH', (t) => {
  const home = reviewerHome(t, { node: '/gone/bin/node' });
  const nodeDir = dirname(process.execPath);
  assert.equal(reviewerRun(home, 'git status', nodeDir).status, 0);
  const refused = reviewerRun(home, 'claude -p x', nodeDir);
  assert.equal(refused.status, 2, refused.stderr);
  assert.equal(refused.stderr.trim(), decide(input('claude -p x'), { env }).message);
});

test('the reviewer hook blocks on failure, and fails where it finds no node or no-model-run.mjs cannot load', (t) => {
  assert.match(reviewerAgent, /^ +onFailure: block\r?$/m);
  const noNode = reviewerRun(reviewerHome(t, { node: null }), 'git status');
  assert.notEqual(noNode.status, 0, noNode.stderr);
  const broken = mkdtempSync(join(tmpdir(), 'reviewer-hook-broken-'));
  t.after(() => rmSync(broken, { recursive: true, force: true }));
  mkdirSync(join(broken, 'scripts'));
  copyFileSync(script('no-model-run.mjs'), join(broken, 'scripts', 'no-model-run.mjs'));
  const unloadable = reviewerRun(reviewerHome(t, { checkIt: broken }), 'git status');
  assert.notEqual(unloadable.status, 0, unloadable.stderr);
  assert.match(unloadable.stderr, /model-run-check\.mjs/);
});
