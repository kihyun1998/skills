import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addedNames, isSkillText, skillFolders } from './check-skill-text.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), 'check-skill-text.mjs');
const doc = (text, path = 'a/SKILL.md') => [{ path, text }];
const names = (before, after) => addedNames(before, after).map((a) => a.name);

test('a number a change adds is reported with its file and line', () => {
  assert.deepEqual(addedNames(doc('one\n'), doc('one\nuses it (#233).\n')), [{ file: 'a/SKILL.md', line: 2, kind: 'issue', name: '#233' }]);
});

test('each written form of an issue is found', () => {
  assert.deepEqual(names([], doc('#1, (#2) *#3* #4-#5 o/r#6 https://github.com/o/r/issues/7 github.com/o/r/pull/8\n')),
    ['#1', '#2', '#3', '#4', '#5', 'o/r#6', 'github.com/o/r/issues/7', 'github.com/o/r/pull/8']);
});

test('headings, anchors, colours, entities and numbers in code are not issues', () => {
  assert.deepEqual(names([], doc('# 1\n[a](#1-first) [b](x.md#2-second) [c](#3) #112233 #12ab &#39; `#42`\n```\n- #37 done\n```\n')), []);
});

test('a number already there may be rewrapped, edited around or moved to another file', () => {
  const before = doc('a rule (#178) with a reason\n');
  assert.deepEqual(names(before, doc('a rule\n(#178) with another reason\n')), []);
  assert.deepEqual(names(before, doc('a rule (#178)\n', 'b/NOTES.md')), []);
});

test('one more of a number already there is new, and the added line is the one reported', () => {
  const found = addedNames(doc('old (#178)\n'), doc('new (#178)\nold (#178)\n'));
  assert.deepEqual(found.map((a) => a.line), [1]);
});

test('a home folder is found in code too, and a placeholder is not one', () => {
  assert.deepEqual(names([], doc('`C:\\Users\\kim\\x` /Users/kim/x /home/kim C:/Users/kim\n')), ['C:\\Users\\kim', '/Users/kim', '/home/kim', 'C:/Users/kim']);
  assert.deepEqual(names([], doc('~/x C:\\Users\\<name>\\x /Users/you/x $HOME/home/x docs/home/page\n')), []);
});

test('skill text is the markdown of a top-level folder with a SKILL.md, its fixtures and evals aside', () => {
  const folders = skillFolders(['a/SKILL.md', 'retired/b/SKILL.md', 'docs/x.md']);
  assert.deepEqual([...folders], ['a']);
  for (const path of ['a/SKILL.md', 'a/reviewers/brief.md']) assert.ok(isSkillText(path, folders), path);
  for (const path of ['retired/b/SKILL.md', 'docs/x.md', 'README.md', 'a/scripts/x.mjs', 'a/fixtures/x.md', 'a/evals/x/case.md']) assert.ok(!isSkillText(path, folders), path);
});

test('a skill under ki-skills/ is skill text by its own folder, and the record beside the skills is not', () => {
  const folders = skillFolders(['ki-skills/ki-a/SKILL.md', 'ki-skills/UPSTREAM.md', 'ki-skills/ki-a/deep/SKILL.md', 'other/b/SKILL.md']);
  assert.deepEqual([...folders], ['ki-skills/ki-a']);
  for (const path of ['ki-skills/ki-a/SKILL.md', 'ki-skills/ki-a/deep/NOTES.md']) assert.ok(isSkillText(path, folders), path);
  for (const path of ['ki-skills/UPSTREAM.md', 'ki-skills/ki-b/NOTES.md', 'ki-skills/ki-a/evals/x.md', 'ki-a/NOTES.md']) assert.ok(!isSkillText(path, folders), path);
});

test('the command compares the working tree with the commit named, and with origin/main where none is or it is all zeros', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'skill-text-'));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const git = (...args) => {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  const put = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const check = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  put('a/SKILL.md', 'old (#1)\n');
  git('add', '.');
  git('commit', '-qm', 'one');
  const first = git('rev-parse', 'HEAD');

  const none = check();
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no commit to compare with/);

  git('update-ref', 'refs/remotes/origin/main', first);
  assert.equal(check().status, 0);

  put('a/SKILL.md', 'old (#1)\nnew (#2)\n');
  put('b/SKILL.md', 'untracked (#3)\n');
  put('docs/adr/x.md', 'a record (#4)\n');
  put('ki-skills/ki-d/SKILL.md', 'a copy (#5)\n');
  put('ki-skills/UPSTREAM.md', 'its record (#6)\n');
  for (const args of [[], [first], ['0'.repeat(40)]]) {
    const r = check(...args);
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stdout, /^a\/SKILL\.md:2: #2 is an issue number of this repository, .*Write the reason itself/m);
    assert.match(r.stdout, /^b\/SKILL\.md:1: #3 /m);
    assert.match(r.stdout, /^ki-skills\/ki-d\/SKILL\.md:1: #5 /m);
    assert.doesNotMatch(r.stdout, /#1 |#4 |#6 /);
  }

  git('add', '.');
  git('commit', '-qm', 'two');
  assert.equal(check('HEAD').status, 0);
  assert.equal(check(first).status, 1);

  git('mv', 'a', 'c');
  assert.equal(check('HEAD').status, 0, 'a renamed skill adds nothing');
});
