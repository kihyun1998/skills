#!/usr/bin/env node
// It runs main() unconditionally: it is reached through a product's skills
// link (~/.claude/skills, ~/.agents/skills, ~/.gemini/config/skills), where
// argv[1] and import.meta.url name different paths.

import { appendFileSync, chmodSync, closeSync, copyFileSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { delimiter, dirname, join } from 'node:path';
import { CheckItError, SKILLS, run } from './assemble.mjs';
import { RUNNERS, spawnRunner } from './runners.mjs';

function hash(path) {
  try {
    const st = lstatSync(path, { throwIfNoEntry: false });
    const h = createHash('sha256');
    if (st?.isSymbolicLink()) return h.update('link\0').update(readlinkSync(path)).digest('hex');
    if (!st?.isFile()) return null;
    h.update('file\0');
    const fd = openSync(path, 'r');
    try {
      const buf = Buffer.alloc(1 << 20);
      let n;
      while ((n = readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n));
    } finally {
      closeSync(fd);
    }
    return h.digest('hex');
  } catch {
    return null;
  }
}

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

function copyEntry(from, to) {
  try {
    const st = lstatSync(from, { throwIfNoEntry: false });
    if (!st?.isFile() && !st?.isSymbolicLink()) return;
    mkdirSync(dirname(to), { recursive: true });
    if (st.isSymbolicLink()) symlinkSync(readlinkSync(from), to);
    else copyFileSync(from, to);
  } catch (err) {
    throw new CheckItError(`could not copy ${from} to ${to}: ${err.message}`);
  }
}

function unlock(path) {
  const st = lstatSync(path, { throwIfNoEntry: false });
  if (!st?.isDirectory()) return;
  chmodSync(path, 0o700);
  for (const name of readdirSync(path)) unlock(join(path, name));
}

function sizeOf(path) {
  const st = lstatSync(path, { throwIfNoEntry: false });
  if (!st) return 0;
  const own = process.platform === 'win32' ? st.size : st.blocks * 512;
  if (!st.isDirectory()) return own;
  return readdirSync(path).reduce((sum, name) => sum + sizeOf(join(path, name)), own);
}

function removeTree(path) {
  unlock(path);
  const bytes = sizeOf(path);
  rmSync(path, { recursive: true, force: true });
  return bytes;
}

function makeFolder(path) {
  try {
    mkdirSync(path);
    return true;
  } catch (err) {
    if (err.code === 'EEXIST') return false;
    throw new CheckItError(`could not make ${path}: ${err.message}`);
  }
}

const realDeps = {
  cwd: process.cwd(),
  skills: SKILLS,
  readFile: (path) => readFileSync(path, 'utf8'),
  isDir: (path) => statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false,
  isFile,
  exists: (path) => lstatSync(path, { throwIfNoEntry: false }) !== undefined,
  realPath: (path) => {
    try {
      return realpathSync(path);
    } catch {
      return path;
    }
  },
  hash,
  writeFile: (path, text) => writeFileSync(path, text, { flag: 'wx' }),
  saveFile: (path, text) => {
    const next = `${path}.${process.pid}.tmp`;
    writeFileSync(next, text);
    renameSync(next, path);
  },
  listDir: (path) => {
    try {
      return readdirSync(path);
    } catch {
      return [];
    }
  },
  locate: (runner) => RUNNERS[runner]?.locate({
    platform: process.platform,
    pathDirs: (process.env.PATH ?? '').split(delimiter).filter((d) => d !== ''),
    isFile,
    execPath: process.execPath,
    env: process.env,
  }),
  spawn: spawnRunner,
  node: process.execPath,
  platform: process.platform,
  launch: (command, args, { env, timeout }) => spawnSync(command, args, {
    env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout,
  }),
  now: () => Date.now(),
  moveFile: (from, to) => renameSync(from, to),
  removeFile: (path) => rmSync(path, { force: true }),
  makeDir: (path) => mkdirSync(path, { recursive: true }),
  appendFile: (path, text) => appendFileSync(path, text),
  copyEntry,
  makeFolder,
  removeTree,
  git: (dir, args) => {
    try {
      return execFileSync('git', args, {
        cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 64 * 1024 * 1024,
      });
    } catch (err) {
      const said = (err.stderr || err.message || '').toString().trim();
      throw new CheckItError(`git ${args.join(' ')} failed in ${dir}: ${said}`);
    }
  },
};

function main() {
  let out;
  try {
    out = run(process.argv.slice(2), realDeps);
  } catch (err) {
    if (!(err instanceof CheckItError)) throw err;
    process.stderr.write(`check-it: ${err.message}\n`);
    process.exit(err.exitCode ?? 1);
  }
  process.stdout.write(out);
}

main();
