#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECORD } from '../../check-it/scripts/assemble.mjs';
import { findingsCount, recordLine, recordPath, reportFile, runBase } from '../../check-it/scripts/run-record.mjs';

export class Stop extends Error {}

const fail = (message) => {
  throw new Stop(message);
};

export const USAGE = `Usage: node run-page.mjs <command> --run-folder <run folder> [options]

  begin  [--from <earlier run folder>]
  plan   <file>
  step   <write|check|fix> --issue <issue> [--label <text>]
  step   end
  items  --issue <issue> [--report <findings report>] <file>
  ask    [--issue <issue> <file>]
  answer [--issue <issue>] [<key>=<option number or text> ...]
  commit [--issue <issue>] <hash>
  page   [<file>]

Each file is JSON; thegraph/run-page.md shows its form.
`;

const OPTIONS = {
  begin: ['from'],
  plan: [],
  step: ['issue', 'label'],
  items: ['issue', 'report'],
  ask: ['issue'],
  answer: ['issue'],
  commit: ['issue'],
  page: [],
};

const STEP_LABELS = { write: '작성', check: '테스트와 확인', fix: '고치고 다시 확인' };
export const REVIEW_LABELS = { reviewer: '기본 리뷰', refactoring: '구조 리뷰', lens: '빠진 것 찾기', proving: '지적 재현' };
const REVIEW_REF = new RegExp(`^(${Object.keys(REVIEW_LABELS).join('|')})(?: (\\d+)(?:\\.(\\d+))?)?$`);
const GROUPS = ['open', 'person', 'session', 'fixed', 'filed', 'dropped'];
const ITEM_KEYS = ['n', 'key', 'group', 'title', 'short', 'from', 'evidence', 'options', 'chosen', 'commit', 'filed'];
const LEFT_OPTIONS = [
  ['이번에 고치기', '별도 커밋으로 고칩니다'],
  ['이슈로 남기기', '다음에 모아서 고칩니다'],
  ['그대로 두기', '고치지 않고 이유를 남깁니다'],
];
const filedOptions = (issue) => [[`${issue}에 두기`, '다음에 모아서 고칩니다'], ['지금 고치기', '별도 커밋으로 고칩니다']];

function parse(argv) {
  const [command, ...rest] = argv;
  if (!OPTIONS[command]) fail(`${command === undefined ? 'no command given' : `unknown command ${command}`}\n\n${USAGE}`);
  const known = ['run-folder', ...OPTIONS[command]];
  const opts = {};
  const args = [];
  for (let i = 0; i < rest.length; i += 1) {
    if (!rest[i].startsWith('--')) {
      args.push(rest[i]);
      continue;
    }
    const key = rest[i].slice(2);
    if (!known.includes(key)) fail(`${command} takes no --${key}; it takes ${known.map((k) => `--${k}`).join(', ')}`);
    if (rest[i + 1] === undefined || rest[i + 1] === '') fail(`--${key} needs a value`);
    opts[key] = rest[i + 1];
    i += 1;
  }
  if (!opts['run-folder']) fail(`${command} needs --run-folder <run folder>`);
  return { command, opts, args };
}

const takes = (args, min, max, what) => {
  if (args.length < min || args.length > max) fail(`give ${what}${args.length ? `, not ${args.join(' ')}` : ''}`);
};

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isPairs = (v, min) => Array.isArray(v) && v.length >= min && v.every((p) => Array.isArray(p) && p.length === 2 && p.every(isText));

function onlyKeys(value, allowed, where) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(`${where} is not a JSON object`);
  const odd = Object.keys(value).filter((k) => !allowed.includes(k));
  if (odd.length) fail(`${where} holds ${odd.join(', ')}, which is none of ${allowed.join(', ')}`);
}

function readText(path, deps) {
  try {
    return deps.readFile(path);
  } catch (err) {
    return fail(`could not read ${path}: ${err.message}`);
  }
}

function readJson(path, deps) {
  const full = resolve(deps.cwd, path);
  const text = readText(full, deps);
  try {
    return JSON.parse(text);
  } catch (err) {
    fail(`${full} is not JSON: ${err.message}`);
  }
}

const bare = (id) => id.replace(/^.*#/, '');

function issueOf(run, id) {
  if (id === undefined) return run.current ?? run.issue?.id ?? fail('no issue is known yet: run plan first');
  const known = [...run.issues.keys()];
  if (known.length === 0) fail(`no issue is recorded yet, so ${id} is unknown: run plan with "issue" first`);
  return known.find((k) => k === id) ?? known.find((k) => bare(k) === bare(id))
    ?? fail(`${id} is not an issue of this run, which has ${known.join(', ')}: add it with plan, under "children"`);
}

function keyOf(run, text, issue) {
  const cut = text.lastIndexOf('/');
  const [id, name] = cut < 0 ? [issue, text] : [text.slice(0, cut), text.slice(cut + 1)];
  return `${issueOf(run, id)}/${name}`;
}

const optionsOf = (item) => {
  if (item.group === 'filed') return filedOptions(item.filed);
  if (item.group === 'fixed' || item.group === 'dropped') return [];
  return item.options ?? (item.n === undefined ? [] : LEFT_OPTIONS);
};

function checkItem(item, where) {
  onlyKeys(item, ITEM_KEYS, where);
  if (!GROUPS.includes(item.group)) fail(`${where} has the group ${JSON.stringify(item.group)}, which is none of ${GROUPS.join(', ')}`);
  if (!isText(item.title)) fail(`${where} has no title`);
  if (item.short !== undefined && !isText(item.short)) fail(`${where} has an empty short title`);
  if (!isPairs(item.evidence, 1)) fail(`${where} needs its evidence as [["what it is", "what it showed"], ...], at least one`);
  if (item.from !== undefined && !(Array.isArray(item.from) && item.from.every(isText))) fail(`${where} needs its from as a list of texts`);
  if (item.options !== undefined && !isPairs(item.options, 1)) fail(`${where} needs its options as [["option", "what follows from it"], ...]`);
  const options = optionsOf(item);
  if ((item.group === 'open' || item.group === 'session') && options.length < 2) fail(`${where} is ${item.group} and needs two options or more, each with what follows from it`);
  if (item.group === 'person' && options.length < 1) fail(`${where} was decided by the person and needs the options they had, or the one answer they gave`);
  if (item.chosen !== undefined && !(Number.isInteger(item.chosen) && item.chosen >= 1 && item.chosen <= options.length)) fail(`${where} names option ${item.chosen} as chosen, and it has ${options.length}`);
  if (item.group === 'filed' && !isText(item.filed)) fail(`${where} is filed and does not name the issue it went to, as "filed"`);
  if (item.commit !== undefined && !/^[0-9a-f]{7,64}$/.test(item.commit)) fail(`${where} names the commit ${JSON.stringify(item.commit)}, which is no hash`);
}

const mergeItem = (old, given) => {
  const { chosen, ...item } = { ...old, ...given };
  return chosen === undefined || item.group === 'open' || item.group === 'filed' ? item : { ...item, chosen };
};

const nameOf = (item, where) => {
  if (item.n !== undefined) return Number.isInteger(item.n) && item.n > 0 ? String(item.n) : fail(`${where} has the number ${JSON.stringify(item.n)}, which is no finding's number`);
  return typeof item.key === 'string' && /^[a-z][a-z0-9-]*$/.test(item.key) ? item.key : fail(`${where} needs "n", its number in the findings report, or "key", a name in small letters, digits and hyphens`);
};

const APPLY = {
  begin: (run, e) => {
    run.began = e.at;
    run.repo = e.repo;
  },
  resume: (run, e) => {
    run.waits.push([run.waiting ?? run.last, e.at]);
    run.waiting = undefined;
  },
  plan: (run, e) => {
    if (e.issue) run.issue = e.issue;
    if (run.issue && !run.issues.has(run.issue.id)) run.issues.set(run.issue.id, run.issue);
    for (const child of e.children ?? []) run.issues.set(child.id, { ...run.issues.get(child.id), ...child });
    if (e.agreed) run.agreed = e.agreed;
  },
  step: (run, e) => {
    run.steps.push(e);
    if (e.issue) run.current = e.issue;
  },
  review: (run, e) => run.reviews.push({ ...e, issue: run.current ?? run.issue?.id }),
  commit: (run, e) => run.commits.push({ ...e, issue: e.issue ?? run.current ?? run.issue?.id }),
  items: (run, e) => {
    if (e.report) {
      run.reports.set(e.issue, { path: e.report, numbers: e.numbers });
      for (const [key, item] of run.items) if (item.issue === e.issue && item.n !== undefined && !e.numbers.includes(item.n)) run.items.delete(key);
    }
    for (const given of e.items) {
      const key = `${e.issue}/${given.n ?? given.key}`;
      const old = e.report ? undefined : run.items.get(key);
      run.items.set(key, { ...mergeItem(old, given), issue: e.issue, at: given.group || !old ? e.at : old.at });
    }
  },
  ask: (run, e) => {
    run.waiting ??= e.at;
  },
  answer: (run, e) => {
    for (const { key, chosen, text } of e.answers) {
      const item = run.items.get(key);
      const options = optionsOf(item);
      const all = text === undefined ? options : [...options, [text, '직접 적은 답']];
      run.items.set(key, { ...item, group: 'person', options: all, chosen: chosen ?? all.length, at: e.at });
    }
  },
  page: (run, e) => {
    run.pages.push(e.at);
    if (e.done) run.done = e.done;
    for (const [id, text] of Object.entries(e.results ?? {})) run.results.set(id, text);
    if (e.closed) run.closed = e.closed;
  },
};

const WORK = new Set(['answer', 'plan', 'step', 'commit', 'items']);

function replay(events) {
  const run = {
    issues: new Map(), items: new Map(), reports: new Map(), results: new Map(),
    steps: [], reviews: [], commits: [], waits: [], pages: [], agreed: [], closed: [],
  };
  for (const e of events) {
    if (run.waiting !== undefined && WORK.has(e.kind)) {
      run.waits.push([run.waiting, e.at]);
      run.waiting = undefined;
    }
    APPLY[e.kind]?.(run, e);
    run.last = e.at;
  }
  return run;
}

function readEvents(path, deps) {
  return deps.readFile(path).split('\n').flatMap((line, i) => {
    if (line.trim() === '') return [];
    try {
      return [JSON.parse(line)];
    } catch {
      return fail(`line ${i + 1} of the run's record ${path} is not JSON, so the page cannot be made from it`);
    }
  });
}

const list = (values) => values.join(', ');

export function readReport(path, text) {
  const count = findingsCount(text);
  const how = 'check-it writes it with a line "Findings: <n>" and each finding on a line that starts with its number and a full stop, 1 to n, no other line starting so';
  if (count === null) fail(`${path} has no "Findings: <n>" line, so its findings cannot be counted: ${how}`);
  const prose = text.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))/gm, '');
  const numbers = [...prose.matchAll(/^(?:\*\*)?(\d+)\.(?:\*\*)?(?=\s)/gm)].map((m) => Number(m[1]));
  const twice = [...new Set(numbers.filter((n, i) => numbers.indexOf(n) !== i))];
  const missing = Array.from({ length: count }, (_, i) => i + 1).filter((n) => !numbers.includes(n));
  const over = numbers.filter((n) => n < 1 || n > count);
  if (twice.length || missing.length || over.length) {
    fail(`${path} says Findings: ${count}, and ${[
      missing.length && `no line starts with ${list(missing)}`,
      twice.length && `${list(twice)} starts more than one line`,
      over.length && `${list(over)} is past the count`,
    ].filter(Boolean).join('; ')}: ${how}`);
  }
  return numbers.sort((a, b) => a - b);
}

const refOf = (review, nth, number) => `${review} ${nth === 1 ? '' : `${nth}.`}${number}`;

function reviewRuns(run, issue) {
  const runs = new Map();
  for (const r of run.reviews) if (r.issue === issue && r.review !== 'proving' && !r.isOfOptions) runs.set(r.review, [...(runs.get(r.review) ?? []), r.findings]);
  return runs;
}

function checkReport(run, issue, { path, numbers }) {
  const items = [...run.items.values()].filter((i) => i.issue === issue && i.n !== undefined);
  const missing = numbers.filter((n) => !items.some((i) => i.n === n));
  if (missing.length) fail(`finding ${list(missing)} of ${path} is not among the items of ${issue}: give each finding of the report once`);
  const extra = items.filter((i) => !numbers.includes(i.n)).map((i) => i.n);
  if (extra.length) fail(`item ${list(extra)} of ${issue} is no finding of ${path}, which has ${numbers.length}`);
  const unsourced = items.filter((i) => !i.from?.length).map((i) => i.n);
  if (unsourced.length) fail(`finding ${list(unsourced)} of ${issue} does not say which review it came from, as "from": ["reviewer 2", "lens 1"]`);
  const cited = new Set(items.flatMap((i) => i.from));
  for (const [review, counts] of reviewRuns(run, issue)) {
    const latest = Array.from({ length: counts.at(-1) ?? 0 }, (_, i) => refOf(review, counts.length, i + 1));
    const left = latest.filter((ref) => !cited.has(ref));
    if (left.length) fail(`${list(left)} is named by no finding of ${path}: that ${review} report holds ${latest.length}, and each goes in the findings report, several for one defect under one number`);
    const past = [...cited].filter((ref) => {
      const [, name, first, second] = REVIEW_REF.exec(ref) ?? [];
      if (name !== review || first === undefined) return false;
      const [nth, number] = second === undefined ? [1, first] : [first, second];
      return Number(nth) > counts.length || Number(number) > (counts[nth - 1] ?? Infinity);
    });
    if (past.length) fail(`${list(past)} is named by a finding of ${issue}, and that ${review} report never held so many`);
  }
}

function recordItems(run, issue, given, { report, group }, deps) {
  if (!Array.isArray(given)) given = [given];
  const names = new Map();
  const items = given.map((raw, i) => {
    onlyKeys(raw, ITEM_KEYS, `item ${i + 1} of the file`);
    const name = nameOf(raw, `item ${i + 1} of the file`);
    const where = `${issue}/${name}`;
    if (names.has(name)) fail(`${where} is given twice, as items ${names.get(name)} and ${i + 1} of the file: it goes on the page once`);
    names.set(name, i + 1);
    const old = report ? undefined : run.items.get(where);
    const item = { ...raw, ...(!raw.group && !old && group && { group }) };
    if (old?.group === 'person' && item.group && item.group !== 'person') fail(`${where} was decided by the person, so it stays in that group: give only what came of it, as "commit" or "filed"`);
    if (item.n !== undefined && !report && !run.reports.get(issue)?.numbers.includes(item.n)) fail(`${where} is no finding of a report recorded for ${issue}: give the report with --report`);
    const { issue: _, at: __, ...before } = old ?? {};
    checkItem(mergeItem(before, item), where);
    return item;
  });
  const event = { kind: 'items', issue, items };
  if (report) {
    event.report = resolve(deps.cwd, report);
    event.numbers = readReport(event.report, readText(event.report, deps));
    const after = { ...run, items: new Map(run.items) };
    after.reports = new Map(run.reports);
    APPLY.items(after, { ...event, at: 0 });
    checkReport(after, issue, after.reports.get(issue));
  }
  return event;
}

function checkTree(run) {
  const parentOf = (id) => {
    const { from } = run.issues.get(id);
    return from && (run.items.get(from)?.issue ?? fail(`${id} came from ${from}, which is no longer among the items`));
  };
  for (const id of run.issues.keys()) {
    const path = [id];
    for (let up = parentOf(id); up; up = parentOf(up)) {
      if (path.includes(up)) fail(`${list([...path, up])} each came from the next, so the tree has no start`);
      path.push(up);
    }
  }
}

function checkPlan(run, plan, path) {
  onlyKeys(plan, ['issue', 'children', 'agreed'], path);
  const named = (issue, where, keys) => {
    onlyKeys(issue, keys, where);
    if (!isText(issue.id) || !isText(issue.title)) fail(`${where} needs an id and a title`);
  };
  if (plan.issue) named(plan.issue, `the issue in ${path}`, ['id', 'title']);
  else if (!run.issue) fail(`${path} does not name the run's issue, as "issue": {"id": "#12", "title": "..."}`);
  if (plan.agreed !== undefined && !isPairs(plan.agreed, 1)) fail(`${path} needs its agreed as [["what", "what was agreed"], ...]`);
  if (plan.children !== undefined && !Array.isArray(plan.children)) fail(`${path} needs its children as a list`);
  for (const [i, child] of (plan.children ?? []).entries()) named(child, `child ${i + 1} in ${path}`, ['id', 'title', 'from']);
  const next = { ...run, issues: new Map(run.issues) };
  APPLY.plan(next, plan);
  const children = plan.children?.map((child) => {
    if (child.from === undefined) return child;
    const from = isText(child.from) && keyOf(next, child.from);
    if (!run.items.has(from)) fail(`${child.id} is said to come from ${child.from}, and no such item is recorded`);
    return { ...child, from };
  });
  const checked = { ...plan, ...(children && { children }) };
  APPLY.plan(next, checked);
  checkTree(next);
  return checked;
}

const merged = (spans) => {
  const out = [];
  for (const [a, b] of spans.filter(([x, y]) => y > x).sort((x, y) => x[0] - y[0])) {
    if (out.length && a <= out.at(-1)[1]) out.at(-1)[1] = Math.max(out.at(-1)[1], b);
    else out.push([a, b]);
  }
  return out;
};

const without = (spans, taken) => taken.reduce((left, [a, b]) => left.flatMap(([x, y]) => [[x, Math.min(y, a)], [Math.max(x, b), y]].filter(([p, q]) => q > p)), spans);

function clock(run, now) {
  const waits = run.waiting === undefined ? run.waits : [...run.waits, [run.waiting, now]];
  const idle = without(merged(waits), merged(run.reviews.map((r) => [r.start, r.at])));
  return (t) => {
    const waited = idle.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, t) - a), 0);
    return Math.round((t - run.began - waited) / 600) / 100;
  };
}

function stepSpans(run, now) {
  return run.steps.flatMap((step, i) => {
    if (step.step === 'end') return [];
    const next = run.steps[i + 1];
    const bound = next?.at ?? run.pages.find((at) => at >= step.at) ?? now;
    const isLast = next?.issue !== step.issue;
    const commit = isLast && run.commits.findLast((c) => c.at > step.at && c.at <= bound);
    return [{ issue: step.issue, name: step.label ?? STEP_LABELS[step.step], kind: step.step, from: step.at, to: commit ? commit.at : bound }];
  });
}

const once = (read) => {
  const known = new Map();
  return (key) => {
    if (!known.has(key)) known.set(key, read(key));
    return known.get(key);
  };
};

function gitReader(run, deps) {
  return {
    repoOf: once((dir) => (deps.git(dir, ['rev-parse', '--git-dir']) === undefined ? run.repo : dir)),
    logOf: once((repo) => (deps.git(repo, ['log', '-n', '5000', '--format=%H%x09%at%x09%ae%x09%s', 'HEAD']) ?? '').split('\n').map((l) => l.split('\t'))),
    git: deps.git,
  };
}

function describeCommit(commit, reader) {
  const repo = reader.repoOf(commit.repo);
  const git = (...args) => reader.git(repo, args);
  const facts = git('show', '-s', '--format=%at%x09%ae%x09%s', commit.hash)?.trim();
  if (!facts) return { ...commit, now: commit.hash, text: '', pushed: false };
  const [time, mail, subject] = facts.split('\t');
  let hash = commit.hash;
  if (git('merge-base', '--is-ancestor', hash, 'HEAD') === undefined) {
    const same = reader.logOf(repo).filter(([, t, m]) => t === time && m === mail);
    hash = (same.find(([, , , s]) => s === subject) ?? same[0])?.[0] ?? hash;
  }
  const changed = (git('show', '--numstat', '--format=', hash) ?? '').split('\n').filter(Boolean).map((l) => l.split('\t'));
  const sum = (at) => changed.reduce((n, row) => n + (Number(row[at]) || 0), 0);
  return {
    ...commit, now: hash, text: `${changed.length}개 파일, +${sum(0)} −${sum(1)}`,
    pushed: Boolean(git('for-each-ref', '--contains', hash, '--format=%(refname)', 'refs/remotes')?.trim()),
  };
}

const SHORT = 7;

export function pageData(run, now, deps) {
  if (!run.issue) fail('the run\'s issue is not recorded: run plan with what was agreed at the confirm stop');
  if (!run.agreed.length) fail('what was agreed is not recorded: run plan with "agreed"');
  if (!run.done) fail('what was done is not given: "done", one sentence, in the file page takes');
  const time = clock(run, now);
  const seen = new Set();
  const reader = gitReader(run, deps);
  const commits = run.commits.map((c) => describeCommit(c, reader)).filter((c) => !seen.has(c.now) && seen.add(c.now));
  const commitOf = (key, item) => {
    if (item.commit) {
      return commits.find((c) => c.now.startsWith(item.commit)) ?? commits.find((c) => c.hash.startsWith(item.commit))
        ?? fail(`${key} names the commit ${item.commit}, which the run did not record: run commit ${item.commit}, or correct the item`);
    }
    return !item.filed && (item.group === 'fixed' || item.group === 'session') ? commits.find((c) => c.issue === item.issue && c.at >= item.at) : undefined;
  };
  const spans = [
    ...stepSpans(run, now),
    ...run.reviews.map((r) => ({ issue: r.issue, name: REVIEW_LABELS[r.review] ?? r.review, kind: 'check', isReview: true, from: r.start, to: r.at })),
  ].sort((a, b) => a.from - b.from);
  checkTree(run);
  const all = [...run.issues.values()].map((issue) => ({
    id: issue.id,
    title: issue.title,
    result: run.results.get(issue.id) ?? '',
    from: issue.from ?? null,
    isRun: false,
    steps: spans.filter((s) => s.issue === issue.id).map(({ name, kind, isReview, from, to }) => ({ name, kind, isReview: isReview === true, a: time(from), b: time(to) })),
    commits: commits.filter((c) => c.issue === issue.id).map((c) => ({ hash: c.now.slice(0, SHORT), text: c.text, at: time(c.at) })),
    items: [...run.items].filter(([, item]) => item.issue === issue.id).map(([key, item]) => {
      const options = optionsOf(item);
      return {
        key,
        group: item.group,
        title: item.title,
        short: item.short ?? item.title,
        from: (item.from ?? []).map((ref) => REVIEW_LABELS[REVIEW_REF.exec(ref)?.[1]] ?? ref).filter((name, i, names) => names.indexOf(name) === i),
        evidence: item.evidence,
        options,
        chosen: item.group === 'open' || options.length === 0 ? null : (item.chosen ?? 1) - 1,
        commit: commitOf(key, item)?.now.slice(0, SHORT) ?? null,
        filed: item.filed ?? null,
      };
    }),
  }));
  const works = all.length === 1 ? all : all.filter((w) => w.id !== run.issue.id || w.steps.length || w.items.length || w.commits.length)
    .map((w) => ({ ...w, isRun: w.id === run.issue.id && !w.steps.length }));
  return {
    id: run.issue.id,
    title: run.issue.title,
    done: run.done,
    minutes: time(now),
    commits: commits.length,
    pushed: commits.filter((c) => c.pushed).length,
    closed: run.closed,
    agreed: run.agreed,
    issues: works,
  };
}

const DATA_MARK = '__RUN_DATA__';
const TITLE_MARK = '__RUN_TITLE__';

export function fillPage(template, data) {
  const json = JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
  const title = `${data.id} ${data.title}`.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  for (const mark of [DATA_MARK, TITLE_MARK]) if (template.split(mark).length !== 2) fail(`the page's template does not hold ${mark} once`);
  return template.replace(TITLE_MARK, () => title).replace(DATA_MARK, () => json);
}

function checkReports(run, runFolder, deps) {
  for (const issue of run.issues.keys()) {
    const gave = [...reviewRuns(run, issue)].filter(([, counts]) => counts.at(-1) !== 0).map(([review, counts]) => `${review} ${counts.at(-1) ?? 'with no count'}`);
    if (gave.length && !run.reports.has(issue)) fail(`the reviews of ${issue} gave findings (${list(gave)}) and no findings report is recorded for it: run items --issue ${issue} --report <the findings report>`);
  }
  for (const [issue, report] of run.reports) {
    const numbers = deps.isFile(report.path) ? readReport(report.path, deps.readFile(report.path)) : report.numbers;
    checkReport(run, issue, { path: report.path, numbers });
  }
  const base = runBase(runFolder);
  const found = [
    ...deps.listDir(dirname(base)).filter((n) => n.startsWith(`${basename(base)}.`) && n.endsWith(reportFile('', 'findings'))).map((n) => join(dirname(base), n)),
    ...[reportFile(join(runFolder, 'check-it'), 'findings')].filter(deps.isFile),
  ];
  const known = new Set([...run.reports.values()].map((r) => deps.realPath(r.path)));
  const left = found.filter((p) => !known.has(deps.realPath(p)));
  if (left.length) fail(`the findings of ${list(left)} are not recorded, so the page would lack them: run items --issue <issue> --report <that file>`);
}

const NO_RECORD = 'no record: this run began without one, so ';

export function run(argv, deps) {
  const { command, opts, args } = parse(argv);
  const runFolder = resolve(deps.cwd, opts['run-folder']);
  const record = recordPath(runFolder);
  if (!record) fail(`${runFolder} is no run folder: one is named <run sheet>.made, and the record goes beside it`);
  const write = (event) => deps.appendFile(record, recordLine(deps.now(), event));
  if (command === 'begin') {
    takes(args, 0, 0, 'begin no argument');
    if (deps.isFile(record)) {
      write({ kind: 'resume' });
      return `record: ${record}, continued\n`;
    }
    if (opts.from) {
      const earlier = recordPath(resolve(deps.cwd, opts.from));
      if (!earlier || !deps.isFile(earlier)) return `${NO_RECORD.replace('this run', 'the earlier attempt')}this one keeps none either and ends with its text report\n`;
      deps.appendFile(record, deps.readFile(earlier));
      write({ kind: 'resume' });
      return `record: ${record}, continued from ${earlier}\n`;
    }
    if (deps.isFile(join(runFolder, RECORD))) return `${NO_RECORD}it keeps none half way and ends with its text report\n`;
    write({ kind: 'begin', repo: deps.cwd });
    return `record: ${record}\n`;
  }
  if (!deps.isFile(record)) return `${NO_RECORD}${command === 'page' ? 'it has no page and ends with its text report' : 'nothing was recorded'}\n`;
  const state = replay(readEvents(record, deps));
  switch (command) {
    case 'plan': {
      takes(args, 1, 1, 'plan one JSON file');
      write({ kind: 'plan', ...checkPlan(state, readJson(args[0], deps), args[0]) });
      return 'recorded\n';
    }
    case 'step': {
      takes(args, 1, 1, `step one of ${list([...Object.keys(STEP_LABELS), 'end'])}`);
      if (args[0] === 'end') write({ kind: 'step', step: 'end' });
      else {
        if (!STEP_LABELS[args[0]]) fail(`there is no step ${args[0]}: one of ${list([...Object.keys(STEP_LABELS), 'end'])}`);
        if (!opts.issue) fail('step needs --issue <issue>, the one the step works on');
        write({ kind: 'step', step: args[0], issue: issueOf(state, opts.issue), ...(opts.label && { label: opts.label }) });
      }
      return 'recorded\n';
    }
    case 'items': {
      takes(args, 1, 1, 'items one JSON file');
      if (!opts.issue) fail('items needs --issue <issue>, the one they belong to');
      const event = recordItems(state, issueOf(state, opts.issue), readJson(args[0], deps), { report: opts.report }, deps);
      write(event);
      return `recorded: ${event.items.length}\n`;
    }
    case 'ask': {
      takes(args, 0, 1, 'ask no argument, or one JSON file of the questions');
      if (args.length) write(recordItems(state, issueOf(state, opts.issue), readJson(args[0], deps), { group: 'open' }, deps));
      write({ kind: 'ask' });
      return 'recorded: waiting for the person from now\n';
    }
    case 'answer': {
      const answers = args.map((pair) => {
        const cut = pair.indexOf('=');
        const value = pair.slice(cut + 1).trim();
        if (cut < 1 || value === '') fail(`${pair} is not <key>=<option number or text>`);
        const key = keyOf(state, pair.slice(0, cut), opts.issue);
        const item = state.items.get(key) ?? fail(`${key} is no item of this run`);
        if (!/^\d+$/.test(value)) return { key, text: value };
        const count = optionsOf(item).length;
        if (Number(value) < 1 || Number(value) > count) fail(`${key} has ${count} options, and ${value} is none of them`);
        return { key, chosen: Number(value) };
      });
      write({ kind: 'answer', answers });
      return 'recorded\n';
    }
    case 'commit': {
      takes(args, 1, 1, 'commit one hash');
      const hash = /^[0-9a-f]{4,64}$/.test(args[0]) && deps.git(deps.cwd, ['rev-parse', '--verify', '--quiet', `${args[0]}^{commit}`])?.trim();
      if (!hash) fail(`${args[0]} is no commit of the repository ${deps.cwd}`);
      write({ kind: 'commit', hash, repo: deps.cwd, ...(opts.issue && { issue: issueOf(state, opts.issue) }) });
      return 'recorded\n';
    }
    default: {
      takes(args, 0, 1, 'page at most one JSON file');
      const given = args.length ? readJson(args[0], deps) : {};
      onlyKeys(given, ['done', 'results', 'closed'], args[0]);
      if (given.done !== undefined && !isText(given.done)) fail(`${args[0]} has an empty "done"`);
      if (given.closed !== undefined && !(Array.isArray(given.closed) && given.closed.every(isText))) fail(`${args[0]} needs its closed as a list of issues`);
      const results = Object.fromEntries(Object.entries(given.results ?? {}).map(([id, text]) => [issueOf(state, id), isText(text) ? text : fail(`${args[0]} has an empty result for ${id}`)]));
      const at = deps.now();
      const event = { kind: 'page', ...given, ...(given.results && { results }) };
      APPLY.page(state, { ...event, at });
      checkReports(state, runFolder, deps);
      const html = fillPage(deps.readFile(deps.template), pageData(state, at, deps));
      const path = join(dirname(record), 'pages', `${basename(runBase(runFolder))}.html`);
      deps.savePage(path, html);
      write(event);
      return `page: ${path}\n`;
    }
  }
}

const here = dirname(fileURLToPath(import.meta.url));

export const realDeps = {
  cwd: process.cwd(),
  now: () => Date.now(),
  template: join(here, 'run-page.html'),
  readFile: (path) => readFileSync(path, 'utf8'),
  appendFile: (path, text) => appendFileSync(path, text, { mode: 0o600 }),
  isFile: (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false,
  listDir: (path) => readdirSync(path),
  realPath: (path) => {
    try {
      return realpathSync.native(path);
    } catch {
      return path;
    }
  },
  savePage: (path, html) => {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const next = `${path}.${process.pid}.tmp`;
    writeFileSync(next, html, { mode: 0o600 });
    chmodSync(next, 0o600);
    renameSync(next, path);
  },
  git: (dir, args) => {
    const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024 });
    return r.status === 0 ? r.stdout : undefined;
  },
};

function main() {
  try {
    process.stdout.write(run(process.argv.slice(2), realDeps));
  } catch (err) {
    if (!(err instanceof Stop)) throw err;
    process.stderr.write(`run-page: ${err.message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) main();
