#!/usr/bin/env node
// It runs main() unconditionally: it is reached through a product's skills
// link (~/.claude/skills, ~/.agents/skills, ~/.gemini/config/skills), where
// argv[1] and import.meta.url name different paths.

import { appendFileSync, chmodSync, closeSync, copyFileSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CheckItError, SKILLS, partialLine, run } from './assemble.mjs';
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
      return realpathSync.native(path);
    } catch {
      return path;
    }
  },
  hash,
  stamp: (path) => {
    const st = lstatSync(path, { bigint: true, throwIfNoEntry: false });
    return st && !st.isDirectory() ? `${st.size} ${st.mtimeNs} ${st.ctimeNs}` : null;
  },
  token: () => randomBytes(8).toString('hex'),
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
  runChildren: (jobs) => Promise.all(jobs.map((argv) => new Promise((done) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...argv], { cwd: process.cwd(), windowsHide: true });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
    child.stderr.setEncoding('utf8').on('data', (d) => { stderr += d; });
    child.on('error', (err) => done({ status: null, stdout, stderr: `${stderr}${err.message}` }));
    child.on('close', (status) => done({ status, stdout, stderr }));
  }))),
  node: process.execPath,
  platform: process.platform,
  now: () => Date.now(),
  moveFile: (from, to) => renameSync(from, to),
  removeFile: (path) => rmSync(path, { force: true }),
  makeDir: (path) => mkdirSync(path, { recursive: true }),
  appendFile: (path, text) => appendFileSync(path, text),
  copyEntry,
  makeFolder,
  removeTree,
  warn: (text) => process.stderr.write(`check-it: ${text}\n`),
  git: (dir, args, input) => {
    try {
      return execFileSync('git', args, {
        cwd: dir, encoding: 'utf8', input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 64 * 1024 * 1024,
      });
    } catch (err) {
      const said = (err.stderr || err.message || '').toString().trim();
      throw new CheckItError(`git ${args.join(' ')} failed in ${dir}: ${said}`);
    }
  },
};

async function main() {
  let out;
  try {
    out = await run(process.argv.slice(2), realDeps);
  } catch (err) {
    if (!(err instanceof CheckItError)) throw err;
    realDeps.warn(err.message);
    if (err.partial) process.stdout.write(partialLine(err.partial));
    process.exitCode = err.exitCode ?? 1;
    return;
  }
  process.stdout.write(out);
}

main();
