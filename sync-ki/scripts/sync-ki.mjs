#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const UPSTREAM_URL = 'https://github.com/mattpocock/skills.git';
const RUN_FOLDER = /^made-\d{8}-\d{4}-[0-9a-f]{8}$/;
const PLAIN = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;
const RECORD = join('ki-skills', 'UPSTREAM.md');

const lf = (text) => text.replace(/\r\n/g, '\n');
const escape = (s) => s.replace(/[.*+?^\${}()|[\]\\/]/g, '\\$&');

export function readRecord(text) {
  const t = lf(text);
  const table = [...t.matchAll(/^\| \x60(ki-[a-z0-9-]+)\/\x60 \| \x60([^\x60]+?)\/\x60(?: at \x60([0-9a-f]{7,40})\x60)? \|$/gm)].map((m) => (m[3] ? { here: m[1], up: m[2], at: m[3] } : { here: m[1], up: m[2] }));
  if (table.length === 0) throw new Error('UPSTREAM.md has no "| \x60ki-<name>/\x60 | \x60<upstream path>/\x60 |" table rows');
  const base = /log --oneline ([0-9a-f]{7,40})\.\./.exec(t)?.[1];
  if (!base) throw new Error('UPSTREAM.md has no "git -C matt log --oneline <commit>..origin/main" line to read the base commit from');
  const start = t.indexOf('## Changes from upstream');
  if (start < 0) throw new Error('UPSTREAM.md has no "## Changes from upstream" section');
  const changes = t.slice(start);
  const lines = changes.split('\n');
  const marks = new Map();
  let lastItem = -1;
  lines.forEach((line, i) => {
    const m = /^- \x60(ki-[a-z0-9-]+\/[^\x60]+)\x60(?: — (.*))?$/.exec(line);
    if (!m) return;
    lastItem = i;
    const kind = m[2];
    const kept = kind && /^kept at \x60([0-9a-f]{7,40})\x60$/.exec(kind);
    if (kind === undefined) marks.set(m[1], { kind: 'names' });
    else if (kind === 'beyond names') marks.set(m[1], { kind: 'beyond' });
    else if (kind === 'not taken' || kind === 'added here') marks.set(m[1], { kind });
    else if (kept) marks.set(m[1], { kind: 'kept', at: kept[1] });
    else throw new Error('UPSTREAM.md lists ' + m[1] + ' as "' + kind + '", which is not a kind: end the bullet with nothing, "— beyond names", "— kept at \x60<commit>\x60", "— not taken" or "— added here"');
  });
  const after = lines.slice(lastItem + 1).join('\n');
  const left = after.indexOf('Left as upstream, on purpose');
  const prose = left < 0 ? after : after.slice(0, left);
  const named = new Set([...prose.matchAll(/\x60(ki-[a-z0-9-]+\/[^\x60\s]*[^\x60\s/])\x60/g)].map((m) => m[1]));
  return { table, base, marks, named };
}

export function nameMap(table) {
  return new Map(table.map(({ here, up }) => [up.split('/').pop(), here]));
}

export function spotsIn(line, names) {
  const keys = [...names.keys()].sort((a, b) => b.length - a.length).map(escape).join('|');
  if (!keys) return [];
  const found = new Map();
  const add = (index, name) => found.set(index, { index, name, to: names.get(name) });
  let m = new RegExp('^name: (' + keys + ')\\s*$').exec(line);
  if (m) add(6, m[1]);
  for (m of line.matchAll(new RegExp('\x60(' + keys + ')(?=\x60)', 'g'))) add(m.index + 1, m[1]);
  for (m of line.matchAll(new RegExp('(?<=^|[\\s(\x60"\'\\[])/(' + keys + ')(?![\\w/-])', 'g'))) add(m.index + 1, m[1]);
  if (/Skill tool/.test(line)) for (m of line.matchAll(new RegExp('"(' + keys + ')"', 'g'))) add(m.index + 1, m[1]);
  return [...found.values()].sort((a, b) => a.index - b.index);
}

export function turn(text, names) {
  const spots = [];
  const out = lf(text).split('\n').map((line, i) => {
    const here = spotsIn(line, names);
    let result = line;
    for (const s of [...here].reverse()) result = result.slice(0, s.index) + s.to + result.slice(s.index + s.name.length);
    for (const s of here) spots.push({ line: i + 1, name: s.name, to: s.to, text: result });
    return result;
  });
  return { text: out.join('\n'), spots };
}

export function compareNames(local, upstream, names) {
  const a = lf(local).split('\n');
  const b = lf(upstream).split('\n');
  if (a.length !== b.length) return { same: false };
  const kept = [];
  let turned = 0;
  for (let i = 0; i < b.length; i++) {
    const spots = spotsIn(b[i], names);
    if (spots.length === 0) { if (a[i] !== b[i]) return { same: false, line: i + 1 }; continue; }
    let pattern = '^';
    let at = 0;
    for (const s of spots) {
      pattern += escape(b[i].slice(at, s.index)) + '(' + escape(s.to) + '|' + escape(s.name) + ')';
      at = s.index + s.name.length;
    }
    pattern += escape(b[i].slice(at)) + '$';
    const m = new RegExp(pattern).exec(a[i]);
    if (!m) return { same: false, line: i + 1 };
    spots.forEach((s, k) => { if (m[k + 1] === s.to) turned++; else kept.push({ line: i + 1, name: s.name, text: a[i] }); });
  }
  return { same: true, turned, kept };
}

function insideCopy(path, where) {
  const ok = path.split('/').every((part) => part !== '' && part !== '.' && part !== '..' && part.toLowerCase() !== '.git' && !/[\\:]/.test(part));
  if (!ok) throw new Error('upstream ' + where + ' names a path outside its copy: ' + path + '; nothing written');
  return path;
}

function git(cwd, args, input) {
  const r = spawnSync('git', args, { cwd, input, encoding: 'utf8', maxBuffer: 1 << 28, windowsHide: true });
  if (r.error) throw r.error;
  return r;
}
function gitOk(cwd, args, input) {
  const r = git(cwd, args, input);
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' failed (' + r.status + '): ' + r.stderr.trim());
  return r.stdout;
}

class Upstream {
  constructor(dir) {
    this.dir = dir;
    this.cache = new Map();
  }
  rev(ref) { return gitOk(this.dir, ['rev-parse', '--verify', '--quiet', ref + '^{commit}']).trim(); }
  short(ref) { return gitOk(this.dir, ['rev-parse', '--short=7', ref]).trim(); }
  files(ref, path) {
    const out = gitOk(this.dir, ['ls-tree', '-r', '--format=%(objectname) %(path)', ref, '--', path + '/']);
    return out.split('\n').filter(Boolean).map((l) => ({ oid: l.slice(0, l.indexOf(' ')), path: insideCopy(l.slice(l.indexOf(' ') + 1), ref) }));
  }
  exists(ref, path) { return this.files(ref, path).length > 0; }
  prefetch(oids) {
    const missing = [...new Set(oids)].filter((o) => !this.cache.has(o));
    if (missing.length === 0) return;
    const absent = git(this.dir, ['cat-file', '--batch-check=%(objectname)'], missing.join('\n') + '\n');
    const want = missing.filter((o) => absent.stdout.includes(o + ' missing'));
    if (want.length > 0) gitOk(this.dir, ['-c', 'fetch.negotiationAlgorithm=noop', 'fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--recurse-submodules=no', '--filter=blob:none', '--stdin', 'origin'], want.join('\n') + '\n');
  }
  blob(ref, path) {
    const oid = gitOk(this.dir, ['rev-parse', ref + ':' + path]).trim();
    if (!this.cache.has(oid)) {
      this.prefetch([oid]);
      this.cache.set(oid, gitOk(this.dir, ['cat-file', 'blob', oid]));
    }
    return this.cache.get(oid);
  }
  blobs(ref, path) {
    const files = this.files(ref, path);
    this.prefetch(files.map((f) => f.oid));
    return files;
  }
}

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split(sep).join('/'))
    .sort();
}

const KIND = { beyond: 'beyond names', kept: 'kept at', 'not taken': 'not taken', 'added here': 'added here' };

export function check(repo, up, ref) {
  const record = readRecord(readFileSync(join(repo, RECORD), 'utf8'));
  const at = ref ?? record.base;
  const names = nameMap(record.table);
  const rows = [];
  const seen = new Set();
  const upFilesAt = (commit, path) => up.blobs(commit, path).map((f) => f.path.slice(path.length + 1));
  const pathAt = (old, now, path) => {
    if (up.exists(old, path)) return path;
    const dirs = new Set(nameStatus(up, old, now, [], true).filter((c) => c.status === 'R' && under(c.to, path)).map((c) => {
      const rel = c.to.slice(path.length);
      return c.from.endsWith(rel) ? c.from.slice(0, c.from.length - rel.length) : null;
    }));
    return dirs.size === 1 && !dirs.has(null) ? [...dirs][0] : path;
  };
  for (const { here, up: path, at: rowAt } of record.table) {
    const commit = rowAt ?? at;
    const upFiles = upFilesAt(commit, path);
    const localFiles = walk(join(repo, 'ki-skills', here));
    const marked = [...record.marks.keys()].filter((n) => n.startsWith(here + '/')).map((n) => n.slice(here.length + 1));
    for (const f of [...new Set([...upFiles, ...localFiles, ...marked])].sort()) {
      const name = here + '/' + f;
      seen.add(name);
      const mark = record.marks.get(name);
      const kind = mark?.kind;
      if (kind && kind !== 'names' && !record.named.has(name)) { rows.push({ name, state: 'unrecorded', why: 'marked ' + KIND[kind] + ', but no paragraph after the list names it' }); continue; }
      const against = kind === 'kept' ? mark.at : commit;
      const theirPath = kind === 'kept' ? pathAt(mark.at, commit, path) : path;
      const theirFiles = kind === 'kept' ? upFilesAt(mark.at, theirPath) : upFiles;
      const isUp = theirFiles.includes(f);
      const isHere = localFiles.includes(f);
      if (!isUp && !isHere) { rows.push({ name, state: 'unrecorded', why: 'listed, but neither upstream nor here' }); continue; }
      if (kind === 'not taken') {
        if (isHere) rows.push({ name, state: 'unrecorded', why: 'marked not taken, but it is here' });
        else rows.push({ name, state: 'not taken' });
        continue;
      }
      if (kind === 'added here') {
        if (isUp) rows.push({ name, state: 'unrecorded', why: 'marked added here, but upstream has it too' });
        else rows.push({ name, state: 'added here' });
        continue;
      }
      if (!isUp) { rows.push({ name, state: 'unrecorded', why: kind === 'kept' ? 'here, but not upstream at ' + mark.at : 'here only, not upstream' }); continue; }
      if (!isHere) { rows.push({ name, state: 'unrecorded', why: 'upstream only, missing here' }); continue; }
      const local = lf(readFileSync(join(repo, 'ki-skills', here, f), 'utf8'));
      const theirs = lf(up.blob(against, theirPath + '/' + f));
      const c = compareNames(local, theirs, names);
      if (kind === 'kept') {
        if (upFiles.includes(f) && lf(up.blob(commit, path + '/' + f)) === local) { rows.push({ name, state: 'unrecorded', why: 'kept at ' + mark.at + ', but identical to upstream' }); continue; }
        if (c.same) rows.push({ name, state: 'kept', at: mark.at, turned: c.turned, kept: c.kept });
        else rows.push({ name, state: 'unrecorded', why: 'differs from ' + mark.at + ' beyond names' + (c.line ? ' from line ' + c.line : ' (line count differs)') });
        continue;
      }
      if (local === theirs) { rows.push(kind ? { name, state: 'unrecorded', why: 'listed, but identical to upstream' } : { name, state: 'same', kept: c.kept }); continue; }
      if (c.same) rows.push({ name, state: kind ? 'names' : 'unrecorded', why: kind ? undefined : 'names turned, but not in the list', turned: c.turned, kept: c.kept });
      else if (kind === 'beyond') rows.push({ name, state: 'beyond' });
      else rows.push({ name, state: 'unrecorded', why: 'differs beyond names' + (c.line ? ' from line ' + c.line : ' (line count differs)') });
    }
  }
  for (const name of [...record.marks.keys()].filter((n) => !seen.has(n)).sort()) rows.push({ name, state: 'unrecorded', why: 'listed, but ' + name.split('/')[0] + '/ is not in the table' });
  return { at, rows, ok: rows.every((r) => r.state !== 'unrecorded') };
}

function mergeFile(work, ours, base, theirs) {
  mkdirSync(work, { recursive: true });
  const files = ['ours', 'base', 'theirs'].map((n) => join(work, n));
  [ours, base, theirs].forEach((t, i) => writeFileSync(files[i], t));
  const r = git(work, ['merge-file', '-p', '--diff3', '-L', 'here', '-L', 'upstream before', '-L', 'upstream after', ...files]);
  if (r.status < 0 || r.status > 127) throw new Error('git merge-file failed: ' + r.stderr);
  return { text: r.stdout, conflicts: r.status };
}

function diffText(work, a, b, label) {
  mkdirSync(work, { recursive: true });
  writeFileSync(join(work, 'a'), a);
  writeFileSync(join(work, 'b'), b);
  const r = git(work, ['diff', '--no-index', '--no-color', '-U1', 'a', 'b']);
  return r.stdout.split('\n').slice(4).join('\n').replace(/\n$/, '') || '(no change after names are turned)';
}

export function conflictHunks(text) {
  const lines = text.replace(/\n$/, '').split('\n');
  const keep = new Set();
  let open = -1;
  lines.forEach((l, i) => {
    if (l.startsWith('<<<<<<< ')) open = i;
    if (l.startsWith('>>>>>>> ') && open >= 0) { for (let k = Math.max(0, open - 1); k <= Math.min(lines.length - 1, i + 1); k++) keep.add(k); open = -1; }
  });
  const out = [];
  let last = -2;
  for (const i of [...keep].sort((a, b) => a - b)) { if (i !== last + 1 && out.length) out.push('…'); out.push(lines[i]); last = i; }
  return out.join('\n');
}

function addedSpots(base, theirs) {
  const before = new Set(base.split('\n'));
  return theirs.spots.filter((s) => !before.has(s.text));
}

function changesets(up, parent, commit) {
  const out = gitOk(up.dir, ['diff', '--name-status', '--no-renames', parent, commit, '--', '.changeset/']);
  return out.split('\n').filter((l) => /^[AM]\t/.test(l)).map((l) => l.slice(2)).filter((p) => p.endsWith('.md') && !p.endsWith('README.md'))
    .map((p) => ({ path: p, text: lf(up.blob(commit, p)).replace(/^---\n[\s\S]*?\n---\n/, '').trim() }));
}

function nameStatus(up, parent, commit, paths, renames) {
  const args = ['diff', '--name-status', renames ? '-M' : '--no-renames', parent, commit, '--', ...paths];
  return gitOk(up.dir, args).split('\n').filter(Boolean).map((l) => {
    const parts = l.split('\t');
    const where = commit.slice(0, 7);
    return { status: parts[0][0], score: Number(parts[0].slice(1)) || 0, from: insideCopy(parts[1], where), to: insideCopy(parts[2] ?? parts[1], where) };
  });
}

const under = (path, dir) => path.startsWith(dir + '/');

function fileChanges(up, parent, sha, row, renamesOf) {
  const oldUp = row.up;
  if (up.exists(sha, oldUp)) {
    let changes = nameStatus(up, parent, sha, [oldUp], false);
    if (changes.some((c) => c.status === 'D') && changes.some((c) => c.status === 'A')) {
      for (const r of renamesOf().filter((c) => c.status === 'R' && under(c.from, oldUp) && under(c.to, oldUp))) {
        changes = changes.filter((c) => !(c.status === 'D' && c.from === r.from) && !(c.status === 'A' && c.to === r.to));
        changes.push(r);
      }
    }
    return { changes: changes.map((c) => ({ ...c, fromRel: c.from.slice(oldUp.length + 1), toRel: c.to.slice(oldUp.length + 1) })) };
  }
  const renamed = renamesOf().filter((c) => c.status === 'R' && under(c.from, oldUp));
  const dirs = new Set(renamed.map((c) => {
    const rel = c.from.slice(oldUp.length);
    return c.to.endsWith(rel) ? c.to.slice(0, c.to.length - rel.length) : null;
  }));
  if (renamed.length === 0 || dirs.size !== 1 || dirs.has(null)) return { deleted: true };
  const newUp = [...dirs][0];
  if (!PLAIN.test(newUp)) throw new Error('upstream ' + sha.slice(0, 7) + ' moves ' + oldUp + '/ to ' + newUp + '/, which is not a plain path; nothing written: put the move to the person');
  const changes = renamed.filter((c) => c.score < 100).map((c) => ({ status: 'M', from: c.from, to: c.to }));
  const moved = new Set(renamed.map((c) => c.from));
  for (const c of nameStatus(up, parent, sha, [oldUp], false)) if (c.status === 'D' && !moved.has(c.from)) changes.push(c);
  const arrived = new Set(renamed.map((c) => c.to));
  for (const c of nameStatus(up, parent, sha, [newUp], false)) if (c.status !== 'D' && !arrived.has(c.to)) changes.push(c);
  return {
    moved: newUp,
    changes: changes.map((c) => ({ ...c, fromRel: c.from.slice((under(c.from, oldUp) ? oldUp : newUp).length + 1), toRel: c.to.slice((under(c.to, newUp) ? newUp : oldUp).length + 1) })),
  };
}

export function sync(repo, up, { to = 'origin/HEAD', skips = [], retires = [], write = false, work }) {
  const recordPath = join(repo, RECORD);
  const recordText = readFileSync(recordPath, 'utf8');
  const record = readRecord(recordText);
  const target = up.rev(to);
  const base = up.rev(record.base);
  const rows = record.table.map((r) => ({ ...r, from: r.up, deleted: Boolean(r.at) }));
  const state = new Map();
  const local = (name) => {
    if (!state.has(name)) {
      const file = join(repo, 'ki-skills', name);
      if (!existsSync(file)) state.set(name, { text: null, eol: '\n', original: null });
      else {
        const raw = readFileSync(file, 'utf8');
        state.set(name, { text: lf(raw), eol: raw.includes('\r\n') ? '\r\n' : '\n', original: lf(raw) });
      }
    }
    return state.get(name);
  };
  const commits = [];
  const moves = [];
  const deletions = [];
  let from = base;
  for (;;) {
    const live = () => rows.filter((r) => !r.deleted);
    const list = gitOk(up.dir, ['log', '--first-parent', '--reverse', '--format=%H', from + '..' + target, '--', ...live().map((r) => r.up)]).split('\n').filter(Boolean);
    let restart = null;
    for (const sha of list) {
      const parent = sha + '^1';
      const entry = { sha, short: up.short(sha), subject: gitOk(up.dir, ['log', '-1', '--format=%s', sha]).trim(), changesets: changesets(up, parent, sha), units: [], notes: [] };
      commits.push(entry);
      const namesBefore = nameMap(rows.filter((r) => !retires.includes(r.here)));
      let renames;
      const renamesOf = () => (renames ??= nameStatus(up, parent, sha, [], true));
      const touched = live().filter((r) => nameStatus(up, parent, sha, [r.up], false).length > 0);
      const work_ = [];
      for (const row of touched) {
        const found = fileChanges(up, parent, sha, row, renamesOf);
        if (found.deleted) {
          row.deleted = true;
          row.keptAt = up.short(parent);
          deletions.push({ here: row.here, up: row.up, commit: entry.short, keptAt: row.keptAt });
          entry.notes.push('upstream deleted ' + row.up + '/: ki-skills/' + row.here + '/ is left in place and its table row kept at ' + row.keptAt + ', the last commit it existed at; ask whether to retire it, and on a retire answer apply again with --retire ' + row.here);
          restart = sha;
          continue;
        }
        if (found.moved) {
          moves.push({ here: row.here, from: row.up, to: found.moved, commit: entry.short });
          entry.notes.push('upstream moved ' + row.up + '/ to ' + found.moved + '/: the table in UPSTREAM.md follows it');
          row.up = found.moved;
          restart = sha;
        }
        for (const c of found.changes) work_.push({ ...c, here: row.here });
      }
      const namesAfter = nameMap(rows.filter((r) => !retires.includes(r.here)));
      for (const c of work_) {
        const oldName = c.here + '/' + c.fromRel;
        const newName = c.here + '/' + c.toRel;
        const unit = { name: newName, was: oldName !== newName ? oldName : undefined, status: c.status };
        entry.units.push(unit);
        const before = c.status === 'A' ? '' : turn(up.blob(parent, c.from), namesBefore).text;
        const after = c.status === 'D' ? { text: '', spots: [] } : turn(up.blob(sha, c.to), namesAfter);
        unit.diff = diffText(join(work, 'diff'), before, after.text);
        unit.spots = addedSpots(before, after);
        if (skips.some((s) => sha.startsWith(s.sha) && (s.path === newName || s.path === oldName))) { unit.outcome = 'skipped'; continue; }
        const mark = record.marks.get(oldName) ?? record.marks.get(newName);
        if (mark?.kind === 'kept') { unit.outcome = 'conflict'; unit.why = 'UPSTREAM.md keeps it at ' + mark.at + ', so a change to it is put to the person'; continue; }
        if (mark?.kind === 'not taken') { unit.outcome = 'reported'; unit.why = 'UPSTREAM.md records it not taken'; continue; }
        const mine = local(oldName);
        if (c.status === 'A') {
          if (mine.text !== null) { unit.outcome = 'conflict'; unit.why = 'a file of that name already exists here'; continue; }
          mine.text = after.text;
          unit.outcome = 'taken';
          continue;
        }
        if (mine.text === null) { unit.outcome = 'conflict'; unit.why = 'the file is missing here'; continue; }
        if (c.status === 'D') {
          if (mine.text !== before) { unit.outcome = 'conflict'; unit.why = 'upstream deletes a file that is changed here'; continue; }
          mine.text = null;
          unit.outcome = 'taken';
          continue;
        }
        if (oldName !== newName && local(newName).text !== null) { unit.outcome = 'conflict'; unit.why = 'a file of the new name already exists here'; continue; }
        const merged = mine.text === before ? { text: after.text, conflicts: 0 } : mergeFile(join(work, 'merge'), mine.text, before, after.text);
        if (merged.conflicts > 0) { unit.outcome = 'conflict'; unit.why = 'upstream changes lines changed here'; unit.merge = conflictHunks(merged.text); continue; }
        unit.outcome = 'taken';
        if (oldName !== newName) {
          const next = local(newName);
          next.text = merged.text;
          next.eol = mine.eol;
          mine.text = null;
        } else mine.text = merged.text;
      }
      if (restart) { from = restart; break; }
    }
    if (!restart) break;
  }
  for (const name of retires) {
    const row = rows.find((r) => r.here === name);
    if (!row) throw new Error('--retire ' + name + ': no such row in UPSTREAM.md\'s table; nothing written');
    if (!row.deleted) throw new Error('--retire ' + name + ': upstream did not delete it; nothing written');
    row.retired = true;
  }
  const retired = rows.filter((r) => r.retired).map((r) => r.here);
  const written = [];
  if (write) {
    for (const name of retired) removeCopy(repo, name);
    for (const [name, s] of state) {
      if (s.text === s.original || retired.some((r) => name.startsWith(r + '/'))) continue;
      const file = join(repo, 'ki-skills', name);
      if (s.text === null) { if (existsSync(file)) unlinkSync(file); }
      else { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, s.eol === '\r\n' ? s.text.replace(/\n/g, '\r\n') : s.text); }
      written.push(name);
    }
    writeFileSync(recordPath, rewriteRecord(recordText, rows, up.short(target)));
  }
  const retirements = retired.map((name) => ({ name, places: placesNaming(repo, name) }));
  return { base: up.short(base), target: up.short(target), commits, moves, deletions, retirements, written: written.sort() };
}

function removeCopy(repo, name) {
  const parent = realpathSync(join(repo, 'ki-skills'));
  const dir = join(parent, name);
  const ok = /^ki-[a-z0-9-]+$/.test(name) && existsSync(dir) && lstatSync(dir).isDirectory() && !lstatSync(dir).isSymbolicLink()
    && dirname(realpathSync(dir)) === parent && basename(realpathSync(dir)) === name;
  if (!ok) throw new Error('--retire ' + name + ': ' + dir + ' is not a folder directly in ki-skills/ of that name; not removing it');
  rmSync(dir, { recursive: true, force: true });
}

export function placesNaming(repo, name) {
  const word = new RegExp('(?<![\\w-])' + escape(name) + '(?![\\w-])');
  const roots = readdirSync(repo, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'retired' && (d.name === 'ki-skills' || d.name === 'scripts' || existsSync(join(repo, d.name, 'SKILL.md'))))
    .map((d) => d.name).sort();
  const places = [];
  for (const root of roots) {
    for (const rel of walk(join(repo, root))) {
      const path = root + '/' + rel;
      if (path.startsWith('ki-skills/' + name + '/') || rel.split('/').includes('node_modules')) continue;
      const text = readFileSync(join(repo, root, rel), 'utf8');
      if (text.includes('\0')) continue;
      lf(text).split('\n').forEach((line, i) => { if (word.test(line)) places.push({ path, line: i + 1, text: line }); });
    }
  }
  return places;
}

export function rewriteRecord(text, rows, short) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let t = lf(text);
  const row = (r, up, at) => '| \x60' + r.here + '/\x60 | \x60' + up + '/\x60' + (at ? ' at \x60' + at + '\x60' : '') + ' |';
  for (const r of rows) {
    if (r.retired) {
      t = t.replace(row(r, r.from, r.at) + '\n', '');
      t = t.split('\n').filter((l) => !l.startsWith('- \x60' + r.here + '/')).join('\n');
    } else if (r.up !== r.from || r.keptAt) t = t.replace(row(r, r.from, r.at), row(r, r.up, r.keptAt ?? r.at));
  }
  t = t.replace(/(log --oneline )[0-9a-f]{7,40}(\.\.\S+ --)( \S+)+/, (_, a, b) => a + short + b + rows.filter((r) => !r.deleted).map((r) => ' ' + r.up).join(''));
  return eol === '\n' ? t : t.replace(/\n/g, eol);
}

function formatCheck(result) {
  const out = ['# Copies against upstream ' + result.at, ''];
  const counts = {};
  for (const r of result.rows) {
    counts[r.state] = (counts[r.state] ?? 0) + 1;
    if (r.state === 'same') continue;
    let line = '- ' + r.name + ': ' + r.state;
    if (r.why) line += ' (' + r.why + ')';
    if (r.state === 'names') line += ' (' + r.turned + ' turned)';
    if (r.state === 'beyond') line += ' (recorded as changed beyond names: read it against UPSTREAM.md\'s account)';
    if (r.state === 'kept') line += ' (equal to ' + r.at + ' apart from names' + (r.turned ? ', ' + r.turned + ' turned' : '') + ')';
    if (r.state === 'not taken') line += ' (missing here, as recorded)';
    out.push(line);
  }
  const kept = result.rows.flatMap((r) => (r.kept ?? []).map((k) => ({ ...k, file: r.name })));
  if (kept.length) {
    out.push('', 'Names left as upstream (check each against UPSTREAM.md\'s "Left as upstream, on purpose"):');
    for (const k of kept) out.push('- ' + k.file + ':' + k.line + ' ' + k.name + ': ' + k.text.trim().slice(0, 160));
  }
  out.push('', Object.entries(counts).map(([k, v]) => v + ' ' + k).join(', '));
  out.push(result.ok ? 'Every difference is recorded.' : 'STOP: a difference UPSTREAM.md does not record. Do not sync until it is recorded or undone.');
  return out.join('\n');
}

function formatSync(result, write) {
  const out = ['# Upstream ' + result.base + '..' + result.target + (write ? ', applied' : ', planned'), ''];
  if (result.commits.length === 0) out.push('No upstream commit after ' + result.base + ' touches a copied skill.');
  for (const c of result.commits) {
    out.push('## ' + c.short + ' ' + c.subject, '');
    if (c.changesets.length === 0) out.push('Changeset: none in this commit.');
    for (const s of c.changesets) out.push('Changeset ' + s.path + ': ' + s.text);
    for (const n of c.notes) out.push('', 'Note: ' + n);
    for (const u of c.units) {
      const verb = { taken: write ? 'taken' : 'applies cleanly', conflict: write ? 'CONFLICT, not written' : 'CONFLICT', skipped: 'skipped (--skip)', reported: 'reported only' }[u.outcome];
      out.push('', '### ' + (u.was ? u.was + ' -> ' : '') + u.name + ' (' + { A: 'added', M: 'modified', D: 'deleted', R: 'renamed' }[u.status] + '): ' + verb + (u.why ? ': ' + u.why : ''));
      if (!write) out.push('', '\x60\x60\x60diff', u.diff, '\x60\x60\x60');
      if (u.spots.length) {
        out.push('Names turned in the lines it adds (check each against "Left as upstream, on purpose"):');
        for (const s of u.spots) out.push('- ' + s.name + ' -> ' + s.to + ': ' + s.text.trim().slice(0, 160));
      }
      if (u.merge) out.push('', 'Conflicting lines (here, upstream before, upstream after):', '\x60\x60\x60', u.merge.replace(/\n$/, ''), '\x60\x60\x60');
    }
    out.push('');
  }
  const units = result.commits.flatMap((c) => c.units.map((u) => ({ ...u, commit: c.short })));
  const tally = (o) => units.filter((u) => u.outcome === o).length;
  out.push('## Summary', '', result.commits.length + ' commits, ' + units.length + ' file changes: ' + tally('taken') + (write ? ' taken, ' : ' apply cleanly, ') + tally('conflict') + ' conflict, ' + tally('skipped') + ' skipped' + (tally('reported') ? ', ' + tally('reported') + ' reported' : '') + '.');
  for (const u of units.filter((x) => x.outcome === 'conflict')) out.push('- conflict: ' + u.commit + ' ' + u.name + ': ' + u.why);
  for (const m of result.moves) out.push('- moved: ' + m.here + '/ now ' + m.to + '/ (' + m.commit + ')');
  for (const u of units.filter((x) => x.outcome === 'reported')) out.push('- reported only: ' + u.commit + ' ' + u.name + ': ' + u.why);
  for (const d of result.deletions) out.push('- deleted upstream: ' + d.here + '/ (' + d.up + '/, ' + d.commit + ')' + (result.retirements.some((r) => r.name === d.here) ? '' : ': table row kept at ' + d.keptAt));
  for (const r of result.retirements) {
    out.push('- retired: ' + r.name + '/' + (write ? ', its folder, table row and bullets deleted' : ', its folder, table row and bullets to be deleted') + '; where the catalog names it, for the person to fix:');
    for (const p of r.places) out.push('  - ' + p.path + ':' + p.line + ': ' + p.text.trim().slice(0, 160));
    if (r.places.length === 0) out.push('  - nowhere');
  }
  if (write) {
    out.push('', 'Written: ' + (result.written.length ? result.written.join(', ') : 'no copy') + '.');
    out.push('UPSTREAM.md: the base commit in its log command is now ' + result.target + (result.moves.length ? ', and the table follows the moves' : '') + '.');
  }
  return out.join('\n');
}

function size(dir) {
  let total = 0;
  for (const d of readdirSync(dir, { recursive: true, withFileTypes: true })) if (d.isFile()) total += lstatSync(join(d.parentPath, d.name)).size;
  return total;
}

export function cloneUpstream(url = UPSTREAM_URL) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
  const runFolder = join(realpathSync(tmpdir()), 'made-' + stamp + '-' + randomBytes(4).toString('hex'));
  mkdirSync(join(runFolder, 'sync-ki'), { recursive: true });
  const dir = join(runFolder, 'sync-ki', 'upstream');
  appendFileSync(join(runFolder, 'made.md'), dir + ' | sync-ki | copy | run end\n');
  const r = git(runFolder, ['clone', '--quiet', '--filter=blob:none', '--no-checkout', url, dir]);
  if (r.status !== 0) {
    rmSync(runFolder, { recursive: true, force: true });
    throw new Error('git clone ' + url + ' failed: ' + r.stderr.trim());
  }
  return dir;
}

export function removeUpstream(dir) {
  const real = realpathSync(dir);
  const runFolder = dirname(dirname(real));
  const ledger = join(runFolder, 'made.md');
  const made = basename(real) === 'upstream' && basename(dirname(real)) === 'sync-ki' && RUN_FOLDER.test(basename(runFolder))
    && realpathSync(dirname(runFolder)) === realpathSync(tmpdir())
    && existsSync(ledger) && readFileSync(ledger, 'utf8').split('\n').includes(real + ' | sync-ki | copy | run end');
  if (!made) throw new Error(real + ' is not a clone sync-ki made (<OS temp>/made-<stamp>/sync-ki/upstream, its line in made.md); not removing it');
  const bytes = size(real);
  rmSync(real, { recursive: true, force: true });
  appendFileSync(ledger, real + ' | deleted, ' + (bytes / 1024).toFixed(0) + ' KB\n');
  rmSync(runFolder, { recursive: true, force: true });
  return bytes;
}

const USAGE = 'usage: sync-ki.mjs clone [--url <url>]\n' +
  '       sync-ki.mjs check --upstream <clone> [--repo <dir>] [--at <ref>]\n' +
  '       sync-ki.mjs plan --upstream <clone> [--repo <dir>] [--to <ref>] [--skip <commit>:<ki-path>]... [--retire <ki-name>]...\n' +
  '       sync-ki.mjs apply --upstream <clone> [--repo <dir>] [--to <ref>] [--skip <commit>:<ki-path>]... [--retire <ki-name>]...\n' +
  '       sync-ki.mjs remove <clone>';

function parse(argv) {
  const opts = { skips: [], retires: [], rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => { if (i + 1 >= argv.length) throw new Error(a + ' needs a value\n' + USAGE); return argv[++i]; };
    if (a === '--upstream') opts.upstream = value();
    else if (a === '--repo') opts.repo = value();
    else if (a === '--to') opts.to = value();
    else if (a === '--at') opts.at = value();
    else if (a === '--url') opts.url = value();
    else if (a === '--retire') {
      const v = value();
      if (!/^ki-[a-z0-9-]+$/.test(v)) throw new Error('--retire takes a ki- folder name, as ki-wayfinder, not ' + v);
      opts.retires.push(v);
    }
    else if (a === '--skip') {
      const v = value();
      const m = /^([0-9a-f]{4,40}):(ki-[a-z0-9-]+\/.+)$/.exec(v);
      if (!m) throw new Error('--skip takes <commit>:<ki-path>, as 8755a4c:ki-domain-modeling/ADR-FORMAT.md, not ' + v);
      opts.skips.push({ sha: m[1], path: m[2] });
    } else if (a.startsWith('--')) throw new Error('unknown option ' + a + '\n' + USAGE);
    else opts.rest.push(a);
  }
  return opts;
}

export function main(argv) {
  const [cmd, ...args] = argv;
  const opts = parse(args);
  const repo = resolve(opts.repo ?? '.');
  const needUpstream = () => { if (!opts.upstream) throw new Error(cmd + ' needs --upstream <clone>, the folder "sync-ki.mjs clone" printed\n' + USAGE); return new Upstream(resolve(opts.upstream)); };
  if (cmd === 'clone') return { out: cloneUpstream(opts.url), code: 0 };
  if (cmd === 'remove') {
    if (opts.rest.length !== 1) throw new Error(USAGE);
    const bytes = removeUpstream(opts.rest[0]);
    return { out: 'removed ' + opts.rest[0] + ', ' + (bytes / 1024).toFixed(0) + ' KB, and its run folder', code: 0 };
  }
  if (cmd === 'check') {
    const result = check(repo, needUpstream(), opts.at);
    return { out: formatCheck(result), code: result.ok ? 0 : 1 };
  }
  if (cmd === 'plan' || cmd === 'apply') {
    const up = needUpstream();
    const write = cmd === 'apply';
    const work = join(up.dir, '.sync-ki');
    try {
      const result = sync(repo, up, { to: opts.to, skips: opts.skips, retires: opts.retires, write, work });
      return { out: formatSync(result, write), code: 0 };
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }
  throw new Error(USAGE);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { out, code } = main(process.argv.slice(2));
    process.stdout.write(out + '\n');
    process.exitCode = code;
  } catch (e) {
    process.stderr.write(e.message + '\n');
    process.exitCode = 2;
  }
}
