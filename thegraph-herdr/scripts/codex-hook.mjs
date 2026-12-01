#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { WORKER_RULES } from '../../check-it/scripts/model-run-check.mjs';
import { codexVerdict } from '../../check-it/scripts/runners.mjs';

const PATCHED = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm;

const verdict = (stdin) => codexVerdict(stdin, { platform: process.platform, env: process.env, rules: WORKER_RULES, who: 'thegraph-herdr worker on Codex' });

function answer(stdin) {
  let input;
  try {
    input = JSON.parse(stdin);
  } catch {
    return verdict(stdin);
  }
  if (input?.tool_name !== 'apply_patch') return verdict(stdin);
  const patch = input?.tool_input?.command;
  if (typeof patch !== 'string') return verdict(JSON.stringify({ ...input, tool_name: 'Write', tool_input: {} }));
  for (const [, path] of patch.matchAll(PATCHED)) {
    const refused = verdict(JSON.stringify({ ...input, tool_name: 'Write', tool_input: { file_path: path.trim() } }));
    if (refused) return refused;
  }
  return '';
}

process.stdout.write(answer(readFileSync(0, 'utf8')));
