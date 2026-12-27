#!/usr/bin/env node
// It runs unconditionally: it is reached through the ~/.claude/skills
// link, where argv[1] and import.meta.url name different paths.

import { readFileSync } from 'node:fs';
import { agyVerdict } from './runners.mjs';

const [repo, folder, runFolder, ledger, writable] = process.argv.slice(2);
process.stdout.write(agyVerdict(readFileSync(0, 'utf8'), { platform: process.platform, repo, folder, runFolder, ledger, writable, env: process.env }));
