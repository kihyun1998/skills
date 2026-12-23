#!/usr/bin/env node
// It runs unconditionally: it is reached through the ~/.claude/skills
// link, where argv[1] and import.meta.url name different paths.

import { readFileSync } from 'node:fs';
import { loadHook } from './hook-load.mjs';

const { module, refusal } = await loadHook(new URL('./model-run-check.mjs', import.meta.url).href);
const stdin = readFileSync(0, 'utf8');
const { code, message } = module
  ? module.decide(stdin, { rules: module.WORKER_RULES, who: 'thegraph-herdr worker', env: process.env, agreed: module.agreedIn(process.argv[2]) })
  : { code: 2, message: refusal };
if (message) process.stderr.write(`${message}\n`);
process.exit(code);
