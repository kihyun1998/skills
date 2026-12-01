import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = dirname(here);
const instructions = join(repo, 'docs', 'environment', 'CLAUDE.md');
const INSTALLERS = ['install-skills.sh', 'install-gemini.sh', 'install-mods.sh'];

function fixture(t, real = []) {
  const root = mkdtempSync(join(tmpdir(), 'sync-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const fake = join(root, 'repo'), scripts = join(fake, 'scripts'), home = join(root, 'home'), calls = join(root, 'calls');
  mkdirSync(scripts, { recursive: true }); mkdirSync(home);
  for (const entry of readdirSync(repo, { withFileTypes: true })) {
    if (!entry.isDirectory() || ['scripts', '.git', 'node_modules'].includes(entry.name)) continue;
    symlinkSync(join(repo, entry.name), join(fake, entry.name), process.platform === 'win32' ? 'junction' : 'dir');
  }
  const place = (name) => { copyFileSync(join(here, name), join(scripts, name)); chmodSync(join(scripts, name), 0o755); };
  place('sync.sh');
  for (const name of INSTALLERS) {
    if (real.includes(name)) { place(name); continue; }
    writeFileSync(join(scripts, name), `#!/usr/bin/env bash\nprintf '%s HOME=%s' ${name} "$(cygpath -m "$HOME" 2>/dev/null || echo "$HOME")" >> "$SYNC_CALLS"; for a in "$@"; do printf ' %s' "$a"; done >> "$SYNC_CALLS"; echo >> "$SYNC_CALLS"\n`);
    chmodSync(join(scripts, name), 0o755);
  }
  if (real.includes('install-skills.sh') || real.includes('install-gemini.sh')) place('install-lib.sh');
  const sync = (args) => {
    const script = join(scripts, 'sync.sh');
    const [cmd, argv] = process.platform === 'win32' ? ['bash', [script, ...args]] : [script, args];
    const env = { ...process.env, HOME: home, SYNC_CALLS: calls };
    delete env.CODEX_HOME;
    return spawnSync(cmd, argv, { encoding: 'utf8', env, windowsHide: true });
  };
  const recorded = () => existsSync(calls) ? readFileSync(calls, 'utf8').split('\n').filter(Boolean) : [];
  return { home, sync, recorded };
}

function ok(r) {
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return r.stdout + r.stderr;
}

function lstatSafe(p) {
  try { return lstatSync(p); } catch { return null; }
}

function linksTo(link, target) {
  assert.ok(lstatSafe(link)?.isSymbolicLink(), `${link} is not a link`);
  assert.equal(realpathSync(link), realpathSync(target));
}

const call = (home, name, ...args) => [`${name} HOME=${home.replace(/\\/g, '/')}`, ...args].join(' ');

const SELECTIONS = [
  [[], (h) => [call(h, 'install-skills.sh'), call(h, 'install-gemini.sh'), call(h, 'install-mods.sh')]],
  [['--claude'], (h) => [call(h, 'install-skills.sh', '--claude'), call(h, 'install-mods.sh')]],
  [['--codex'], (h) => [call(h, 'install-skills.sh', '--codex')]],
  [['--antigravity'], (h) => [call(h, 'install-gemini.sh')]],
  [['--claude', '--codex'], (h) => [call(h, 'install-skills.sh', '--claude', '--codex'), call(h, 'install-mods.sh')]],
  [['--codex', '--antigravity'], (h) => [call(h, 'install-skills.sh', '--codex'), call(h, 'install-gemini.sh')]],
  [['--dry-run'], (h) => [call(h, 'install-skills.sh', '--dry-run'), call(h, 'install-gemini.sh', '--dry-run'), call(h, 'install-mods.sh', '--dry-run')]],
  [['-n', '--claude'], (h) => [call(h, 'install-skills.sh', '--dry-run', '--claude'), call(h, 'install-mods.sh', '--dry-run')]],
  [['--codex', '-n'], (h) => [call(h, 'install-skills.sh', '--dry-run', '--codex')]],
  [['--antigravity', '--dry-run'], (h) => [call(h, 'install-gemini.sh', '--dry-run')]],
];

for (const [args, expected] of SELECTIONS) {
  test(`sync ${args.join(' ') || '(no options)'} runs exactly the installers for that selection, with their arguments`, (t) => {
    const { home, sync, recorded } = fixture(t);
    ok(sync(args));
    assert.deepEqual(recorded(), expected(home));
  });
}

test('an unknown option fails with the existing message and runs no installer', (t) => {
  const { sync, recorded } = fixture(t);
  const r = sync(['--antigravity', '--gemini']);
  assert.equal(r.status, 2);
  assert.equal(r.stderr, 'unknown option: --gemini (run install-skills.sh or install-mods.sh for their own flags)\n');
  assert.deepEqual(recorded(), []);
});

test('a default sync exposes the skills and the shared user instructions to Claude Code, Codex and Antigravity', (t) => {
  const { home, sync, recorded } = fixture(t, ['install-skills.sh', 'install-gemini.sh']);
  const out = ok(sync([]));
  assert.match(out, /^\[claude\]$/m); assert.match(out, /^\[codex\]$/m); assert.match(out, /^\[antigravity\]$/m);
  for (const skills of [join(home, '.claude', 'skills'), join(home, '.agents', 'skills'), join(home, '.gemini', 'config', 'skills')]) {
    linksTo(join(skills, 'thegraph'), join(repo, 'thegraph'));
    linksTo(join(skills, 'ki-tdd'), join(repo, 'ki-skills', 'ki-tdd'));
  }
  linksTo(join(home, '.claude', 'CLAUDE.md'), instructions);
  linksTo(join(home, '.codex', 'AGENTS.md'), instructions);
  linksTo(join(home, '.gemini', 'GEMINI.md'), instructions);
  assert.deepEqual(recorded(), [call(home, 'install-mods.sh')]);
});

const skillSource = (name) => [join(repo, name), join(repo, 'ki-skills', name)].find((dir) => existsSync(join(dir, 'SKILL.md')));

function calledBy(root) {
  const seen = new Set();
  const visit = (name) => {
    const dir = skillSource(name);
    assert.ok(dir, `${name} is not a skill in this catalog`);
    const requires = readFileSync(join(dir, 'SKILL.md'), 'utf8').match(/^requires:\s*\[([^\]]*)\]/m)?.[1] ?? '';
    for (const next of requires.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (!seen.has(next)) { seen.add(next); visit(next); }
    }
  };
  visit(root);
  return [...seen].sort();
}

test('a default sync puts thegraph and every skill it calls in Claude Code, Codex and Antigravity, and its openai.yaml, read through the Codex link, carries the block on implicit invocation', (t) => {
  const { home, sync } = fixture(t, ['install-skills.sh', 'install-gemini.sh']);
  ok(sync([]));
  const called = calledBy('thegraph');
  for (const step of ['read-it', 'make-it', 'check-it', 'ask-it', 'lens', 'ki-tdd']) assert.ok(called.includes(step), `thegraph's requires reach ${step}`);
  for (const skills of [join(home, '.claude', 'skills'), join(home, '.agents', 'skills'), join(home, '.gemini', 'config', 'skills')]) {
    for (const name of ['thegraph', ...called]) linksTo(join(skills, name), skillSource(name));
  }
  const policy = readFileSync(join(home, '.agents', 'skills', 'thegraph', 'agents', 'openai.yaml'), 'utf8');
  assert.match(policy, /^policy:\r?\n {2}allow_implicit_invocation: false\r?$/m);
});

const TARGETS = [
  [['--claude'], ['.claude']],
  [['--codex'], ['.agents', '.codex']],
  [['--antigravity'], ['.gemini']],
];

for (const [args, dirs] of TARGETS) {
  test(`sync ${args[0]} writes only under that product's folders`, (t) => {
    const { home, sync } = fixture(t, ['install-skills.sh', 'install-gemini.sh']);
    ok(sync(args));
    assert.deepEqual(readdirSync(home).sort(), dirs);
  });
}

test('a dry-run sync writes nothing in the home and passes --dry-run to the mods', (t) => {
  const { home, sync, recorded } = fixture(t, ['install-skills.sh', 'install-gemini.sh']);
  const out = ok(sync(['--dry-run']));
  assert.match(out, /^\[claude\]$/m); assert.match(out, /^\[codex\]$/m); assert.match(out, /^\[antigravity\]$/m);
  assert.deepEqual(readdirSync(home), []);
  assert.deepEqual(recorded(), [call(home, 'install-mods.sh', '--dry-run')]);
});
