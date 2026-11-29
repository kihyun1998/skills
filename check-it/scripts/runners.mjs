import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, posix, relative, resolve, win32 } from 'node:path';
import { decide } from './model-run-check.mjs';

const SPENT = [/hit your usage limit/i, /reached your usage limit/i, /usage limit reached/i, /quota exceeded/i, /out of credits/i, /spend cap/i];

const outOfUsage = (text) => SPENT.some((re) => re.test(text));

export const RUNNERS = {
  codex: {
    name: 'Codex',
    locate: locateCodex,
    args: ({ model, effort, tree, report, hook, writable }) => [
      'exec', '-c', 'windows.sandbox="unelevated"',
      '-c', `default_permissions="${PROFILE}"`, '-c', `permissions.${PROFILE}.extends=":read-only"`, '-c', `permissions.${PROFILE}.network.enabled=true`,
      ...(writable === undefined ? [] : ['-c', `permissions.${PROFILE}.filesystem={${JSON.stringify(writable)}="write"}`]),
      '-c', 'shell_environment_policy.inherit="core"', '--disable', 'multi_agent', '--disable', 'apps', '-c', 'approval_policy="never"',
      '-c', `hooks.PreToolUse=[{matcher="^Bash$",hooks=[{type="command",command=${JSON.stringify(hook)},timeout=30}]}]`,
      '--dangerously-bypass-hook-trust',
      '--ephemeral', '--ignore-user-config', '-m', model,
      ...(effort === undefined ? [] : ['-c', `model_reasoning_effort=${JSON.stringify(effort)}`]),
      '-C', tree, '--json', '-o', report,
    ],
    hook: ({ node, skills }) => hookCommand(node, join(skills, 'check-it', 'scripts', 'codex-hook.mjs')),
    quoting: 'runs its hook command through a shell that a quoted path breaks',
    read: readEvents,
    writesReport: true,
    usageEvent: 'turn.completed event',
    models: { args: ['debug', 'models'], read: readModels, timeoutMs: 60 * 1000 },
    outOfUsage,
    timeoutMs: 30 * 60 * 1000,
  },
  agy: {
    name: 'Antigravity',
    locate: locateAgy,
    args: ({ model, tree, writable }) => [
      '--mode', 'plan', '--input-format', 'stream-json', '--output-format', 'stream-json', '--model', model,
      '--add-dir', tree, ...(writable === undefined ? [] : ['--add-dir', writable]),
    ],
    input: (prompt) => `${JSON.stringify({ event: 'user', message: { content: prompt } })}\n`,
    hook: ({ node, skills, repo, folder, writable }) => hookCommand(node, join(skills, 'check-it', 'scripts', 'agy-hook.mjs'), repo, folder, ...(writable === undefined ? [] : [writable])),
    quoting: 'is given its hook command unquoted, since whether Antigravity runs a hook command with a quoted path in it is not measured (#169)',
    folder: (hook) => ({
      [join('.agents', 'hooks.json')]: `${JSON.stringify({ 'check-it-review': { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: hook, timeout: 30 }] }] } }, null, 2)}\n`,
    }),
    read: readAgyStream,
    usageEvent: 'result event with its usage',
    models: { args: ['models'], read: readAgyModels, timeoutMs: 60 * 1000 },
    outOfUsage,
    timeoutMs: 30 * 60 * 1000,
  },
};

export const CALLERS = {
  claude: {
    name: 'Claude Code',
    own: 'claude',
    reaches: ['claude', 'codex'],
    ownOnly: ['proving', 'pick', 'pick-confirm'],
    fallBack: (review) => `Run ${review} again with Agent as check-it-reviewer on its Claude model in check-it's table, and say in the result that it fell back`,
  },
  codex: {
    name: 'Codex',
    own: 'codex',
    reaches: ['codex'],
    ownOnly: [],
  },
  antigravity: {
    name: 'Antigravity',
    own: 'agy',
    reaches: ['agy'],
    ownOnly: [],
  },
};

export function route(review, callerName, runnerName) {
  const caller = CALLERS[callerName];
  if (!caller) return { refused: `no calling product named ${callerName}; one of ${Object.keys(CALLERS).join(', ')}` };
  if (caller.ownOnly.includes(review) && runnerName !== caller.own) return { refused: `from ${caller.name}, ${review} runs only on ${caller.name} itself` };
  const runner = RUNNERS[runnerName];
  if (!runner) {
    const own = runnerName === caller.own ? `: from ${caller.name}, a review on ${caller.name} itself is started with Agent, not by this script` : '';
    return { refused: `no runner named ${runnerName}; one of ${Object.keys(RUNNERS).join(', ')}${own}` };
  }
  if (!caller.reaches.includes(runnerName)) return { refused: `from ${caller.name}, ${review} runs on ${caller.reaches.join(' or ')}, not on ${runner.name}` };
  const fallBack = runnerName === caller.own
    ? `${caller.name} has no other product to fall back to, so report ${review} as not run, never as passed`
    : caller.fallBack(review);
  return { runner, fallBack };
}

export function readModels(stdout) {
  let catalog;
  try {
    catalog = JSON.parse(stdout);
  } catch {
    return undefined;
  }
  if (!Array.isArray(catalog?.models)) return undefined;
  const models = new Map();
  for (const m of catalog.models) {
    if (typeof m?.slug !== 'string') continue;
    const levels = Array.isArray(m.supported_reasoning_levels) ? m.supported_reasoning_levels : [];
    models.set(m.slug, levels.map((l) => (typeof l === 'string' ? l : l?.effort)).filter((e) => typeof e === 'string'));
  }
  return models;
}

const PROFILE = 'check-it-review';

const BARE = /^[^\s"'`$&;|<>()]+$/;

export const hookCommand = (...parts) => (parts.every((p) => BARE.test(p)) ? parts.join(' ') : undefined);

export function codexVerdict(stdin, { platform, env }) {
  let input;
  try {
    input = JSON.parse(stdin);
  } catch {
    input = null;
  }
  if (platform === 'win32' && input?.tool_name === 'Bash') input.tool_name = 'PowerShell';
  const { CLAUDE_PROJECT_DIR, ...rest } = env;
  const { code, message } = decide(input === null ? stdin : JSON.stringify(input), { who: 'check-it on Codex', env: rest });
  if (code === 0) return '';
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: message } });
}

const READS = new Set(['view_file', 'list_dir', 'find_by_name', 'grep_search', 'search_web', 'read_url_content', 'list_permissions']);
const FILE_WRITES = new Set(['write_to_file', 'replace_file_content', 'multi_replace_file_content']);
const TASK_READS = new Set(['list', 'status']);

function realUnder(target, folder, realPath) {
  if (typeof target !== 'string' || !isAbsolute(target) || target.split(/[\\/]/).includes('..')) return false;
  let head = resolve(target);
  const tail = [];
  for (;;) {
    try {
      head = realPath(head);
      break;
    } catch {
      const up = dirname(head);
      if (up === head) return false;
      tail.unshift(basename(head));
      head = up;
    }
  }
  let root;
  try {
    root = realPath(folder);
  } catch {
    return false;
  }
  const rel = relative(root, join(head, ...tail));
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

const realOr = (path, realPath) => {
  try {
    return realPath(path);
  } catch {
    return path;
  }
};

export function agyVerdict(stdin, { platform, repo, folder, writable, env = {}, realPath = realpathSync }) {
  const who = 'check-it on Antigravity';
  const deny = (reason) => JSON.stringify({ decision: 'deny', reason: `${who}: ${reason}` });
  const approve = JSON.stringify({ decision: 'auto_approve' });
  let call;
  try {
    call = JSON.parse(stdin)?.toolCall;
  } catch {
    call = undefined;
  }
  const name = call?.name;
  const args = call?.args ?? {};
  if (typeof name !== 'string' || name === '') return deny('the hook could not read the tool call, so it is refused');
  if (READS.has(name) || (name === 'manage_task' && TASK_READS.has(args.Action))) return approve;
  if (FILE_WRITES.has(name)) {
    if (writable !== undefined && realUnder(args.TargetFile, writable, realPath)) return approve;
    const climbs = typeof args.TargetFile === 'string' && args.TargetFile.split(/[\\/]/).includes('..') ? ' Name it with no .. in it, since .. after a link leaves the folder the link is in.' : '';
    return deny(`a review writes no file${writable === undefined ? '' : ` outside its copy ${writable}`}, so this ${name} on ${args.TargetFile} is refused.${climbs} Write in your report what the change would be instead`);
  }
  if (name === 'run_command') {
    const cwd = typeof args.Cwd === 'string' && args.Cwd !== '' ? args.Cwd : folder;
    if (!(platform === 'win32' ? win32 : posix).isAbsolute(cwd)) return deny(`the working directory ${cwd} is not an absolute path, so where the command runs cannot be told, and it is refused. Give Cwd as an absolute path`);
    const input = JSON.stringify({ tool_name: platform === 'win32' ? 'PowerShell' : 'Bash', tool_input: { command: args.CommandLine }, cwd });
    const guard = [...new Set([folder, realOr(folder, realPath)])];
    for (const root of new Set([repo, realOr(repo, realPath)])) {
      const { code, message } = decide(input, { who, env: { ...env, CLAUDE_PROJECT_DIR: root }, guard });
      if (code !== 0) return JSON.stringify({ decision: 'deny', reason: message });
    }
    return approve;
  }
  return deny(`a review reads files, searches and runs shell commands, and nothing else, so the tool ${name} is refused`);
}

export function readAgyStream(stdout) {
  let last;
  for (const line of stdout.split(/\r?\n/)) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e?.event === 'result' && e.result && typeof e.result === 'object') last = e.result;
  }
  if (!last) return { usage: undefined, errors: [], report: undefined };
  const u = last.usage;
  const counted = u && typeof u === 'object' && Number.isFinite(u.input_tokens) && Number.isFinite(u.output_tokens);
  const usage = counted ? { input: u.input_tokens, cached: Number.isFinite(u.cache_read_tokens) ? u.cache_read_tokens : 0, output: u.output_tokens } : undefined;
  if (last.status === 'SUCCESS') return { usage, errors: [], report: typeof last.response === 'string' ? last.response : undefined };
  const error = typeof last.error === 'string' && last.error !== '' ? `: ${last.error}` : '';
  return { usage, errors: [`status ${last.status}${error}`], report: undefined };
}

const SLUG_LINE = /^([a-z0-9][a-z0-9._-]*)\s{2,}\S/;

export function readAgyModels(stdout) {
  const models = new Map();
  for (const line of stdout.split(/\r?\n/)) {
    const m = SLUG_LINE.exec(line);
    if (m) models.set(m[1], []);
  }
  return models.size ? models : undefined;
}

export function locateAgy({ platform, pathDirs, isFile, env }) {
  const exe = platform === 'win32' ? 'agy.exe' : 'agy';
  const dirs = platform === 'win32' && env.LOCALAPPDATA ? [...pathDirs, join(env.LOCALAPPDATA, 'agy', 'bin')] : pathDirs;
  for (const dir of dirs) {
    const path = join(dir, exe);
    if (isFile(path)) return { command: path, args: [] };
  }
  return undefined;
}

export function readEvents(stdout) {
  let usage;
  const errors = [];
  for (const line of stdout.split(/\r?\n/)) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e === null || typeof e !== 'object') continue;
    if (e.type === 'turn.completed' && e.usage) {
      usage ??= { input: 0, cached: 0, output: 0 };
      usage.input += e.usage.input_tokens ?? 0;
      usage.cached += e.usage.cached_input_tokens ?? 0;
      usage.output += e.usage.output_tokens ?? 0;
    } else if (e.type === 'error' && typeof e.message === 'string') {
      errors.push(e.message);
    } else if (e.type === 'turn.failed' && typeof e.error?.message === 'string') {
      errors.push(e.error.message);
    }
  }
  return { usage, errors };
}

export function locateCodex({ platform, pathDirs, isFile, execPath }) {
  if (platform !== 'win32') return { command: 'codex', args: [] };
  for (const dir of pathDirs) {
    const exe = join(dir, 'codex.exe');
    if (isFile(exe)) return { command: exe, args: [] };
    const entry = join(dir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
    if (isFile(join(dir, 'codex.cmd')) && isFile(entry)) return { command: execPath, args: [entry] };
  }
  return undefined;
}

export const spawnRunner = (command, args, { cwd, input, timeout }) => spawnSync(command, args, {
  cwd, input, timeout, encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024,
});
