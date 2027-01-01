import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { recordLine } from '../../check-it/scripts/run-record.mjs';
import { realDeps, run } from './run-page.mjs';

const START = Date.UTC(2031, 4, 6, 9, 0);

export const scratchFolder = () => realpathSync(mkdtempSync(join(tmpdir(), 'run-page-')));

export const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', ...args], { cwd, encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};

export function startRun(scratch, name = 'shop-20310506-0900-0a1b2c3d') {
  const state = join(scratch, name);
  const repo = join(state, 'repo');
  const sheets = join(state, 'sheets');
  const runFolder = join(sheets, `${name}.made`);
  mkdirSync(repo, { recursive: true });
  mkdirSync(runFolder, { recursive: true });
  git(repo, 'init', '-q');
  writeFileSync(join(repo, 'orders.txt'), 'one\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'base');
  const record = join(sheets, `${name}.record.jsonl`);
  let minute = 0;
  let files = 0;
  const now = () => START + minute * 60_000;
  const deps = { ...realDeps, cwd: repo, now };
  const r = {
    repo, sheets, runFolder, record, deps, name,
    page: join(sheets, 'pages', `${name}.html`),
    at: (m) => {
      minute = m;
      return r;
    },
    go: (command, ...args) => run([command, '--run-folder', runFolder, ...args], deps),
    json: (value) => {
      files += 1;
      const path = join(runFolder, `given-${files}.json`);
      writeFileSync(path, JSON.stringify(value));
      return path;
    },
    report: (issue, count, lines = Array.from({ length: count }, (_, i) => `${i + 1}. a finding`)) => {
      const path = join(sheets, `${name}.${issue}.findings.md`);
      writeFileSync(path, `# Findings\n\nFindings: ${count}\n\n${lines.join('\n')}\n`);
      return path;
    },
    note: (event) => realDeps.appendFile(record, recordLine(now(), event)),
    review: (review, from, to, findings) => {
      minute = to;
      r.note({ kind: 'review', review, start: START + from * 60_000, findings });
    },
    commit: (text) => {
      writeFileSync(join(repo, 'orders.txt'), `${text}\n`);
      git(repo, 'commit', '-q', '-am', text);
      const hash = git(repo, 'rev-parse', 'HEAD');
      r.note({ kind: 'commit', hash, repo });
      return hash;
    },
    data: () => JSON.parse(/<script type="application\/json" id="data">(.*?)<\/script>/s.exec(readFileSync(r.page, 'utf8'))[1]),
  };
  return r;
}

export const removeFolder = (path) => rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

const finding = (n, group, title, from, more = {}) => ({ n, group, title, from, evidence: [['확인', `${title}: 테스트로 확인했습니다`]], ...more });

export function clusterRun(scratch, { evil = '' } = {}) {
  const r = startRun(scratch, 'shop-20310506-0900-00c1a57e');
  r.go('begin');
  r.at(2).go('ask');
  r.at(12).go('plan', r.json({
    issue: { id: '#10', title: '주문 <내보내기> & 보내기' },
    children: [{ id: '#11', title: 'CSV로 내보내기' }, { id: '#12', title: '메일로 보내기' }],
    agreed: [['범위', '#11, #12'], ['끝나면', 'push하고 이슈 닫기']],
  }));
  r.go('step', 'write', '--issue', '#11');
  r.at(40).go('step', 'check', '--issue', '#11');
  r.review('reviewer', 42, 50, 3);
  r.review('lens', 42, 54, 2);
  r.review('proving', 54, 58, null);
  r.go('items', '--issue', '#11', '--report', r.report(11, 4), r.json([
    finding(1, 'fixed', '빈 주문에서 멈춤', ['reviewer 1', 'lens 1']),
    finding(2, 'session', '취소한 주문도 내보낼까?', ['reviewer 2'], { short: '취소한 주문', options: [['빼고 내보내기', '따로 고치는 서브이슈가 됩니다'], ['함께 내보내기', '합계가 달라집니다']] }),
    finding(3, 'open', '쉼표가 든 이름을 어떻게 할까요?', ['reviewer 3'], { options: [['따옴표로 감싸기', '표준대로입니다'], ['쉼표 빼기', '이름이 달라집니다']] }),
    finding(4, 'dropped', '줄바꿈이 두 가지', ['lens 2']),
  ]));
  r.go('step', 'fix', '--issue', '#11');
  r.at(64).commit('export orders');
  r.go('plan', r.json({ children: [{ id: '#15', title: '취소한 주문 빼기', from: '#11/2' }] }));
  r.at(65).go('step', 'write', '--issue', '#15');
  r.at(70).go('items', '--issue', '#15', r.json({ key: 'refunds', group: 'session', title: '환불한 주문은?', evidence: [['코드', `환불은 따로 표시됩니다${evil}`]], options: [['남기기', '합계가 맞습니다'], ['빼기', '합계가 달라집니다']] }));
  r.at(75).commit('leave out cancelled orders');
  r.at(76).go('step', 'write', '--issue', '#12');
  r.at(80).go('ask', '--issue', '#12', r.json({ key: 'sender', title: '보내는 주소를 무엇으로 할까요?', evidence: [['이유', '주소가 둘입니다']], options: [['가게 주소', '답장이 가게로 옵니다'], ['알림 주소', '답장을 받지 않습니다']] }));
  r.at(100).go('answer', '--issue', '#12', 'sender=1');
  const sent = r.at(110).commit('mail the export');
  r.go('items', '--issue', '#12', r.json({ key: 'sender', commit: sent }));
  return r;
}

export const closing = { done: '주문을 CSV로 내보내고 메일로 보냅니다', results: { '#11': '내보내기를 확인했습니다' } };
