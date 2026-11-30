import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The hook is installed as a path through ~/.claude/skills, a link to this repo,
// so the entry has to run when reached through a link as well as directly.
const here = dirname(fileURLToPath(import.meta.url));
const linked = join(mkdtempSync(join(tmpdir(), 'no-attribution-')), 'scripts');
symlinkSync(here, linked, 'junction');

const call = (entry, input, args = [], cwd = undefined) =>
  spawnSync(process.execPath, [join(entry, 'no-attribution.mjs'), ...args], { input, encoding: 'utf8', cwd });

const trailerCommit = JSON.stringify({
  tool_name: 'Bash',
  cwd: here,
  tool_input: { command: 'git commit -m fix -m "Co-Authored-By: Claude <noreply@anthropic.com>"' },
});

for (const [name, entry] of [['directly', here], ['through a link', linked]]) {
  test(`the hook blocks a trailer when run ${name}`, () => {
    const r = call(entry, trailerCommit);
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /Co-Authored-By/);
  });

  test(`the hook passes a clean command when run ${name}`, () => {
    const r = call(entry, JSON.stringify({ tool_name: 'Bash', cwd: here, tool_input: { command: 'git status' } }));
    assert.equal(r.status, 0, r.stderr);
  });

  test(`the pre-push hook blocks a claude/ branch when run ${name}`, () => {
    const z = '0'.repeat(40);
    const r = call(entry, `refs/heads/x ${'a'.repeat(40)} refs/heads/claude/x ${z}\n`, ['--pre-push']);
    assert.equal(r.status, 1, r.stderr);
  });
}

// A clone whose remote has no branch yet: no fetch can make a remote-tracking ref.
function emptyRemoteClone(message) {
  const root = mkdtempSync(join(tmpdir(), 'no-attribution-empty-'));
  const remote = join(root, 'remote.git');
  const work = join(root, 'work');
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
  git(root, 'init', '-q', '--bare', remote);
  git(root, 'init', '-q', '-b', 'main', work);
  git(work, 'remote', 'add', 'origin', remote);
  git(work, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', message);
  return { work, remote, head: git(work, 'rev-parse', 'HEAD').trim() };
}

for (const [name, message, status] of [['passes a clean history', 'fix', 0], ['blocks a trailer', 'fix\n\nCo-Authored-By: Claude <noreply@anthropic.com>', 1]]) {
  test(`the pre-push hook on a first push to an empty remote ${name}`, () => {
    const { work, remote, head } = emptyRemoteClone(message);
    const r = call(here, `refs/heads/main ${head} refs/heads/main ${'0'.repeat(40)}\n`, ['--pre-push', 'origin', remote], work);
    assert.equal(r.status, status, r.stderr);
  });

  test(`the hook on a first push to an empty remote ${name}`, () => {
    const { work } = emptyRemoteClone(message);
    const input = JSON.stringify({ tool_name: 'Bash', cwd: work, tool_input: { command: 'git push -u origin main' } });
    const r = call(here, input, [], work);
    assert.equal(r.status, status === 0 ? 0 : 2, r.stderr);
  });
}
