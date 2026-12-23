import { CheckItError, REVIEWS, REVIEW_PASSED, readRun } from './assemble.mjs';
import { CALLERS, ROWS, RUNNERS, route } from './runners.mjs';

const fail = (message) => {
  throw new CheckItError(message);
};

const FINDINGS_LINE = /^Findings:\s*(\d+)\s*$/m;
const RUNNER_FAILED = new Set([3, 4]);
const reviewed = () => Object.keys(REVIEWS).filter((r) => REVIEWS[r].proved);

const describe = (r) => `${r.runner} ${r.model}${r.effort ? ` ${r.effort}` : ''}`;

export function rowsText(caller) {
  const own = CALLERS[caller].own;
  return Object.entries(ROWS[caller]).map(([review, r]) =>
    `${review}: ${describe(r)}${r.fallback ? `; falls back to ${describe({ runner: own, ...r.fallback })}` : ''}\n`).join('');
}

function parseRow(text, reviews) {
  const m = /^([a-z-]+)=([a-z]+):([^:]+)(?::([^:]+))?$/.exec(text);
  if (!m) fail(`--row takes <review>=<runner>:<model>[:<effort>], given ${text}`);
  const [, review, runner, model, effort] = m;
  if (!reviews.includes(review) && review !== 'proving') fail(`--row names ${review}, which this review does not run`);
  if (!RUNNERS[runner]) fail(`--row names no runner ${runner}; one of ${Object.keys(RUNNERS).join(', ')}`);
  return [review, { runner, model, ...(effort && { effort }) }];
}

function ownRow(caller, review) {
  const own = CALLERS[caller].own;
  const r = ROWS[caller][review];
  return r.runner === own ? r : { runner: own, ...r.fallback };
}

function argvFor(review, r, opts, findings = []) {
  const argv = ['run', review, '--caller', opts.caller, '--runner', r.runner, '--model', r.model];
  if (r.effort) argv.push('--effort', r.effort);
  if (opts.unverified) argv.push('--unverified');
  for (const key of REVIEW_PASSED) if (opts[key] !== undefined) argv.push(`--${key}`, opts[key]);
  for (const f of findings) argv.push('--findings', f);
  return argv;
}

const said = (result) => (result.stderr ?? '').trim().replace(/^check-it: /, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(' ') || `exit ${result.status}, and it said nothing`;

function holdsFinding(path, deps) {
  if (!deps.isFile(path)) return true;
  const m = FINDINGS_LINE.exec(deps.readFile(path));
  return m === null || Number(m[1]) > 0;
}

export async function reviewAll(names, opts, deps) {
  if (!opts.caller || !CALLERS[opts.caller]) fail(`review needs --caller <product>, the product running check-it, one of ${Object.keys(CALLERS).join(', ')}`);
  if (names.length === 0) fail('review needs at least one review to run: reviewer, and refactoring and lens where the change carries risk');
  for (const [i, name] of names.entries()) {
    if (name === 'proving') fail('proving is not named to review: it runs after the reviews, where a report holds a finding');
    if (!reviewed().includes(name)) fail(`no review named ${name}; one of ${reviewed().join(', ')}`);
    if (names.indexOf(name) !== i) fail(`${name} is named twice, so it would run twice into one report`);
  }
  const overrides = new Map((opts.row ?? []).map((text) => parseRow(text, names)));
  const own = CALLERS[opts.caller].own;
  const lines = [];
  const ran = new Map();
  const partials = new Map();

  const runOne = async (review, row, findings) => {
    const [result] = await deps.runChildren([argvFor(review, row, opts, findings)]);
    return result.status === 0 ? { ...readRun(result.stdout), status: 0 } : { failed: said(result), status: result.status, partial: readRun(result.stdout).partial };
  };
  const chain = async (review, findings) => {
    const out = [];
    let row = overrides.get(review) ?? ROWS[opts.caller][review];
    const { refused } = route(review, opts.caller, row.runner, { unverified: opts.unverified === true });
    if (refused && row.runner !== own) {
      out.push(`fell back: ${review} from ${row.runner}: ${refused}`);
      row = ownRow(opts.caller, review);
    }
    let r = await runOne(review, row, findings);
    const partial = [r.partial];
    if (!r.report && RUNNER_FAILED.has(r.status) && row.runner !== own) {
      out.push(`fell back: ${review} from ${row.runner}: ${r.failed}`);
      row = ownRow(opts.caller, review);
      r = await runOne(review, row, findings);
      partial.push(r.partial);
    }
    if (r.report) {
      out.push(`report: ${review} ${r.report}`, ...r.cost);
      ran.set(review, { report: r.report });
    } else {
      const held = partial.filter((path) => path && holdsFinding(path, deps));
      out.push(`not run: ${review}: ${r.failed ?? `it printed no report path`}`, ...held.map((path) => `partial: ${review} ${path}`));
      partials.set(review, held);
    }
    return out;
  };

  for (const out of await Promise.all(names.map((review) => chain(review)))) lines.push(...out);

  const reports = [...ran.values()].map((r) => r.report);
  const withFindings = [...reports.filter((report) => holdsFinding(report, deps)), ...names.flatMap((name) => partials.get(name) ?? [])];
  if (opts['without-proving']) lines.push('proving: not run, removed by the person');
  else if (reports.length && withFindings.length === 0) {
    lines.push(`proving: not needed, no finding to reproduce in ${reports.join(', ')}`);
  } else if (withFindings.length) lines.push(...await chain('proving', withFindings));
  return `${lines.join('\n')}\n`;
}
