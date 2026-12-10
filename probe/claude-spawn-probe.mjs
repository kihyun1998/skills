import { spawnSync } from 'node:child_process';
import { delimiter } from 'node:path';
import { statSync } from 'node:fs';
const [,, runners, how] = process.argv;
const { locateClaude } = await import(new URL(`file:///${runners.replace(/\\/g, '/')}`).href);
const note = (title, obj) => console.log(`::notice title=${how} ${title}::${JSON.stringify(obj).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`);
const where = spawnSync('where.exe', ['claude'], { encoding: 'utf8' });
note('where', { status: where.status, out: where.stdout.trim(), err: where.stderr.trim() });
const bare = spawnSync('claude', ['--version'], { encoding: 'utf8' });
note('spawn bare claude', { error: bare.error?.code, status: bare.status, out: (bare.stdout ?? '').trim() });
const isFile = (p) => statSync(p, { throwIfNoEntry: false })?.isFile() ?? false;
const located = locateClaude({ platform: process.platform, pathDirs: (process.env.PATH ?? '').split(delimiter).filter(Boolean), isFile, execPath: process.execPath, env: process.env });
note('locateClaude', located ?? 'undefined');
if (located) {
  const r = spawnSync(located.command, [...located.args, '--version'], { encoding: 'utf8' });
  note('spawn located', { error: r.error?.code, status: r.status, out: (r.stdout ?? '').trim() });
}
if (process.env.ANTHROPIC_API_KEY) {
  const cmd = located ? located.command : 'claude';
  const r = spawnSync(cmd, [...(located?.args ?? []), '-p', '--model', 'haiku', '--tools', 'Read,Grep,Glob', '--setting-sources', 'user', '--permission-mode', 'dontAsk', '--output-format', 'json'], { encoding: 'utf8', input: 'List your tools by exact name, one per line. Then say whether you can run a shell command.', timeout: 180000 });
  let j = {};
  try { j = JSON.parse(r.stdout); } catch {}
  note('claude -p', { error: r.error?.code, status: r.status, result: j.result, cost: j.total_cost_usd, ms: j.duration_ms, models: Object.keys(j.modelUsage ?? {}), err: (r.stderr ?? '').slice(0, 300) });
} else {
  note('claude -p', 'skipped: no ANTHROPIC_API_KEY secret');
}
