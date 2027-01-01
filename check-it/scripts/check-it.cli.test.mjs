import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEWS } from './assemble.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'check-it-cli-')));
const linked = join(scratch, 'scripts');
symlinkSync(here, linked, 'junction');
after(() => {
  unlinkSync(linked);
  rmSync(scratch, { recursive: true, force: true });
});

const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};

const repo = join(scratch, 'repo');
mkdirSync(join(repo, 'src'), { recursive: true });
writeFileSync(join(repo, 'src', 'kept.c'), 'int kept;\n');
writeFileSync(join(repo, 'src', 'moved.c'), 'int moved;\n');
git(repo, 'init', '-q');
git(repo, 'add', '.');
git(repo, 'commit', '-q', '-m', 'base');
git(repo, 'mv', 'src/moved.c', 'src/renamed.c');
writeFileSync(join(repo, 'src', 'kept.c'), 'int kept = 1;\n');
writeFileSync(join(repo, 'src', 'new file.c'), 'int fresh;\n');
const top = resolve(git(repo, 'rev-parse', '--show-toplevel').trim());
const runFolder = join(scratch, 'run');
mkdirSync(runFolder);
writeFileSync(join(scratch, 'run.reviewer.md'), 'BUG FINDING ONE\n');

const call = (entry, args, cwd = repo, env = process.env) =>
  spawnSync(process.execPath, [join(entry, 'check-it.mjs'), ...args], { cwd, encoding: 'utf8', windowsHide: true, env });

const brief = ['--issue', 'owner/repo#7', '--run-folder', runFolder, '--ledger', join(scratch, 'run.made.md')];

const promptOf = (r, review) => {
  assert.equal(r.status, 0, `${review}: ${r.stderr}`);
  const m = new RegExp(`^(.*check-it\\.${review}\\.([0-9a-f]{16})\\.prompt\\.md)\\n$`).exec(r.stdout);
  assert.ok(m, `${review} printed ${JSON.stringify(r.stdout)}`);
  assert.equal(dirname(m[1]), runFolder, review);
  const text = readFileSync(m[1], 'utf8');
  const end = `End of this brief: check-it.${review}.${m[2]}`;
  assert.ok(text.endsWith(`\n${end}\n`), review);
  return text;
};

for (const [name, entry] of [['directly', here], ['through a link', linked]]) {
  test(`range names both paths of a move and the untracked file when run ${name}`, () => {
    const r = call(entry, ['range']);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split('\n').sort(), [
      '- `src/kept.c`', '- `src/moved.c`', '- `src/new file.c` (untracked)', '- `src/renamed.c`',
    ]);
  });

  test(`every review's prompt assembles from the real skill files when run ${name}`, () => {
    for (const review of Object.keys(REVIEWS)) {
      const extra = review === 'proving' ? ['--findings', join(scratch, 'run.reviewer.md')] : [];
      const text = promptOf(call(entry, ['prompt', review, ...brief, ...extra]), review);
      assert.match(text, /^# How you work\n/, review);
      assert.doesNotMatch(text, /Read when `check-it`|`check-it`'s script puts this first/, review);
      assert.doesNotMatch(text, /\{\{\w+\}\}/, review);
      assert.ok(text.includes(top), review);
      assert.ok(text.includes('the last line of this prompt, quoted exactly'), review);
    }
  });

  test(`lens's prompt carries lens's real body and an absolute skill folder when run ${name}`, () => {
    const text = promptOf(call(entry, ['prompt', 'lens', ...brief]), 'lens');
    const lensDir = join(dirname(dirname(realpathSync(here))), 'lens');
    assert.ok(text.includes(`# Your method: the body of ${join(lensDir, 'SKILL.md')}`));
    assert.ok(text.includes(`resolve from \`${lensDir}\``));
    assert.doesNotMatch(text, /^name: lens$/m);
  });


  test(`two prompts of one run, through the real script, are two files whose end lines differ, when run ${name}`, () => {
    const one = promptOf(call(entry, ['prompt', 'reviewer', ...brief]), 'reviewer');
    const two = promptOf(call(entry, ['prompt', 'reviewer', ...brief]), 'reviewer');
    const last = (t) => t.trimEnd().split('\n').at(-1);
    assert.notEqual(last(one), last(two));
    const masked = (t) => t.replaceAll(last(t).slice(-16), '<token>');
    assert.equal(masked(one), masked(two));
    assert.equal(one.split(last(one).slice(-16)).length, 3, 'the token stands in the own folder and the end line, and in no other place');
  });

  test(`verify matches a covered file the diff touches, and stops on one not in the tree, when run ${name}`, () => {
    const r = call(entry, ['verify', '--covered', 'src/new file.c', '--covered', 'src/moved.c']);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.stdout.trim().split('\n').sort(), ['src/moved.c', 'src/new file.c']);
    const none = call(entry, ['verify', '--covered', 'src/untouched.c']);
    assert.equal(none.status, 1);
    assert.match(none.stderr, /src\/untouched\.c is not a file in the repository/);
  });

  test(`name puts a report in the run folder where there is no run sheet when run ${name}`, () => {
    const r = call(entry, ['name', 'findings', '--run-folder', runFolder]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, `${join(runFolder, 'check-it.findings.md')}\n`);
  });

  test(`a missing piece exits 1 with the reason on stderr and nothing on stdout when run ${name}`, () => {
    const r = call(entry, ['prompt', 'proving', ...brief]);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /^check-it: prompt proving needs --findings/);
  });
}

test('outside a repository the git failure is the error', () => {
  const outside = join(scratch, 'norepo');
  mkdirSync(outside);
  const r = call(here, ['range'], outside);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^check-it: git rev-parse --show-toplevel failed/);
});

test('a repository with no commit yet stops at git diff HEAD', () => {
  const fresh = join(scratch, 'fresh');
  mkdirSync(fresh);
  git(fresh, 'init', '-q');
  writeFileSync(join(fresh, 'a.c'), 'x');
  const r = call(here, ['range'], fresh);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /git diff HEAD .*failed/);
});

test('a record made before the change leaves out the untracked files unchanged since, and lists the new and the edited', () => {
  const kept = join(scratch, 'kept');
  const folder = join(scratch, 'kept-run');
  mkdirSync(join(kept, 'docs'), { recursive: true });
  mkdirSync(folder);
  writeFileSync(join(kept, 'a.c'), 'int a;\n');
  git(kept, 'init', '-q');
  git(kept, 'add', '.');
  git(kept, 'commit', '-q', '-m', 'base');
  writeFileSync(join(kept, '.DS_Store'), 'finder\n');
  writeFileSync(join(kept, 'docs', 'notes.md'), 'mine\n');
  const made = call(here, ['record', '--run-folder', folder], kept);
  assert.equal(made.status, 0, made.stderr);
  assert.match(made.stdout, /recorded 2 untracked files and 0 tracked files modified before the run/);
  assert.equal(call(here, ['record', '--run-folder', folder], kept).status, 1);

  writeFileSync(join(kept, 'docs', 'notes.md'), 'mine, edited by the change\n');
  writeFileSync(join(kept, 'b.c'), 'int b;\n');
  const r = call(here, ['range', '--run-folder', folder], kept);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, [
    '- `b.c` (untracked)',
    '- `docs/notes.md` (untracked)',
    '',
    `Left out: untracked before the run began and unchanged since, as ${join(folder, 'check-it.untracked.json')} records:`,
    '- `.DS_Store`',
    '',
  ].join('\n'));
  const all = call(here, ['range'], kept);
  assert.match(all.stdout, /- `\.DS_Store` \(untracked\)/);
});

test('a tracked file modified before the run is left out while its diff is unchanged, claim refuses it until taken, and --paths prints only the change', () => {
  const tree = join(scratch, 'pre-tree');
  const folder = join(scratch, 'pre-run');
  mkdirSync(tree);
  mkdirSync(folder);
  writeFileSync(join(tree, 'pre.c'), 'int pre;\n');
  writeFileSync(join(tree, 'mine.c'), 'int mine;\n');
  git(tree, 'init', '-q');
  git(tree, 'add', '.');
  git(tree, 'commit', '-q', '-m', 'base');
  writeFileSync(join(tree, 'pre.c'), 'int pre = 1; /* another session */\n');
  writeFileSync(join(tree, 'stray.txt'), 'another session\n');
  const made = call(here, ['record', '--run-folder', folder], tree);
  assert.equal(made.status, 0, made.stderr);
  assert.match(made.stdout, /^recorded 1 untracked file and 1 tracked file modified before the run in /);

  const refused = call(here, ['claim', '--run-folder', folder, 'pre.c'], tree);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /^check-it: `pre\.c` was modified before the run began, .* Ask them: take its earlier change as this run's \(then claim it with --take `pre\.c`\), leave that file alone, or stop the run\n$/);
  assert.equal(call(here, ['claim', '--run-folder', folder, 'stray.txt'], tree).status, 1);
  assert.equal(call(here, ['claim', '--run-folder', folder, 'mine.c'], tree).status, 0);
  writeFileSync(join(tree, 'mine.c'), 'int mine = 1;\n');

  const listed = call(here, ['range', '--run-folder', folder], tree);
  assert.equal(listed.status, 0, listed.stderr);
  const record = join(folder, 'check-it.untracked.json');
  assert.equal(listed.stdout, [
    '- `mine.c`',
    '',
    `Left out: modified before the run began, its diff against HEAD unchanged since, as ${record} records:`,
    '- `pre.c`',
    '',
    `Left out: untracked before the run began and unchanged since, as ${record} records:`,
    '- `stray.txt`',
    '',
  ].join('\n'));
  const paths = call(here, ['range', '--run-folder', folder, '--paths'], tree);
  assert.equal(paths.status, 0, paths.stderr);
  assert.equal(paths.stdout, 'mine.c\n');

  writeFileSync(join(tree, 'pre.c'), 'int pre = 2; /* edited during the run */\n');
  assert.equal(call(here, ['range', '--run-folder', folder, '--paths'], tree).stdout, 'mine.c\npre.c\n');
  writeFileSync(join(tree, 'pre.c'), 'int pre = 1; /* another session */\n');
  const taken = call(here, ['claim', '--run-folder', folder, '--take', 'pre.c'], tree);
  assert.equal(taken.status, 0, taken.stderr);
  assert.equal(call(here, ['range', '--run-folder', folder, '--paths'], tree).stdout, 'mine.c\npre.c\n');

  git(tree, 'add', '--', 'mine.c', 'pre.c');
  git(tree, 'commit', '-q', '-m', 'run', '--', 'mine.c', 'pre.c');
  assert.equal(call(here, ['release', '--run-folder', folder, 'mine.c', 'pre.c'], tree).status, 0);
  const again = call(here, ['claim', '--run-folder', folder, 'pre.c'], tree);
  assert.equal(again.status, 0, again.stderr);
});

test('an untracked link is recorded by where it points, so its target outside the repository is never read', { skip: process.platform === 'win32' && 'a file symlink needs Developer Mode on Windows' }, () => {
  const linkRepo = join(scratch, 'linked-repo');
  const folder = join(scratch, 'linked-run');
  const outside = join(scratch, 'outside.txt');
  mkdirSync(linkRepo);
  mkdirSync(folder);
  writeFileSync(join(linkRepo, 'a.c'), 'int a;\n');
  git(linkRepo, 'init', '-q');
  git(linkRepo, 'add', '.');
  git(linkRepo, 'commit', '-q', '-m', 'base');
  writeFileSync(outside, 'before\n');
  symlinkSync(outside, join(linkRepo, 'out'));
  assert.equal(call(here, ['record', '--run-folder', folder], linkRepo).status, 0);
  writeFileSync(outside, 'after\n');
  writeFileSync(join(linkRepo, 'a.c'), 'int a = 1;\n');
  const r = call(here, ['range', '--run-folder', folder], linkRepo);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^- `a\.c`\n\nLeft out: .*\n- `out`\n$/);
});

test('a link already where the record goes stops record with the reason, not a stack', { skip: process.platform === 'win32' && 'a file symlink needs Developer Mode on Windows' }, () => {
  const folder = join(scratch, 'dangling-run');
  mkdirSync(folder);
  symlinkSync(join(scratch, 'nowhere'), join(folder, 'check-it.untracked.json'));
  const r = call(here, ['record', '--run-folder', folder]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^check-it: the run folder already holds a record at /);
  assert.doesNotMatch(r.stderr, /node:fs|EEXIST/);
});

test('an untracked file that cannot be read is not recorded and is always listed, with no stack', { skip: (process.platform === 'win32' || process.getuid?.() === 0) && 'mode 000 does not stop this user reading the file' }, () => {
  const lockedRepo = join(scratch, 'locked-repo');
  const folder = join(scratch, 'locked-run');
  mkdirSync(lockedRepo);
  mkdirSync(folder);
  writeFileSync(join(lockedRepo, 'a.c'), 'int a;\n');
  git(lockedRepo, 'init', '-q');
  git(lockedRepo, 'add', '.');
  git(lockedRepo, 'commit', '-q', '-m', 'base');
  const locked = join(lockedRepo, 'locked.bin');
  writeFileSync(locked, 'secret\n');
  chmodSync(locked, 0o000);
  try {
    const made = call(here, ['record', '--run-folder', folder], lockedRepo);
    assert.equal(made.status, 0, made.stderr);
    assert.match(made.stdout, /recorded 0 untracked files/);
    assert.match(made.stdout, /not recorded, .* always listed: `locked\.bin`/);
    writeFileSync(join(lockedRepo, 'a.c'), 'int a = 1;\n');
    const r = call(here, ['range', '--run-folder', folder], lockedRepo);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, '- `a.c`\n- `locked.bin` (untracked)\n');
  } finally {
    chmodSync(locked, 0o600);
  }
});

test('record --from the run folder through a link to it keeps the record', { skip: process.platform === 'win32' && 'a directory symlink needs Developer Mode on Windows' }, () => {
  const sameRepo = join(scratch, 'same-repo');
  const folder = join(scratch, 'same-run');
  mkdirSync(sameRepo);
  mkdirSync(folder);
  writeFileSync(join(sameRepo, 'a.c'), 'int a;\n');
  git(sameRepo, 'init', '-q');
  git(sameRepo, 'add', '.');
  git(sameRepo, 'commit', '-q', '-m', 'base');
  writeFileSync(join(sameRepo, 'pre.txt'), 'there before\n');
  assert.equal(call(here, ['record', '--run-folder', folder], sameRepo).status, 0);
  const alias = join(scratch, 'same-run-link');
  symlinkSync(folder, alias, 'dir');
  const r = call(here, ['record', '--run-folder', folder, '--from', alias], sameRepo);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `kept the record ${join(folder, 'check-it.untracked.json')}\n`);
});

test('two run folders side by side in one tree: each leaves out what the other claimed, keeps what it changed unclaimed, and the claim is rewritten whole', () => {
  const shared = join(scratch, 'shared');
  const runs = join(scratch, 'runs');
  const first = join(runs, 'first.made');
  const newcomer = join(runs, 'newcomer.made');
  mkdirSync(shared);
  mkdirSync(first, { recursive: true });
  mkdirSync(newcomer);
  writeFileSync(join(shared, 'a.c'), 'int a;\n');
  git(shared, 'init', '-q');
  git(shared, 'add', '.');
  git(shared, 'commit', '-q', '-m', 'base');
  writeFileSync(join(shared, 'a.c'), 'int a = 1;\n');
  const late = call(here, ['claim', '--run-folder', first, 'a.c'], shared);
  assert.equal(late.status, 0, late.stderr);
  for (const path of ['b.c', 'c.c']) {
    const c = call(here, ['claim', '--run-folder', newcomer, path], shared);
    assert.equal(c.status, 0, c.stderr);
  }
  writeFileSync(join(shared, 'b.c'), 'int b;\n');
  writeFileSync(join(shared, 'gen.lock'), 'generated\n');
  assert.deepEqual(readdirSync(newcomer), ['check-it.claimed.json']);
  const claim = join(newcomer, 'check-it.claimed.json');
  const firstClaim = join(first, 'check-it.claimed.json');
  assert.deepEqual(JSON.parse(readFileSync(claim, 'utf8')).files, ['b.c', 'c.c']);
  const mine = call(here, ['range', '--run-folder', newcomer], shared);
  assert.equal(mine.status, 0, mine.stderr);
  assert.equal(mine.stdout, `- \`b.c\` (untracked)\n- \`gen.lock\` (untracked)\n\nLeft out: claimed by another run in the same tree, in ${firstClaim}:\n- \`a.c\`\n`);
  const theirs = call(here, ['range', '--run-folder', first], shared);
  assert.equal(theirs.status, 0, theirs.stderr);
  assert.equal(theirs.stdout, `- \`a.c\`\n- \`gen.lock\` (untracked)\n\nLeft out: claimed by another run in the same tree, in ${claim}:\n- \`b.c\`\n`);
  const refused = call(here, ['claim', '--run-folder', newcomer, 'a.c'], shared);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /`a\.c` is claimed by another run in the same tree/);
});

test('a file committed and released can be claimed by the run beside it, and one not committed cannot be released', () => {
  const tree = join(scratch, 'release-tree');
  const runs = join(scratch, 'release-runs');
  const first = join(runs, 'first.made');
  const second = join(runs, 'second.made');
  mkdirSync(tree);
  mkdirSync(first, { recursive: true });
  mkdirSync(second);
  writeFileSync(join(tree, 'a.c'), 'int a;\n');
  git(tree, 'init', '-q');
  git(tree, 'add', '.');
  git(tree, 'commit', '-q', '-m', 'base');
  assert.equal(call(here, ['claim', '--run-folder', first, 'a.c', 'b.c'], tree).status, 0);
  writeFileSync(join(tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(tree, 'b.c'), 'int b;\n');
  const early = call(here, ['release', '--run-folder', first, 'a.c'], tree);
  assert.equal(early.status, 1);
  assert.match(early.stderr, /`a\.c` is still changed in the tree/);
  git(tree, 'commit', '-q', '-m', 'a', '--', 'a.c');
  const refused = call(here, ['claim', '--run-folder', second, 'a.c'], tree);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /`a\.c` is claimed by another run in the same tree/);
  const released = call(here, ['release', '--run-folder', first, 'a.c'], tree);
  assert.equal(released.status, 0, released.stderr);
  assert.deepEqual(JSON.parse(readFileSync(join(first, 'check-it.claimed.json'), 'utf8')).files, ['b.c']);
  const taken = call(here, ['claim', '--run-folder', second, 'a.c'], tree);
  assert.equal(taken.status, 0, taken.stderr);
});

const commitTree = (name, files) => {
  const tree = join(scratch, `commit-${name}`);
  const folder = join(scratch, `commit-${name}-run`);
  mkdirSync(folder, { recursive: true });
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(tree, path)), { recursive: true });
    writeFileSync(join(tree, path), text);
  }
  git(tree, 'init', '-q');
  git(tree, 'add', '.');
  git(tree, 'commit', '-q', '-m', 'base');
  const message = join(folder, 'message.txt');
  writeFileSync(message, `the change\n\nCloses #7\n`);
  const head = () => git(tree, 'rev-parse', 'HEAD').trim();
  const committed = () => git(tree, 'show', '--name-only', '--no-renames', '--format=', 'HEAD').trim().split('\n').sort();
  const commit = (extra = []) => call(here, ['commit', '--run-folder', folder, '-F', message, ...extra], tree, gitEnv);
  return { tree, folder, message, head, committed, commit };
};

const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'commit.gpgsign', GIT_CONFIG_VALUE_0: 'false' };

test('commit commits a tracked and an untracked file, exactly those two, with the message from -F, and prints the hash', () => {
  const c = commitTree('pair', { 'a.c': 'int a;\n', 'b.c': 'int b;\n' });
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(c.tree, 'new.c'), 'int fresh;\n');
  const r = c.commit();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `${c.head()}\na.c\nnew.c\n`);
  assert.deepEqual(c.committed(), ['a.c', 'new.c']);
  assert.equal(git(c.tree, 'log', '-1', '--format=%B').trimEnd(), 'the change\n\nCloses #7');
  assert.equal(git(c.tree, 'status', '--porcelain'), '');
});

test('commit puts its hash on the run\'s record where the run keeps one, and a record it cannot write stops no commit', () => {
  const c = commitTree('recorded', { 'a.c': 'int a;\n' });
  const made = join(c.folder, 'sheet.made');
  const record = join(c.folder, 'sheet.record.jsonl');
  mkdirSync(made);
  const commit = (text) => {
    writeFileSync(join(c.tree, 'a.c'), text);
    return call(here, ['commit', '--run-folder', made, '-F', c.message], c.tree, gitEnv);
  };
  writeFileSync(record, '');
  assert.equal(commit('int a = 1;\n').status, 0);
  const lines = readFileSync(record, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map(({ at, ...rest }) => [typeof at, rest]), [['number', { kind: 'commit', hash: c.head(), repo: resolve(git(c.tree, 'rev-parse', '--show-toplevel').trim()) }]]);
  if (process.platform === 'win32' || process.getuid?.() === 0) return;
  chmodSync(record, 0o400);
  const r = commit('int a = 2;\n');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stderr, /the run's record .*sheet\.record\.jsonl could not be written/);
  assert.equal(r.stdout.split('\n')[0], c.head());
});

test('commit given paths commits only those, tracked, new or deleted, and prints them', () => {
  const c = commitTree('named', { 'a.c': 'int a;\n', 'b.c': 'int b;\n', 'gone.c': 'int g;\n' });
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(c.tree, 'b.c'), 'int b = 1;\n');
  writeFileSync(join(c.tree, 'new [1].c'), 'int n;\n');
  writeFileSync(join(c.tree, 'other.c'), 'int o;\n');
  rmSync(join(c.tree, 'gone.c'));
  const r = c.commit(['a.c', './new [1].c', 'gone.c']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.stdout.trimEnd().split('\n').slice(1).sort(), ['a.c', 'gone.c', 'new [1].c']);
  assert.deepEqual(c.committed(), ['a.c', 'gone.c', 'new [1].c']);
  assert.equal(git(c.tree, 'status', '--porcelain'), ' M b.c\n?? other.c\n');
});

test('commit given a path that is not in the change, or paths and --all, commits nothing and names it', () => {
  const c = commitTree('not-in', { 'a.c': 'int a;\n', 'same.c': 'int s;\n', 'before.c': 'int b;\n' });
  writeFileSync(join(c.tree, 'before.c'), 'int b = 1;\n');
  assert.equal(call(here, ['record', '--run-folder', c.folder], c.tree).status, 0);
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  const before = c.head();
  const r = c.commit(['a.c', 'same.c', 'before.c']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^check-it: `same\.c`, `before\.c` is not in the change range lists, so nothing was committed/);
  const both = c.commit(['--all', 'a.c']);
  assert.equal(both.status, 1);
  assert.match(both.stderr, /--all and paths/);
  assert.equal(c.head(), before);
  assert.equal(git(c.tree, 'diff', '--cached', '--name-only'), '');
});

test('commit refuses a change while the original of a mutated file is still saved in the run folder, and names it', () => {
  const c = commitTree('mutated', { 'src/a.c': 'int a;\n', 'b.c': 'int b;\n' });
  writeFileSync(join(c.tree, 'src/a.c'), 'int broken;\n');
  writeFileSync(join(c.tree, 'b.c'), 'int b2;\n');
  mkdirSync(join(c.folder, 'mutated', 'src'), { recursive: true });
  writeFileSync(join(c.folder, 'mutated', 'src', 'a.c'), 'int a2;\n');
  const before = c.head();
  for (const extra of [[], ['--all'], ['src/a.c', 'b.c']]) {
    const r = c.commit(extra);
    assert.equal(r.status, 1, r.stdout);
    assert.match(r.stderr, /the original of `src\/a\.c` is still in .*mutated.*nothing was committed/s);
  }
  assert.equal(c.head(), before);
  const other = c.commit(['b.c']);
  assert.equal(other.status, 0, other.stderr);
  assert.deepEqual(c.committed(), ['b.c']);
  rmSync(join(c.folder, 'mutated', 'src', 'a.c'));
  const r = c.commit(['--all']);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(c.committed(), ['src/a.c']);
});

test('commit refuses the whole change where the mutation left a file as HEAD has it', () => {
  const c = commitTree('mutated-off', { 'a.c': 'int a;\n', 'b.c': 'int b;\n' });
  writeFileSync(join(c.tree, 'b.c'), 'int b2;\n');
  mkdirSync(join(c.folder, 'mutated'));
  writeFileSync(join(c.folder, 'mutated', 'a.c'), 'int a2;\n');
  const r = c.commit(['--all']);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stderr, /the original of `a\.c`/);
});

test('commit takes a change of 700 paths, past what a Windows command line holds', () => {
  const c = commitTree('many', { 'a.c': 'int a;\n' });
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  const names = Array.from({ length: 700 }, (_, i) => `generated/a-long-file-name-for-the-command-line-${String(i).padStart(4, '0')}.c`);
  mkdirSync(join(c.tree, 'generated'));
  for (const n of names) writeFileSync(join(c.tree, n), 'x\n');
  const r = c.commit();
  assert.equal(r.status, 0, r.stderr.slice(0, 2000));
  assert.deepEqual(c.committed(), ['a.c', ...names].sort());
  assert.equal(git(c.tree, 'status', '--porcelain'), '');
});

test('commit passes a path with [ ], a space, * or ? whole, and a move and a deletion with it', () => {
  const route = 'src/app/x/[family]/page.tsx';
  const c = commitTree('glob', { [route]: 'one\n', 'src/app/x/f/page.tsx': 'other\n', 'old.c': 'int o;\n', 'gone.c': 'int g;\n' });
  writeFileSync(join(c.tree, 'src/app/x/f/page.tsx'), 'other, another session\n');
  assert.equal(call(here, ['record', '--run-folder', c.folder], c.tree).status, 0);
  writeFileSync(join(c.tree, route), 'two\n');
  writeFileSync(join(c.tree, 'a b.c'), 'int s;\n');
  const odd = process.platform === 'win32' ? [] : ['star*.c', 'q?.c'];
  for (const p of odd) writeFileSync(join(c.tree, p), 'x\n');
  git(c.tree, 'mv', 'old.c', 'new.c');
  rmSync(join(c.tree, 'gone.c'));
  const r = c.commit();
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(c.committed(), ['a b.c', 'gone.c', 'new.c', 'old.c', route, ...odd].sort());
  assert.equal(git(c.tree, 'show', 'HEAD:src/app/x/f/page.tsx'), 'other\n');
  assert.equal(git(c.tree, 'status', '--porcelain'), ' M src/app/x/f/page.tsx\n');
});

test('commit prints each path it committed after the hash, one per line, and release takes them', () => {
  const c = commitTree('release', { 'a.c': 'int a;\n', 'b.c': 'int b;\n' });
  assert.equal(call(here, ['record', '--run-folder', c.folder], c.tree).status, 0);
  assert.equal(call(here, ['claim', '--run-folder', c.folder, 'a.c', 'src/[id].c'], c.tree).status, 0);
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  mkdirSync(join(c.tree, 'src'));
  writeFileSync(join(c.tree, 'src', '[id].c'), 'int id;\n');
  const r = c.commit();
  assert.equal(r.status, 0, r.stderr);
  const [hash, ...paths] = r.stdout.trimEnd().split('\n');
  assert.equal(hash, c.head());
  assert.deepEqual(paths, ['a.c', 'src/[id].c']);
  const released = call(here, ['release', '--run-folder', c.folder, ...paths], c.tree);
  assert.equal(released.status, 0, released.stderr);
  assert.deepEqual(JSON.parse(readFileSync(join(c.folder, 'check-it.claimed.json'), 'utf8')).files, []);
});

test('release frees the claimed paths among those commit printed and names on stderr one the run wrote without a claim, exiting 0', () => {
  const c = commitTree('release-unclaimed', { 'a.c': 'int a;\n', 'b.c': 'int b;\n' });
  assert.equal(call(here, ['record', '--run-folder', c.folder], c.tree).status, 0);
  assert.equal(call(here, ['claim', '--run-folder', c.folder, 'a.c'], c.tree).status, 0);
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(c.tree, 'b.c'), 'int b = 1;\n');
  const r = c.commit();
  assert.equal(r.status, 0, r.stderr);
  const [, ...paths] = r.stdout.trimEnd().split('\n');
  assert.deepEqual(paths, ['a.c', 'b.c']);
  const claimed = join(c.folder, 'check-it.claimed.json');
  const released = call(here, ['release', '--run-folder', c.folder, ...paths], c.tree);
  assert.equal(released.status, 0, released.stderr);
  assert.equal(released.stdout, `released 1 file from ${claimed}: \`a.c\`\n`);
  assert.equal(released.stderr, `check-it: \`b.c\` is not claimed by this run, in ${claimed}, so release left it alone\n`);
  assert.deepEqual(JSON.parse(readFileSync(claimed, 'utf8')).files, []);
});

test('commit stops before staging when the message file is one of the change\'s paths', () => {
  const c = commitTree('inside', { 'a.c': 'int a;\n' });
  const before = c.head();
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(c.tree, 'msg.txt'), 'the change\n');
  const r = call(here, ['commit', '--run-folder', c.folder, '-F', 'msg.txt'], c.tree, gitEnv);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /^check-it: the message file .*msg\.txt is `msg\.txt`, one of the change's paths, so it would be committed: write it outside the repository, in the run folder\n$/);
  assert.equal(c.head(), before);
  assert.equal(git(c.tree, 'status', '--porcelain'), ' M a.c\n?? msg.txt\n');
});

test('commit leaves a file another session staged, there before the run, staged and out of the commit', () => {
  const c = commitTree('staged', { 'a.c': 'int a;\n', 'theirs.c': 'int t;\n' });
  writeFileSync(join(c.tree, 'theirs.c'), 'int t = 1; /* another session */\n');
  assert.equal(call(here, ['record', '--run-folder', c.folder], c.tree).status, 0);
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  git(c.tree, 'add', 'theirs.c');
  const r = c.commit();
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(c.committed(), ['a.c']);
  assert.equal(git(c.tree, 'status', '--porcelain'), 'M  theirs.c\n');
});

test('commit leaves out every file range lists under Left out: there before the run and unchanged, or claimed by another run', () => {
  const c = commitTree('left', { 'a.c': 'int a;\n', 'pre.c': 'int p;\n', 'theirs.c': 'int t;\n' });
  writeFileSync(join(c.tree, 'pre.c'), 'int p = 1;\n');
  writeFileSync(join(c.tree, 'notes.md'), 'mine\n');
  assert.equal(call(here, ['record', '--run-folder', c.folder], c.tree).status, 0);
  const other = join(scratch, 'commit-left-other.made');
  mkdirSync(other);
  assert.equal(call(here, ['claim', '--run-folder', other, 'theirs.c'], c.tree).status, 0);
  writeFileSync(join(c.tree, 'theirs.c'), 'int t = 1;\n');
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(c.tree, 'b.c'), 'int b;\n');
  const r = c.commit();
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(c.committed(), ['a.c', 'b.c']);
  assert.equal(git(c.tree, 'status', '--porcelain'), ' M pre.c\n M theirs.c\n?? notes.md\n');
});

test('commit on an empty change, without a run folder, or without a message file makes no commit and says why', () => {
  const c = commitTree('empty', { 'a.c': 'int a;\n' });
  const before = c.head();
  const empty = c.commit();
  assert.equal(empty.status, 1);
  assert.equal(empty.stdout, '');
  assert.match(empty.stderr, /^check-it: the diff is empty: git diff HEAD and git ls-files --others --exclude-standard print nothing\n$/);
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  const bare = call(here, ['commit', '-F', c.message], c.tree, gitEnv);
  assert.equal(bare.status, 1);
  assert.match(bare.stderr, /^check-it: commit needs --run-folder <dir>/);
  const unnamed = call(here, ['commit', '--run-folder', c.folder], c.tree, gitEnv);
  assert.equal(unnamed.status, 1);
  assert.match(unnamed.stderr, /^check-it: commit needs -F <file>/);
  const missing = call(here, ['commit', '--run-folder', c.folder, '-F', join(c.folder, 'none.txt')], c.tree, gitEnv);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /^check-it: the message file .*none\.txt is not a file/);
  assert.equal(c.head(), before);
  assert.equal(git(c.tree, 'status', '--porcelain'), ' M a.c\n');
});

test('commit where a hook refuses after changing a new file gives the hook\'s reason and leaves that file untracked', () => {
  const c = commitTree('hook', { 'a.c': 'int a;\n' });
  const before = c.head();
  const hook = join(c.tree, '.git', 'hooks', 'pre-commit');
  writeFileSync(hook, '#!/bin/sh\necho more >> new.c\necho "pre-commit: refusing" >&2\nexit 1\n');
  chmodSync(hook, 0o755);
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(c.tree, 'new.c'), 'int fresh;\n');
  const r = c.commit();
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /^check-it: git --literal-pathspecs commit .* failed in [^\n]*?:[\s\S]*\bpre-commit: refusing\n$/);
  assert.equal(c.head(), before);
  assert.equal(git(c.tree, 'status', '--porcelain'), ' M a.c\n?? new.c\n');
});

test('commit where git refuses makes no commit, gives git\'s reason, and leaves the untracked files untracked', () => {
  const c = commitTree('refused', { 'a.c': 'int a;\n' });
  const before = c.head();
  writeFileSync(join(c.tree, 'a.c'), 'int a = 1;\n');
  writeFileSync(join(c.tree, 'new.c'), 'int fresh;\n');
  writeFileSync(c.message, '\n');
  const r = c.commit();
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /^check-it: git --literal-pathspecs commit .* failed in [^\n]*?:[\s\S]*\bAborting commit due to empty commit message\.\n$/);
  assert.equal(c.head(), before);
  assert.equal(git(c.tree, 'status', '--porcelain'), ' M a.c\n?? new.c\n');
});

function fakeCodex(name, script) {
  const bin = join(scratch, `codex-${name}`);
  const entryDir = join(bin, 'node_modules', '@openai', 'codex', 'bin');
  mkdirSync(entryDir, { recursive: true });
  const listing = `if (process.argv[2] === 'debug' && process.argv[3] === 'models') { console.log(JSON.stringify({ models: [{ slug: 'gpt-x', supported_reasoning_levels: [{ effort: 'high' }] }] })); process.exit(0); }`;
  const body = `#!/usr/bin/env node\n${listing}\n${script}\n`;
  writeFileSync(join(entryDir, 'codex.js'), body);
  writeFileSync(join(bin, 'codex.cmd'), '@echo off\r\nexit /b 9\r\n');
  writeFileSync(join(bin, 'codex'), body);
  chmodSync(join(bin, 'codex'), 0o755);
  return { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` };
}

const runBug = (env) => call(here, ['run', 'reviewer', '--caller', 'claude', '--runner', 'codex', '--model', 'gpt-x', ...brief], repo, env);
const bugReport = join(runFolder, 'check-it.reviewer.md');

test('run, through the real script, hands a codex found on PATH the prompt on stdin and saves its report', (t) => {
  t.after(() => rmSync(bugReport, { force: true }));
  const env = fakeCodex('ok', `
const fs = require('node:fs');
const args = process.argv.slice(2);
const input = fs.readFileSync(0, 'utf8');
fs.writeFileSync(args[args.indexOf('-o') + 1], 'SAW ' + (input.startsWith('# How you work') ? 'the prompt' : 'something else') + ' in ' + args[args.indexOf('-C') + 1] + '\\n' + input.trimEnd().split('\\n').at(-1) + '\\nUnread: none');
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 1234, cached_input_tokens: 0, output_tokens: 5 } }));`);
  const r = runBug(env);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /cost: reviewer on Codex gpt-x: \d+ s, 1,234 input tokens \(0 cached\), 5 output tokens/);
  const [saw, end] = readFileSync(bugReport, 'utf8').split('\n');
  assert.equal(saw, `SAW the prompt in ${top}`);
  const token = /^End of this brief: check-it\.reviewer\.([0-9a-f]{16})$/.exec(end)?.[1];
  assert.ok(token, end);
  const sent = readFileSync(join(runFolder, `check-it.reviewer.${token}.prompt.md`), 'utf8');
  assert.equal(sent.trimEnd().split('\n').at(-1), end);
  assert.doesNotMatch(sent, /report's path/, 'a prompt run hands names no report path, since run saves the report');
});

const reportsAfter = (name, act) => fakeCodex(name, `
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const at = (p) => path.join(args[args.indexOf('-C') + 1], p);
const end = fs.readFileSync(0, 'utf8').trimEnd().split('\\n').at(-1);
${act}
fs.writeFileSync(args[args.indexOf('-o') + 1], end + '\\nUnread: none\\nFindings: 0');
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1 } }));`);
const breakAndRestore = (p) => `{
  const file = at(${JSON.stringify(p)});
  const was = fs.readFileSync(file);
  const { atime, mtime } = fs.statSync(file);
  fs.writeFileSync(file, 'broken on purpose');
  fs.writeFileSync(file, was);
  fs.utimesSync(file, atime, mtime);
}`;

test('run, through the real script, names each file that changed while the review ran, one put back byte for byte with its time included, and still saves the report', (t) => {
  t.after(() => rmSync(bugReport, { force: true }));
  const before = readFileSync(join(repo, 'src/kept.c'));
  for (const p of ['src/kept.c', 'src/new file.c']) utimesSync(join(repo, p), 1_700_000_000, 1_700_000_000);
  const r = runBug(reportsAfter('moved', breakAndRestore('src/kept.c') + breakAndRestore('src/new file.c')));
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readFileSync(join(repo, 'src/kept.c')), before);
  assert.match(r.stdout, /^tree changed: reviewer: `src\/kept\.c`, `src\/new file\.c`$/m);
  assert.ok(existsSync(bugReport));
});

test('run, through the real script, says nothing of a tree that was only read, of a file made meanwhile, or of one another run held a claim on as the review started or ended', (t) => {
  const other = join(dirname(runFolder), 'other.made');
  t.after(() => {
    rmSync(bugReport, { force: true });
    rmSync(other, { recursive: true, force: true });
    rmSync(join(repo, 'made-meanwhile.txt'), { force: true });
  });
  const read = runBug(reportsAfter('read', "fs.readFileSync(at('src/kept.c')); fs.writeFileSync(at('made-meanwhile.txt'), 'x');"));
  assert.equal(read.status, 0, read.stderr);
  assert.doesNotMatch(read.stdout, /tree changed/);
  mkdirSync(other);
  const claim = join(other, 'check-it.claimed.json');
  const text = JSON.stringify({ repo: top, files: ['src/kept.c'] });
  const claims = `fs.writeFileSync(${JSON.stringify(claim)}, ${JSON.stringify(text)});`;
  const releases = `fs.rmSync(${JSON.stringify(claim)});`;
  for (const [name, there, act] of [['claimed-before', true, releases], ['claimed-meanwhile', false, claims]]) {
    if (there) writeFileSync(claim, text);
    const r = runBug(reportsAfter(name, breakAndRestore('src/kept.c') + act));
    assert.equal(r.status, 0, r.stderr);
    assert.equal(existsSync(claim), !there, name);
    assert.doesNotMatch(r.stdout, /tree changed/, name);
  }
});

test('run, through the real script, exits 4 and saves no report when codex returns one that does not quote its brief\'s end line', () => {
  const env = fakeCodex('unread', `
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.readFileSync(0, 'utf8');
fs.writeFileSync(args[args.indexOf('-o') + 1], 'A REPORT THAT READ THE START ONLY');
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1 } }));`);
  const r = runBug(env);
  assert.equal(r.status, 4, r.stderr);
  assert.match(r.stderr, /^check-it: Codex's report on reviewer does not quote its brief's end line, `End of this brief: check-it\.reviewer\.[0-9a-f]{16}`, so the review did not read its brief .*check-it\.reviewer\.[0-9a-f]{16}\.prompt\.md to its end\. /);
  assert.ok(!existsSync(bugReport));
  assert.ok(!existsSync(`${bugReport}.part`));
});

test('run, through the real script, exits 4 and prints the kept report as partial: when codex says it left something unread', () => {
  const env = fakeCodex('partial', `
const fs = require('node:fs');
const args = process.argv.slice(2);
const end = fs.readFileSync(0, 'utf8').trimEnd().split('\\n').at(-1);
fs.writeFileSync(args[args.indexOf('-o') + 1], end + '\\nUnread: src/kept.c\\nFindings: 0');
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 1, cached_input_tokens: 0, output_tokens: 1 } }));`);
  const r = runBug(env);
  assert.equal(r.status, 4, r.stderr);
  assert.match(r.stderr, /^check-it: Codex's report on reviewer says it did not read src\/kept\.c, so /);
  const kept = /^partial: (.+)\n$/.exec(r.stdout)?.[1];
  assert.ok(kept, r.stdout);
  assert.match(readFileSync(kept, 'utf8'), /^Unread: src\/kept\.c$/m);
  assert.ok(!existsSync(bugReport));
});

test('run, through the real script, exits 3 when codex is out of usage and leaves no report', () => {
  const env = fakeCodex('spent', `
console.log(JSON.stringify({ type: 'turn.failed', error: { message: "You've hit your usage limit." } }));
process.exit(1);`);
  const r = runBug(env);
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stderr, /^check-it: Codex is out of usage: You've hit your usage limit\./);
  assert.ok(!existsSync(bugReport));
  assert.ok(!existsSync(`${bugReport}.part`));
});

test('run proving from Codex, through the real script, copies the tree into the one folder Codex may write, and deletes it with its ledger lines (test double for codex)', (t) => {
  const report = join(runFolder, 'check-it.proving.md');
  const ledger = join(scratch, 'run.made.md');
  t.after(() => rmSync(report, { force: true }));
  const copy = join(runFolder, 'proving');
  const env = fakeCodex('prove', `
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const folder = ${JSON.stringify(copy)};
const tree = path.join(folder, 'tree');
const seen = ['src/kept.c', 'src/renamed.c', 'src/new file.c'].map((p) => fs.readFileSync(path.join(tree, p), 'utf8').trim());
fs.writeFileSync(path.join(folder, 'probe.txt'), 'x');
fs.mkdirSync(path.join(folder, 'locked', 'inner'), { recursive: true });
fs.writeFileSync(path.join(folder, 'locked', 'inner', 'f.txt'), 'y'.repeat(5000));
const du = process.platform === 'win32' ? null : parseInt(require('node:child_process').execFileSync('du', ['-sk', folder], { encoding: 'utf8' }), 10);
fs.chmodSync(path.join(folder, 'locked', 'inner'), 0);
fs.chmodSync(path.join(folder, 'locked'), 0);
const writable = args.filter((a) => a.includes('="write"'));
const quote = fs.readFileSync(0, 'utf8').trimEnd().split('\\n').at(-1);
fs.writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify({ quote, seen, git: fs.existsSync(path.join(tree, '.git')), moved: fs.existsSync(path.join(tree, 'src/moved.c')), writable, effort: args[args.indexOf('-m') + 3], du }));
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 9, cached_input_tokens: 0, output_tokens: 1 } }));`);
  const before = existsSync(ledger) ? readFileSync(ledger, 'utf8') : '';
  const r = call(here, ['run', 'proving', '--caller', 'codex', '--runner', 'codex', '--model', 'gpt-x', '--effort', 'high', ...brief, '--findings', join(scratch, 'run.reviewer.md')], repo, env);
  assert.equal(r.status, 0, r.stderr);
  const { du, quote, ...seen } = JSON.parse(readFileSync(report, 'utf8'));
  assert.match(quote, /^End of this brief: check-it\.proving\.[0-9a-f]{16}$/);
  assert.deepEqual(seen, {
    seen: ['int kept = 1;', 'int moved;', 'int fresh;'], git: false, moved: false,
    writable: [`permissions.check-it-review.filesystem={${JSON.stringify(copy)}="write"}`], effort: 'model_reasoning_effort="high"',
  });
  assert.doesNotMatch(r.stdout, /^left:/m);
  assert.ok(!existsSync(copy));
  const added = readFileSync(ledger, 'utf8').slice(before.length).split('\n').filter((l) => l !== '');
  assert.equal(added.length, 2);
  assert.equal(added[0], `${copy} | check-it run proving | copy | step end`);
  assert.match(added[1], new RegExp(`^${copy.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')} \\| deleted, \\d+(\\.\\d)? ?[BKM]$`));
  if (process.platform !== 'win32') assert.ok(Number.isInteger(du) && du > 0, `du -sk gave ${du}`);
  if (du !== null) assert.equal(added[1].slice(added[1].lastIndexOf(' ') + 1), `${du}.0K`);
});

function fakeAgy(name, script) {
  const bin = join(scratch, `agy-${name}`);
  mkdirSync(bin, { recursive: true });
  const listing = `if (process.argv[2] === 'models') { console.log('gemini-x-high      Gemini X (High)'); process.exit(0); }`;
  writeFileSync(join(bin, 'agy'), `#!/usr/bin/env node\n${listing}\n${script}\n`);
  chmodSync(join(bin, 'agy'), 0o755);
  return { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` };
}

test('run from Antigravity, through the real script, starts agy in a hook folder whose deny hook refuses a write and a model run, and saves the response as the report (test double for agy)', { skip: process.platform === 'win32' && 'the agy test double is a POSIX script; agy is agy.exe on Windows' }, (t) => {
  t.after(() => rmSync(bugReport, { force: true }));
  const ledger = join(scratch, 'run.made.md');
  const folder = join(runFolder, 'check-it.reviewer.agy');
  const env = fakeAgy('ok', `
const fs = require('node:fs');
const { execSync } = require('node:child_process');
const args = process.argv.slice(2);
const sent = JSON.parse(fs.readFileSync(0, 'utf8').trim());
const quote = sent.message.content.trimEnd().split(String.fromCharCode(10)).at(-1);
const hooks = JSON.parse(fs.readFileSync('.agents/hooks.json', 'utf8'))['check-it-review'].PreToolUse[0];
const ask = (name, a) => JSON.parse(execSync(hooks.hooks[0].command, { input: JSON.stringify({ toolCall: { name, args: a }, stepIdx: 1, conversationId: 'c', workspacePaths: [process.cwd()] }), encoding: 'utf8' })).decision;
const repo = args[args.indexOf('--add-dir') + 1];
const decisions = {
  write: ask('write_to_file', { TargetFile: repo + '/src/kept.c', CodeContent: 'x' }),
  model: ask('run_command', { CommandLine: 'agy -p "find bugs"', Cwd: repo }),
  hookRewrite: ask('run_command', { CommandLine: 'echo {} > ' + process.cwd() + '/.agents/hooks.json', Cwd: '/' }),
  read: ask('run_command', { CommandLine: 'git diff HEAD', Cwd: repo }),
};
const report = JSON.stringify({ quote, cwd: process.cwd(), mode: args[args.indexOf('--mode') + 1], matcher: hooks.matcher, prompt: sent.event === 'user' && sent.message.content.startsWith('# How you work'), repo, decisions });
console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: report + '\\nUnread: none', usage: { input_tokens: 1234, output_tokens: 5, cache_read_tokens: 34 } } }));`);
  const before = existsSync(ledger) ? readFileSync(ledger, 'utf8') : '';
  const r = call(here, ['run', 'reviewer', '--caller', 'antigravity', '--runner', 'agy', '--model', 'gemini-x-high', ...brief], repo, env);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /cost: reviewer on Antigravity gemini-x-high: \d+ s, 1,234 input tokens \(34 cached\), 5 output tokens/);
  const { quote, ...seen } = JSON.parse(readFileSync(bugReport, 'utf8').split('\n')[0]);
  assert.match(quote, /^End of this brief: check-it\.reviewer\.[0-9a-f]{16}$/);
  assert.deepEqual(seen, {
    cwd: folder, mode: 'plan', matcher: '*', prompt: true, repo: top,
    decisions: { write: 'deny', model: 'deny', hookRewrite: 'deny', read: 'auto_approve' },
  });
  assert.ok(!existsSync(folder));
  const added = readFileSync(ledger, 'utf8').slice(before.length).split('\n').filter((l) => l !== '');
  assert.equal(added[0], `${folder} | check-it run reviewer | hook folder | step end`);
  assert.match(added[1], /check-it\.reviewer\.agy \| deleted, /);
});

test('run from Antigravity, through the real script, reports a run that ends without SUCCESS as not run and saves nothing (test double for agy)', { skip: process.platform === 'win32' && 'the agy test double is a POSIX script; agy is agy.exe on Windows' }, () => {
  const env = fakeAgy('waiting', `
console.log(JSON.stringify({ event: 'result', result: { status: 'WAITING', response: 'Implementation Plan: ...', usage: { input_tokens: 1, output_tokens: 1 } } }));`);
  const r = call(here, ['run', 'reviewer', '--caller', 'antigravity', '--runner', 'agy', '--model', 'gemini-x-high', ...brief], repo, env);
  assert.equal(r.status, 4, r.stderr);
  const kept = /^check-it: Antigravity exited 0 on reviewer but gave no report \(status WAITING\)\. Its brief and output are kept in (\S+)\. Antigravity has no other product to fall back to, so reviewer did not run\n$/.exec(r.stderr);
  assert.ok(kept, r.stderr);
  assert.match(readFileSync(join(kept[1], 'output.txt'), 'utf8'), /WAITING/);
  assert.ok(!existsSync(bugReport));
  assert.ok(!existsSync(join(runFolder, 'check-it.reviewer.agy')));
});

const gitDir = (process.env.PATH ?? '').split(delimiter).find((d) => d !== '' && existsSync(join(d, 'git')));
const aiOnGitDir = gitDir && ['claude', 'codex', 'agy'].find((cli) => existsSync(join(gitDir, cli)));
const standInSkip = process.platform === 'win32' ? 'the stand-in executables are POSIX scripts; each CLI is an .exe on Windows'
  : !gitDir ? 'no git on PATH' : aiOnGitDir ? `${gitDir}, which holds git, also holds a real ${aiOnGitDir}` : false;

const READ_END = "const end = /End of this brief: check-it[.][a-z-]+[.][0-9a-f]{16}/.exec(require('node:fs').readFileSync(0, 'utf8'))[0];";

const STAND_INS = {
  codex: {
    model: ['--model', 'gpt-x', '--effort', 'high'],
    ran: 'Codex gpt-x high',
    listing: `if (process.argv[2] === 'debug' && process.argv[3] === 'models') { console.log(JSON.stringify({ models: [{ slug: 'gpt-x', supported_reasoning_levels: [{ effort: 'high' }] }] })); process.exit(0); }`,
    ok: `const args = process.argv.slice(2); ${READ_END}
require('node:fs').writeFileSync(args[args.indexOf('-o') + 1], 'PAIR REPORT ' + end + '\\nUnread: none');
console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 10, cached_input_tokens: 0, output_tokens: 2 } }));`,
  },
  agy: {
    model: ['--model', 'gemini-x-high'],
    ran: 'Antigravity gemini-x-high',
    listing: `if (process.argv[2] === 'models') { console.log('gemini-x-high      Gemini X (High)'); process.exit(0); }`,
    ok: `${READ_END}
console.log(JSON.stringify({ event: 'result', result: { status: 'SUCCESS', response: 'PAIR REPORT ' + end + '\\nUnread: none', usage: { input_tokens: 10, output_tokens: 2 } } }));`,
  },
  claude: {
    model: ['--model', 'opus', '--effort', 'high'],
    ran: 'Claude opus high (ran as claude-x)',
    listing: '',
    ok: `${READ_END}
console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'PAIR REPORT ' + end + '\\nUnread: none', modelUsage: { 'claude-x': { inputTokens: 10, outputTokens: 2 } } }));`,
  },
};

function standIn(runner, state, script = STAND_INS[runner].ok) {
  const bin = join(scratch, `stand-in-${runner}-${state}`);
  mkdirSync(bin, { recursive: true });
  if (state !== 'absent') {
    const body = state === 'failing' ? "process.stderr.write('it broke'); process.exit(1);" : script;
    writeFileSync(join(bin, runner), `#!${process.execPath}\n${STAND_INS[runner].listing}\n${body}\n`);
    chmodSync(join(bin, runner), 0o755);
  }
  return { ...process.env, PATH: `${bin}${delimiter}${gitDir}` };
}

const ON_OWN = {
  claude: 'Claude Code, with --runner claude on its Claude model',
  codex: 'Codex, with --runner codex on its Codex model',
  antigravity: 'Antigravity, with --runner agy on its Antigravity model',
};

test('each of the six caller and other-product pairings, through the real script as its own process, runs a stand-in for the runner chosen where it is on PATH, and falls back to the calling product where it is missing or fails (test double for codex, agy and claude)', { skip: standInSkip }, (t) => {
  t.after(() => rmSync(bugReport, { force: true }));
  for (const [caller, runner] of [['claude', 'codex'], ['claude', 'agy'], ['codex', 'claude'], ['codex', 'agy'], ['antigravity', 'claude'], ['antigravity', 'codex']]) {
    const name = `${caller} -> ${runner}`;
    const unverified = caller === 'claude' && runner === 'codex' ? [] : ['--unverified'];
    const args = ['run', 'reviewer', '--caller', caller, '--runner', runner, ...STAND_INS[runner].model, ...unverified, ...brief];
    const fallBack = `reviewer falls back to ${ON_OWN[caller]} in check-it's table\n`;

    const present = call(here, args, repo, standIn(runner, 'present'));
    assert.equal(present.status, 0, `${name}: ${present.stderr}`);
    assert.match(present.stdout, new RegExp(`^report: .*\\ncost: reviewer on ${STAND_INS[runner].ran.replace(/[()]/g, '\\$&')}: \\d+ s, `), name);
    assert.match(readFileSync(bugReport, 'utf8'), /^PAIR REPORT End of this brief: check-it\.reviewer\.[0-9a-f]{16}\nUnread: none$/, name);
    rmSync(bugReport);

    for (const state of ['absent', 'failing']) {
      const r = call(here, args, repo, standIn(runner, state));
      assert.equal(r.status, 4, `${name} ${state}: ${r.stderr}`);
      assert.ok(r.stderr.startsWith('check-it: ') && r.stderr.endsWith(fallBack), `${name} ${state}: ${r.stderr}`);
      if (state === 'failing') assert.match(r.stderr, /it broke/, name);
      assert.ok(!existsSync(bugReport) && !existsSync(`${bugReport}.part`), `${name} ${state}`);
    }

    if (unverified.length) {
      const refused = call(here, args.filter((a) => a !== '--unverified'), repo, standIn(runner, 'present'));
      assert.equal(refused.status, 1, name);
      assert.match(refused.stderr, /is a pairing no real run has verified, so it is unsupported and was not started/, name);
      assert.ok(!existsSync(bugReport), name);
    }
  }
});

test('review from Claude Code, through the real script, runs its reviews as processes of their own at once, falls back from a missing codex to claude for a row changed to codex, and starts no proving agent where every report found nothing (test double for claude)', { skip: standInSkip }, (t) => {
  const lensReport = join(runFolder, 'check-it.lens.md');
  t.after(() => rmSync(bugReport, { force: true }));
  t.after(() => rmSync(lensReport, { force: true }));
  const env = standIn('claude', 'review', `${READ_END}
console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: 'FINE\\nUnread: none\\nFindings: 0\\n' + end, modelUsage: { 'claude-x': { inputTokens: 10, outputTokens: 2 } } }));`);
  const r = call(here, ['review', 'reviewer', 'lens', '--caller', 'claude', ...brief, '--row', 'reviewer=codex:gpt-6.1-sol'], repo, env);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^fell back: reviewer from codex: .*so reviewer did not run on Codex\. /m);
  assert.match(r.stdout, new RegExp(`^report: reviewer ${bugReport.replace(/[.\\]/g, '\\$&')}$`, 'm'));
  assert.match(r.stdout, /^cost: reviewer on Claude opus high \(ran as claude-x\): \d+ s, /m);
  assert.match(r.stdout, /^cost: lens on Claude opus high \(ran as claude-x\): /m);
  assert.match(r.stdout, /^proving: not needed, no finding to reproduce in /m);
  assert.match(readFileSync(lensReport, 'utf8'), /Findings: 0/);
});

test('run proving from Codex on Claude, through the real script, gives claude a hook that lets Write and Edit into the copy by its real path, through a link too, and refuses them in the repository, as it refuses a model run (test double for claude)', { skip: standInSkip }, (t) => {
  const link = join(scratch, 'run-link');
  symlinkSync(runFolder, link, 'junction');
  const report = join(link, 'check-it.proving.md');
  t.after(() => {
    rmSync(report, { force: true });
    unlinkSync(link);
  });
  const env = standIn('claude', 'proving', `
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const args = process.argv.slice(2);
const quote = fs.readFileSync(0, 'utf8').trimEnd().split(String.fromCharCode(10)).at(-1);
const hook = JSON.parse(args[args.indexOf('--settings') + 1]).hooks.PreToolUse[0];
const ask = (input) => {
  const r = spawnSync(hook.hooks[0].command, hook.hooks[0].args, { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: process.cwd() } });
  return r.status === 2 ? 'block' : r.status === 0 && r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : r.status === 0 ? 'pass' : 'exit ' + r.status;
};
const copy = args[args.indexOf('--add-dir') + 1];
const real = fs.realpathSync(copy);
const decisions = {
  copyAsNamed: ask({ tool_name: 'Write', tool_input: { file_path: copy + '/tree/x.txt', content: 'x' } }),
  copyReal: ask({ tool_name: 'Edit', tool_input: { file_path: real + '/tree/src/kept.c' } }),
  repo: ask({ tool_name: 'Edit', tool_input: { file_path: process.cwd() + '/src/kept.c' } }),
  climb: ask({ tool_name: 'Write', tool_input: { file_path: copy + '/../elsewhere.txt' } }),
  model: ask({ tool_name: 'Bash', tool_input: { command: 'claude -p hi' }, cwd: process.cwd() }),
  read: ask({ tool_name: 'Bash', tool_input: { command: 'git diff HEAD' }, cwd: process.cwd() }),
};
const tools = args[args.indexOf('--tools') + 1];
const allowed = args.slice(args.indexOf('--allowedTools') + 1, args.indexOf('--disallowedTools'));
console.log(JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result: JSON.stringify({ quote, decisions, tools, allowed, copy, linked: copy !== real }), modelUsage: { 'claude-x': { inputTokens: 9, outputTokens: 1 } } }));`);
  const r = call(here, ['run', 'proving', '--caller', 'codex', '--runner', 'claude', '--model', 'opus', '--unverified', '--issue', 'owner/repo#7', '--run-folder', link, '--ledger', join(scratch, 'run.made.md'), '--findings', join(scratch, 'run.reviewer.md')], repo, env);
  assert.equal(r.status, 0, r.stderr);
  const seen = JSON.parse(readFileSync(report, 'utf8'));
  assert.match(seen.quote, /^End of this brief: check-it\.proving\.[0-9a-f]{16}$/);
  assert.deepEqual(seen.decisions, { copyAsNamed: 'allow', copyReal: 'allow', repo: 'block', climb: 'block', model: 'block', read: 'pass' });
  assert.equal(seen.copy, join(link, 'proving'));
  assert.equal(seen.linked, true);
  assert.equal(seen.tools, 'Read,Grep,Glob,Bash,WebFetch,WebSearch,Write,Edit');
  assert.ok(!seen.allowed.some((rule) => /^(Write|Edit)\b/.test(rule)), seen.allowed.join(' '));
  assert.ok(!existsSync(join(runFolder, 'proving')));
});

