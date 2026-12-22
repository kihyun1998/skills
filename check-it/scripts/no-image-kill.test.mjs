import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKER_RULES, decide } from './model-run-check.mjs';

const hook = fileURLToPath(new URL('./no-image-kill.mjs', import.meta.url));
const repo = fileURLToPath(new URL('../..', import.meta.url));
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;
const input = (command, cwd = repo) => JSON.stringify({ tool_name: 'Bash', cwd, tool_input: { command } });
const run = (path, stdin) => spawnSync(process.execPath, [path], { input: stdin, encoding: 'utf8', env, windowsHide: true });

test('the worker hook refuses a kill by image name and lets the reviewer-only rules through', () => {
  const refused = run(hook, input('Stop-Process -Name node'));
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /^thegraph-herdr worker: .*by image name/);
  for (const command of ['cargo clean', 'claude -p x', 'Stop-Process -Id 1234']) {
    const allowed = run(hook, input(command));
    assert.equal(allowed.status, 0, command);
    assert.equal(allowed.stderr, '', command);
  }
});

test('the worker hook still refuses when it is run through a link, as the installed settings run it', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'no-image-kill-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const link = join(dir, 'no-image-kill.mjs');
  symlinkSync(hook, link);
  const refused = run(link, input('pkill node'));
  assert.equal(refused.status, 2);
  assert.equal(refused.stderr.trim(), decide(input('pkill node'), { env, rules: WORKER_RULES, who: 'thegraph-herdr worker' }).message);
});

test('the worker hook refuses a Write, an Edit or a shell rewrite of the run ledger, and lets an append through', () => {
  const ledger = join(tmpdir(), 'thegraph', 'kubeckup-20261128-0912-1a2b3c4d.md.made.md');
  const write = (tool_name) => JSON.stringify({ tool_name, cwd: repo, tool_input: { file_path: ledger, content: 'x' } });
  for (const stdin of [write('Write'), write('Edit'), input(`echo x > "${ledger}"`, tmpdir())]) {
    const refused = run(hook, stdin);
    assert.equal(refused.status, 2, stdin);
    assert.match(refused.stderr, /^thegraph-herdr worker: .*only appended to/);
  }
  const appended = run(hook, input(`echo x >> "${ledger}"`, tmpdir()));
  assert.equal(appended.status, 0, appended.stderr);
});
