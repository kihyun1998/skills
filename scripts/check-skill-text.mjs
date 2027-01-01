#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stripCode } from './check-links.mjs';

const ISSUE = /(?<![\w&]|\]\()(?:[\w.-]+\/[\w.-]+)?#\d{1,5}(?!\w|-\w)|github\.com\/[\w.-]+\/[\w.-]+\/(?:issues|pull)\/\d+/g;
const HOME = /(?:[A-Za-z]:[\\/]+Users[\\/]+|(?<![\w.~}])\/(?:Users|home)\/)(?!(?:you|me|name)\b)[A-Za-z][\w.-]*/g;

const folderOf = (path) => path.match(/^(?:ki-skills\/)?[^/]+(?=\/)/)?.[0];

export const skillFolders = (paths) => new Set(paths.filter((path) => path === `${folderOf(path)}/SKILL.md`).map(folderOf));

export const isSkillText = (path, folders) => path.endsWith('.md') && folders.has(folderOf(path)) && !/\/(?:fixtures|evals)\//.test(path);

function namesIn({ path, text }) {
  const lf = text.replace(/\r\n?/g, '\n');
  const raw = lf.split('\n');
  const prose = stripCode(lf).split('\n');
  return raw.flatMap((line, i) => [
    ...[...prose[i].matchAll(ISSUE)].map((m) => ({ kind: 'issue', name: m[0] })),
    ...[...line.matchAll(HOME)].map((m) => ({ kind: 'home', name: m[0] })),
  ].map((found) => ({ file: path, line: i + 1, ...found, text: line })));
}

export function addedNames(before, after) {
  const had = new Map();
  for (const { name } of before.flatMap(namesIn)) had.set(name, (had.get(name) ?? 0) + 1);
  const oldLines = new Set(before.flatMap(({ text }) => text.split(/\r\n?|\n/)));
  const found = after.flatMap(namesIn);
  const kept = [...found.filter((f) => oldLines.has(f.text)), ...found.filter((f) => !oldLines.has(f.text))];
  const added = new Set(kept.filter(({ name }) => {
    const left = had.get(name) ?? 0;
    had.set(name, left - 1);
    return left <= 0;
  }));
  return found.filter((f) => added.has(f)).map(({ file, line, kind, name }) => ({ file, line, kind, name }));
}

const WHY = {
  issue: 'is an issue number of this repository, and a skill runs in others, where it names another issue. Write the reason itself and leave the number to the commit message; an example goes in backticks',
  home: 'is a folder on one person\'s machine. Write ~ or a placeholder such as <home>',
};

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
const list = (...args) => git(...args).split('\0').filter(Boolean);

function forkPoint(wanted) {
  for (const ref of [wanted, 'origin/main']) {
    if (!ref || /^0+$/.test(ref)) continue;
    try {
      return git('merge-base', ref, 'HEAD').trim();
    } catch {
      console.log(`${ref} shares no commit with HEAD here`);
    }
  }
  throw new Error('no commit to compare with: name one, as in node scripts/check-skill-text.mjs <commit>');
}

function onDisk(path) {
  const st = lstatSync(path, { throwIfNoEntry: false });
  return st?.isFile() ? [{ path, text: readFileSync(path, 'utf8') }] : [];
}

function main() {
  process.chdir(git('rev-parse', '--show-toplevel').trim());
  const base = forkPoint(process.argv[2]);
  const was = list('ls-tree', '-r', '--name-only', '-z', base);
  const untracked = list('ls-files', '--others', '--exclude-standard', '-z');
  const folders = skillFolders([...was, ...list('ls-files', '-z'), ...untracked]);
  const changed = [...new Set([...list('diff', '--name-only', '--no-renames', '-z', base), ...untracked])].filter((path) => isSkillText(path, folders));
  const old = new Set(was);
  const before = changed.filter((path) => old.has(path)).map((path) => ({ path, text: git('show', `${base}:${path}`) }));
  const added = addedNames(before, changed.flatMap(onDisk));
  for (const a of added) console.log(`${a.file}:${a.line}: ${a.name} ${WHY[a.kind]}.`);
  if (added.length > 0) process.exit(1);
  console.log(`No issue number or home folder added to skill text since ${base.slice(0, 7)} (${changed.length} changed file${changed.length === 1 ? '' : 's'}).`);
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) main();
