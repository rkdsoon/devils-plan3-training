// 포인트 오목 (데블스 플랜 3 6일차 유배지 매치 '포인트 오목' 모티브)
// 원작 규칙: 선 플레이어가 가로·세로·대각선으로 연속한 빈칸 3개를 고르고, 두 사람이 칸마다 포인트를 비공개로 건다.
// 더 많이 건 쪽의 돌이 놓이고, 같으면 고르지 않은 쪽의 돌이 놓인다. 매 턴 10포인트를 받고, 남은 포인트는 절반(버림)만 이월된다.
// 먼저 정확히 다섯 개를 잇는 쪽이 이긴다(육목 이상은 무효). 동시에 오목이면 더 많이 만든 쪽이 이긴다.
import { esc } from '../core.js';

const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const ME = 1, AI = 2;
const COLS = 'ABCDEFGHJKLMNOPQRST'; // 바둑판 관례대로 I는 뺀다

export function config(n) {
  const N = n <= 30 ? 13 : n <= 60 ? 15 : 19;
  const L = (n - 1) / 99; // 코치 실력 0~1
  return { N, L, humanFirst: n % 2 === 1 };
}

// 한 줄에서 (x,y)에 color 돌을 놓았을 때 이어지는 길이와 열린 끝 수
function lineInfo(b, N, x, y, dx, dy, color) {
  let c = 1, open = 0;
  let i = x + dx, j = y + dy;
  while (i >= 0 && j >= 0 && i < N && j < N && b[j * N + i] === color) { c++; i += dx; j += dy; }
  if (i >= 0 && j >= 0 && i < N && j < N && b[j * N + i] === 0) open++;
  i = x - dx; j = y - dy;
  while (i >= 0 && j >= 0 && i < N && j < N && b[j * N + i] === color) { c++; i -= dx; j -= dy; }
  if (i >= 0 && j >= 0 && i < N && j < N && b[j * N + i] === 0) open++;
  return { c, open };
}
// 빈칸 (x,y)에 color 돌이 놓일 때의 가치 (공격 관점)
export function cellValue(b, N, x, y, color) {
  let v = 0, threes = 0, fours = 0;
  for (const [dx, dy] of DIRS) {
    const { c, open } = lineInfo(b, N, x, y, dx, dy, color);
    if (c === 5) v += 1e6; // 정확히 오목
    else if (c > 5) v += 0; // 육목 이상은 무효
    else if (c === 4) { v += open === 2 ? 5e4 : open === 1 ? 6000 : 0; if (open) fours++; }
    else if (c === 3) { v += open === 2 ? 3000 : open === 1 ? 300 : 0; if (open === 2) threes++; }
    else if (c === 2) v += open === 2 ? 120 : open === 1 ? 25 : 0;
    else v += open * 3;
  }
  if (fours >= 2 || (fours && threes) || threes >= 2) v += 2e4; // 겹치는 위협
  return v;
}
// 놓인 돌 기준으로 정확히 5개짜리 줄이 몇 개 생겼는지
function fivesAt(b, N, x, y) {
  const color = b[y * N + x];
  let k = 0;
  for (const [dx, dy] of DIRS) {
    let c = 1, i = x + dx, j = y + dy;
    while (i >= 0 && j >= 0 && i < N && j < N && b[j * N + i] === color) { c++; i += dx; j += dy; }
    i = x - dx; j = y - dy;
    while (i >= 0 && j >= 0 && i < N && j < N && b[j * N + i] === color) { c++; i -= dx; j -= dy; }
    if (c === 5) k++;
  }
  return k;
}
// 칸의 "쟁탈 가치": 내가 가지면 얻는 것 + 상대가 가지면 잃는 것
export function swing(b, N, x, y, me) {
  const op = me === ME ? AI : ME;
  return cellValue(b, N, x, y, me) + 0.9 * cellValue(b, N, x, y, op);
}
// 돌 주변의 빈칸에서 시작하는 연속 빈칸 3개 후보
export function triples(b, N) {
  const near = new Set();
  let any = false;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (b[y * N + x]) {
    any = true;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const i = x + dx, j = y + dy; if (i >= 0 && j >= 0 && i < N && j < N && !b[j * N + i]) near.add(j * N + i); }
  }
  if (!any) { const m = (N - 1) / 2; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) near.add((m + dy) * N + m + dx); }
  const out = [], seen = new Set();
  for (const p of near) {
    const x = p % N, y = Math.floor(p / N);
    for (const [dx, dy] of DIRS) for (let s = -2; s <= 0; s++) {
      const cells = [0, 1, 2].map((k) => [x + (s + k) * dx, y + (s + k) * dy]);
      if (!cells.every(([i, j]) => i >= 0 && j >= 0 && i < N && j < N && !b[j * N + i])) continue;
      const key = cells.map(([i, j]) => j * N + i).sort((a, c) => a - c).join(',');
      if (seen.has(key)) continue;
      seen.add(key); out.push(cells);
    }
  }
  return out;
}
const label = (N, [x, y]) => `${COLS[x]}${y + 1}`;

export default {
  id: 'pointgomoku',
  title: '포인트 오목',
  short: '고른 칸 3개에 포인트를 몰래 걸어 돌을 놓는 오목. 어디에 얼마를 걸지, 언제 아낄지가 승부를 가르는 자원 배분 게임이야.',
  skills: ['strategy', 'math', 'focus'],
  art: `<svg viewBox="0 0 200 120"><g stroke="#4a4150">${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="40" y1="${15 + i * 18}" x2="160" y2="${15 + i * 18}"/><line x1="${40 + i * 24}" y1="15" x2="${40 + i * 24}" y2="105"/>`).join('')}</g><circle cx="64" cy="51" r="8" fill="#f2ece4"/><circle cx="88" cy="51" r="8" fill="#f2ece4"/><circle cx="112" cy="51" r="8" fill="#e0313f"/><circle cx="88" cy="69" r="8" fill="#e0313f"/><rect x="54" y="78" width="92" height="18" rx="9" fill="none" stroke="#f0b54a" stroke-width="2" stroke-dasharray="4 3"/><text x="100" y="114" fill="#f0b54a" font-size="11" text-anchor="middle" font-family="Noto Sans KR">3 · 5 · 2</text></svg>`,
  rules: [
    '원작은 19×19 바둑판에서 했어. 여기서는 13×13(1–30) → 15×15(31–60) → 19×19(61–100)로 커져.',
    '선 플레이어는 매 턴 번갈아 바뀌어. 선은 돌이 없는 칸 <b>3개</b>를 골라. 세 칸은 가로·세로·대각선 중 한 줄로 <b>연속</b>해야 해.',
    '고른 칸마다 두 사람이 <b>비공개로 포인트</b>를 걸어. 더 많이 건 쪽의 돌이 놓이고, <b>같으면 고르지 않은 쪽</b>의 돌이 놓여. 건 포인트는 이기든 지든 사라져.',
    '매 턴 <b>10포인트</b>를 받고, 쓰고 남은 포인트는 <b>절반(소수점 버림)</b>만 다음 턴으로 넘어가. 상대가 쓸 수 있는 포인트도 공개돼.',
    '먼저 <b>정확히 다섯 개</b>를 이으면 승리. 육목 이상은 오목이 아니야. 한 턴에 둘 다 오목이 생기면 더 많이 만든 쪽이 이기고, 같으면 무승부야.',
    '홀수 스테이지는 네가, 짝수 스테이지는 코치가 먼저 선이야. 스테이지가 오를수록 코치가 칸의 가치를 더 정확히 읽고 포인트를 영리하게 나눠.',
  ],
  bands: [
    { from: 1, to: 30, label: '13×13 · 코치 입문' }, { from: 31, to: 60, label: '15×15 · 코치 중급' }, { from: 61, to: 80, label: '19×19 · 원작 크기' }, { from: 81, to: 100, label: '19×19 · 코치 고수' },
  ],

  mount(root, ctx) {
    const n = ctx.stage;
    const { N, L, humanFirst } = config(n);
    const say = ctx.coach.say;
    const rng = ctx.rng;
    const b = new Uint8Array(N * N);
    const pts = { [ME]: 0, [AI]: 0 }; // 이월된 포인트
    let turn = 0, chooser = humanFirst ? ME : AI;
    let phase = 'choose', pick = [], bids = [0, 0, 0], aiBids = null, last = [], over = false, hintLv = 0;
    const avail = (p) => 10 + pts[p];

    const S = 520 / (N + 1);
    root.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:12px">
      <div class="row" style="justify-content:center"><span class="pill">나(흰 돌) <b id="pm">10</b>점</span><span class="pill red">코치(빨간 돌) <b id="pa">10</b>점</span><span class="pill" id="who"></span></div>
      <svg id="bd" viewBox="0 0 520 520" style="width:100%;max-width:min(560px,70vh);touch-action:manipulation;background:#1b1520;border-radius:12px"></svg>
      <div id="panel" style="width:100%;max-width:560px"></div></div>`;
    const bd = root.querySelector('#bd'), panel = root.querySelector('#panel');

    function draw() {
      let s = '';
      for (let i = 0; i < N; i++) {
        const p = S * (i + 1);
        s += `<line x1="${S}" y1="${p}" x2="${S * N}" y2="${p}" stroke="#4a4150"/><line x1="${p}" y1="${S}" x2="${p}" y2="${S * N}" stroke="#4a4150"/>`;
        s += `<text x="${p}" y="${S * 0.55}" fill="#7d7280" font-size="${Math.min(12, S * 0.45)}" text-anchor="middle">${COLS[i]}</text><text x="${S * 0.45}" y="${p + 4}" fill="#7d7280" font-size="${Math.min(12, S * 0.45)}" text-anchor="middle">${i + 1}</text>`;
      }
      const cx = (x) => S * (x + 1);
      for (const [i, j] of pick) s += `<rect x="${cx(i) - S * 0.48}" y="${cx(j) - S * 0.48}" width="${S * 0.96}" height="${S * 0.96}" rx="${S * 0.2}" fill="rgba(240,181,74,.22)" stroke="#f0b54a" stroke-width="2"/>`;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const v = b[j * N + i]; if (!v) continue;
        const isLast = last.some(([a, c]) => a === i && c === j);
        s += `<circle cx="${cx(i)}" cy="${cx(j)}" r="${S * 0.42}" fill="${v === ME ? '#f2ece4' : '#e0313f'}" stroke="${isLast ? '#f0b54a' : '#0f0d11'}" stroke-width="${isLast ? 3 : 1.5}"/>`;
      }
      if (phase === 'bid' || phase === 'reveal') pick.forEach(([i, j], k) => { s += `<text x="${cx(i)}" y="${cx(j) + 4}" fill="#0f0d11" font-weight="700" font-size="${S * 0.5}" text-anchor="middle">${k + 1}</text>`; });
      bd.innerHTML = s;
      root.querySelector('#pm').textContent = avail(ME);
      root.querySelector('#pa').textContent = avail(AI);
      root.querySelector('#who').innerHTML = `턴 <b>${turn + 1}</b> · 선: <b>${chooser === ME ? '나' : '코치'}</b>`;
      ctx.setStatus(`<span class="pill">${N}×${N}</span><span class="pill">턴 <b>${turn + 1}</b></span><span class="pill">힌트 <b>${ctx.hints}</b></span>`);
    }

    const isLine = (cells) => {
      if (cells.length !== 3) return false;
      for (const [dx, dy] of DIRS) {
        const ts = cells.map(([x, y]) => (dx ? (x - cells[0][0]) / dx : (y - cells[0][1]) / dy));
        if (!cells.every(([x, y], k) => x === cells[0][0] + ts[k] * dx && y === cells[0][1] + ts[k] * dy)) continue;
        const s = [...ts].sort((a, c) => a - c);
        if (s[1] - s[0] === 1 && s[2] - s[1] === 1) return true;
      }
      return false;
    };

    // ── 패널 ──
    function renderPanel() {
      if (over) { panel.innerHTML = ''; return; }
      if (phase === 'choose' && chooser === ME) {
        panel.innerHTML = `<p style="margin:0 0 8px"><b>네가 선이야.</b> 한 줄로 연속한 빈칸 3개를 눌러 골라. (${pick.length}/3)</p>
          <div class="row"><button class="btn primary" id="ok" ${isLine(pick) ? '' : 'disabled'}>이 세 칸으로 결정</button><button class="btn ghost" id="clr">다시 고르기</button></div>`;
        panel.querySelector('#ok').onclick = () => { if (isLine(pick)) startBid(); };
        panel.querySelector('#clr').onclick = () => { pick = []; draw(); renderPanel(); };
        return;
      }
      if (phase === 'bid') {
        const total = bids.reduce((a, c) => a + c, 0);
        panel.innerHTML = `<p style="margin:0 0 8px">칸마다 걸 포인트를 정해. 쓸 수 있는 포인트 <b>${avail(ME)}</b> · 쓴 포인트 <b>${total}</b> · 남으면 절반 이월(<b>${Math.floor((avail(ME) - total) / 2)}</b>점) ${chooser === ME ? '· 동점이면 <b>코치</b> 돌' : '· 동점이면 <b>네</b> 돌'}</p>
          ${pick.map((c, k) => `<div class="row" style="margin:6px 0;flex-wrap:nowrap"><span class="pill" style="min-width:74px">${k + 1}번 ${label(N, c)}</span><button class="btn sm" data-d="${k}" data-v="-1">−</button><b style="width:34px;text-align:center;font-size:20px">${bids[k]}</b><button class="btn sm" data-d="${k}" data-v="1">＋</button><button class="btn sm ghost" data-d="${k}" data-v="all">남은 전부</button></div>`).join('')}
          <div class="row" style="margin-top:10px"><button class="btn primary" id="bidok">비공개로 제출</button></div>`;
        panel.querySelectorAll('[data-d]').forEach((btn) => (btn.onclick = () => {
          const k = +btn.dataset.d, left = avail(ME) - bids.reduce((a, c) => a + c, 0);
          if (btn.dataset.v === 'all') bids[k] += left;
          else bids[k] = Math.max(0, Math.min(bids[k] + +btn.dataset.v, bids[k] + left));
          renderPanel();
        }));
        panel.querySelector('#bidok').onclick = reveal;
        return;
      }
      panel.innerHTML = '';
    }

    bd.addEventListener('click', (e) => {
      if (over || phase !== 'choose' || chooser !== ME) return;
      const r = bd.getBoundingClientRect();
      const x = Math.round(((e.clientX - r.left) / r.width) * 520 / S) - 1, y = Math.round(((e.clientY - r.top) / r.height) * 520 / S) - 1;
      if (x < 0 || y < 0 || x >= N || y >= N || b[y * N + x]) return;
      const k = pick.findIndex(([i, j]) => i === x && j === y);
      if (k >= 0) pick.splice(k, 1); else if (pick.length < 3) pick.push([x, y]); else pick = [[x, y]];
      if (pick.length === 3 && !isLine(pick)) say('세 칸이 한 줄로 이어져 있어야 해. 다시 골라 봐.', 'warn');
      draw(); renderPanel();
    });

    // ── 코치(AI) ──
    const noise = () => 1 + (rng.next() - 0.5) * (1.4 - 1.2 * L);
    function aiChoose() {
      const cand = triples(b, N);
      let best = null, bs = -Infinity;
      for (const cells of cand) {
        // 내가 고르면 동점이 상대 몫이니, 나에게 중요하고 상대에게 덜 중요한 칸이 좋다
        const mine = cells.reduce((a, [x, y]) => a + cellValue(b, N, x, y, AI) * noise(), 0);
        const theirs = cells.reduce((a, [x, y]) => a + cellValue(b, N, x, y, ME) * noise(), 0);
        const sc = mine - (0.3 + 0.4 * L) * theirs + rng.next() * 20;
        if (sc > bs) { bs = sc; best = cells; }
      }
      return best;
    }
    // 포인트 배분: 쟁탈 가치가 큰 칸에 몰아준다. 상대가 그 칸에 걸 만한 양을 어림해서 그보다 조금 더
    function planBids(me, cells, budget, tieMine) {
      const op = me === ME ? AI : ME;
      const sw = cells.map(([x, y]) => swing(b, N, x, y, me) * noise());
      const urgent = cells.map(([x, y]) => Math.max(cellValue(b, N, x, y, me), cellValue(b, N, x, y, op)));
      const opBudget = avail(op);
      const out = [0, 0, 0];
      // 아주 급한 칸(오목 완성/막기)부터
      const order = [0, 1, 2].sort((a, c) => sw[c] - sw[a]);
      let left = budget;
      const totalSw = sw.reduce((a, c) => a + Math.pow(c, 1.3), 0) || 1;
      for (const k of order) {
        let want;
        if (urgent[k] >= 5e4) want = Math.min(left, opBudget + (tieMine ? 0 : 1)); // 꼭 가져와야 하는 칸
        else {
          const share = Math.pow(sw[k], 1.3) / totalSw;
          const expectOp = Math.round(opBudget * share * (0.6 + 0.5 * L)); // 상대도 비슷하게 나눌 것
          want = Math.min(left, Math.max(0, expectOp + (tieMine ? 0 : 1)));
          if (sw[k] < 40) want = Math.min(want, 1);
        }
        out[k] = want; left -= want;
      }
      // 남는 포인트는 절반이 사라지니 레벨이 높을수록 가치 큰 칸에 더 싣는다
      if (left > 0 && rng.next() < 0.4 + 0.5 * L) { out[order[0]] += Math.ceil(left * (0.3 + 0.5 * L)); }
      return out.map((v) => Math.max(0, Math.round(v)));
    }

    function startTurn() {
      if (over) return;
      phase = 'choose'; pick = []; bids = [0, 0, 0];
      const cand = triples(b, N);
      if (!cand.length) { over = true; say('더 고를 수 있는 칸이 없어. 무승부야.', 'info'); ctx.finish({ win: false, text: '판이 다 차서 무승부. 다시 도전해 봐.' }); return; }
      if (chooser === AI) {
        pick = aiChoose();
        say(`코치가 ${pick.map((c) => label(N, c)).join(', ')}을(를) 골랐어. 동점이면 네 돌이 놓여.`, 'info');
        startBid();
      } else {
        say(turn === 0 ? '네가 먼저 선이야. 판 가운데 근처에서 연속한 빈칸 3개를 골라 봐.' : '네가 선이야. 칸 3개를 골라.', 'info');
        draw(); renderPanel();
      }
    }
    function startBid() {
      phase = 'bid';
      aiBids = planBids(AI, pick, avail(AI), chooser === ME); // 코치는 먼저 비공개로 정해 둔다
      draw(); renderPanel();
    }
    function reveal() {
      const spent = bids.reduce((a, c) => a + c, 0);
      if (spent > avail(ME)) return;
      phase = 'reveal';
      const aSpent = aiBids.reduce((a, c) => a + c, 0);
      const before = b.slice();
      const res = pick.map((c, k) => {
        const win = bids[k] > aiBids[k] ? ME : bids[k] < aiBids[k] ? AI : (chooser === ME ? AI : ME);
        return { c, k, win };
      });
      for (const { c: [x, y], win } of res) b[y * N + x] = win;
      last = pick.slice();
      // 오목 판정
      let fm = 0, fa = 0;
      for (const { c: [x, y], win } of res) { const f = fivesAt(b, N, x, y); if (win === ME) fm += f; else fa += f; }
      // 같은 줄을 여러 번 센 경우 보정: 같은 턴에 같은 줄에 둘 이상 놓였으면 한 줄로 친다
      const dedupe = (who) => { const lines = new Set(); for (const { c: [x, y], win } of res) if (win === who) for (const [dx, dy] of DIRS) { let i = x, j = y; while (i - dx >= 0 && j - dy >= 0 && i - dx < N && j - dy < N && b[(j - dy) * N + i - dx] === who) { i -= dx; j -= dy; } let c = 0, p = i, q = j; while (p >= 0 && q >= 0 && p < N && q < N && b[q * N + p] === who) { c++; p += dx; q += dy; } if (c === 5) lines.add(`${i},${j},${dx},${dy}`); } return lines.size; };
      if (fm) fm = dedupe(ME); if (fa) fa = dedupe(AI);
      pts[ME] = Math.floor((avail(ME) - spent) / 2);
      pts[AI] = Math.floor((avail(AI) - aSpent) / 2);
      draw(); renderPanel();
      const line = res.map(({ c, k, win }) => `${label(N, c)}: 나 ${bids[k]} vs 코치 ${aiBids[k]} → <b>${win === ME ? '내 돌' : '코치 돌'}</b>`).join('<br>');
      say(line, 'info');
      coachReview(before, res);
      if (fm || fa) {
        over = true;
        if (fm > fa) {
          const stars = Math.max(1, (turn < 12 ? 3 : turn < 20 ? 2 : 1) - (ctx.hints >= 2 ? 1 : 0));
          say(`오목 완성! ${fa ? `코치도 오목을 만들었지만 네가 ${fm}개로 더 많아. ` : ''}포인트를 어디에 몰아야 하는지 정확히 읽었어.`, 'good');
          ctx.finish({ win: true, stars, text: `${turn + 1}턴 만에 오목 완성!` });
        } else if (fa > fm) {
          say('코치가 오목을 만들었어. 상대가 넷을 만들 수 있는 칸에는 상대의 남은 포인트보다 더 걸어야 막을 수 있어.', 'bad');
          ctx.finish({ win: false, text: '코치가 먼저 오목을 만들었어.' });
        } else {
          say('둘 다 같은 개수의 오목을 만들었어. 무승부야.', 'info');
          ctx.finish({ win: false, text: '동시에 오목: 무승부. 다시 도전해 봐.' });
        }
        return;
      }
      turn++; chooser = chooser === ME ? AI : ME;
      setTimeout(startTurn, 700);
    }

    // 결과 해설: 이번 턴에 놓친 큰 칸, 상대 위협
    function coachReview(before, res) {
      const lost = res.filter((r) => r.win === AI).map((r) => ({ ...r, v: swing(before, N, r.c[0], r.c[1], ME) })).sort((a, c) => c.v - a.v)[0];
      const threat = threatOf(AI);
      if (threat) say(`조심해! 코치가 <b>${threat.c.map((c) => label(N, c)).join('·')}</b> 쪽에 ${threat.what}을(를) 만들었어. 그 줄의 빈칸이 포함되면 크게 걸어야 해.`, 'warn');
      else if (lost && lost.v >= 3000) say(`${label(N, lost.c)}은(는) 가치가 큰 칸이었어. 큰 칸 하나에 몰아 거는 게 셋에 나눠 거는 것보다 나을 때가 많아.`, 'tip');
      else if (turn === 1) say('포인트는 남겨도 절반만 넘어가. 아끼는 것보다 <b>필요한 칸에 이길 만큼만</b> 쓰는 게 핵심이야. 상대가 쓸 수 있는 포인트를 보고 계산해.', 'tip');
    }
    function threatOf(who) {
      let best = null;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (b[y * N + x]) continue;
        const v = cellValue(b, N, x, y, who);
        if (v >= 5e4 && (!best || v > best.v)) best = { v, c: [[x, y]], what: v >= 1e6 ? '오목 직전(넷)' : '열린 넷' };
      }
      return best;
    }

    function hint() {
      if (over) return;
      hintLv++; ctx.useHint(); draw();
      if (phase === 'choose' && chooser === ME) {
        const cand = triples(b, N).map((cells) => [cells, cells.reduce((a, [x, y]) => a + cellValue(b, N, x, y, ME), 0) - 0.5 * cells.reduce((a, [x, y]) => a + cellValue(b, N, x, y, AI), 0)]).sort((a, c) => c[1] - a[1]);
        if (cand.length) say(`추천 세 칸: <b>${cand[0][0].map((c) => label(N, c)).join(', ')}</b>. 내가 고를 땐 동점이 상대 몫이니, <b>나에게만 중요한 칸</b>을 고르는 게 좋아.`, 'tip');
      } else if (phase === 'bid') {
        const rec = planBids(ME, pick, avail(ME), chooser === AI);
        const vals = pick.map(([x, y]) => swing(b, N, x, y, ME));
        say(`칸별 중요도: ${pick.map((c, k) => `${label(N, c)} ${vals[k] >= 5e4 ? '<b>필수</b>' : vals[k] >= 2000 ? '높음' : vals[k] >= 200 ? '보통' : '낮음'}`).join(', ')}. 추천 배분: <b>${rec.join(' / ')}</b> (코치가 쓸 수 있는 포인트는 ${avail(AI)}점)`, 'tip');
      }
    }

    say(n === 1 ? '포인트 오목이야! 칸 3개를 두고 포인트 경매를 해서 돌을 놓아. 핵심은 <b>모든 칸을 이기려 하지 않는 것</b>. 중요한 칸에 이길 만큼만 걸어.' : `${N}×${N} 판. ${humanFirst ? '네가' : '코치가'} 먼저 선이야.`, 'info');
    draw();
    startTurn();
    return { hint, destroy() { over = true; } };
  },
};
