#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { loadHook } from '../../check-it/scripts/hook-load.mjs';

const PATCHED = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm;

const rules = await loadHook(new URL('../../check-it/scripts/model-run-check.mjs', import.meta.url).href);
const runners = rules.module ? await loadHook(new URL('../../check-it/scripts/runners.mjs', import.meta.url).href) : rules;
const refusal = rules.refusal ?? runners.refusal;

const verdict = (stdin) => (refusal
  ? JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: refusal } })
  : runners.module.codexVerdict(stdin, { platform: process.platform, env: process.env, rules: rules.module.WORKER_RULES, who: 'thegraph-herdr worker on Codex', agreed: rules.module.agreedIn(process.argv[2]) }));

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
