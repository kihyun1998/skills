import { execFile, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), 'grilling-page.mjs');

export const scratchFolder = () => realpathSync(mkdtempSync(join(tmpdir(), 'grilling-page-')));
export const removeFolder = (path) => rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

export function session(home, env = {}) {
  for (const folder of ['Local', 'Roaming']) mkdirSync(join(home, 'AppData', folder), { recursive: true });
  let files = 0;
  const how = { cwd: home, encoding: 'utf8', windowsHide: true, env: { ...process.env, HOME: home, USERPROFILE: home, ...env } };
  const s = {
    home,
    pages: join(home, '.local', 'state', 'thegraph', 'pages'),
    run: (...args) => spawnSync(process.execPath, [script, ...args], how),
    later: (...args) => new Promise((done) => execFile(process.execPath, [script, ...args], how, (err, stdout, stderr) => done({ status: err?.code ?? 0, stdout, stderr }))),
    start: (...args) => execFile(process.execPath, [script, ...args], how),
    json: (value) => {
      files += 1;
      const path = join(home, `given-${files}.json`);
      writeFileSync(path, typeof value === 'string' ? value : JSON.stringify(value));
      return path;
    },
    mockup: (text = ordersMockup()) => writeFileSync(join(home, 'orders.html'), text),
    page: (...args) => {
      const r = s.run(...args);
      const path = /^page: (.+)\n/.exec(r.stdout)?.[1];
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

const ORDERS = [['1042', '원두 1kg', '28,000원', '배송 중'], ['1041', '드리퍼 세트', '42,000원', '준비 중'], ['1040', '머그잔 2개', '24,000원', '완료'], ['1039', '종이 필터', '6,500원', '완료']];
const ORDER_STYLE = `
.app{height:100vh;display:flex;overflow:hidden}
html[data-menu="2"] .app{flex-direction:column}
html[data-menu="3"] .app{flex-direction:column-reverse}
nav{display:flex;gap:4px;padding:10px;background:var(--soft)}
nav span{padding:6px 10px;color:var(--dim);white-space:nowrap}
html[data-menu="1"] nav{flex-direction:column;width:110px}
.body{position:relative;flex:1;min-width:0;min-height:0}
.list{height:100%;overflow-y:auto;padding:16px}
h4{margin:0 0 10px;font-size:17px}
input{position:absolute;opacity:0}
.order label{display:grid;cursor:pointer}
html[data-list="1"] .order>label{grid-template-columns:44px 1fr auto 56px;gap:10px;padding:11px 0;border-top:1px solid var(--line)}
html[data-list="2"] .orders{display:grid;grid-template-columns:1fr 1fr;gap:10px}
html[data-list="2"] .order>label{padding:12px;border:1px solid var(--line);border-radius:10px}
.more{display:none;background:var(--soft);padding:14px}
input:checked~.more{display:block}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0}
dd{margin:0}
.back{display:none!important;color:var(--blue)}
html[data-detail="1"] .more{position:absolute;inset:0 0 0 auto;width:200px;border-left:1px solid var(--line)}
html[data-detail="1"] .body:has(.order input:checked) .list{padding-right:216px}
html[data-detail="3"] .more{position:absolute;inset:0;background:var(--bg)}
html[data-detail="3"] .back{display:block!important;margin-bottom:12px}
@media(max-width:480px){
html[data-menu="1"] nav{width:72px;padding:10px 4px}
html[data-list="1"] .order>label{grid-template-columns:1fr auto;gap:2px 10px}
html[data-list="2"] .orders{grid-template-columns:1fr}
html[data-detail="1"] .more{inset:auto 0 0;width:auto;height:180px;border:0;border-top:1px solid var(--line)}
html[data-detail="1"] .body:has(.order input:checked) .list{padding-right:16px;height:calc(100% - 180px)}
}`;

export const ordersMockup = (edit = (text) => text) => edit(`<style>${ORDER_STYLE}</style>
<div class="app">
<nav data-changes="menu"><span>주문</span><span>상품</span><span>고객</span></nav>
<main class="body"><input type="radio" name="order" id="none" checked>
<div class="list"><h4>주문</h4><div class="orders" data-changes="list">
${ORDERS.map(([n, name, price, state], i) => `<div class="order"><input type="radio" name="order" id="o${n}"${i ? '' : ' data-open="detail"'}><label for="o${n}"><span>${n}</span><span>${name}</span><span>${price}</span><span>${state}</span></label>
<div class="more" data-changes="detail"><label class="back" for="none">주문 목록으로</label><h4>주문 ${n}</h4><dl><dt>상품</dt><dd>${name}</dd><dt>금액</dt><dd>${price}</dd></dl></div></div>`).join('\n')}
</div></div></main>
</div>
`);

const screened = [
  { key: 'menu', screen: 'orders', title: '메뉴는 어디에 둘까요?', why: '메뉴가 세 개뿐입니다.', options: [{ label: '왼쪽' }, { label: '위' }, { label: '아래' }] },
  { key: 'list', screen: 'orders', title: '주문은 어떤 모양으로 보여 줄까요?', short: '목록 모양', why: '한눈에 여러 주문을 봅니다.', options: [{ label: '줄 목록' }, { label: '카드' }] },
  { key: 'detail', screen: 'orders', title: '주문을 누르면 어디에 열까요?', why: '목록을 보면서 읽습니다.', options: [{ label: '옆에 펼치기', opens: ['narrow'] }, { label: '그 자리에 펼치기' }, { label: '새 화면으로 가기', opens: ['back'] }] },
];

export const askingScreen = (more = {}) => structuredClone({
  topic: '주문 화면', title: '주문 화면의 모양을 정합니다', round: ['menu', 'list', 'detail'],
  screens: [{ key: 'orders', title: '주문 화면', mockup: 'orders.html' }],
  questions: [store, ...screened, { key: 'narrow', title: '창이 좁아지면 옆 칸을 어떻게 할까요?' }, { key: 'back', title: '돌아왔을 때 보던 위치를 기억할까요?' }],
  ...more,
});

export const finishedScreen = (more = {}) => {
  const data = askingScreen({ title: '주문 화면의 모양을 정했습니다', round: undefined, ...more });
  Object.entries({ menu: 2, list: 2, detail: 1, narrow: '아래로 내리기' }).forEach(([key, answer]) => change(data, key, { answer }));
  return data;
};
