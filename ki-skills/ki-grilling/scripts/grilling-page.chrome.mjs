import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const START_MS = 20_000;
const CALL_MS = 60_000;
const SIGNALS = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };
const isWindows = process.platform === 'win32';

export function findChrome() {
  if (process.env.GRILLING_PAGE_CHROME) return existsSync(process.env.GRILLING_PAGE_CHROME) ? process.env.GRILLING_PAGE_CHROME : undefined;
  const programs = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  return [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ...programs.flatMap((dir) => [join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'), join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe')]),
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].find((path) => existsSync(path));
}

function signalGroup(pid, signal) {
  try {
    return process.kill(-pid, signal);
  } catch (err) {
    // macOS answers EPERM, not ESRCH, for a group in which only zombies are left.
    if (err.code === 'ESRCH' || (err.code === 'EPERM' && process.platform === 'darwin')) return false;
    throw err;
  }
}

function killAll(pid) {
  if (isWindows) spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else signalGroup(pid, 'SIGKILL');
}

export async function until(ready, what, ms = 10_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const value = await ready();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`waited ${ms / 1000} s for ${what}`);
}

export async function openChrome(path, profile, onEvent = () => {}) {
  if (typeof WebSocket === 'undefined') throw new Error('this Node has no WebSocket: it needs Node 22 or later');
  const browser = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-gpu', '--use-mock-keychain', '--password-store=basic', 'about:blank'], { stdio: 'ignore', windowsHide: true, detached: !isWindows });
  let over;
  const kill = () => { if (browser.pid && !(isWindows && over)) killAll(browser.pid); };
  const ended = new Promise((done) => {
    browser.once('exit', (code) => done(over = `it ended with exit ${code}`));
    browser.once('error', (err) => done(over = err.message));
  });
  const killed = async () => {
    kill();
    await ended;
    if (browser.pid && !isWindows) await until(() => !signalGroup(browser.pid, 0), 'the browser to end');
    process.off('exit', kill);
  };
  let isLeaving = false;
  const leave = (signal) => {
    isLeaving = true;
    killed().catch(() => {}).then(() => process.exit(SIGNALS[signal]));
  };
  process.prependListener('exit', kill);
  for (const signal of Object.keys(SIGNALS)) process.on(signal, leave);
  const waiting = new Map();
  let socket;
  let tab;
  let next = 0;
  const send = (method, params = {}, sessionId = tab) => new Promise((done, failed) => {
    next += 1;
    const id = next;
    const timer = setTimeout(() => {
      waiting.delete(id);
      failed(new Error(`waited ${CALL_MS / 1000} s for ${method}`));
    }, CALL_MS);
    waiting.set(id, { done, failed, timer });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }));
  });
  const close = async () => {
    if (isLeaving) await new Promise(() => {});
    if (!over && socket?.readyState === WebSocket.OPEN) await Promise.race([send('Browser.close', {}, null).catch(() => {}), ended]);
    await Promise.race([ended, new Promise((r) => setTimeout(r, 5000).unref())]);
    await killed();
    if (isLeaving) await new Promise(() => {});
    for (const signal of Object.keys(SIGNALS)) process.off(signal, leave);
    socket?.close();
    for (const { timer } of waiting.values()) clearTimeout(timer);
  };
  try {
    const port = join(profile, 'DevToolsActivePort');
    const text = await until(() => {
      if (over) throw new Error(over);
      return existsSync(port) && readFileSync(port, 'utf8').split('\n')[1] && readFileSync(port, 'utf8');
    }, 'Chrome to start', START_MS);
    const [number, address] = text.split('\n');
    socket = new WebSocket(`ws://127.0.0.1:${number}${address.trim()}`);
    await new Promise((done, failed) => {
      socket.onopen = done;
      socket.onerror = () => failed(new Error('could not reach Chrome'));
    });
    socket.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (!m.id) {
        onEvent(m);
        return;
      }
      const call = waiting.get(m.id);
      if (!call) return;
      waiting.delete(m.id);
      clearTimeout(call.timer);
      if (m.error) call.failed(new Error(m.error.message));
      else call.done(m.result);
    };
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, null);
    ({ sessionId: tab } = await send('Target.attachToTarget', { targetId, flatten: true }, null));
    await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable'].map((m) => send(m)));
  } catch (err) {
    await close();
    throw err;
  }
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, js, close };
}
