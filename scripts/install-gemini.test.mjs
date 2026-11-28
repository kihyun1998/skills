import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync, mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, lstatSync, readlinkSync, symlinkSync, rmSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = dirname(here);
const script = join(here, 'install-gemini.sh');
const lib = join(here, 'install-lib.sh');
const instructions = join(repo, 'docs', 'environment', 'CLAUDE.md');

function scratch(t) {
  const home = mkdtempSync(join(tmpdir(), 'install-gemini-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  return home;
}

function run(home, args) {
  const [cmd, argv] = process.platform === 'win32' ? ['bash', [script, ...args]] : [script, args];
  return spawnSync(cmd, argv, { encoding: 'utf8', env: { ...process.env, HOME: home }, windowsHide: true });
}

function install(home, args = []) {
  const r = run(home, args);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return r.stdout + r.stderr;
}

function linksTo(link, target) {
  assert.ok(lstatSafe(link)?.isSymbolicLink(), `${link} is not a link`);
  assert.equal(realpathSync(link), realpathSync(target));
}

function lstatSafe(p) {
  try { return lstatSync(p); } catch { return null; }
}

function tree(root) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name);
      const st = lstatSync(p);
      if (st.isSymbolicLink()) out.push(`${relative(root, p)} -> ${readlinkSync(p)}`);
      else if (st.isDirectory()) { out.push(`${relative(root, p)}/`); walk(p); }
      else out.push(`${relative(root, p)} = ${readFileSync(p, 'utf8')}`);
    }
  };
  walk(root);
  return out;
}

const skillsOf = (home) => join(home, '.gemini', 'config', 'skills');

test('direct invocation links every Antigravity skill and GEMINI.md, and a second run changes nothing', (t) => {
  const home = scratch(t);
  const first = install(home);
  assert.match(first, /^\[antigravity\]$/m);
  const skills = skillsOf(home);
  for (const name of ['ki-tdd', 'thegraph', 'check-it']) {
    assert.ok(lstatSafe(join(skills, name))?.isSymbolicLink(), `${name} is not linked`);
  }
  linksTo(join(skills, 'ki-tdd'), join(repo, 'ki-skills', 'ki-tdd'));
  linksTo(join(home, '.gemini', 'GEMINI.md'), instructions);
  assert.ok(!existsSync(join(home, '.gemini', 'config', 'agents')));
  const before = tree(home);
  const second = install(home);
  assert.doesNotMatch(second, /^ {2}(link|relink|prune|replace|shadow) /m);
  assert.match(second, /^Done\. 0 linked\/relinked, 0 pruned in /m);
  assert.match(second, /ok {4}GEMINI\.md - already linked/);
  assert.deepEqual(tree(home), before);
});

test('a skill that names only claude or only codex is not installed, and its old link is pruned', (t) => {
  const home = scratch(t);
  const skills = skillsOf(home);
  mkdirSync(skills, { recursive: true });
  symlinkSync(join(repo, 'thegraph-herdr'), join(skills, 'thegraph-herdr'), 'junction');
  const out = install(home);
  assert.match(out, /prune thegraph-herdr - excluded from antigravity/);
  assert.ok(!lstatSafe(join(skills, 'thegraph-herdr')));
  assert.ok(!lstatSafe(join(skills, 'thegraph-codex')));
  assert.ok(lstatSafe(join(skills, 'thegraph'))?.isSymbolicLink());
});

function targetsFor(t, lines) {
  const dir = scratch(t);
  mkdirSync(join(dir, 'agents'));
  writeFileSync(join(dir, 'agents', 'install-targets'), lines);
  return (agent) => spawnSync('bash', ['-c', `dry_run=0 replace_copies=0; . "$1"; should_install_skill "$2" "$3"`, 'x', lib, dir, agent], { encoding: 'utf8', windowsHide: true });
}

test('install-targets accepts antigravity, and a skill naming only it installs only there', (t) => {
  const check = targetsFor(t, 'Antigravity\n');
  assert.equal(check('antigravity').status, 0);
  assert.equal(check('claude').status, 1);
  assert.equal(check('codex').status, 1);
});

test('install-targets still refuses an unknown name', (t) => {
  const r = targetsFor(t, 'gemini\n')('antigravity');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unsupported install target 'gemini'/);
});

test('a stale link into this repo is pruned, and a link from elsewhere is kept', (t) => {
  const home = scratch(t);
  const skills = skillsOf(home);
  mkdirSync(skills, { recursive: true });
  symlinkSync(join(repo, 'ki-skills', 'ki-gone'), join(skills, 'ki-gone'), 'junction');
  mkdirSync(join(home, 'elsewhere'));
  symlinkSync(join(home, 'elsewhere'), join(skills, 'theirs'), 'junction');
  const out = install(home);
  assert.match(out, /prune ki-gone - no longer a skill in this repo/);
  assert.ok(!lstatSafe(join(skills, 'ki-gone')));
  linksTo(join(skills, 'theirs'), join(home, 'elsewhere'));
  assert.doesNotMatch(out, /theirs/);
});

test('a real folder in ~/.gemini/config/skills is reported, and --replace-copies moves it to ~/.gemini/skills-replaced', (t) => {
  const home = scratch(t);
  const real = join(skillsOf(home), 'ki-tdd');
  mkdirSync(real, { recursive: true });
  writeFileSync(join(real, 'SKILL.md'), 'mine');
  const out = install(home);
  assert.match(out, /shadow ki-tdd - a real folder shadows the repo skill/);
  assert.match(out, /1 SHADOWED \(1 differing from the repo\)/);
  assert.equal(readFileSync(join(real, 'SKILL.md'), 'utf8'), 'mine');
  assert.ok(!lstatSync(real).isSymbolicLink());
  install(home, ['--replace-copies']);
  linksTo(real, join(repo, 'ki-skills', 'ki-tdd'));
  const backups = join(home, '.gemini', 'skills-replaced');
  const moved = readdirSync(backups);
  assert.equal(moved.length, 1);
  assert.match(moved[0], /^ki-tdd-\d{8}-\d{6}$/);
  assert.equal(readFileSync(join(backups, moved[0], 'SKILL.md'), 'utf8'), 'mine');
});

test('a real ~/.gemini/GEMINI.md is reported, and --replace-copies moves it aside before linking', (t) => {
  const home = scratch(t);
  const gemini = join(home, '.gemini', 'GEMINI.md');
  mkdirSync(dirname(gemini), { recursive: true });
  writeFileSync(gemini, 'old rules');
  const out = install(home);
  assert.match(out, /shadow GEMINI\.md - a real file is there/);
  assert.equal(readFileSync(gemini, 'utf8'), 'old rules');
  assert.ok(!lstatSync(gemini).isSymbolicLink());
  install(home, ['--replace-copies']);
  linksTo(gemini, instructions);
  const backups = join(home, '.gemini', 'skills-replaced');
  const moved = readdirSync(backups);
  assert.equal(moved.length, 1);
  assert.match(moved[0], /^GEMINI\.md-\d{8}-\d{6}$/);
  assert.equal(readFileSync(join(backups, moved[0]), 'utf8'), 'old rules');
});

test('other global guidance files are reported and never touched, even with --replace-copies', (t) => {
  const home = scratch(t);
  const g = join(home, '.gemini');
  mkdirSync(join(g, 'config'), { recursive: true });
  writeFileSync(join(g, 'AGENTS.md'), 'agents rules');
  writeFileSync(join(g, 'config', 'AGENTS.md'), 'config agents rules');
  symlinkSync(instructions, join(g, 'config', 'GEMINI.md'), 'file');
  for (const args of [[], ['--replace-copies']]) {
    const out = install(home, args);
    assert.match(out, /note {2}\S*\/\.gemini\/AGENTS\.md - Antigravity loads it beside GEMINI\.md; left alone/);
    assert.match(out, /note {2}\S*\/\.gemini\/config\/AGENTS\.md - Antigravity loads it beside GEMINI\.md; left alone/);
    assert.match(out, /note {2}\S*\/\.gemini\/config\/GEMINI\.md - links the same instructions as GEMINI\.md, so Antigravity loads them twice; left alone/);
    assert.equal(readFileSync(join(g, 'AGENTS.md'), 'utf8'), 'agents rules');
    assert.equal(readFileSync(join(g, 'config', 'AGENTS.md'), 'utf8'), 'config agents rules');
    linksTo(join(g, 'config', 'GEMINI.md'), instructions);
  }
  assert.ok(!existsSync(join(g, 'skills-replaced')));
});

test('a folder in the CLI skill folders that outrank config/skills is reported as a shadow and never touched', (t) => {
  const home = scratch(t);
  const g = join(home, '.gemini');
  const shared = join(g, 'skills');
  const cli = join(g, 'antigravity-cli', 'skills');
  for (const p of [join(shared, 'ki-tdd'), join(shared, 'mine'), join(shared, 'thegraph-herdr'), join(cli, 'ki-grilling')]) {
    mkdirSync(p, { recursive: true });
    writeFileSync(join(p, 'SKILL.md'), 'mine');
  }
  mkdirSync(join(home, 'elsewhere'));
  symlinkSync(join(home, 'elsewhere'), join(cli, 'check-it'), 'junction');
  symlinkSync(join(repo, 'thegraph'), join(cli, 'thegraph'), 'junction');
  const before = [tree(shared), tree(cli)];
  for (const args of [[], ['--replace-copies']]) {
    const out = install(home, args);
    assert.match(out, /shadow ki-tdd - a real folder, which the Antigravity CLI loads instead of /);
    assert.match(out, /shadow ki-grilling - a real folder, which the Antigravity CLI loads instead of /);
    assert.match(out, /THEY DIFFER/);
    assert.match(out, /shadow check-it - a link to \S*elsewhere, which the Antigravity CLI loads instead of /);
    assert.doesNotMatch(out, /shadow (mine|thegraph-herdr|thegraph) /);
    assert.match(out, /^1 SHADOWED in \S*\/\.gemini\/skills, which the Antigravity CLI reads before /m);
    assert.match(out, /^2 SHADOWED in \S*\/\.gemini\/antigravity-cli\/skills, /m);
    assert.deepEqual([tree(shared), tree(cli)], before);
    assert.ok(lstatSafe(join(skillsOf(home), 'ki-tdd'))?.isSymbolicLink());
  }
});

test('a dry-run writes nothing, on an empty home or one with work to do', (t) => {
  const empty = scratch(t);
  const dryEmpty = install(empty, ['--dry-run']);
  assert.match(dryEmpty, /link {2}ki-tdd -> /);
  assert.match(dryEmpty, /^\[dry-run\] Done\. \d+ linked\/relinked, 0 pruned in /m);
  assert.deepEqual(readdirSync(empty), []);
  const home = scratch(t);
  const skills = skillsOf(home);
  mkdirSync(join(skills, 'ki-tdd'), { recursive: true });
  writeFileSync(join(skills, 'ki-tdd', 'SKILL.md'), 'mine');
  symlinkSync(join(repo, 'ki-skills', 'ki-gone'), join(skills, 'ki-gone'), 'junction');
  symlinkSync(join(repo, 'thegraph-herdr'), join(skills, 'thegraph-herdr'), 'junction');
  writeFileSync(join(home, '.gemini', 'GEMINI.md'), 'old rules');
  const before = tree(home);
  for (const args of [['--dry-run'], ['--dry-run', '--replace-copies']]) {
    const out = install(home, args);
    assert.match(out, /prune ki-gone /);
    assert.match(out, /prune thegraph-herdr /);
    assert.deepEqual(tree(home), before);
  }
});

test('an unknown option is refused before anything is written', (t) => {
  const home = scratch(t);
  const r = run(home, ['--claude']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown option: --claude/);
  assert.deepEqual(readdirSync(home), []);
});
