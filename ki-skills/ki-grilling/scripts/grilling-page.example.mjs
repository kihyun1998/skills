import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), 'grilling-page.mjs');

export const scratchFolder = () => realpathSync(mkdtempSync(join(tmpdir(), 'grilling-page-')));
export const removeFolder = (path) => rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

export function session(home) {
  mkdirSync(home, { recursive: true });
  let files = 0;
  const s = {
    home,
    pages: join(home, '.local', 'state', 'thegraph', 'pages'),
    run: (...args) => spawnSync(process.execPath, [script, ...args], { cwd: home, encoding: 'utf8', windowsHide: true, env: { ...process.env, HOME: home, USERPROFILE: home } }),
    json: (value) => {
      files += 1;
      const path = join(home, `given-${files}.json`);
      writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value));
      return path;
    },
    page: (...args) => {
      const r = s.run(...args);
      const path = /^page: (.+)\n$/.exec(r.stdout)?.[1];
      if (r.status !== 0 || !path) throw new Error(`exit ${r.status}: ${r.stdout}${r.stderr}`);
      return path;
    },
  };
  return s;
}

export const dataOf = (page) => JSON.parse(/<script type="application\/json" id="data">(.*?)<\/script>/s.exec(readFileSync(page, 'utf8'))[1]);

export const question = (data, key) => data.questions.find((q) => q.key === key);
export const change = (data, key, more) => {
  Object.assign(question(data, key), more);
  return data;
};

const store = { key: 'store', title: '주문은 어디에 쌓이나요?', answer: '가게 데이터베이스 하나' };
const way = {
  key: 'way', title: '주문을 어떻게 내보낼까요?', short: '내보내는 방법', why: '가게마다 쓰는 프로그램이 다릅니다.', options: [
    { label: '파일로 받기', then: ['주문 화면에 받기 버튼이 생깁니다'], opens: ['columns', 'size'] },
    { label: '메일로 보내기', then: ['날마다 아침에 보냅니다'], opens: ['sender'] },
    { label: '다른 프로그램에 바로 넣기', then: ['프로그램마다 연결을 따로 만듭니다'], opens: ['login', 'size'] },
  ],
};
const who = {
  key: 'who', title: '누가 내보낼 수 있을까요?', short: '내보내는 사람', why: '주문에는 손님의 연락처가 들어 있습니다.', options: [
    { label: '가게 주인만', then: ['다른 직원에게는 버튼이 보이지 않습니다'] },
    { label: '모든 직원', then: ['버튼이 모두에게 보입니다'], opens: ['trace', 'size'] },
  ],
};
const name = { key: 'name', title: '버튼 이름은 무엇으로 할까요?' };
const later = [
  { key: 'columns', title: '어떤 칸을 넣을까요?', short: '넣을 칸' },
  { key: 'size', title: '주문이 많으면 나눌까요?', short: '나누기' },
  { key: 'sender', title: '어느 주소로 보낼까요?' },
  { key: 'login', title: '로그인 정보는 어디에 둘까요?' },
  { key: 'trace', title: '누가 내보냈는지 남길까요?' },
];

export const asking = (more = {}) => structuredClone({ topic: '주문 내보내기', title: '주문을 어떻게 내보낼지 정합니다', round: ['way', 'who', 'name'], questions: [store, way, who, name, ...later], ...more });

export const finished = (more = {}) => structuredClone({
  topic: '주문 내보내기', title: '주문을 어떻게 내보낼지 정했습니다', questions: [
    store,
    { ...way, answer: 1 },
    { ...who, answer: 2 },
    { ...name, answer: '주문 받기' },
    {
      ...later[0], why: '칸이 많으면 읽기 어렵습니다.', answer: '이름과 금액만, 나머지는 나중에', options: [
        { label: '모든 칸', then: ['연락처도 들어갑니다'], opens: ['mask'] },
        { label: '고른 칸만', then: ['받을 때마다 고릅니다'] },
      ],
    },
    { ...later[1], answer: '한 파일에 모두' },
    ...later.slice(2, 4),
    { ...later[4], answer: '남긴다' },
    { key: 'mask', title: '연락처를 가릴까요?' },
  ], ...more,
});
