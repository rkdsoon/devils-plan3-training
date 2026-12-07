// 마방진 (데블스 플랜 3 유배지 '신의 시험: 49 마방진' 모티브)
import { createRace } from '../core.js';

function siamese(n) {
  const a = Array.from({ length: n }, () => Array(n).fill(0));
  let r = 0, c = (n - 1) / 2;
  for (let k = 1; k <= n * n; k++) {
    a[r][c] = k;
    const nr = (r - 1 + n) % n, nc = (c + 1) % n;
    if (a[nr][nc]) r = (r + 1) % n; else { r = nr; c = nc; }
  }
  return a;
}
function doublyEven(n) {
  const a = [];
  for (let i = 0; i < n; i++) { a.push([]); for (let j = 0; j < n; j++) { const v = i * n + j + 1; a[i].push((i % 4 === j % 4 || (i % 4) + (j % 4) === 3) ? n * n + 1 - v : v); } }
  return a;
}
function singlyEven(n) { // LUX 대신 Strachey 방법
  const m = n / 2, s = siamese(m), a = Array.from({ length: n }, () => Array(n).fill(0));
  const add = [0, 2, 3, 1].map((q) => q * m * m); // A(좌상) C(우상) D(좌하) B(우하)
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
    a[i][j] = s[i][j] + add[0]; a[i][j + m] = s[i][j] + add[1];
    a[i + m][j] = s[i][j] + add[2]; a[i + m][j + m] = s[i][j] + add[3];
  }
  const k = (n - 2) / 4;
  for (let i = 0; i < m; i++) {
    const cols = [];
    for (let j = 0; j < k; j++) cols.push(i === (m - 1) / 2 ? j + 1 : j);
    for (let j = n - k + 1; j < n; j++) cols.push(j);
    for (const j of cols) { const t = a[i][j]; a[i][j] = a[i + m][j]; a[i + m][j] = t; }
  }
  return a;
}
export function makeSquare(n, rng) {
  let a = n % 2 ? siamese(n) : n % 4 === 0 ? doublyEven(n) : singlyEven(n);
  const T = (f) => { a = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => f(i, j))); };
  const r = rng.int(0, 3); for (let k = 0; k < r; k++) { const b = a; T((i, j) => b[n - 1 - j][i]); }
  if (rng.chance(0.5)) { const b = a; T((i, j) => b[i][n - 1 - j]); }
  if (rng.chance(0.5)) { const b = a; T((i, j) => n * n + 1 - b[i][j]); }
  // 행 i와 n-1-i, 열 i와 n-1-i를 함께 바꾸면 마방진이 유지된다
  for (let i = 0; i < Math.floor(n / 2); i++) if (rng.chance(0.5)) {
    const b = a, p = (x) => (x === i ? n - 1 - i : x === n - 1 - i ? i : x);
    T((x, y) => b[p(x)][p(y)]);
  }
  return a;
}
const lines = (n) => {
  const L = [];
  for (let i = 0; i < n; i++) { L.push({ name: `${i + 1}행`, cells: Array.from({ length: n }, (_, j) => i * n + j) }); }
  for (let j = 0; j < n; j++) { L.push({ name: `${j + 1}열`, cells: Array.from({ length: n }, (_, i) => i * n + j) }); }
  L.push({ name: '↘ 대각선', cells: Array.from({ length: n }, (_, i) => i * n + i) });
  L.push({ name: '↙ 대각선', cells: Array.from({ length: n }, (_, i) => i * n + n - 1 - i) });
  return L;
};

function config(s) {
  if (s <= 20) return { n: 3, blanks: Math.min(9, 2 + Math.floor((s - 1) / 3)) };
  if (s <= 45) return { n: 4, blanks: Math.min(16, 4 + Math.floor((s - 21) / 2)) };
  if (s <= 70) return { n: 5, blanks: Math.min(22, 6 + Math.floor((s - 46) * 0.65)) };
  if (s <= 85) return { n: 6, blanks: Math.min(26, 8 + Math.floor((s - 71) * 1.2)) };
  if (s < 100) return { n: 7, blanks: Math.min(40, 12 + (s - 86) * 2) };
  return { n: 7, blanks: 48, god: true };
}

export default {
  id: 'magic',
  title: '마방진',
  short: '가로, 세로, 대각선의 합이 모두 같아지도록 숫자를 채워. 마지막 관문은 7×7, 49칸 "신의 시험".',
  skills: ['math', 'focus', 'abstract'],
  art: `<svg viewBox="0 0 200 120"><g font-family="Noto Sans KR" font-weight="700" font-size="22" fill="#f2ece4" text-anchor="middle">${[[2, 7, 6], [9, 5, 1], [4, 3, 8]].map((r, i) => r.map((v, j) => `<rect x="${55 + j * 32}" y="${12 + i * 32}" width="29" height="29" rx="5" fill="${v === 5 ? '#e0313f' : '#26212b'}"/><text x="${69.5 + j * 32}" y="${34 + i * 32}">${v}</text>`).join('')).join('')}</g></svg>`,
  rules: [
    'n×n 판에 1부터 n²까지 숫자를 한 번씩 넣어 <b>모든 행, 모든 열, 두 대각선의 합이 같게</b> 만들어. 이 합을 마방 상수 M이라고 해.',
    'M = n(n²+1)/2. 3×3이면 15, 4×4면 34, 5×5면 65, 6×6이면 111, 7×7이면 175.',
    '원작 유배지의 "신의 시험"은 1만 놓인 7×7 판을 1시간 안에 완성하는 과제였어. 스테이지 100이 바로 그 시험이야.',
    '정답이 여러 개일 수 있어. 주어진 숫자를 지키고 마방진 조건만 만족하면 통과야.',
    '코치도 같은 판을 풀어. 코치보다 먼저 완성하면 별을 더 받아. 칸을 누르고 아래 숫자를 누르거나 키보드로 입력해.',
  ],
  bands: [
    { from: 1, to: 20, label: '3×3 (M = 15)' },
    { from: 21, to: 45, label: '4×4 (M = 34)' },
    { from: 46, to: 70, label: '5×5 (M = 65)' },
    { from: 71, to: 85, label: '6×6 (M = 111)' },
    { from: 86, to: 100, label: '7×7 (M = 175) · 100 = 신의 시험' },
  ],

  mount(root, ctx) {
    const cfg = config(ctx.stage);
    const n = cfg.n, N = n * n, M = (n * (n * n + 1)) / 2;
    const sol = (cfg.god ? siamese(7) : makeSquare(n, ctx.rng)).flat();
    const say = ctx.coach.say;
    const L = lines(n);
    // 빈칸 고르기
    let order = ctx.rng.shuffle([...Array(N).keys()]);
    if (cfg.god) order = order.filter((i) => sol[i] !== 1).concat(order.filter((i) => sol[i] === 1));
    const blank = new Set(order.slice(0, cfg.blanks));
    const given = sol.map((v, i) => (blank.has(i) ? 0 : v));
    const val = given.slice();
    let sel = [...blank][0] ?? -1, done = false;
    const avail = Math.max(240, (root.clientWidth || 600) - 40);
    const cell = Math.min(64, Math.floor(Math.min(560, avail) / (n + 1)) - 4);

    root.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:14px">
      <div class="row"><span class="pill">마방 상수 <b>M = ${M}</b></span><span class="pill" id="left"></span></div>
      <div id="sq" style="display:grid;grid-template-columns:repeat(${n + 1},${cell}px);gap:4px"></div>
      <div class="palette" id="pad" style="max-width:600px"></div>
      <div class="row"><button class="btn sm" id="clear">칸 지우기</button><button class="btn sm ghost" id="reset">모두 지우기</button></div></div>`;
    const sq = root.querySelector('#sq'), pad = root.querySelector('#pad');

    const sumOf = (l) => l.cells.reduce((a, i) => a + val[i], 0);
    const full = (l) => l.cells.every((i) => val[i]);
    function render() {
      let h = '';
      const st = (l) => { const s = sumOf(l); const f = full(l); return `color:${f ? (s === M ? 'var(--good)' : 'var(--red2)') : s > M ? 'var(--red2)' : 'var(--mute)'}`; };
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const k = i * n + j, g = !blank.has(k);
          const on = k === sel;
          h += `<button class="cell" data-k="${k}" style="height:${cell}px;font-size:${cell * 0.4}px;border:2px solid ${on ? 'var(--red)' : 'transparent'};background:${g ? '#2e2734' : '#1a161d'};color:${g ? '#fff' : 'var(--blue)'};cursor:${g ? 'default' : 'pointer'}" ${g ? 'tabindex="-1"' : ''} aria-label="${i + 1}행 ${j + 1}열 ${val[k] || '빈칸'}">${val[k] || ''}</button>`;
        }
        h += `<div style="display:grid;place-items:center;font-size:13px;${st(L[i])}">${sumOf(L[i])}</div>`;
      }
      for (let j = 0; j < n; j++) h += `<div style="text-align:center;font-size:13px;${st(L[n + j])}">${sumOf(L[n + j])}</div>`;
      h += `<div style="text-align:center;font-size:12px;${st(L[2 * n])}">↘${sumOf(L[2 * n])}<br><span style="${st(L[2 * n + 1])}">↙${sumOf(L[2 * n + 1])}</span></div>`;
      sq.innerHTML = h;
      const used = new Set(val.filter(Boolean));
      pad.innerHTML = Array.from({ length: N }, (_, i) => i + 1).map((v) => `<button class="btn sm" data-v="${v}" ${used.has(v) || done ? 'disabled' : ''} style="min-width:46px">${v}</button>`).join('');
      root.querySelector('#left').innerHTML = `빈칸 <b>${val.filter((v) => !v).length}</b>`;
      ctx.setStatus(`<span class="pill">${n}×${n}</span><span class="pill">힌트 <b>${ctx.hints}</b></span>`);
    }
    sq.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b || done) return; const k = +b.dataset.k; if (blank.has(k)) { sel = k; render(); } });
    pad.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) put(+b.dataset.v); });
    root.querySelector('#clear').onclick = () => put(0);
    root.querySelector('#reset').onclick = () => { if (done) return; for (const k of blank) val[k] = 0; render(); };
    let typed = '', typedAt = 0;
    const onKey = (e) => {
      if (done || sel < 0 || e.target.tagName === 'INPUT') return;
      if (/^\d$/.test(e.key)) {
        const now = Date.now(); typed = now - typedAt < 900 ? typed + e.key : e.key; typedAt = now;
        const v = +typed; if (v >= 1 && v <= N) put(v, true);
      } else if (e.key === 'Backspace' || e.key === 'Delete') put(0);
      else if (e.key.startsWith('Arrow')) {
        const b = [...blank].sort((a, c) => a - c); const i = b.indexOf(sel);
        sel = b[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length]; render();
      }
    };
    document.addEventListener('keydown', onKey);

    function put(v, keepSel) {
      if (done || sel < 0 || !blank.has(sel)) return;
      if (v && val.includes(v) && val[sel] !== v) { say(`${v}은(는) 이미 다른 칸에 있어.`, 'warn'); return; }
      val[sel] = v;
      if (v) {
        for (const l of L) if (l.cells.includes(sel) && full(l)) {
          const s = sumOf(l);
          if (s !== M) say(`${l.name}의 합이 ${s}야. M=${M}과 ${s > M ? s - M + ' 많아' : M - s + ' 모자라'}.`, 'warn');
        }
        if (!keepSel) { const nx = [...blank].find((k) => !val[k]); if (nx !== undefined) sel = nx; }
      }
      render();
      check();
    }
    function check() {
      if (val.some((v) => !v)) return;
      if (L.every((l) => sumOf(l) === M)) {
        done = true; race.stop(); render();
        const late = race.finished;
        const stars = late ? 1 : ctx.hints === 0 ? 3 : ctx.hints <= 2 ? 2 : 1;
        say(cfg.god ? '신의 시험 통과! 1 하나에서 49칸 전체를 세웠어.' : '완성! 모든 줄의 합이 ' + M + '이야.', 'good');
        ctx.finish({ win: true, stars, text: late ? '완성했지만 코치가 먼저 풀었어.' : `${n}×${n} 마방진 완성!` });
      } else say('모든 칸을 채웠지만 합이 맞지 않는 줄이 있어. 빨간 숫자를 확인해.', 'warn');
    }

    // 코치 힌트: 빈칸 하나뿐인 줄 → 확정값. 없으면 방법 안내 후 한 칸 공개
    let hintCount = 0;
    function hint() {
      if (done) return;
      ctx.useHint(); hintCount++;
      for (const l of L) {
        const empty = l.cells.filter((i) => !val[i]);
        if (empty.length === 1) {
          const need = M - sumOf(l);
          if (need >= 1 && need <= N && !val.includes(need)) {
            sel = empty[0]; render();
            say(`<b>${l.name}</b>에 빈칸이 하나뿐이야. ${M} − ${sumOf(l)} = <b>${need}</b>. 빈칸 하나짜리 줄을 먼저 찾는 게 기본 전략이야.`, 'tip');
            return;
          }
        }
      }
      if (n % 2 && hintCount === 1 && blank.size > N / 2) {
        say(`홀수 마방진에는 <b>시암(드 라 루베르) 방법</b>이 있어. 1을 놓고, 다음 수는 <b>오른쪽 위</b> 칸으로. 판 밖으로 나가면 반대편으로 돌아오고, 이미 찬 칸이면 <b>바로 아래</b>로 내려가. 가운데 칸은 항상 (n²+1)/2 = ${(N + 1) / 2}이야.`, 'tip');
        render(); return;
      }
      if (n === 4 && hintCount === 1) { say('4×4는 1~16을 차례로 쓴 뒤 두 대각선 위의 수 v를 17−v로 바꾸면 마방진이 돼. 주어진 숫자와 맞는 방향을 찾아봐.', 'tip'); render(); return; }
      const wrong = [...blank].find((k) => val[k] && val[k] !== sol[k]);
      const k = [...blank].find((k) => !val[k]) ?? wrong;
      if (k === undefined) return;
      sel = k; val[k] = 0;
      const v = sol[k];
      const other = val.indexOf(v); if (other >= 0 && blank.has(other)) val[other] = 0;
      val[k] = v; render();
      say(`빈칸 하나짜리 줄이 없어서 한 칸을 공개했어: ${Math.floor(k / n) + 1}행 ${(k % n) + 1}열 = <b>${v}</b>. 이 숫자로 생긴 새 빈칸 하나짜리 줄을 찾아봐.`, 'tip');
      check();
    }

    const per = (3200 - ctx.stage * 14) + n * 700;
    const race = createRace(ctx.raceEl, '코치 진행', Math.max(20000, cfg.blanks * per * (cfg.god ? 2.2 : 1)), () => !done && say('코치는 다 풀었어. 너도 끝까지 완성하면 별 1개로 클리어야.', 'info'));
    if (ctx.stage === 1) say('마방진은 모든 줄의 합이 같은 숫자판이야. 3×3에서는 그 합이 15. 빈칸 하나뿐인 줄부터 계산해 봐. <b>15 − (나머지 두 수)</b>면 바로 답이 나와.', 'info');
    else if (ctx.stage === 21) say('4×4로 올라왔어. M = 4×17/2 = 34. 4×4에서는 <b>네 모서리 합, 가운데 2×2 합도 34</b>가 되는 경우가 많아. 패턴을 찾아봐.', 'info');
    else if (ctx.stage === 46) say('5×5, M = 65. 가운데는 13이 들어갈 때가 많아(대칭 마방진). 줄마다 남은 합을 머릿속으로 계산하는 연습이야.', 'info');
    else if (cfg.god) say('<b>신의 시험</b>. 1만 놓여 있어. 7×7, M = 175. 홀수 마방진을 세우는 방법을 기억해? 1의 위치를 단서로 써. 막히면 힌트를 눌러.', 'info');
    else say(`${n}×${n} 마방진, M = ${M}. 빈칸 ${cfg.blanks}개.`, 'info');
    render();
    return { hint, destroy() { race.stop(); document.removeEventListener('keydown', onKey); } };
  },
};
