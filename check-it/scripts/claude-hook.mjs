#!/usr/bin/env node
// It runs unconditionally: it is reached through the ~/.claude/skills
// link, where argv[1] and import.meta.url name different paths.

import { readFileSync } from 'node:fs';
import { loadHook } from './hook-load.mjs';

const { module, refusal } = await loadHook(new URL('./runners.mjs', import.meta.url).href);
const stdin = readFileSync(0, 'utf8');
const [runFolder, ledger, writable] = process.argv.slice(2);
const { code, message, allow } = module
  ? module.claudeVerdict(stdin, { runFolder, ledger, writable, env: process.env })
  : { code: 2, message: refusal };
if (allow) process.stdout.write(allow);
if (message) process.stderr.write(`${message}\n`);
process.exit(code);
