#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { workerMark } from '../../check-it/scripts/assemble.mjs';
import { hookCommand, modelRefusal, readModels } from '../../check-it/scripts/runners.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const checkIt = join(here, '..', '..', 'check-it', 'scripts', 'check-it.mjs');

const NAME = /^[a-z0-9_-]{1,32}$/;
const TERMINAL = /^[A-Za-z0-9_-]{1,32}$/;

const HC = { notFound: 3, blocked: 9, finished: 11 };

const quotedPath = (path) => {
  const p = process.platform === 'win32' ? path.replaceAll('\\', '/') : path;
  return /["`$\\]/.test(p) ? undefined : `"${p}"`;
};

const claudeHooks = (conductor, node, brief) => JSON.stringify({
  hooks: {
    Stop: [{ hooks: [{ type: 'command', command: `${node} "$HOME/.claude/skills/thegraph-herdr/scripts/waits-on-review.mjs" || hc send ${conductor} 'turn ended'` }] }],
    PreToolUse: [{ matcher: 'Bash|PowerShell|Write|Edit', hooks: [{ type: 'command', command: `${node} "$HOME/.claude/skills/check-it/scripts/no-image-kill.mjs" ${brief}`, onFailure: 'block' }] }],
  },
});

const codexHookArgs = (conductor, guard) => [
  '--dangerously-bypass-hook-trust',
  '-c', `hooks.Stop=[{hooks=[{type="command",command=${JSON.stringify(`hc send ${conductor} 'turn ended' >/dev/null`)}}]}]`,
  '-c', `hooks.PreToolUse=[{matcher="^(Bash|apply_patch)$",hooks=[{type="command",command=${JSON.stringify(guard)},timeout=30}]}]`,
];

const PRODUCTS = {
  claude: {
    name: 'Claude Code',
    cli: 'claude',
    modes: {
      skip: { flags: ['--dangerously-skip-permissions'] },
      auto: { flags: ['--permission-mode', 'auto'] },
      manual: { flags: ['--permission-mode', 'manual'] },
    },
  },
  codex: {
    name: 'Codex',
    cli: 'codex',
    modes: {
      yolo: { flags: ['--yolo'] },
      'approve-for-me': { flags: ['--approve-for-me'], isSandboxed: true },
      'on-request': { flags: ['-a', 'on-request', '-s', 'workspace-write'], isSandboxed: true },
    },
  },
};

class Stop extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

const fail = (message, code = 1) => {
  throw new Stop(message, code);
};

const print = (value) => process.stdout.write(`${JSON.stringify(value)}\n`);

function options(argv, single, many = []) {
  const known = [...single, ...many];
  const out = Object.fromEntries(many.map((k) => [k, []]));
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i].startsWith('--') ? argv[i].slice(2) : undefined;
    if (key === undefined || !known.includes(key)) fail(`unknown argument ${argv[i]}; this command takes ${known.map((k) => `--${k}`).join(', ')}`);
    if (i + 1 >= argv.length) fail(`--${key} needs a value`);
    if (many.includes(key)) out[key].push(argv[i + 1]);
    else out[key] = argv[i + 1];
    i += 1;
  }
  return out;
}

const need = (opts, ...keys) => {
  for (const k of keys) if (opts[k] === undefined || opts[k] === '') fail(`--${k} is required`);
};

function readText(path) {
  if (!existsSync(path)) fail(`there is no file ${path} to read the text from`);
  return readFileSync(path, 'utf8');
}

const run = (command, args, opts = {}) => spawnSync(command, args, { encoding: 'utf8', windowsHide: true, ...opts });

function hc(...args) {
  const r = run('hc', args);
  if (r.error) fail(`hc could not be run: ${r.error.message}. This run needs herdr-core's hc on PATH`);
  return r;
}

const hcError = (r) => {
  for (const text of [r.stderr, r.stdout]) {
    try {
      const parsed = JSON.parse(text);
      if (parsed?.error) return parsed.error;
    } catch {}
  }
  return { kind: 'unknown', message: `${r.stderr}${r.stdout}`.trim() || `exit ${r.status}` };
};

const getTerminal = (name) => {
  const r = hc('get', name, '--json');
  if (r.status !== 0) return { missing: true, error: hcError(r) };
  return JSON.parse(r.stdout);
};

const screen = (name, lines) => hc('read', '--lines', String(lines), name).stdout;

const ADDRESS = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/;

function terminalsNamed(name) {
  const r = hc('ls', '--all', '--json');
  if (r.status !== 0) fail(`hc ls --all failed: ${hcError(r).message}`);
  let listed;
  try {
    listed = JSON.parse(r.stdout).terminals;
  } catch {}
  if (!Array.isArray(listed)) fail('hc ls --all --json printed no terminal list this script can read');
  const named = listed.filter((t) => t?.name === name);
  const odd = named.find((t) => typeof t.address !== 'string' || !ADDRESS.test(t.address));
  if (odd) fail(`hc ls --all lists a terminal named ${name} at ${JSON.stringify(odd.address)}, which is no address this script passes to hc; nothing was done`);
  return named;
}

const lastLines = (text, count) => {
  const lines = text.split(/\r?\n/);
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.slice(-count);
};

function refuseHeldName(name, product) {
  const held = terminalsNamed(name);
  if (!held.length) return;
  const live = held.filter((t) => t.state !== 'finished');
  if (live.length) {
    const which = live.map((t) => t.address).join(', ');
    fail(`${name} is held by the live terminal${live.length > 1 ? 's' : ''} ${which}: worker.mjs send --product ${product} --name ${name} --text-file <file> reaches it, and worker.mjs end --name ${name} --run-folder <run folder> frees the name. Nothing was started`);
  }
  const each = held.map((t) => {
    const end = lastLines(screen(t.address, 0) ?? '', 10).map((l) => `  ${l}`).join('\n');
    return `${t.address} (${t.reason ?? 'no reason given'}), whose screen ends:\n${end || '  (nothing)'}`;
  });
  fail(`${name} is held by finished terminals only: ${each.join('\n')}\nworker.mjs end --name ${name} --run-folder <run folder> clears them. Nothing was started`);
}

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function modeOf(product, mode) {
  const p = PRODUCTS[product];
  const m = p.modes[mode];
  if (m) return m;
  const choices = Object.entries(p.modes).map(([k, v]) => `${k} (${v.flags.join(' ')})`).join('; ');
  fail(`${p.name} has no permission mode named ${mode}, and nothing is mapped onto it from another product. ${p.name}'s choices: ${choices}; what each does is thegraph-herdr/SKILL.md's permission table`);
}

function checkCodexModel(model, effort) {
  const r = run('codex', ['debug', 'models'], { timeout: 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
  if (r.error?.code === 'ENOENT') fail('codex is not on PATH, so no Codex worker can start; nothing was started');
  if (r.error || r.status !== 0) fail(`codex debug models failed (${r.error?.message ?? `exit ${r.status}`}): ${(r.stderr ?? '').trim()}; nothing was started`);
  const models = readModels(r.stdout);
  if (!models) fail('codex debug models printed no model catalog this script can read; nothing was started');
  const refusal = modelRefusal(models, { name: 'Codex', says: 'lists', model, effort, notPut: 'so the worker was not started, and no other is put in its place' });
  if (refusal) fail(refusal);
}

function launchArgs({ product, model, effort, mode, task, hooks, conductor, brief }) {
  const { flags, isSandboxed } = modeOf(product, mode);
  if (product === 'claude') {
    return ['claude', '--model', model, '--effort', effort, ...flags, '--settings', hooks, task];
  }
  const guard = hookCommand(process.execPath, join(here, 'codex-hook.mjs'), brief);
  if (guard === undefined) fail(`the path of node (${process.execPath}), of ${join(here, 'codex-hook.mjs')} or of the brief (${brief}) holds a space, a quote or a shell character, which Codex's hook command does not take; nothing was started`);
  return ['codex', '--no-daemon', '-m', model, '-c', `model_reasoning_effort=${JSON.stringify(effort)}`, ...flags, ...(isSandboxed ? ['--add-dir', dirname(brief)] : []), ...codexHookArgs(conductor, guard), task];
}

function settle(name, seconds) {
  const until = Date.now() + seconds * 1000;
  for (;;) {
    const t = getTerminal(name);
    if (t.missing) return { state: 'gone', detail: t.error.message };
    if (t.state === 'finished') return { state: 'exited', address: t.address, exit_code: t.exit_code, signal: t.signal };
    if (t.status?.state === 'blocked') return { state: 'blocked', address: t.address, status: t.status };
    if (t.status?.state === 'working' || t.turn > 0) return { state: 'working', address: t.address, turn: t.turn };
    if (Date.now() >= until) return { state: 'unknown', address: t.address, status: t.status ?? null, turn: t.turn };
    pause(500);
  }
}

const TRACKER_SECONDS = 60;
const NOTES_PER_PAGE = 100;
const ON_GITHUB = /^((?:[\w.-]+\/)?[\w.-]+\/[\w.-]+)#(\d+)$/;
const ON_GITLAB = /^https?:\/\/([^/\s]+)\/([^\s?#]+?)\/-\/(?:issues|work_items)\/(\d+)\/?(?:[?#]\S*)?$/;
const SAVED = /^<!-- saved by worker\.mjs issue from (\[.*\]) -->$/;

const plainText = (text) => `${text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trimEnd()}\n`;

function askTracker(source, command, args) {
  const r = run(command, args, { timeout: TRACKER_SECONDS * 1000, maxBuffer: 64 * 1024 * 1024 });
  try {
    if (!r.error && r.status === 0) return JSON.parse(r.stdout);
  } catch {}
  const why = r.error?.code === 'ETIMEDOUT' ? `no answer within ${TRACKER_SECONDS} s` : (r.stderr || r.error?.message || (r.status === 0 ? `${command} printed no JSON this script can read` : `${command} exit ${r.status}`)).trim();
  const gitlab = /Could not resolve to a Repository/i.test(why) ? '. An issue on GitLab is given by its whole URL, https://<host>/<group>/<project>/-/issues/<number>' : '';
  return fail(`${source} could not be read: ${why}${gitlab}; nothing was started or saved`);
}

function fromGitHub(source, [, repo, number]) {
  const issue = askTracker(source, 'gh', ['issue', 'view', number, '-R', repo, '--json', 'title,state,body,comments']);
  return { ...issue, comments: issue.comments.map((c) => ({ by: c.author?.login, at: c.createdAt, body: c.body })) };
}

function fromGitLab(source, [, host, project, number]) {
  const ask = (path) => askTracker(source, 'glab', ['api', `projects/${encodeURIComponent(project)}/issues/${number}${path}`, '--hostname', host]);
  const issue = ask('');
  const notes = [];
  let page;
  for (let n = 1; n === 1 || page.length === NOTES_PER_PAGE; n++) {
    page = ask(`/notes?activity_filter=only_comments&sort=asc&order_by=created_at&per_page=${NOTES_PER_PAGE}&page=${n}`);
    if (!Array.isArray(page)) break;
    notes.push(...page);
  }
  if (typeof issue?.title !== 'string' || !Array.isArray(page)) fail(`${source} could not be read: glab did not print an issue and its comments; nothing was started or saved`);
  return { title: issue.title, state: issue.state, body: issue.description ?? '', comments: notes.filter((n) => !n.system).map((n) => ({ by: n.author?.username, at: n.created_at, body: n.body })) };
}

function readSource(source) {
  if (isAbsolute(source)) {
    if (!existsSync(source) || !statSync(source).isFile()) fail(`${source} could not be read: there is no such file; nothing was started or saved`);
    return `# ${source}\n\n${plainText(readFileSync(source, 'utf8'))}`;
  }
  const gitlab = source.match(ON_GITLAB);
  const github = source.match(ON_GITHUB);
  if (!gitlab && !github) fail(`${source} is neither owner/repo#number, for an issue on GitHub, nor the whole URL of one on GitLab, https://<host>/<group>/<project>/-/issues/<number>, nor the absolute path of an issue file; nothing was started or saved`);
  const issue = gitlab ? fromGitLab(source, gitlab) : fromGitHub(source, github);
  const comments = issue.comments.map((c) => `\n## Comment by ${c.by ?? 'unknown'}, ${c.at}\n\n${plainText(c.body)}`);
  return `# ${source}: ${issue.title}\n\nState: ${issue.state}\n\n${plainText(issue.body)}${comments.join('')}`;
}

const readIssue = (sources) => `<!-- saved by worker.mjs issue from ${JSON.stringify(sources)} -->\n${sources.map((s) => `\n${readSource(s)}`).join('')}`;

function diffOf(before, after) {
  if (before === after) return null;
  const folder = mkdtempSync(join(tmpdir(), 'thegraph-herdr-issue-'));
  try {
    writeFileSync(join(folder, 'saved'), before);
    writeFileSync(join(folder, 'now'), after);
    const r = run('git', ['-c', 'core.autocrlf=false', 'diff', '--no-index', '--no-ext-diff', '--no-color', 'saved', 'now'], { cwd: folder, maxBuffer: 64 * 1024 * 1024 });
    if (r.status !== 1) fail(`git diff could not compare the saved issue with the present one: ${(r.stderr || r.error?.message || '').trim()}; nothing was started or saved`);
    return r.stdout.slice(r.stdout.indexOf('@@'));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function saveIssue(argv) {
  const o = options(argv, ['save'], ['source']);
  need(o, 'save');
  if (!o.source.length) fail('--source is required');
  const now = readIssue(o.source);
  const diff = existsSync(o.save) ? diffOf(readFileSync(o.save, 'utf8'), now) : null;
  writeFileSync(o.save, now);
  print({ saved: o.save, sources: o.source, diff });
}

function refuseChangedIssue(name, path) {
  if (path === undefined) fail('--issue is required: the file worker.mjs issue --source <issue> [--source <parent>] --save <file> wrote when the reading was confirmed; nothing was started');
  const before = readText(path);
  let sources;
  try {
    sources = JSON.parse(before.split('\n', 1)[0].match(SAVED)[1]);
  } catch {
    fail(`${path} is not a text worker.mjs issue saved; nothing was started`);
  }
  const diff = diffOf(before, readIssue(sources));
  if (diff === null) return;
  print({ name, state: 'issue changed', issue: path, sources, diff });
  fail(`the issue has changed since ${path} was saved (the diff is above). Nothing was started: confirm the scope as thegraph-herdr/SKILL.md's launch step says, save it again with worker.mjs issue, then launch`, 4);
}

function launch(argv) {
  const o = options(argv, ['product', 'name', 'tree', 'model', 'effort', 'mode', 'brief', 'conductor', 'run-folder', 'issue', 'hooks', 'settle']);
  need(o, 'product', 'name', 'tree', 'model', 'effort', 'mode', 'brief', 'conductor', 'run-folder');
  const product = PRODUCTS[o.product];
  if (!product) fail(`no product named ${o.product}; a worker runs on the conductor's product, one of ${Object.keys(PRODUCTS).join(', ')}`);
  if (!NAME.test(o.name)) fail(`${o.name} is not a terminal name hc takes: 1 to 32 of a-z 0-9 - _`);
  if (!TERMINAL.test(o.conductor)) fail(`${o.conductor} is not a terminal id this script puts into a hook command: 1 to 32 of A-Z a-z 0-9 - _`);
  if (!isAbsolute(o.brief) || !existsSync(o.brief)) fail(`the brief ${o.brief} is not an absolute path to a file`);
  if (!existsSync(o.tree) || !statSync(o.tree).isDirectory()) fail(`the tree ${o.tree} is not a folder`);
  if (!existsSync(o['run-folder']) || !statSync(o['run-folder']).isDirectory()) fail(`the run folder ${o['run-folder']} is not a folder; nothing was started`);
  modeOf(o.product, o.mode);
  refuseHeldName(o.name, o.product);
  refuseChangedIssue(o.name, o.issue);
  if (o.product === 'codex') {
    if (process.platform === 'win32') fail("a Codex worker's hooks are measured on macOS only (thegraph-herdr/codex.md), so a Codex worker on Windows is unsupported and was not started");
    checkCodexModel(o.model, o.effort);
  } else {
    need(o, 'hooks');
    const node = quotedPath(process.execPath);
    if (node === undefined) fail(`the path of node (${process.execPath}) holds a quote, a backslash or a shell character, which the worker's hook command does not take; nothing was started`);
    const brief = quotedPath(o.brief);
    if (brief === undefined) fail(`the path of the brief (${o.brief}) holds a quote, a backslash or a shell character, which the worker's hook command does not take; nothing was started`);
    writeFileSync(o.hooks, `${claudeHooks(o.conductor, node, brief)}\n`);
  }
  const seconds = o.settle === undefined ? 30 : Number(o.settle);
  if (!Number.isFinite(seconds) || seconds < 0) fail('--settle takes a number of seconds; nothing was started');
  const task = `Read ${o.brief} and do what it says.`;
  const args = launchArgs({ product: o.product, model: o.model, effort: o.effort, mode: o.mode, task, hooks: o.hooks, conductor: o.conductor, brief: o.brief });
  const mark = workerMark(o['run-folder'], o.name);
  writeFileSync(mark, '');
  const started = hc('run', '--bg', '--json', '--name', o.name, '--cwd', o.tree, ...args);
  if (started.status !== 0) {
    rmSync(mark, { force: true });
    const e = hcError(started);
    const retired = process.platform === 'win32' ? ` Where nvm's shim folder holds a ${product.cli}.exe.nvm-retired-… file and no ${product.cli}.exe, nvm reshim (nvm for Windows 2) links it again (docs/environment/windows.md); it changes the machine, so ask the person before running it.` : '';
    const missing = e.kind === 'spawn_failed' ? ` ${product.cli} is not on the PATH hc starts programs with (docs/environment/herdr-path.md).${retired}` : '';
    fail(`hc run did not start ${o.name}: ${e.kind}: ${e.message}.${missing} Nothing is running`);
  }
  const result = { name: o.name, product: o.product, argv: args, ...settle(o.name, seconds) };
  if (result.state === 'working') {
    print(result);
    return;
  }
  result.screen = result.state === 'gone' ? '' : screen(o.name, result.state === 'exited' ? 40 : 0);
  print(result);
  if (result.state === 'exited' || result.state === 'gone') fail(`${o.name} did not start: it ${result.state === 'gone' ? 'is gone' : `exited (exit ${result.exit_code})`} before its brief became a turn. End it with end, and read its screen above`);
  if (result.state === 'unknown') fail(`${o.name} has not reported a turn under way within ${seconds} s: hc shows ${result.status?.state ?? 'no status'} and turn ${result.turn}, which a worker whose brief is already under way can show, and nothing hc reports shows a dialog (the screen is above). Do not send it the task line while its turn may be under way: put the screen above and the address to the person now, as thegraph-herdr/SKILL.md's launch step says`, 2);
  fail(`${o.name} has not begun its brief: it waits at a prompt hc reports as blocked, which goes to the person (the screen is above)`, 3);
}

function send(argv) {
  const o = options(argv, ['product', 'name', 'text-file']);
  need(o, 'product', 'name', 'text-file');
  const text = readText(o['text-file']);
  if (!PRODUCTS[o.product]) fail(`no product named ${o.product}`);
  const t = getTerminal(o.name);
  if (t.missing) fail(`no terminal ${o.name}: ${t.error.message}`);
  if (t.state === 'finished') fail(`${o.name} has exited (exit ${t.exit_code}); nothing was sent`);
  if (t.status?.state === 'blocked') fail(`${o.name} is blocked on a prompt; answer that first, as the blocked row says. Nothing was sent`, 4);
  if (o.product === 'codex' && t.status?.state === 'working') {
    fail(`${o.name} is mid-turn, and a message typed into a Codex turn under way joins that turn, where it can go unanswered (thegraph-herdr/codex.md). Nothing was sent: send it once its turn ends`, 4);
  }
  if (o.product === 'claude') {
    const agent = screen(o.name, 0).match(/Message @\S+/);
    if (agent) fail(`${o.name}'s input line reads ${agent[0]}, so a send would reach that subagent, not the worker. Nothing was sent: hc keys ${o.name} escape, then read it again`, 4);
  }
  const r = hc('send', o.name, text);
  if (r.status !== 0) {
    const e = hcError(r);
    fail(`hc send to ${o.name} failed: ${e.kind}: ${e.message}`, r.status === HC.blocked ? 4 : 1);
  }
  print({ sent: o.name });
}

const samePath = (a, b) => (process.platform === 'win32'
  ? resolve(a).toLowerCase() === resolve(b).toLowerCase()
  : resolve(a) === resolve(b));

const HC_TAG = /^\s*<hc(?:\s+from="([^"]*)")?[^>]*>([\s\S]*?)<\/hc>\s*$/;

const beside = (report, kind) => report.replace(/\.report\.md$/, `.${kind}.md`);

function findingsPlace(report) {
  const expected = beside(report, 'findings');
  if (existsSync(expected)) return { expected, there: true, elsewhere: [] };
  const folder = dirname(report);
  const runs = readdirSync(folder).filter((n) => n.endsWith('.made') && basename(report).startsWith(n.slice(0, -'made'.length)));
  const elsewhere = runs.flatMap((n) => readdirSync(join(folder, n), { recursive: true })
    .filter((f) => basename(f) === 'check-it.findings.md').map((f) => join(folder, n, f)));
  return { expected, there: false, elsewhere: elsewhere.sort() };
}

function note(argv) {
  const o = options(argv, ['text-file', 'worker', 'report']);
  need(o, 'text-file', 'worker', 'report');
  const m = readText(o['text-file']).match(HC_TAG);
  if (!m) fail('the text is not one <hc …>…</hc> message');
  const [, from, raw] = m;
  const body = raw.trim();
  const problems = [];
  let out;
  if (from === undefined) {
    const own = body.match(/^(\S+)\s+(\S+)\s+(?:is\s+)?(exited|blocked|error)\b/);
    out = own ? { kind: own[3] === 'exited' ? 'exit' : own[3], from: 'hc', address: own[1], name: own[2] } : { kind: 'unknown', from: 'hc' };
    if (own && own[2] !== o.worker) problems.push(`it is about ${own[2]}, not ${o.worker}`);
  } else {
    const [address, name] = from.split(/\s+/);
    const report = body.match(/^(done|question|stuck)\s+(\S.*)$/);
    out = report ? { kind: report[1], from: 'worker', address, name, path: report[2] }
      : body === 'turn ended' ? { kind: 'turn ended', from: 'worker', address, name } : { kind: 'unknown', from: 'worker', address, name };
    if (name !== o.worker) problems.push(`it comes from ${name ?? address}, not ${o.worker}`);
    if (report && !(isAbsolute(report[2]) && samePath(report[2], o.report))) problems.push(`it names ${report[2]}, not the brief's report ${o.report}: read the brief's report, never a path from the message`);
  }
  if (out.kind === 'question' && !problems.length) out.findings = findingsPlace(o.report);
  print({ ...out, problems });
  if (problems.length) fail(`this message does not match ${o.worker}'s brief: ${problems.join('; ')}`);
  if (out.kind === 'unknown') fail(`this is no report the brief names; hc read ${o.worker} and handle what its screen shows`, 2);
}

function section(text, heading) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start === -1) return undefined;
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  return lines.slice(start + 1, end === -1 ? undefined : end).join('\n').trim();
}

const git = (tree, ...args) => run('git', args, { cwd: tree });

function dirtyFiles(tree, runFolder) {
  const r = run(process.execPath, [checkIt, 'range', '--paths', '--run-folder', runFolder], { cwd: tree });
  if (r.status === 1 && /the diff is empty/.test(r.stderr)) return { files: [] };
  if (r.status !== 0) return { error: `check-it range failed: ${(r.stderr || r.stdout).trim()}` };
  return { files: r.stdout.split('\n').filter(Boolean) };
}

const CLOSES = /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\s+(?:[\w.-]+\/[\w.-]+)?(?:#\d+|https?:\/\/\S+\/issues\/\d+)/i;
const isNone = (text) => /^\W*none(?:\W*|\s*[,:;(–—-].*)$/i.test(text.trim());
const plainWords = (text) => text.toLowerCase().replace(/[\s`*_]+/g, ' ').trim();

function newFiles(tree, commit) {
  const parts = git(tree, 'show', '--name-status', '-z', '-M', '--diff-filter=AR', '--format=', commit).stdout.split('\0').filter(Boolean);
  const files = [];
  for (let k = 0; k < parts.length; k += parts[k].startsWith('R') ? 3 : 2) files.push(parts[k + (parts[k].startsWith('R') ? 2 : 1)]);
  return files;
}

function holdsPath(text, tree, path) {
  const plain = text.replaceAll('\\', '/').replaceAll(`${tree.replaceAll('\\', '/')}/`, '').replace(/(^|[\s`"'(])\.\//gm, '$1');
  for (let at = plain.indexOf(path); at !== -1; at = plain.indexOf(path, at + 1)) {
    if (!/[\p{L}\p{N}_./-]/u.test(plain[at - 1] ?? '') && !/^(?:[\p{L}\p{N}_/-]|\.[\p{L}\p{N}])/u.test(plain.slice(at + path.length))) return true;
  }
  return false;
}

function humanChecks(report, asked, problems, notes) {
  if (asked === undefined) {
    notes.push('the brief has no line Human checks:, so whether one is open was not checked');
    return [];
  }
  const text = section(report, 'Human checks');
  if (!text) {
    problems.push('the report has no ## Human checks, or it is empty: none is written where there is none');
    return [];
  }
  const items = isNone(text) ? [] : text.replace(/\r?\n[ \t]+(?![-*][ \t])(?=\S)/g, ' ').split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*]\s+/, '').replace(/^\[[ x]\]\s*/i, '').replace(/^\*\*(open|done):?\*\*:?/i, '$1:').trim()).filter(Boolean);
  const written = plainWords(items.join('\n'));
  const missing = isNone(asked) ? [] : asked.split(';').map((c) => c.trim()).filter((c) => c && !written.includes(plainWords(c)));
  if (missing.length) problems.push(`the brief names human checks ## Human checks does not hold, in the brief's own words: ${missing.join('; ')}`);
  return items.filter((l) => !/^done:/i.test(l)).map((l) => l.replace(/^open:\s*/i, ''));
}

function verify(argv) {
  const o = options(argv, ['report', 'tree', 'base', 'run-folder']);
  need(o, 'report', 'tree', 'base', 'run-folder');
  const problems = [];
  const notes = [];
  if (!existsSync(o.report)) fail(`there is no report at ${o.report}; send the worker that its report is missing`);
  const report = readFileSync(o.report, 'utf8');
  const result = section(report, 'Result');
  if (!result) {
    print({ ok: false, problems: ['the report has no ## Result, or it is empty'] });
    fail('the report has no ## Result to check; send the worker what is missing');
  }
  const base = git(o.tree, 'rev-parse', '--verify', '--quiet', `${o.base}^{commit}`).stdout.trim();
  if (!base) fail(`${o.base} is no commit in ${o.tree}`);
  const marked = result.match(/^[ \t]*(?:[-*][ \t]+)?Commit:[ \t]*`?([0-9a-f]{7,40})(?![0-9A-Za-z])/m)?.[1];
  const commit = marked && git(o.tree, 'rev-parse', '--verify', '--quiet', `${marked}^{commit}`).stdout.trim();
  let files = [];
  if (!marked) {
    problems.push('its ## Result has no line of its own `Commit: <hash>`');
  } else if (!commit) {
    problems.push(`its ## Result line \`Commit: ${marked}\` names no commit this repository has`);
  } else {
    if (git(o.tree, 'merge-base', '--is-ancestor', commit, 'HEAD').status !== 0) problems.push(`${commit.slice(0, 7)} is not on the run's branch`);
    if (commit === base || git(o.tree, 'merge-base', '--is-ancestor', base, commit).status !== 0) problems.push(`${commit.slice(0, 7)} does not come after ${base.slice(0, 7)}, where this worker started, so it is not this worker's`);
    files = git(o.tree, 'show', '--name-only', '--format=', commit).stdout.split('\n').filter(Boolean);
  }
  const brief = beside(o.report, 'brief');
  const asked = existsSync(brief) ? readFileSync(brief, 'utf8').match(/^Human checks:[ \t]*(\S.*?)[ \t]*$/m)?.[1] : undefined;
  const open = humanChecks(report, asked, problems, notes);
  if (commit) {
    const homes = section(report, 'New files');
    const unwritten = newFiles(o.tree, commit).filter((f) => !holdsPath(homes ?? '', o.tree, f));
    if (!homes) notes.push('the report has no ## New files, or it is empty: none is written where there is none');
    if (unwritten.length) notes.push(`no home is written under ## New files for: ${unwritten.join(', ')}`);
    const closes = git(o.tree, 'show', '-s', '--format=%B', commit).stdout.match(CLOSES)?.[0];
    if (open.length && closes) problems.push(`${commit.slice(0, 7)} closes its issue (\`${closes}\`) while a human check is open: ${open.join('; ')}`);
  }
  const dirty = dirtyFiles(o.tree, o['run-folder']);
  if (dirty.error) problems.push(dirty.error);
  else if (dirty.files.length) problems.push(`the tree is not clean: ${dirty.files.join(', ')}`);
  print({ ok: problems.length === 0, commit: commit || null, files, humanChecks: open, notes, problems });
  if (problems.length) fail(`the report and the tree disagree: ${problems.join('; ')}`);
}

function end(argv) {
  const o = options(argv, ['name', 'run-folder']);
  need(o, 'name', 'run-folder');
  const mark = workerMark(o['run-folder'], o.name);
  const named = terminalsNamed(o.name);
  if (!named.length) rmSync(mark, { force: true });
  if (!named.length) fail(`no terminal is named ${o.name}, live or finished; nothing was ended`);
  const failures = [];
  for (const { address, state } of named) {
    if (state !== 'finished') {
      const killed = hc('kill', address);
      if (![0, HC.finished, HC.notFound].includes(killed.status)) failures.push(`hc kill ${address} failed: ${hcError(killed).message}`);
    }
    const removed = hc('rm', address);
    if (![0, HC.notFound].includes(removed.status)) failures.push(`hc rm ${address} failed: ${hcError(removed).message}`);
  }
  const left = terminalsNamed(o.name);
  if (left.length) {
    const which = left.map((t) => `${t.address} (${t.state})`).join(', ');
    fail(`hc still lists ${which} under ${o.name}${failures.length ? `; ${failures.join('; ')}` : ''}`);
  }
  rmSync(mark, { force: true });
  print({ ended: o.name, removed: named.map((t) => t.address) });
}

const FETCH_SECONDS = 120;

function topLevel(path) {
  if (!existsSync(path) || !statSync(path).isDirectory()) fail(`${path} is not a folder`);
  const r = git(path, 'rev-parse', '--show-toplevel');
  if (r.status !== 0 || !r.stdout.trim()) fail(`${path} is not in a git repository: ${(r.stderr || '').trim()}`);
  return r.stdout.trim();
}

function submodules(top) {
  const r = git(top, 'submodule', '--quiet', 'foreach', '--recursive', 'git rev-parse --show-toplevel');
  if (r.status !== 0) fail(`git submodule foreach failed in ${top}: ${(r.stderr || r.stdout).trim()}`);
  return r.stdout.split(/\r?\n/).filter(Boolean);
}

function compare(path) {
  const ref = git(path, 'symbolic-ref', '--quiet', 'HEAD').stdout.trim();
  const branch = ref ? ref.replace(/^refs\/heads\//, '') : null;
  const upstream = (ref ? git(path, 'for-each-ref', '--format=%(upstream:short)', ref).stdout.trim() : '') || null;
  const fetched = run('git', ['fetch', '--quiet', '--no-recurse-submodules'], {
    cwd: path,
    timeout: FETCH_SECONDS * 1000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (fetched.error || fetched.status !== 0) {
    const why = fetched.error?.code === 'ETIMEDOUT' ? `no answer within ${FETCH_SECONDS} s` : (fetched.stderr || fetched.error?.message || `exit ${fetched.status}`).trim();
    return { path, branch, upstream, fetch_failed: why };
  }
  if (!upstream) return { path, branch, upstream };
  const counted = git(path, 'rev-list', '--left-right', '--count', 'HEAD...@{upstream}');
  const counts = counted.stdout.trim().match(/^(\d+)\s+(\d+)$/);
  if (counted.status !== 0 || !counts) return { path, branch, upstream, compare_failed: `git rev-list could not compare ${branch} with ${upstream}, which the fetch may not have brought: ${counted.stderr.trim()}` };
  return { path, branch, upstream, behind: Number(counts[2]), ahead: Number(counts[1]) };
}

function fetchAndCompare(argv) {
  const o = options(argv, ['tree'], ['repo']);
  need(o, 'tree');
  const tree = topLevel(o.tree);
  const repos = o.repo.map(topLevel);
  const paths = [...new Set([tree, ...submodules(tree), ...repos])];
  const repositories = paths.map(compare);
  print({ repositories });
  const behind = repositories.filter((r) => r.behind > 0);
  if (behind.length) fail(behind.map((r) => `${r.path}: ${r.branch} is ${r.behind} behind ${r.upstream}`).join('; '), 2);
}

const COMMANDS = { issue: saveIssue, launch, send, note, verify, end, fetch: fetchAndCompare };

const [command, ...rest] = process.argv.slice(2);
try {
  if (!COMMANDS[command]) fail(`usage: worker.mjs <${Object.keys(COMMANDS).join('|')}> [options]`);
  COMMANDS[command](rest);
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  process.stderr.write(`thegraph-herdr: ${e.message}\n`);
  process.exitCode = e.code;
}
