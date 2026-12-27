import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scripts = fileURLToPath(new URL('.', import.meta.url));
const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;
const input = JSON.stringify({ tool_name: 'Bash', cwd: scripts, tool_input: { command: 'git status' } });

function brokenCopy(t) {
  const dir = mkdtempSync(join(tmpdir(), 'check-it-hook-load-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(scripts, dir, { recursive: true, filter: (p) => !p.endsWith('.test.mjs') });
  appendFileSync(join(dir, 'model-run-check.mjs'), '\nconst broken = input?..file_path;\n');
  return dir;
}

const run = (path, ...args) => spawnSync(process.execPath, [path, ...args], { input, encoding: 'utf8', env, windowsHide: true });

test('a Claude Code hook whose module does not load refuses every call, exit 2, and says which file and that a person should be told (#211)', (t) => {
  const dir = brokenCopy(t);
  for (const [hook, args] of [['no-image-kill.mjs', []], ['claude-hook.mjs', [dir, join(dir, 'run.md')]]]) {
    const r = run(join(dir, hook), ...args);
    assert.equal(r.status, 2, `${hook}: ${r.stderr}`);
    assert.match(r.stderr, /could not load its rules/, hook);
    assert.match(r.stderr, /model-run-check\.mjs/, hook);
    assert.match(r.stderr, /every call it checks is refused/, hook);
    assert.match(r.stderr, /tell the person/, hook);
    assert.doesNotMatch(r.stderr, /^\s+at /m, `${hook} prints no stack`);
  }
});

test('the Codex hook whose module does not load denies through its JSON answer, since Codex is not stopped by an exit code (#211)', (t) => {
  const dir = brokenCopy(t);
  const r = run(join(dir, 'codex-hook.mjs'));
  const answer = JSON.parse(r.stdout);
  assert.equal(answer.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(answer.hookSpecificOutput.permissionDecisionReason, /could not load its rules.*model-run-check\.mjs.*every call it checks is refused/s);
});

test('each hook still loads and answers from an unbroken copy', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'check-it-hook-load-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(scripts, dir, { recursive: true, filter: (p) => !p.endsWith('.test.mjs') });
  assert.equal(run(join(dir, 'no-image-kill.mjs')).status, 0);
  assert.equal(run(join(dir, 'codex-hook.mjs')).stdout, '');
});
