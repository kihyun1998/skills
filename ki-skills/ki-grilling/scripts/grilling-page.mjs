#!/usr/bin/env node
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

class Stop extends Error {}

const fail = (message) => {
  throw new Stop(message);
};

const USAGE = `Usage: node grilling-page.mjs ask [--page <path>] <file>
       node grilling-page.mjs done --page <path> <file>

The file is JSON; PAGE.md, beside ki-grilling's SKILL.md, shows its form.
`;

const here = dirname(fileURLToPath(import.meta.url));
const PAGES = join(homedir(), '.local', 'state', 'thegraph', 'pages');
const PAGE_NAME = /^grilling-\d{8}-\d{4}-[0-9a-f]{8}\.html$/;

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isTexts = (v) => Array.isArray(v) && v.every(isText);

function onlyKeys(value, allowed, where) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(`${where} is not a JSON object`);
  const odd = Object.keys(value).filter((k) => !allowed.includes(k));
  if (odd.length) fail(`${where} holds ${odd.join(', ')}, which is none of ${allowed.join(', ')}`);
}

function parse(argv) {
  const [command, ...rest] = argv;
  if (command !== 'ask' && command !== 'done') fail(`${command === undefined ? 'no command given' : `unknown command ${command}`}\n\n${USAGE}`);
  const files = [];
  let page;
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === '--page') {
      i += 1;
      page = rest[i] || fail('--page needs the path ask printed');
    } else if (rest[i].startsWith('--')) fail(`${command} takes no ${rest[i]}; it takes --page`);
    else files.push(rest[i]);
  }
  if (files.length !== 1) fail(`${command} takes one JSON file${files.length ? `, not ${files.join(' ')}` : ''}`);
  if (command === 'done' && !page) fail('done needs --page <path>, the page ask printed: a session that made none ends without one');
  return { command, page, file: resolve(files[0]) };
}

function readJson(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (err) {
    fail(`could not read ${path}: ${err.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (err) {
    return fail(`${path} is not JSON: ${err.message}`);
  }
}

const isFromAnother = (q) => q.from !== undefined && q.from !== null;

function checkAnswer(q, answer, where) {
  if (typeof answer === 'string') {
    if (!isText(answer)) fail(`${where} has an empty answer`);
    return;
  }
  if (!q.options) fail(`${where} has no options, so its answer is written in words`);
  if (!Number.isInteger(answer) || answer < 1 || answer > q.options.length) fail(`${where} has ${q.options.length} options, and ${answer} is none of them`);
}

function checkQuestion(q, where) {
  onlyKeys(q, ['key', 'title', 'short', 'why', 'options', 'recommended', 'answer', 'earlier', 'from', 'moot'], where);
  if (!isText(q.title)) fail(`${where} has no "title"`);
  for (const key of ['short', 'why', 'moot']) if (q[key] !== undefined && !isText(q[key])) fail(`${where} has an empty "${key}"`);
  if (q.options !== undefined) {
    if (!Array.isArray(q.options) || q.options.length < 2) fail(`${where} needs two options or more: one known by its title alone has no "options"`);
    if (!q.why) fail(`${where} has options and no "why", what its recommended answer rests on`);
    q.options.forEach((option, i) => {
      const at = `${where}, option ${i + 1}`;
      onlyKeys(option, ['label', 'then', 'opens'], at);
      if (!isText(option.label)) fail(`${at} has no "label"`);
      if (option.then !== undefined && !isTexts(option.then)) fail(`${at} needs "then" as a list of sentences`);
      if (option.opens !== undefined && !isTexts(option.opens)) fail(`${at} needs "opens" as a list of keys`);
      if (!option.then?.length && !option.opens?.length) fail(`${at} says nothing of what follows: give "then", "opens" or both`);
    });
  }
  if (q.recommended !== undefined) {
    if (!q.options) fail(`${where} has no options to recommend one of`);
    if (!Number.isInteger(q.recommended) || q.recommended < 1 || q.recommended > q.options.length) fail(`${where} has ${q.options.length} options, and ${JSON.stringify(q.recommended)} is no number of one to recommend`);
  }
  if (q.answer !== undefined) checkAnswer(q, q.answer, where);
  if (q.earlier !== undefined && !Array.isArray(q.earlier)) fail(`${where} needs "earlier" as a list`);
  for (const [i, e] of (q.earlier ?? []).entries()) {
    onlyKeys(e, ['answer', 'why'], `${where}, earlier answer ${i + 1}`);
    checkAnswer(q, e.answer, where);
    if (!isText(e.why)) fail(`${where}, earlier answer ${i + 1} has no "why", what made it be put again`);
  }
}

function checkData(data, file) {
  onlyKeys(data, ['topic', 'title', 'round', 'questions'], file);
  for (const key of ['topic', 'title']) if (!isText(data[key])) fail(`${file} has no "${key}"`);
  if (!Array.isArray(data.questions)) fail(`${file} needs "questions" as a list`);
  const questions = new Map();
  data.questions.forEach((q, i) => {
    if (!isText(q?.key)) fail(`question ${i + 1} has no "key"`);
    if (questions.has(q.key)) fail(`two questions have the key ${q.key}`);
    checkQuestion(q, `question ${q.key}`);
    questions.set(q.key, q);
  });
  for (const q of data.questions) {
    (q.options ?? []).forEach((option, i) => {
      const unknown = (option.opens ?? []).find((key) => !questions.has(key));
      if (unknown !== undefined) fail(`question ${q.key}, option ${i + 1} opens ${unknown}, which is no question of the data: add it, by its title alone where no more is known`);
    });
    if (isFromAnother(q)) {
      const from = questions.get(q.from) ?? fail(`question ${q.key} comes from ${q.from}, which is no question of the data`);
      if (data.questions.indexOf(from) >= data.questions.indexOf(q)) fail(`question ${q.key} comes from ${q.from}, which is not before it: "questions" is in the order asked`);
    }
  }
  if (data.round !== undefined && !isTexts(data.round)) fail('the data needs "round" as a list of keys');
  for (const key of data.round ?? []) if (!questions.has(key)) fail(`the round names ${key}, which is no question of the data`);
  return questions;
}

const isAnswered = (q) => q.answer !== undefined;
const textOf = (q, answer) => (typeof answer === 'number' ? q.options[answer - 1].label : answer);
const opensOf = (q, answer) => (typeof answer === 'number' ? q.options[answer - 1].opens ?? [] : []);
const recommendedOf = (q) => q.recommended ?? 1;
const isOther = (q) => q.options !== undefined && q.answer !== recommendedOf(q);
const earlierOf = (q) => (q.earlier ?? []).map((e) => ({ answer: textOf(q, e.answer), why: e.why }));
const optionsOf = (q, questions, stateOf) => q.options?.map((o) => ({
  label: o.label,
  then: o.then ?? [],
  opens: [...new Set(o.opens)].map((key) => ({ key, title: questions.get(key).title, ...(stateOf && { state: stateOf(key) }) })),
})) ?? null;

function askData(data, questions) {
  if (!data.round?.length) fail('the data needs "round", the keys of the questions asked now');
  data.round.forEach((key, i) => {
    const q = questions.get(key);
    if (data.round.indexOf(key) !== i) fail(`the round names ${key} twice`);
    if (isAnswered(q)) fail(`${key} is in the round and has an answer: one put again has its old answer under "earlier"`);
    if (q.options && new Set(q.options.map((o) => JSON.stringify([...new Set(o.opens)].sort()))).size === 1) fail(`the options of ${key} open no different questions, so it is asked without the page: leave its options out`);
  });
  if (!data.round.some((key) => questions.get(key).options)) fail('no question of this round has options that open different questions: put the round without a page');
  const asked = data.questions.filter(isAnswered);
  const { isOff } = treeOf(asked);
  const settled = asked.filter((q) => !isOff(q.key));
  const stateOf = (key) => {
    if (data.round.includes(key)) return 'now';
    return settled.includes(questions.get(key)) || questions.get(key).moot ? 'settled' : 'next';
  };
  return {
    state: 'ask',
    topic: data.topic,
    title: data.title,
    round: data.round.map((key) => questions.get(key)).map((q) => ({ title: q.title, why: q.why ?? null, earlier: earlierOf(q), options: optionsOf(q, questions, stateOf), recommended: recommendedOf(q) - 1 })),
    settled: settled.map((q) => ({ title: q.title, answer: textOf(q, q.answer) })),
  };
}

function treeOf(asked) {
  const roots = [];
  const nodes = new Map();
  for (const q of asked) {
    const before = [...nodes.values()];
    const openedBy = (answersOf) => (q.from === undefined ? before.filter((n) => answersOf(n.q).some((answer) => opensOf(n.q, answer).includes(q.key))) : []);
    const now = isFromAnother(q) ? before.filter((n) => n.q.key === q.from) : openedBy((p) => [p.answer]);
    const once = openedBy((p) => (p.earlier ?? []).map((e) => e.answer));
    const own = openedBy((p) => (typeof p.answer === 'string' ? (p.options ?? []).map((_, i) => i + 1) : []));
    if (!now.length && own.length && !q.moot) fail(`${own[0].q.key} was answered in the person's own words, and only its options open ${q.key}: give ${q.key} "from", ${own[0].q.key} where it still follows or null where it follows from no question, or "moot" where its answer no longer holds`);
    const parent = now.find((n) => !n.off) ?? now[0] ?? once[0];
    const isCutOff = parent !== undefined && (parent.off || !now.length);
    const node = { q, off: Boolean(q.moot) || isCutOff, kids: [] };
    nodes.set(q.key, node);
    (parent?.kids ?? roots).push(node);
  }
  return { roots, isOff: (key) => nodes.get(key).off };
}

function doneData(data, questions) {
  const asked = data.questions.filter(isAnswered);
  if (asked.length === 0) fail('nothing was decided: no question has an answer');
  for (const q of asked) if (isFromAnother(q) && !isAnswered(questions.get(q.from))) fail(`question ${q.key} comes from ${q.from}, which has no answer`);
  const { roots, isOff } = treeOf(asked);
  const live = asked.filter((q) => !isOff(q.key));
  const due = new Set([...(data.round ?? []), ...live.flatMap((q) => opensOf(q, q.answer))]);
  const foretold = new Set(data.questions.flatMap((q) => (q.options ?? []).flatMap((o) => o.opens ?? [])));
  const isDue = (q) => due.has(q.key) || !foretold.has(q.key) || q.from !== undefined;
  const left = data.questions.filter((q) => !isAnswered(q) && !q.moot && isDue(q)).map((q) => q.key);
  if (left.length) fail(`no answer for ${left.join(', ')}: ask it, or give "moot", why it needs no answer`);
  const shortOf = (q) => q.short ?? q.title;
  const node = ({ q, off, kids }) => ({ short: shortOf(q), answer: textOf(q, q.answer), other: isOther(q), off, kids: kids.map(node) });
  return {
    state: 'done',
    topic: data.topic,
    title: data.title,
    count: live.length,
    tree: roots.map(node),
    built: live.filter((q) => typeof q.answer === 'number').flatMap((q) => (q.options[q.answer - 1].then ?? []).map((text) => ({ text, short: shortOf(q), other: isOther(q) }))),
    answerOnly: live.filter((q) => typeof q.answer === 'string').length,
    rows: data.questions.filter((q) => isAnswered(q) || q.moot).map((q) => ({
      title: q.title,
      answer: isAnswered(q) ? textOf(q, q.answer) : null,
      other: isOther(q),
      off: !isAnswered(q) || isOff(q.key),
      moot: q.moot ?? null,
      earlier: earlierOf(q),
      options: optionsOf(q, questions),
      recommended: recommendedOf(q) - 1,
      chosen: typeof q.answer === 'number' ? q.answer - 1 : null,
    })),
  };
}

function fillPage(template, data) {
  const filled = {
    __PAGE_TITLE__: `${data.topic}: ${data.state === 'ask' ? '정하는 중' : '정한 것'}`.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
    __PAGE_DATA__: JSON.stringify(data).replaceAll('<', '\\u003c'),
  };
  return template.replace(/__PAGE_(?:TITLE|DATA)__/g, (mark) => filled[mark]);
}

function pagePath(given) {
  if (!given) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return join(PAGES, `grilling-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}-${randomBytes(4).toString('hex')}.html`);
  }
  const path = resolve(given);
  if (dirname(path) !== PAGES || !PAGE_NAME.test(basename(path))) fail(`${path} is no page of a grilling session: give the path ask printed`);
  return path;
}

function savePage(path, html) {
  try {
    mkdirSync(PAGES, { recursive: true, mode: 0o700 });
    const next = `${path}.${process.pid}.tmp`;
    writeFileSync(next, html, { mode: 0o600 });
    chmodSync(next, 0o600);
    renameSync(next, path);
  } catch (err) {
    fail(`the page could not be written (${err.message}): put the round without it`);
  }
}

function run(argv) {
  const { command, page, file } = parse(argv);
  const path = pagePath(page);
  const data = readJson(file);
  const questions = checkData(data, file);
  const html = fillPage(readFileSync(join(here, 'grilling-page.html'), 'utf8'), (command === 'ask' ? askData : doneData)(data, questions));
  savePage(path, html);
  return `page: ${path}\n`;
}

function main() {
  try {
    process.stdout.write(run(process.argv.slice(2)));
  } catch (err) {
    if (!(err instanceof Stop)) throw err;
    process.stderr.write(`grilling-page: ${err.message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) main();
