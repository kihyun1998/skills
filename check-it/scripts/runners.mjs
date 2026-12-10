import { spawnSync } from 'node:child_process';
import { lstatSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, posix, relative, resolve, win32 } from 'node:path';
import { decide } from './model-run-check.mjs';

const SPENT = [/hit your usage limit/i, /reached your usage limit/i, /usage limit reached/i, /quota exceeded/i, /out of credits/i, /spend cap/i];

const outOfUsage = (text) => SPENT.some((re) => re.test(text));

const CLAUDE_SPENT = [/you(?:'|\u2019)ve hit your .{0,40}?(?:limit|budget)\b/i, /credit balance is too low/i, /spend limit reached/i, /exceeds your group(?:'|\u2019)s budget/i, /now requires usage credits/i];

const claudeOutOfUsage = (text) => outOfUsage(text) || CLAUDE_SPENT.some((re) => re.test(text));

const CLAUDE_MODELS = ['opus', 'sonnet', 'haiku', 'fable'];
const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

const claudeReads = (platform) => ['Read', 'Grep', 'Glob', 'Bash', ...(platform === 'win32' ? ['PowerShell'] : []), 'WebFetch', 'WebSearch'];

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
  claude: {
    name: 'Claude',
    locate: locateClaude,
    args: ({ model, effort, hook, writable, platform }) => [
      '-p', '--output-format', 'json', '--no-session-persistence', '--model', model,
      ...(effort === undefined ? [] : ['--effort', effort]),
      '--permission-mode', 'dontAsk',
      '--tools', [...claudeReads(platform), ...(writable === undefined ? [] : ['Write', 'Edit'])].join(','),
      '--allowedTools', ...claudeReads(platform),
      '--disallowedTools', 'mcp__*', '--strict-mcp-config', '--setting-sources', 'user', '--settings', hook,
      ...(writable === undefined ? [] : ['--add-dir', writable]),
    ],
    hook: ({ node, skills, writable }) => JSON.stringify({
      disableAllHooks: false,
      hooks: { PreToolUse: [{ matcher: 'Bash|PowerShell|Write|Edit|NotebookEdit', hooks: [{ type: 'command', command: node, args: [join(skills, 'check-it', 'scripts', 'claude-hook.mjs'), ...(writable === undefined ? [] : [writable])], timeout: 30, onFailure: 'block' }] }] },
    }),
    read: readClaudeResult,
    usageEvent: 'result with its modelUsage',
    models: { fixed: new Map(CLAUDE_MODELS.map((m) => [m, CLAUDE_EFFORTS])) },
    outOfUsage: claudeOutOfUsage,
    timeoutMs: 30 * 60 * 1000,
  },
};

export const CALLERS = {
  claude: {
    name: 'Claude Code',
    own: 'claude',
    ownOnly: ['proving', 'pick'],
    onOwn: 'with --runner claude on its Claude model',
  },
  codex: {
    name: 'Codex',
    own: 'codex',
    ownOnly: [],
    onOwn: 'with --runner codex on its Codex model',
  },
  antigravity: {
    name: 'Antigravity',
    own: 'agy',
    ownOnly: [],
    onOwn: 'with --runner agy on its Antigravity model',
  },
};

export const VERIFIED = { claude: ['codex'] };

const row = (runner, model, effort, fallback) => ({ runner, model, ...(effort && { effort }), ...(fallback && { fallback }) });

export const ROWS = {
  claude: {
    refactoring: row('claude', 'opus', 'medium'),
    'spec-rules': row('codex', 'gpt-6.1-sol', undefined, { model: 'opus', effort: 'high' }),
    bug: row('codex', 'gpt-6.1-sol', undefined, { model: 'opus', effort: 'high' }),
    security: row('claude', 'opus', 'high'),
    lens: row('claude', 'opus', 'high'),
    'comment-it': row('codex', 'gpt-6-luna', undefined, { model: 'sonnet', effort: 'medium' }),
    proving: row('claude', 'opus', 'medium'),
    pick: row('claude', 'haiku', 'medium'),
  },
  codex: {
    refactoring: row('codex', 'gpt-6.1-sol', 'medium'),
    'spec-rules': row('codex', 'gpt-6.1-sol', 'high'),
    bug: row('codex', 'gpt-6.1-sol', 'high'),
    security: row('codex', 'gpt-6.1-sol', 'high'),
    lens: row('codex', 'gpt-6.1-sol', 'high'),
    'comment-it': row('codex', 'gpt-6-luna', 'medium'),
    proving: row('codex', 'gpt-6.1-sol', 'medium'),
    pick: row('codex', 'gpt-6-luna', 'medium'),
  },
  antigravity: {
    refactoring: row('agy', 'gemini-4-neon-medium'),
    'spec-rules': row('agy', 'gemini-4-neon-high'),
    bug: row('agy', 'gemini-4-neon-high'),
    security: row('agy', 'gemini-4-neon-high'),
    lens: row('agy', 'gemini-4-neon-high'),
    'comment-it': row('agy', 'gemini-4-hydrogen-medium'),
    proving: row('agy', 'gemini-4-neon-medium'),
    pick: row('agy', 'gemini-4-hydrogen-medium'),
  },
};

export function route(review, callerName, runnerName, { unverified = false } = {}) {
  const caller = CALLERS[callerName];
  if (!caller) return { refused: `no calling product named ${callerName}; one of ${Object.keys(CALLERS).join(', ')}` };
  if (caller.ownOnly.includes(review) && runnerName !== caller.own) return { refused: `from ${caller.name}, ${review} runs only on ${caller.name} itself` };
  const runner = RUNNERS[runnerName];
  if (!runner) return { refused: `no runner named ${runnerName}; one of ${Object.keys(RUNNERS).join(', ')}` };
  if (runnerName === caller.own) return { runner, fallBack: `${caller.name} has no other product to fall back to, so report ${review} as not run, never as passed` };
  const table = `${caller.onOwn} in check-it's table`;
  if (!VERIFIED[callerName]?.includes(runnerName) && !unverified) {
    return { refused: `from ${caller.name}, ${review} on ${runner.name} is a pairing no real run has verified (#171), so it is unsupported and was not started. Run ${review} ${table}, and say in the result that it ran there because ${runner.name} is unsupported from ${caller.name}; only a verification run passes --unverified` };
  }
  return { runner, fallBack: `Run ${review} again ${table}, and say in the result that it fell back` };
}

export function modelRefusal(models, { name, says, model, effort, notPut }) {
  const efforts = models.get(model);
  if (!efforts) return `${name} ${says} no model named ${model}, ${notPut}; it ${says} ${[...models.keys()].join(', ')}`;
  if (effort !== undefined && !efforts.includes(effort)) return `${name}'s ${model} takes no effort ${effort}, ${notPut}; it takes ${efforts.join(', ') || 'none'}`;
  return undefined;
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

export function codexVerdict(stdin, { platform, env, rules, who = 'check-it on Codex' }) {
  let input;
  try {
    input = JSON.parse(stdin);
  } catch {
    input = null;
  }
  if (platform === 'win32' && input?.tool_name === 'Bash') input.tool_name = 'PowerShell';
  const { CLAUDE_PROJECT_DIR, ...rest } = env;
  const { code, message } = decide(input === null ? stdin : JSON.stringify(input), { rules, who, env: rest });
  if (code === 0) return '';
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: message } });
}

const READS = new Set(['view_file', 'list_dir', 'find_by_name', 'grep_search', 'search_web', 'read_url_content', 'list_permissions']);
const FILE_WRITES = new Set(['write_to_file', 'replace_file_content', 'multi_replace_file_content']);
const TASK_READS = new Set(['list', 'status']);

const NETWORK = /^[\\/]{2}/;

const linkAt = (path) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() ?? false;

function realUnder(target, folder, realPath, isLink = linkAt) {
  if (typeof target !== 'string' || NETWORK.test(target) || !isAbsolute(target) || target.split(/[\\/]/).includes('..') || isLink(target)) return false;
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

const writeRefused = (name, target, writable) => {
  const climbs = typeof target === 'string' && target.split(/[\\/]/).includes('..') ? ' Name it with no .. in it, since .. after a link leaves the folder the link is in.' : '';
  return `a review writes no file${writable === undefined ? '' : ` outside its copy ${writable}`}, so this ${name} on ${target} is refused.${climbs} Write in your report what the change would be instead`;
};

const realOr = (path, realPath) => {
  try {
    return realPath(path);
  } catch {
    return path;
  }
};

export function agyVerdict(stdin, { platform, repo, folder, writable, env = {}, realPath = realpathSync, isLink = linkAt }) {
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
    return writable !== undefined && realUnder(args.TargetFile, writable, realPath, isLink) ? approve : deny(writeRefused(name, args.TargetFile, writable));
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

const CLAUDE_FILE_WRITES = new Set(['Write', 'Edit']);

export function claudeVerdict(stdin, { writable, env = {}, realPath = realpathSync, isLink = linkAt }) {
  const who = 'check-it on Claude';
  let input;
  try {
    input = JSON.parse(stdin);
  } catch {
    input = undefined;
  }
  if (input?.tool_name === 'NotebookEdit') return { code: 2, message: `${who}: a review is given no NotebookEdit, so this one on ${input.tool_input?.notebook_path} is refused (#218). Write in your report what the change would be instead` };
  if (!CLAUDE_FILE_WRITES.has(input?.tool_name)) return decide(stdin, { who, env });
  const target = input.tool_input?.file_path;
  if (writable === undefined || !realUnder(target, writable, realPath, isLink)) return { code: 2, message: `${who}: ${writeRefused(input.tool_name, target, writable)}` };
  return { code: 0, allow: JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow' } }) };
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

function locateOnPath(name, installed, { platform, pathDirs, isFile, env }) {
  const exe = platform === 'win32' ? `${name}.exe` : name;
  const extra = platform === 'win32' ? installed(env) : undefined;
  for (const dir of extra ? [...pathDirs, extra] : pathDirs) {
    const path = join(dir, exe);
    if (isFile(path)) return { command: path, args: [] };
  }
  return undefined;
}

export function locateAgy(where) {
  return locateOnPath('agy', (env) => env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'agy', 'bin'), where);
}

export function locateClaude(where) {
  const found = locateOnPath('claude', (env) => env.USERPROFILE && join(env.USERPROFILE, '.local', 'bin'), where);
  if (found || where.platform !== 'win32') return found;
  for (const dir of where.pathDirs) {
    const exe = join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
    if (where.isFile(join(dir, 'claude.cmd')) && where.isFile(exe)) return { command: exe, args: [] };
  }
  return undefined;
}

const finite = (n) => (Number.isFinite(n) ? n : 0);

export function readClaudeResult(stdout) {
  const parse = (text) => {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  };
  const lines = stdout.split(/\r?\n/).map(parse).filter((e) => e?.type === 'result');
  const last = lines.at(-1) ?? [parse(stdout)].find((e) => e?.type === 'result');
  if (!last) return { usage: undefined, errors: [], report: undefined, models: [] };
  const entries = last.modelUsage && typeof last.modelUsage === 'object' ? Object.entries(last.modelUsage) : [];
  const counted = entries.length > 0 && entries.every(([, u]) => Number.isFinite(u?.inputTokens) && Number.isFinite(u?.outputTokens));
  const usage = counted ? entries.reduce((t, [, u]) => ({
    input: t.input + u.inputTokens + finite(u.cacheReadInputTokens) + finite(u.cacheCreationInputTokens),
    cached: t.cached + finite(u.cacheReadInputTokens),
    output: t.output + u.outputTokens,
  }), { input: 0, cached: 0, output: 0 }) : undefined;
  const models = entries.map(([m]) => m);
  if (last.subtype === 'success' && last.is_error !== true) return { usage, errors: [], report: typeof last.result === 'string' ? last.result : undefined, models };
  const errors = Array.isArray(last.errors) ? last.errors.filter((e) => typeof e === 'string') : [];
  const said = errors.length ? `${last.subtype}: ${errors.join('; ')}` : typeof last.result === 'string' && last.result !== '' ? last.result : `${last.subtype}`;
  return { usage, errors: [said], report: undefined, models };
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

const runnerEnv = () => {
  const { ANTHROPIC_API_KEY, ...env } = process.env;
  return env;
};

export const spawnRunner = (command, args, { cwd, input, timeout }) => spawnSync(command, args, {
  cwd, input, timeout, env: runnerEnv(), encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024,
});
