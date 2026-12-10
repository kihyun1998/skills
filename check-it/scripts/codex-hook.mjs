#!/usr/bin/env node
// It runs unconditionally: it is reached through the ~/.claude/skills
// link, where argv[1] and import.meta.url name different paths.

import { readFileSync } from 'node:fs';
import { loadHook } from './hook-load.mjs';

const { module, refusal } = await loadHook(new URL('./runners.mjs', import.meta.url).href);
const stdin = readFileSync(0, 'utf8');
process.stdout.write(module
  ? module.codexVerdict(stdin, { platform: process.platform, env: process.env })
  : JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: refusal } }));
