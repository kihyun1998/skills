import { basename, dirname } from 'node:path';

const MADE = '.made';
const FINDINGS_LINE = /^Findings:\s*(\d+)\s*$/m;

export function findingsCount(text) {
  const m = FINDINGS_LINE.exec(text);
  return m === null ? null : Number(m[1]);
}

export const reportFile = (base, name) => `${base}.${name}.md`;

export function runBase(runFolder) {
  const folder = basename(runFolder) === 'wt' ? dirname(runFolder) : runFolder;
  return folder.endsWith(MADE) && basename(folder) !== MADE ? folder.slice(0, -MADE.length) : undefined;
}

export function recordPath(runFolder) {
  const base = runBase(runFolder);
  return base && `${base}.record.jsonl`;
}

export const recordLine = (at, event) => `${JSON.stringify({ at, ...event })}\n`;

export function noteOnRecord(runFolder, event, deps) {
  const path = recordPath(runFolder);
  if (!path || !deps.isFile(path)) return;
  try {
    deps.appendFile(path, recordLine(deps.now(), event));
  } catch (err) {
    deps.warn(`the run's record ${path} could not be written, so the run's page will lack this ${event.kind}: ${err.message}`);
  }
}
