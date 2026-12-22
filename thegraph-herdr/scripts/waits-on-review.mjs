#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const REVIEW = /check-it\.mjs["']?\s+review\b/;

function waits(stdin) {
  try {
    return JSON.parse(stdin).background_tasks.some((t) => t.type === 'shell' && REVIEW.test(t.command));
  } catch {
    return false;
  }
}

process.exit(waits(readFileSync(0, 'utf8')) ? 0 : 1);
