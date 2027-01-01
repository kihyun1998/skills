import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compareNames, conflictHunks, nameMap, readRecord, turn } from './sync-ki.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, 'sync-ki.mjs');
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'sync-ki-test-')));
after(() => rmSync(scratch, { recursive: true, force: true }));

let serial = 0;
const git = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + r.stderr);
  return r.stdout.trim();
};
const put = (root, files) => {
  for (const [path, text] of Object.entries(files)) {
    const file = join(root, path);
    if (text === null) { rmSync(file); continue; }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
};
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', windowsHide: true });

const ALPHA = '---\nname: alpha\ndescription: "Alpha."\n---\n\n# Alpha\n\nCall the Skill tool with "beta" first.\n\nThe ticket label is \x60beta\x60.\n\nEnd.\n';
const BETA = '---\nname: beta\n---\n\n# Beta\n\nRun \x60/alpha\x60 before this.\n\nKeep going.\n';
const NOTES = 'Plain notes.\n';

const RECORD = (base, extra = '', bullets = [], alphaRow = '| \x60ki-alpha/\x60 | \x60skills/eng/alpha/\x60 |') => '# Upstream\n\n| Here | Upstream |\n|---|---|\n' + alphaRow + '\n| \x60ki-beta/\x60 | \x60skills/eng/beta/\x60 |\n\n' +
  '\x60\x60\x60sh\ngit -C matt log --oneline ' + base + '..origin/main -- skills/eng/alpha skills/eng/beta\n\x60\x60\x60\n\n## Changes from upstream\n\n' +
  'Every file not listed is byte-identical.\n\n- \x60ki-alpha/SKILL.md\x60\n- \x60ki-beta/SKILL.md\x60\n' + bullets.map((b) => b + '\n').join('') + '\n' + extra + 'Left as upstream, on purpose:\n\n- \x60research\x60 in \x60ki-alpha/SKILL.md\x60: a ticket label.\n';

function fixture({ crlf = false } = {}) {
  const root = join(scratch, 'f' + ++serial);
  const up = join(root, 'up');
  const repo = join(root, 'repo');
  mkdirSync(up, { recursive: true });
  git(up, 'init', '-q', '-b', 'main');
  git(up, 'config', 'user.name', 't');
  git(up, 'config', 'user.email', 't@example.com');
  git(up, 'config', 'core.autocrlf', 'false');
  git(up, 'config', 'uploadpack.allowFilter', 'true');
  git(up, 'config', 'uploadpack.allowAnySHA1InWant', 'true');
  put(up, { 'skills/eng/alpha/SKILL.md': ALPHA, 'skills/eng/beta/SKILL.md': BETA, 'skills/eng/beta/NOTES.md': NOTES, 'skills/eng/other/SKILL.md': 'name: other\n' });
  const base = commit(up, 'start');
  const eol = (t) => (crlf ? t.replace(/\n/g, '\r\n') : t);
  put(repo, {
    'ki-skills/UPSTREAM.md': RECORD(base.slice(0, 7)),
    'ki-skills/ki-alpha/SKILL.md': eol(ALPHA.replace('name: alpha', 'name: ki-alpha').replace('"beta"', '"ki-beta"')),
    'ki-skills/ki-beta/SKILL.md': eol(BETA.replace('name: beta', 'name: ki-beta').replace('/alpha', '/ki-alpha')),
    'ki-skills/ki-beta/NOTES.md': eol(NOTES),
  });
  return { root, up, repo, base, eol };
}

function commit(up, subject, changeset) {
  if (changeset) put(up, { ['.changeset/c' + ++serial + '.md']: '---\n"mattpocock-skills": patch\n---\n\n' + changeset + '\n' });
  git(up, 'add', '-A');
  git(up, 'commit', '-q', '-m', subject);
  return git(up, 'rev-parse', 'HEAD');
}

function cloned(f) {
  const r = run('clone', '--url', pathToFileURL(f.up).href);
  assert.equal(r.status, 0, r.stderr);
  const dir = r.stdout.trim();
  after(() => {
    const owned = [dir, dirname(dirname(dir))].find((p) => /^(sync-ki-|made-\d{8}-\d{4}-)[0-9A-Za-z]+$/.test(basename(p)) && realpathSync(dirname(p)) === realpathSync(tmpdir()));
    assert.ok(owned, 'not removing ' + dir + ': it is not a folder sync-ki makes in the OS temp folder');
    rmSync(owned, { recursive: true, force: true });
  });
  return dir;
}

const read = (f, path) => readFileSync(join(f.repo, 'ki-skills', path), 'utf8');

test('the repository\'s own UPSTREAM.md reads as seventeen rows, a base commit and the files recorded beyond names', () => {
  const record = readRecord(readFileSync(join(here, '..', '..', 'ki-skills', 'UPSTREAM.md'), 'utf8'));
  assert.equal(record.table.length, 17);
  assert.deepEqual(record.table.find((r) => r.here === 'ki-setup'), { here: 'ki-setup', up: 'skills/engineering/setup-matt-pocock-skills' });
  assert.match(record.base, /^[0-9a-f]{7,40}$/);
  assert.deepEqual(record.marks.get('ki-tdd/SKILL.md'), { kind: 'names' });
  assert.deepEqual(record.marks.get('ki-setup/SKILL.md'), { kind: 'beyond' });
  assert.deepEqual(record.marks.get('ki-triage/SKILL.md'), { kind: 'beyond' });
  assert.deepEqual(record.marks.get('ki-domain-modeling/ADR-FORMAT.md'), { kind: 'kept', at: 'abeeaf9' });
  assert.ok(record.named.has('ki-domain-modeling/ADR-FORMAT.md'));
  assert.ok(!record.named.has('ki-setup/issue-tracker-gitlab.md'), 'a path in "Left as upstream" is not a reason');
});

test('ki-setup\'s Known edits table pairs every row of UPSTREAM.md\'s table, and no other', () => {
  const record = readRecord(readFileSync(join(here, '..', '..', 'ki-skills', 'UPSTREAM.md'), 'utf8'));
  const skill = readFileSync(join(here, '..', '..', 'ki-skills', 'ki-setup', 'SKILL.md'), 'utf8');
  const rows = skill.split(/\r?\n/).map((l) => l.match(/^\| `([a-z0-9-]+)` \| `(ki-[a-z0-9-]+)` \|$/)).filter(Boolean);
  const pairs = (list) => list.map((p) => p.join(' -> ')).sort();
  assert.deepEqual(pairs(rows.map((m) => [m[1], m[2]])), pairs(record.table.map((r) => [basename(r.up), r.here])));
});

test('names are turned in the four fixed forms and nowhere else', () => {
  const names = nameMap([{ here: 'ki-grilling', up: 'skills/productivity/grilling' }, { here: 'ki-setup', up: 'skills/engineering/setup-matt-pocock-skills' }]);
  const text = [
    'name: grilling',
    'Run \x60/setup-matt-pocock-skills\x60 first, or /grilling.',
    'Call the Skill tool with "grilling".',
    'The \x60grilling\x60 skill.',
    'See skills/productivity/grilling for the source.',
    'Say "grilling" out loud.',
    'Read \x60grilling/SKILL.md\x60 and /grilling-more.',
    'Plain grilling in prose.',
  ].join('\n');
  const { text: out, spots } = turn(text, names);
  assert.deepEqual(out.split('\n'), [
    'name: ki-grilling',
    'Run \x60/ki-setup\x60 first, or /ki-grilling.',
    'Call the Skill tool with "ki-grilling".',
    'The \x60ki-grilling\x60 skill.',
    'See skills/productivity/grilling for the source.',
    'Say "grilling" out loud.',
    'Read \x60grilling/SKILL.md\x60 and /grilling-more.',
    'Plain grilling in prose.',
  ]);
  assert.deepEqual(spots.map((s) => s.line), [1, 2, 2, 3, 4]);
});

test('a copy matches upstream apart from names when each spot is turned or left as upstream, and not when anything else differs', () => {
  const names = nameMap([{ here: 'ki-research', up: 'x/research' }]);
  const upstream = 'Use \x60research\x60 and \x60research\x60.\nname: research\n';
  const ok = compareNames('Use \x60ki-research\x60 and \x60research\x60.\nname: ki-research\n', upstream, names);
  assert.equal(ok.same, true);
  assert.equal(ok.turned, 2);
  assert.deepEqual(ok.kept.map((k) => [k.line, k.name]), [[1, 'research']]);
  assert.equal(compareNames('Use \x60ki-research\x60 and \x60research\x60!\nname: ki-research\n', upstream, names).same, false);
  assert.equal(compareNames('Use \x60ki-research\x60 and \x60research\x60.\r\nname: ki-research\r\n', upstream, names).same, true);
});

test('check passes on copies that are upstream apart from recorded names, CRLF included', () => {
  const f = fixture({ crlf: true });
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /ki-alpha\/SKILL\.md: names \(2 turned\)/);
  assert.match(r.stdout, /ki-alpha\/SKILL\.md:10 beta: The ticket label is \x60beta\x60\./);
  assert.match(r.stdout, /Every difference is recorded\./);
});

test('check stops on a difference UPSTREAM.md does not record', () => {
  const f = fixture();
  put(f.repo, { 'ki-skills/ki-beta/NOTES.md': 'Plain notes, edited.\n' });
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /ki-beta\/NOTES\.md: unrecorded \(differs beyond names from line 1\)/);
  assert.match(r.stdout, /STOP/);
});

test('check stops on names turned in a file the list leaves out, and on a file only one side has', () => {
  const f = fixture();
  put(f.repo, { 'ki-skills/UPSTREAM.md': RECORD(f.base.slice(0, 7)).replace('- \x60ki-beta/SKILL.md\x60\n', ''), 'ki-skills/ki-beta/EXTRA.md': 'x\n' });
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /ki-beta\/SKILL\.md: unrecorded \(names turned, but not in the list\)/);
  assert.match(r.stdout, /ki-beta\/EXTRA\.md: unrecorded \(here only, not upstream\)/);
});

test('check accepts a file marked beyond names with a paragraph naming it', () => {
  const f = fixture();
  put(f.repo, {
    'ki-skills/UPSTREAM.md': RECORD(f.base.slice(0, 7), '\x60ki-beta/NOTES.md\x60 says more here. Why: a reason.\n\n', ['- \x60ki-beta/NOTES.md\x60 — beyond names']),
    'ki-skills/ki-beta/NOTES.md': 'Plain notes, edited.\n',
  });
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /ki-beta\/NOTES\.md: beyond/);
});

test('apply takes an upstream change with names turned, keeps the line endings, moves the base and reports the changeset', () => {
  const f = fixture({ crlf: true });
  put(f.up, { 'skills/eng/alpha/SKILL.md': ALPHA.replace('End.', 'Then run \x60/beta\x60.\n\nEnd.') });
  const c1 = commit(f.up, 'alpha: run beta after (#1)', 'alpha now runs beta after.');
  const dir = cloned(f);
  const plan = run('plan', '--upstream', dir, '--repo', f.repo);
  assert.equal(plan.status, 0, plan.stderr);
  assert.match(plan.stdout, new RegExp('## ' + c1.slice(0, 7) + ' alpha: run beta after \\(#1\\)'));
  assert.match(plan.stdout, /Changeset \.changeset\/c\d+\.md: alpha now runs beta after\./);
  assert.match(plan.stdout, /\+Then run \x60\/ki-beta\x60\./);
  assert.match(plan.stdout, /- beta -> ki-beta: Then run/);
  assert.equal(read(f, 'ki-alpha/SKILL.md').includes('Then run'), false, 'plan writes nothing');
  const r = run('apply', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  const after_ = read(f, 'ki-alpha/SKILL.md');
  assert.ok(after_.includes('Then run \x60/ki-beta\x60.\r\n'), after_);
  assert.ok(!/[^\r]\n/.test(after_), 'every line still ends in CRLF');
  assert.match(read(f, 'UPSTREAM.md'), new RegExp('log --oneline ' + c1.slice(0, 7) + '\\.\\.origin/main -- skills/eng/alpha skills/eng/beta\n'));
  assert.equal(run('check', '--upstream', dir, '--repo', f.repo).status, 0);
});

test('apply leaves a file alone where upstream changes a line changed here, and still takes the rest', () => {
  const f = fixture();
  put(f.repo, {
    'ki-skills/UPSTREAM.md': RECORD(f.base.slice(0, 7), '\x60ki-beta/SKILL.md\x60 keeps going differently. Why: a reason.\n\n').replace('- \x60ki-beta/SKILL.md\x60\n', '- \x60ki-beta/SKILL.md\x60 — beyond names\n'),
    'ki-skills/ki-beta/SKILL.md': read(f, 'ki-beta/SKILL.md').replace('Keep going.', 'Keep going, here.'),
  });
  put(f.up, { 'skills/eng/beta/SKILL.md': BETA.replace('Keep going.', 'Keep going, upstream.'), 'skills/eng/beta/NOTES.md': 'Plain notes, upstream.\n' });
  commit(f.up, 'beta: both', 'beta changes.');
  const r = run('apply', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ki-beta\/SKILL\.md \(modified\): CONFLICT, not written: upstream changes lines changed here/);
  assert.match(r.stdout, /<<<<<<< here\nKeep going, here\.\n\|\|\|\|\|\|\| upstream before\nKeep going\.\n=======\nKeep going, upstream\.\n>>>>>>> upstream after/);
  assert.ok(read(f, 'ki-beta/SKILL.md').includes('Keep going, here.'));
  assert.ok(!read(f, 'ki-beta/SKILL.md').includes('<<<<<<<'));
  assert.equal(read(f, 'ki-beta/NOTES.md'), 'Plain notes, upstream.\n');
  assert.match(r.stdout, /1 taken, 1 conflict, 0 skipped/);
});

test('a line changed here survives an upstream change elsewhere in the file', () => {
  const f = fixture();
  put(f.repo, { 'ki-skills/ki-beta/SKILL.md': read(f, 'ki-beta/SKILL.md').replace('# Beta', '# Beta here') });
  put(f.up, { 'skills/eng/beta/SKILL.md': BETA.replace('Keep going.', 'Keep going, upstream.') });
  commit(f.up, 'beta: elsewhere');
  const r = run('apply', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Changeset: none in this commit\./);
  const text = read(f, 'ki-beta/SKILL.md');
  assert.ok(text.includes('# Beta here') && text.includes('Keep going, upstream.'), text);
});

test('apply --skip leaves the named change out and reports it skipped', () => {
  const f = fixture();
  put(f.up, { 'skills/eng/beta/NOTES.md': 'Plain notes, upstream.\n' });
  const c1 = commit(f.up, 'beta: notes', 'notes.');
  const r = run('apply', '--upstream', cloned(f), '--repo', f.repo, '--skip', c1.slice(0, 7) + ':ki-beta/NOTES.md');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ki-beta\/NOTES\.md \(modified\): skipped \(--skip\)/);
  assert.equal(read(f, 'ki-beta/NOTES.md'), NOTES);
});

test('a file added or renamed upstream is added or renamed here', () => {
  const f = fixture();
  put(f.up, { 'skills/eng/beta/NEW.md': 'Use \x60alpha\x60.\n', 'skills/eng/beta/NOTES.md': null, 'skills/eng/beta/MORE-NOTES.md': NOTES });
  commit(f.up, 'beta: add and rename');
  const r = run('apply', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(read(f, 'ki-beta/NEW.md'), 'Use \x60ki-alpha\x60.\n');
  assert.equal(read(f, 'ki-beta/MORE-NOTES.md'), NOTES);
  assert.equal(existsSync(join(f.repo, 'ki-skills', 'ki-beta', 'NOTES.md')), false);
  assert.match(r.stdout, /ki-beta\/NOTES\.md -> ki-beta\/MORE-NOTES\.md \(renamed\): taken/);
});

test('an upstream move updates the table, and a later change under the new path is taken with the new name turned', () => {
  const f = fixture();
  mkdirSync(join(f.up, 'skills', 'prod'));
  git(f.up, 'mv', 'skills/eng/beta', 'skills/prod/gamma');
  put(f.up, { 'skills/prod/gamma/SKILL.md': BETA.replace('name: beta', 'name: gamma') });
  const c1 = commit(f.up, 'rename beta to gamma');
  put(f.up, { 'skills/prod/gamma/NOTES.md': 'Plain notes, see \x60gamma\x60.\n' });
  commit(f.up, 'gamma: notes');
  const dir = cloned(f);
  const r = run('apply', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp('moved: ki-beta/ now skills/prod/gamma/ \\(' + c1.slice(0, 7) + '\\)'));
  const record = read(f, 'UPSTREAM.md');
  assert.ok(record.includes('| \x60ki-beta/\x60 | \x60skills/prod/gamma/\x60 |'), record);
  assert.match(record, /-- skills\/eng\/alpha skills\/prod\/gamma\n/);
  assert.equal(read(f, 'ki-beta/NOTES.md'), 'Plain notes, see \x60ki-beta\x60.\n');
  assert.ok(read(f, 'ki-beta/SKILL.md').startsWith('---\nname: ki-beta\n'));
  const end = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(end.status, 1);
  assert.match(end.stdout, /ki-beta\/NOTES\.md: unrecorded \(names turned, but not in the list\)/);
});

test('an upstream deletion leaves the copy in place and says to ask', () => {
  const f = fixture();
  git(f.up, 'rm', '-q', '-r', 'skills/eng/alpha');
  const c1 = commit(f.up, 'drop alpha');
  const dir = cloned(f);
  const r = run('apply', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp('deleted upstream: ki-alpha/ \\(skills/eng/alpha/, ' + c1.slice(0, 7) + '\\)'));
  assert.match(r.stdout, /ask whether to retire it/);
  assert.ok(existsSync(join(f.repo, 'ki-skills', 'ki-alpha', 'SKILL.md')));
  const record = read(f, 'UPSTREAM.md');
  assert.match(record, /-- skills\/eng\/beta\n/);
  assert.ok(record.includes('| \x60ki-alpha/\x60 | \x60skills/eng/alpha/\x60 at \x60' + f.base.slice(0, 7) + '\x60 |'), record);
  assert.equal(run('check', '--upstream', dir, '--repo', f.repo).status, 0, 'a kept row compares with its commit');
});

const withBase = (f, base, extra, bullets, alphaRow) => put(f.repo, { 'ki-skills/UPSTREAM.md': RECORD(base.slice(0, 7), extra, bullets, alphaRow) });

test('probe A: a file upstream deleted and kept here passes as kept at the last commit it existed at', () => {
  const f = fixture();
  put(f.up, { 'skills/eng/beta/NOTES.md': null });
  const c1 = commit(f.up, 'beta: drop notes');
  withBase(f, c1, '\x60ki-beta/NOTES.md\x60 stays here. Why: a reason.\n\n', ['- \x60ki-beta/NOTES.md\x60 — kept at \x60' + f.base.slice(0, 7) + '\x60']);
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp('ki-beta/NOTES\\.md: kept \\(equal to ' + f.base.slice(0, 7) + ' apart from names\\)'));
});

test('a file kept at a commit stops check when it differs from that commit beyond names', () => {
  const f = fixture();
  put(f.up, { 'skills/eng/beta/NOTES.md': 'Plain notes, upstream.\n' });
  commit(f.up, 'beta: notes');
  const head = git(f.up, 'rev-parse', 'HEAD');
  withBase(f, head, '\x60ki-beta/NOTES.md\x60 stays. Why: a reason.\n\n', ['- \x60ki-beta/NOTES.md\x60 — kept at \x60' + f.base.slice(0, 7) + '\x60']);
  const dir = cloned(f);
  assert.equal(run('check', '--upstream', dir, '--repo', f.repo).status, 0);
  put(f.repo, { 'ki-skills/ki-beta/NOTES.md': 'Plain notes, edited.\n' });
  const r = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, new RegExp('ki-beta/NOTES\\.md: unrecorded \\(differs from ' + f.base.slice(0, 7) + ' beyond names from line 1\\)'));
});

test('probe B: a file upstream added and not taken passes missing here', () => {
  const f = fixture();
  put(f.up, { 'skills/eng/beta/NEW.md': 'New.\n' });
  const c1 = commit(f.up, 'beta: add new');
  withBase(f, c1, '');
  const dir = cloned(f);
  const before = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(before.status, 1);
  assert.match(before.stdout, /ki-beta\/NEW\.md: unrecorded \(upstream only, missing here\)/);
  withBase(f, c1, '\x60ki-beta/NEW.md\x60 is not taken. Why: a reason.\n\n', ['- \x60ki-beta/NEW.md\x60 — not taken']);
  const r = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stdout);
  assert.match(r.stdout, /ki-beta\/NEW\.md: not taken/);
});

test('probe F: a passing mention of a file in the prose does not exempt it from the byte check', () => {
  const f = fixture();
  withBase(f, f.base, 'See \x60ki-beta/NOTES.md\x60 in passing.\n\n');
  put(f.repo, { 'ki-skills/ki-beta/NOTES.md': 'Plain notes, edited.\n' });
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /ki-beta\/NOTES\.md: unrecorded \(differs beyond names from line 1\)/);
});

test('a skill upstream deleted is kept whole by a table row at a commit, compared with that commit and left out of sync', () => {
  const f = fixture();
  git(f.up, 'rm', '-q', '-r', 'skills/eng/alpha');
  commit(f.up, 'drop alpha');
  put(f.up, { 'skills/eng/alpha/SKILL.md': 'name: alpha\nback again\n' });
  commit(f.up, 'alpha returns');
  const head = git(f.up, 'rev-parse', 'HEAD');
  withBase(f, head, '', [], '| \x60ki-alpha/\x60 | \x60skills/eng/alpha/\x60 at \x60' + f.base.slice(0, 7) + '\x60 |');
  const dir = cloned(f);
  const r = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /ki-alpha\/SKILL\.md: names \(2 turned\)/);
  withBase(f, f.base, '', [], '| \x60ki-alpha/\x60 | \x60skills/eng/alpha/\x60 at \x60' + f.base.slice(0, 7) + '\x60 |');
  const plan = run('plan', '--upstream', dir, '--repo', f.repo);
  assert.equal(plan.status, 0, plan.stderr);
  assert.match(plan.stdout, /No upstream commit after/);
});

test('a file marked with no paragraph naming it stops check', () => {
  const f = fixture();
  withBase(f, f.base, '', ['- \x60ki-beta/NOTES.md\x60 — beyond names']);
  put(f.repo, { 'ki-skills/ki-beta/NOTES.md': 'Plain notes, edited.\n' });
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /ki-beta\/NOTES\.md: unrecorded \(marked beyond names, but no paragraph after the list names it\)/);
});

test('a marked bullet whose file is neither upstream nor here stops check', () => {
  const f = fixture();
  withBase(f, f.base, '\x60ki-beta/GONE.md\x60 was skipped. Why: a reason.\n\n', ['- \x60ki-beta/GONE.md\x60 — not taken']);
  const r = run('check', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /ki-beta\/GONE\.md: unrecorded \(listed, but neither upstream nor here\)/);
});

test('a file this repository added to a copy passes check where the record marks it added here and says why, and stops it where the record does not', () => {
  const f = fixture();
  const added = '- \x60ki-beta/scripts/page.mjs\x60 — added here';
  const why = '\x60ki-beta/scripts/page.mjs\x60 makes a page. Why: a reason.\n\n';
  put(f.repo, { 'ki-skills/UPSTREAM.md': RECORD(f.base.slice(0, 7), why, [added]), 'ki-skills/ki-beta/scripts/page.mjs': 'page();\n' });
  const dir = cloned(f);
  const recorded = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(recorded.status, 0, recorded.stdout + recorded.stderr);
  assert.match(recorded.stdout, /ki-beta\/scripts\/page\.mjs: added here\n/);
  put(f.repo, { 'ki-skills/ki-beta/scripts/more.mjs': 'more();\n' });
  const beside = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(beside.status, 1, beside.stdout + beside.stderr);
  assert.match(beside.stdout, /ki-beta\/scripts\/more\.mjs: unrecorded \(here only, not upstream\)/);
  assert.match(beside.stdout, /ki-beta\/scripts\/page\.mjs: added here\n/);
  put(f.repo, { 'ki-skills/UPSTREAM.md': RECORD(f.base.slice(0, 7), '', [added]), 'ki-skills/ki-beta/scripts/more.mjs': null });
  const noReason = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(noReason.status, 1);
  assert.match(noReason.stdout, /ki-beta\/scripts\/page\.mjs: unrecorded \(marked added here, but no paragraph after the list names it\)/);
});

test('a file marked added here that upstream has too stops check, and an upstream file of that name is a conflict that leaves ours as it is', () => {
  const f = fixture();
  put(f.repo, {
    'ki-skills/UPSTREAM.md': RECORD(f.base.slice(0, 7), '\x60ki-beta/PAGE.md\x60 is ours. Why: a reason.\n\n', ['- \x60ki-beta/PAGE.md\x60 — added here']),
    'ki-skills/ki-beta/PAGE.md': 'Ours.\n',
  });
  put(f.up, { 'skills/eng/beta/PAGE.md': 'Theirs.\n' });
  commit(f.up, 'beta: a page');
  const dir = cloned(f);
  const r = run('apply', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ki-beta\/PAGE\.md \(added\): CONFLICT, not written: a file of that name already exists here/);
  assert.equal(read(f, 'ki-beta/PAGE.md'), 'Ours.\n');
  const after_ = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(after_.status, 1);
  assert.match(after_.stdout, /ki-beta\/PAGE\.md: unrecorded \(marked added here, but upstream has it too\)/);
});

test('an unknown kind at the end of a bullet stops the read', () => {
  assert.throws(() => readRecord(RECORD('abc1234', '', ['- \x60ki-beta/NOTES.md\x60 — kept'])), /ki-beta\/NOTES\.md.*kept/);
});

test('a later upstream change to a kept file is a conflict, and one to a file not taken is reported only', () => {
  const f = fixture();
  put(f.up, { 'skills/eng/beta/NEW.md': 'New.\n' });
  const c1 = commit(f.up, 'beta: add new');
  withBase(f, c1, '\x60ki-beta/NEW.md\x60 is not taken, and \x60ki-beta/NOTES.md\x60 is kept. Why: a reason.\n\n', ['- \x60ki-beta/NEW.md\x60 — not taken', '- \x60ki-beta/NOTES.md\x60 — kept at \x60' + f.base.slice(0, 7) + '\x60']);
  put(f.up, { 'skills/eng/beta/NEW.md': 'New, again.\n', 'skills/eng/beta/NOTES.md': 'Plain notes, upstream.\n' });
  commit(f.up, 'beta: both again');
  const r = run('apply', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp('ki-beta/NOTES\\.md \\(modified\\): CONFLICT, not written: UPSTREAM.md keeps it at ' + f.base.slice(0, 7)));
  assert.match(r.stdout, /ki-beta\/NEW\.md \(modified\): reported only: UPSTREAM.md records it not taken/);
  assert.equal(read(f, 'ki-beta/NOTES.md'), NOTES);
  assert.equal(existsSync(join(f.repo, 'ki-skills', 'ki-beta', 'NEW.md')), false);
  assert.match(r.stdout, /0 taken, 1 conflict, 0 skipped, 1 reported/);
});

test('--retire deletes a copy upstream deleted with its table row and bullets, and lists where the catalog names it', () => {
  const f = fixture();
  put(f.repo, { 'tool/SKILL.md': 'Calls \x60/ki-alpha\x60.\n', 'scripts/x.sh': 'echo ki-alpha\necho ki-alphabet\n', 'ki-skills/ki-beta/LINK.md': 'see ki-alpha\n' });
  git(f.up, 'rm', '-q', '-r', 'skills/eng/alpha');
  commit(f.up, 'drop alpha');
  const dir = cloned(f);
  const refused = run('apply', '--upstream', dir, '--repo', f.repo, '--retire', 'ki-beta');
  assert.equal(refused.status, 2, refused.stdout);
  assert.match(refused.stderr, /--retire ki-beta: upstream did not delete it/);
  assert.ok(existsSync(join(f.repo, 'ki-skills', 'ki-beta', 'SKILL.md')));
  const r = run('apply', '--upstream', dir, '--repo', f.repo, '--retire', 'ki-alpha');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(existsSync(join(f.repo, 'ki-skills', 'ki-alpha')), false);
  assert.ok(existsSync(join(f.repo, 'ki-skills', 'ki-beta', 'SKILL.md')));
  const record = read(f, 'UPSTREAM.md');
  assert.ok(!record.includes('| \x60ki-alpha/') && !record.includes('\n- \x60ki-alpha/'), record);
  assert.match(r.stdout, /- ki-skills\/UPSTREAM\.md:\d+: - \x60research\x60 in \x60ki-alpha\/SKILL\.md\x60/);
  assert.match(r.stdout, /retired: ki-alpha\//);
  assert.match(r.stdout, /- scripts\/x\.sh:1: echo ki-alpha\n/);
  assert.ok(!r.stdout.includes('ki-alphabet'), r.stdout);
  assert.match(r.stdout, /- tool\/SKILL\.md:1: Calls/);
  assert.match(r.stdout, /- ki-skills\/ki-beta\/LINK\.md:1: see ki-alpha/);
});

test('a skill kept by a row at a commit is still turned in later upstream lines that name it', () => {
  const f = fixture();
  git(f.up, 'rm', '-q', '-r', 'skills/eng/alpha');
  const del = commit(f.up, 'drop alpha');
  put(f.up, { 'skills/eng/beta/NEW.md': 'Run \x60/alpha\x60 after this.\n' });
  commit(f.up, 'beta: new');
  const dir = cloned(f);
  assert.equal(run('apply', '--upstream', dir, '--repo', f.repo, '--to', del).status, 0);
  assert.ok(read(f, 'UPSTREAM.md').includes('\x60skills/eng/alpha/\x60 at \x60'));
  const r = run('apply', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(read(f, 'ki-beta/NEW.md'), 'Run \x60/ki-alpha\x60 after this.\n');
});

test('a file kept at a commit still compares with that commit after upstream moves its skill', () => {
  const f = fixture();
  put(f.up, { 'skills/eng/beta/NOTES.md': 'Plain notes, upstream.\n' });
  const c1 = commit(f.up, 'beta: notes');
  withBase(f, c1, '\x60ki-beta/NOTES.md\x60 stays. Why: a reason.\n\n', ['- \x60ki-beta/NOTES.md\x60 — kept at \x60' + f.base.slice(0, 7) + '\x60']);
  mkdirSync(join(f.up, 'skills', 'prod'));
  git(f.up, 'mv', 'skills/eng/beta', 'skills/prod/beta');
  commit(f.up, 'move beta');
  const dir = cloned(f);
  assert.equal(run('check', '--upstream', dir, '--repo', f.repo).status, 0);
  const r = run('apply', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /moved: ki-beta\/ now skills\/prod\/beta\//);
  const end = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(end.status, 0, end.stdout);
  assert.match(end.stdout, new RegExp('ki-beta/NOTES\\.md: kept \\(equal to ' + f.base.slice(0, 7) + ' apart from names\\)'));
});

test('a listed file identical to upstream stops check, a kept one too', () => {
  const f = fixture();
  withBase(f, f.base, '', ['- \x60ki-beta/NOTES.md\x60']);
  const dir = cloned(f);
  const r = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /ki-beta\/NOTES\.md: unrecorded \(listed, but identical to upstream\)/);
  withBase(f, f.base, '\x60ki-beta/NOTES.md\x60 stays. Why: a reason.\n\n', ['- \x60ki-beta/NOTES.md\x60 — kept at \x60' + f.base.slice(0, 7) + '\x60']);
  const kept = run('check', '--upstream', dir, '--repo', f.repo);
  assert.equal(kept.status, 1, kept.stdout);
  assert.match(kept.stdout, new RegExp('ki-beta/NOTES\\.md: unrecorded \\(kept at ' + f.base.slice(0, 7) + ', but identical to upstream\\)'));
});

test('conflict hunks keep the markers and one line around them', () => {
  const text = 'a\nb\n<<<<<<< here\nx\n||||||| upstream before\ny\n=======\nz\n>>>>>>> upstream after\nc\nd\ne\n';
  assert.equal(conflictHunks(text), 'b\n<<<<<<< here\nx\n||||||| upstream before\ny\n=======\nz\n>>>>>>> upstream after\nc');
});

test('an upstream path that climbs out of its copy stops the run and nothing is written', () => {
  const f = fixture();
  const blob = spawnSync('git', ['hash-object', '-w', '--stdin'], { cwd: f.up, input: 'escaped content\n', encoding: 'utf8' }).stdout.trim();
  const mk = (lines) => spawnSync('git', ['mktree'], { cwd: f.up, input: lines.join('\n') + '\n', encoding: 'utf8' }).stdout.trim();
  let tree = mk(['100644 blob ' + blob + '\tescaped.txt']);
  for (let i = 0; i < 3; i++) tree = mk(['040000 tree ' + tree + '\t..']);
  const entries = (path) => git(f.up, 'ls-tree', 'HEAD' + (path ? ':' + path : '')).split('\n');
  const alpha = mk([...entries('skills/eng/alpha'), '040000 tree ' + tree + '\t..']);
  const eng = mk(entries('skills/eng').map((l) => (l.endsWith('\talpha') ? '040000 tree ' + alpha + '\talpha' : l)));
  const skills = mk(entries('skills').map((l) => (l.endsWith('\teng') ? '040000 tree ' + eng + '\teng' : l)));
  const root = mk(entries('').map((l) => (l.endsWith('\tskills') ? '040000 tree ' + skills + '\tskills' : l)));
  const c = git(f.up, 'commit-tree', root, '-p', 'HEAD', '-m', 'climb');
  git(f.up, 'update-ref', 'refs/heads/main', c);
  put(f.up, {});
  const record = read(f, 'UPSTREAM.md');
  const r = run('apply', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /names a path outside its copy: skills\/eng\/alpha\/\.\.\/\.\.\/\.\.\/\.\.\/escaped\.txt; nothing written/);
  assert.equal(existsSync(join(dirname(f.root), 'escaped.txt')), false);
  assert.equal(read(f, 'UPSTREAM.md'), record);
});

test('an upstream move to a path that is not plain stops the run and nothing is written', () => {
  const f = fixture();
  git(f.up, 'mv', 'skills/eng/alpha', 'skills/eng/a$(touch injected.txt)');
  commit(f.up, 'odd move');
  const record = read(f, 'UPSTREAM.md');
  const r = run('apply', '--upstream', cloned(f), '--repo', f.repo);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /moves skills\/eng\/alpha\/ to skills\/eng\/a\$\(touch injected\.txt\)\/, which is not a plain path; nothing written/);
  assert.equal(read(f, 'UPSTREAM.md'), record);
});

test('clone makes a run folder in the OS temp folder with its ledger line, and remove ends it', () => {
  const f = fixture();
  const r = run('clone', '--url', pathToFileURL(f.up).href);
  assert.equal(r.status, 0, r.stderr);
  const dir = r.stdout.trim();
  const runFolder = dirname(dirname(dir));
  assert.match(basename(runFolder), /^made-\d{8}-\d{4}-[0-9a-f]{8}$/);
  assert.equal(realpathSync(dirname(runFolder)), realpathSync(tmpdir()));
  assert.equal(basename(dirname(dir)), 'sync-ki');
  assert.equal(readFileSync(join(runFolder, 'made.md'), 'utf8'), dir + ' | sync-ki | copy | run end\n');
  const other = join(f.root, 'not-a-clone');
  mkdirSync(other);
  const refused = run('remove', other);
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /is not a clone sync-ki made/);
  assert.ok(existsSync(other));
  const removed = run('remove', dir);
  assert.equal(removed.status, 0, removed.stderr);
  assert.match(removed.stdout, /^removed .+, \d+ KB, and its run folder/);
  assert.equal(existsSync(runFolder), false);
});
