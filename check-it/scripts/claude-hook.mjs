#!/usr/bin/env node
// It runs unconditionally: it is reached through the ~/.claude/skills
// link, where argv[1] and import.meta.url name different paths.

import { readFileSync } from 'node:fs';
import { claudeVerdict } from './runners.mjs';

const { code, message, allow } = claudeVerdict(readFileSync(0, 'utf8'), { writable: process.argv[2], env: process.env });
if (allow) process.stdout.write(allow);
if (message) process.stderr.write(`${message}\n`);
process.exit(code);
