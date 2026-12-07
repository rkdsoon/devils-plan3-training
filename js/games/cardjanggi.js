// 카드 장기 (데블스 플랜 3 결승 1회전 '카드 장기' 모티브)
// 말에는 행마법이 없고, 미리 순서를 정해 엎어 둔 행마 카드대로 말을 움직인다.
// 원작에서 확인된 규칙: 큰 말 1·작은 말 3, 행마 카드 5장(쥐·말·원숭이·코끼리·기린), 첫 배치만 후공은 4장,
// 카드를 다 쓰면 5장을 다시 배치, 이동 후 다음 카드 공개, 상대 큰 말을 잡거나 내 큰 말이 상대 큰 말의 시작 칸에 들어가면 승리.
// 판 크기와 시작 위치는 공개 자료로 확인되지 않아 5×5로 재구성했다. 이동은 오니타마처럼 다른 말을 뛰어넘는다.
import { esc } from '../core.js';

export const CARDS = {
  rat: { name: '쥐', desc: '상하좌우 1칸', moves: [[1, 0], [-1, 0], [0, 1], [0, -1]] },
  horse: { name: '말', desc: '2칸 직진 후 옆으로 1칸', moves: [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]] },
  monkey: { name: '원숭이', desc: '주변 8칸 중 1칸', moves: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] },
  elephant: { name: '코끼리', desc: '대각선 1~2칸', moves: [[1, 1], [1, -1], [-1, 1], [-1, -1], [2, 2], [2, -2], [-2, 2], [-2, -2]] },
  giraffe: { name: '기린', desc: '상하좌우 2칸', moves: [[2, 0], [-2, 0], [0, 2], [0, -2]] },
};
const ALL = Object.keys(CARDS);
const W = 5;
const ME = 0, AI = 1;
const START_BIG = [[2, 4], [2, 0]]; // [플레이어] 큰 말 시작 칸

function initPieces() {
  return [
    { o: ME, big: true, x: 2, y: 4 }, { o: ME, big: false, x: 1, y: 4 }, { o: ME, big: false, x: 3, y: 4 }, { o: ME, big: false, x: 2, y: 3 },
    { o: AI, big: true, x: 2, y: 0 }, { o: AI, big: false, x: 1, y: 0 }, { o: AI, big: false, x: 3, y: 0 }, { o: AI, big: false, x: 2, y: 1 },
  ];
}
const clone = (ps) => ps.map((p) => ({ ...p }));
export function legalMoves(ps, who, card) {
  const out = [];
  ps.forEach((p, i) => {
    if (p.o !== who || p.dead) return;
    for (const [dx, dy] of CARDS[card].moves) {
      const x = p.x + dx, y = p.y + dy;
      if (x < 0 || y < 0 || x >= W || y >= W) continue;
      if (ps.some((q) => !q.dead && q.o === who && q.x === x && q.y === y)) continue;
      out.push({ i, x, y });
    }
  });
  return out;
}
export function apply(ps, m) {
  const n = clone(ps);
  const cap = n.findIndex((q) => !q.dead && q.x === m.x && q.y === m.y);
  if (cap >= 0) n[cap].dead = true;
  n[m.i].x = m.x; n[m.i].y = m.y;
  return n;
}
export function winner(ps) {
  for (const who of [ME, AI]) {
    const bigOp = ps.find((p) => p.o !== who && p.big);
    if (bigOp.dead) return who;
    const my = ps.find((p) => p.o === who && p.big);
    const [tx, ty] = START_BIG[1 - who];
    if (!my.dead && my.x === tx && my.y === ty) return who;
  }
  return -1;
}
const attacks = (ps, who, card) => new Set(legalMoves(ps, who, card).map((m) => m.x + ',' + m.y));
// 평가: who 입장. 말 수, 큰 말 안전, 상대 궁(큰 말 시작 칸)과의 거리
function evalPos(ps, who, opCard) {
  const w = winner(ps);
  if (w === who) return 1e5;
  if (w === 1 - who) return -1e5;
  let s = 0;
  for (const p of ps) if (!p.dead) s += (p.o === who ? 1 : -1) * (p.big ? 0 : 12);
  const myBig = ps.find((p) => p.o === who && p.big), opBig = ps.find((p) => p.o !== who && p.big);
  const [tx, ty] = START_BIG[1 - who], [ox, oy] = START_BIG[who];
  s -= 1.2 * (Math.abs(myBig.x - tx) + Math.abs(myBig.y - ty)) * 0.5;
  s += 1.2 * (Math.abs(opBig.x - ox) + Math.abs(opBig.y - oy)) * 0.5;
  // 큰 말 주변을 지키는 작은 말
  for (const p of ps) if (!p.dead && !p.big && p.o === who && Math.max(Math.abs(p.x - myBig.x), Math.abs(p.y - myBig.y)) === 1) s += 2;
  if (opCard && attacks(ps, 1 - who, opCard).has(myBig.x + ',' + myBig.y)) s -= 60;
  return s;
}
// cards: 앞으로 쓸 카드 순서 [내 다음, 상대 다음, 내 그다음, ...] 중 알려진 만큼. 알려진 카드 수만큼 깊게 본다
export function search(ps, who, seq, depth) {
  // seq[k]: k번째 수를 두는 사람의 카드 (k짝수 = who, 홀수 = 상대)
  const rec = (pos, k) => {
    const w = winner(pos);
    if (w >= 0) return (w === who ? 1 : -1) * (1e5 - k);
    if (k >= depth || !seq[k]) return evalPos(pos, who, seq[k] && k % 2 === 1 ? seq[k] : null);
    const mover = k % 2 === 0 ? who : 1 - who;
    const ms = legalMoves(pos, mover, seq[k]);
    if (!ms.length) return rec(pos, k + 1);
    let best = mover === who ? -Infinity : Infinity;
    for (const m of ms) {
      const v = rec(apply(pos, m), k + 1);
      if (mover === who ? v > best : v < best) best = v;
    }
    return best;
  };
  const ms = legalMoves(ps, who, seq[0]);
  return ms.map((m) => ({ m, v: rec(apply(ps, m), 1) })).sort((a, b) => b.v - a.v);
}
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));

// 카드 순서 정하기: 각 순서로 몇 수를 미리 두어 보고(상대는 남은 카드 중 가장 아픈 카드를 쓴다고 가정) 결과가 좋은 순서를 고른다
export function planOrder(ps, who, cards, opNow, opLeft, firstMove, rng, level) {
  const all = perms(cards);
  const pool = level < 0.35 ? rng.shuffle(all.slice()).slice(0, 6) : level < 0.7 ? rng.shuffle(all.slice()).slice(0, 40) : all;
  let best = null, bs = -Infinity;
  for (const order of pool) {
    let pos = clone(ps), score = 0, opCards = [opNow, ...opLeft], meTurn = firstMove, oi = 0;
    for (let step = 0, k = 0; k < order.length && step < 2 * order.length; step++) {
      if (winner(pos) >= 0) break;
      if (meTurn) {
        const r = search(pos, who, [order[k], opCards[oi] || null], 2);
        if (r.length) pos = apply(pos, r[0].m);
        k++;
      } else {
        // 공개된 카드는 그대로, 비공개 카드는 가장 위험한 카드로 가정
        const cand = oi === 0 ? [opCards[0]] : opCards.slice(oi);
        let worst = null, wv = Infinity;
        for (const c of cand) { if (!c) continue; const r = search(pos, 1 - who, [c], 1); if (r.length) { const np = apply(pos, r[0].m); const v = evalPos(np, who, null); if (v < wv) { wv = v; worst = np; } } }
        if (worst) pos = worst;
        oi++;
      }
      meTurn = !meTurn;
      score += evalPos(pos, who, null) * 0.15;
    }
    score += evalPos(pos, who, null) + rng.next() * (3 - 2.5 * level);
    if (score > bs) { bs = score; best = order; }
  }
  return best;
}

const cardSvg = (key, size = 58, color = '#f2ece4') => {
  const c = size / 5;
  let s = '';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) s += `<rect x="${i * c + 1}" y="${j * c + 1}" width="${c - 2}" height="${c - 2}" rx="2" fill="#26212b"/>`;
  s += `<rect x="${2 * c + 1}" y="${2 * c + 1}" width="${c - 2}" height="${c - 2}" rx="2" fill="#7a1e28"/>`;
  for (const [dx, dy] of CARDS[key].moves) s += `<circle cx="${(2 + dx) * c + c / 2}" cy="${(2 + dy) * c + c / 2}" r="${c * 0.3}" fill="${color}"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${s}</svg>`;
};
const cardBox = (key, attrs = '', on = false, sub = '') => `<button class="btn" ${attrs} style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px;min-width:78px;${on ? 'border-color:#f0b54a;' : ''}">${cardSvg(key)}<b style="font-size:14px">${CARDS[key].name}</b>${sub ? `<span style="font-size:11px;color:var(--mute)">${sub}</span>` : ''}</button>`;

export default {
  id: 'cardjanggi',
  title: '카드 장기',
  short: '말은 스스로 못 움직여. 미리 순서를 정해 엎어 둔 행마 카드대로만 움직이는 장기. 다섯 수 앞을 한 번에 설계하는 수 읽기 게임이야.',
  skills: ['strategy', 'spatial', 'abstract'],
  art: `<svg viewBox="0 0 200 120"><g>${[0, 1, 2, 3, 4].map((i) => [0, 1, 2, 3, 4].map((j) => `<rect x="${55 + i * 18}" y="${12 + j * 18}" width="16" height="16" rx="2" fill="#26212b"/>`).join('')).join('')}</g><circle cx="99" cy="93" r="7" fill="#f2ece4"/><circle cx="81" cy="93" r="5" fill="#f2ece4"/><circle cx="117" cy="93" r="5" fill="#f2ece4"/><circle cx="99" cy="21" r="7" fill="#e0313f"/><circle cx="81" cy="21" r="5" fill="#e0313f"/><rect x="152" y="30" width="34" height="46" rx="5" fill="#2c2532" stroke="#f0b54a"/><text x="169" y="58" fill="#f0b54a" font-size="12" text-anchor="middle" font-family="Noto Sans KR">말</text></svg>`,
  rules: [
    '두 사람은 <b>큰 말 1개, 작은 말 3개</b>와 행마 카드 <b>5장</b>(쥐·말·원숭이·코끼리·기린)을 가져. 말 자체에는 움직이는 법이 없고, 카드가 정해.',
    '카드: <b>쥐</b> 상하좌우 1칸 · <b>말</b> 2칸 직진 후 옆으로 1칸 · <b>원숭이</b> 주변 8칸 · <b>코끼리</b> 대각선 1~2칸 · <b>기린</b> 상하좌우 2칸.',
    '먼저 5장의 <b>사용 순서를 정해 엎어 둬</b>. 첫 배치만 후공은 4장만 놓아. 첫 카드는 동시에 공개하고, 자기 차례에 공개된 카드대로 말 하나를 옮긴 뒤 <b>다음 카드를 공개</b>해. 마지막 카드를 쓰면 5장을 다시 배치해.',
    '상대 말이 있는 칸으로 가면 그 말을 잡아. <b>상대 큰 말을 잡거나</b>, 내 큰 말이 <b>상대 큰 말의 시작 칸</b>에 들어가면 승리.',
    '원작의 판 크기와 시작 위치는 공개 자료로 확인되지 않아 <b>5×5</b>로 재구성했어. 이동은 다른 말을 뛰어넘어. 카드대로 움직일 수 없으면 그 카드는 넘어가. 60수가 지나면 무승부야.',
    '상대가 아직 안 쓴 카드의 <b>종류</b>는 알 수 있어(순서만 모를 뿐). 이 정보로 위험한 칸을 계산하는 게 핵심이야. 홀수 스테이지는 네가 선공이야.',
  ],
  bands: [
    { from: 1, to: 20, label: '코치 입문 · 한 수만 봐' }, { from: 21, to: 50, label: '코치 중급 · 두 수 앞' }, { from: 51, to: 80, label: '코치 상급 · 세 수 앞' }, { from: 81, to: 100, label: '코치 고수 · 카드 순서까지 설계' },
  ],

  mount(root, ctx) {
    const n = ctx.stage;
    const L = (n - 1) / 99;
    const depth = n <= 20 ? 1 : n <= 50 ? 2 : 3;
    const say = ctx.coach.say;
    const rng = ctx.rng;
    let ps = initPieces();
    const first = n % 2 === 1 ? ME : AI;
    let turn = first, moves = 0, over = false, sel = null, hintLv = 0, lastMove = null;
    // 각자의 카드 큐: queue[0]이 공개된(이번에 쓸) 카드
    const Q = { [ME]: [], [AI]: [] };
    let phase = 'arrange', arrangeFor = 5, draft = [];
    const CS = 96;

    root.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:12px;width:100%">
      <div id="opInfo" style="width:100%;max-width:520px"></div>
      <svg id="bd" viewBox="0 0 ${W * CS} ${W * CS}" style="width:100%;max-width:min(480px,60vh);touch-action:manipulation;background:#120f15;border-radius:12px"></svg>
      <div id="myInfo" style="width:100%;max-width:520px"></div></div>`;
    const bd = root.querySelector('#bd'), opInfo = root.querySelector('#opInfo'), myInfo = root.querySelector('#myInfo');

    const opLeftSet = () => Q[AI].slice(1); // 사람에게는 순서 없이 종류만 보여 준다
    function draw() {
      let s = '';
      const targets = sel !== null && phase === 'play' && turn === ME ? legalMoves(ps, ME, Q[ME][0]).filter((m) => m.i === sel) : [];
      for (let x = 0; x < W; x++) for (let y = 0; y < W; y++) {
        const goal = (x === START_BIG[AI][0] && y === START_BIG[AI][1]) || (x === START_BIG[ME][0] && y === START_BIG[ME][1]);
        s += `<rect x="${x * CS + 2}" y="${y * CS + 2}" width="${CS - 4}" height="${CS - 4}" rx="8" fill="${goal ? '#2c1d25' : '#1f1a24'}" stroke="${goal ? '#7a1e28' : '#2a2430'}" stroke-width="2"/>`;
      }
      if (lastMove) s += `<rect x="${lastMove.fx * CS + 6}" y="${lastMove.fy * CS + 6}" width="${CS - 12}" height="${CS - 12}" rx="8" fill="none" stroke="#f0b54a" stroke-dasharray="6 5" stroke-width="2"/>`;
      for (const t of targets) s += `<circle cx="${t.x * CS + CS / 2}" cy="${t.y * CS + CS / 2}" r="${CS * 0.16}" fill="#5fd39a" opacity=".8"/>`;
      ps.forEach((p, i) => {
        if (p.dead) return;
        const cx = p.x * CS + CS / 2, cy = p.y * CS + CS / 2, r = p.big ? CS * 0.36 : CS * 0.26;
        const fill = p.o === ME ? '#f2ece4' : '#e0313f';
        s += `<g data-i="${i}" style="cursor:${p.o === ME ? 'pointer' : 'default'}"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${sel === i ? '#f0b54a' : '#0f0d11'}" stroke-width="${sel === i ? 5 : 2}"/>${p.big ? `<text x="${cx}" y="${cy + 8}" text-anchor="middle" font-size="24" font-weight="800" fill="${p.o === ME ? '#0f0d11' : '#fff'}">王</text>` : ''}</g>`;
        if (targets.some((t) => t.x === p.x && t.y === p.y)) s += `<circle cx="${cx}" cy="${cy}" r="${r + 6}" fill="none" stroke="#5fd39a" stroke-width="4"/>`;
      });
      bd.innerHTML = s;
      ctx.setStatus(`<span class="pill">${moves}수</span><span class="pill">${first === ME ? '선공' : '후공'}</span><span class="pill">힌트 <b>${ctx.hints}</b></span>`);
    }
    function panels() {
      const opNow = Q[AI][0];
      opInfo.innerHTML = phase === 'arrange' && !opNow ? '<p style="color:var(--mute);margin:0">코치도 카드 순서를 정하는 중…</p>'
        : `<div class="row" style="gap:12px;align-items:center"><span style="color:var(--mute)">코치 공개 카드</span>${opNow ? cardBox(opNow, 'disabled') : ''}<span style="color:var(--mute);font-size:13px">남은 카드(순서 비공개): ${opLeftSet().map((k) => CARDS[k].name).sort().join(', ') || '없음 → 다 쓰면 재배치'}</span></div>`;
      if (over) { myInfo.innerHTML = ''; return; }
      if (phase === 'arrange') {
        const unused = ALL.filter((k) => !draft.includes(k));
        myInfo.innerHTML = `<p style="margin:0 0 8px"><b>카드 순서를 정해.</b> 쓸 순서대로 눌러. (${draft.length}/${arrangeFor})${arrangeFor === 4 ? ' 첫 배치라 후공은 4장만 놓아.' : ''}</p>
          <div class="row">${unused.map((k) => cardBox(k, `data-c="${k}"`, false, CARDS[k].desc)).join('')}</div>
          <div class="row" style="margin-top:10px;align-items:center"><span style="color:var(--mute)">순서:</span>${draft.map((k, i) => `<span class="pill">${i + 1}. ${CARDS[k].name}</span>`).join('') || '<span style="color:var(--mute)">아직 없음</span>'}</div>
          <div class="row" style="margin-top:10px"><button class="btn primary" id="go" ${draft.length === arrangeFor ? '' : 'disabled'}>엎어 두기</button><button class="btn ghost" id="reset">다시</button></div>`;
        myInfo.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { if (draft.length < arrangeFor) { draft.push(b.dataset.c); panels(); } }));
        myInfo.querySelector('#go').onclick = commitArrange;
        myInfo.querySelector('#reset').onclick = () => { draft = []; panels(); };
        return;
      }
      const mine = Q[ME];
      const canMove = turn === ME && legalMoves(ps, ME, mine[0]).length > 0;
      myInfo.innerHTML = `<div class="row" style="gap:12px;align-items:center"><span style="color:var(--mute)">내 공개 카드</span>${mine[0] ? cardBox(mine[0], 'disabled', turn === ME) : ''}<span style="color:var(--mute);font-size:13px">다음 순서: ${mine.slice(1).map((k, i) => `${i + 2}. ${CARDS[k].name}`).join(' → ') || '없음(다 쓰면 재배치)'}</span></div>
        <p style="margin:8px 0 0">${turn === ME ? (canMove ? '<b>네 차례.</b> 움직일 말을 누르고 초록 점으로 옮겨.' : '이 카드로는 움직일 수 있는 말이 없어.') : '코치 차례…'}</p>
        ${turn === ME && !canMove ? '<button class="btn" id="pass" style="margin-top:8px">카드 넘기기</button>' : ''}`;
      myInfo.querySelector('#pass')?.addEventListener('click', () => endMove(ME, null));
    }

    let started = false, aiFirst = null;
    function commitArrange() {
      Q[ME] = draft.slice(); draft = [];
      phase = 'play';
      if (!started) { started = true; Q[AI] = aiFirst; say(`카드 공개! 너는 <b>${CARDS[Q[ME][0]].name}</b>, 코치는 <b>${CARDS[Q[AI][0]].name}</b>.`, 'info'); }
      else say(`새 순서로 엎어 뒀어. 공개 카드는 <b>${CARDS[Q[ME][0]].name}</b>.`, 'info');
      draw(); panels();
      if (turn === AI) setTimeout(aiTurn, 600);
    }
    function aiArrange(count) {
      const meMovesNext = turn === AI;
      Q[AI] = planOrder(ps, AI, ALL, Q[ME][0], Q[ME].slice(1), meMovesNext, rng, L).slice(0, count);
    }

    bd.addEventListener('click', (e) => {
      if (over || phase !== 'play' || turn !== ME) return;
      const r = bd.getBoundingClientRect();
      const x = Math.floor(((e.clientX - r.left) / r.width) * W), y = Math.floor(((e.clientY - r.top) / r.height) * W);
      const mine = ps.findIndex((p) => !p.dead && p.o === ME && p.x === x && p.y === y);
      if (mine >= 0) { sel = mine; draw(); return; }
      if (sel === null) return;
      const m = legalMoves(ps, ME, Q[ME][0]).find((q) => q.i === sel && q.x === x && q.y === y);
      if (!m) return;
      endMove(ME, m);
    });

    function endMove(who, m) {
      const card = Q[who].shift();
      if (m) {
        const cap = ps.find((q) => !q.dead && q.x === m.x && q.y === m.y);
        lastMove = { fx: ps[m.i].x, fy: ps[m.i].y };
        ps = apply(ps, m);
        if (cap) say(`${who === ME ? '네가' : '코치가'} ${cap.big ? '<b>큰 말</b>' : '작은 말'}을 잡았어!`, who === ME ? 'good' : 'warn');
      } else say(`${who === ME ? '네' : '코치의'} ${CARDS[card].name} 카드는 쓸 곳이 없어 넘어갔어.`, 'info');
      moves++; sel = null;
      const w = winner(ps);
      if (w >= 0) return finishGame(w);
      if (moves >= 60) { over = true; draw(); panels(); say('60수가 지나 무승부야.', 'info'); return ctx.finish({ win: false, text: '60수 무승부. 다시 도전해 봐.' }); }
      turn = 1 - who;
      if (!Q[who].length) {
        // 카드를 다 썼으면 5장 재배치
        if (who === AI) { aiArrange(5); say(`코치가 카드를 다시 배치했어. 새 공개 카드는 <b>${CARDS[Q[AI][0]].name}</b>.`, 'info'); }
        else { phase = 'arrange'; arrangeFor = 5; draft = []; say('카드를 다 썼어. 5장의 순서를 다시 정해. 코치의 공개 카드와 내 다음 수를 같이 생각해.', 'tip'); draw(); panels(); return; }
      } else if (who === ME) say(`다음 공개 카드: <b>${CARDS[Q[ME][0]].name}</b>`, 'info');
      draw(); panels();
      if (who === ME) danger();
      if (turn === AI) setTimeout(aiTurn, 650);
    }

    function aiTurn() {
      if (over || turn !== AI) return;
      if (phase === 'arrange') return; // 사람이 재배치 중이면 기다림 (재배치 후 호출됨)
      const seq = [Q[AI][0], Q[ME][0], Q[AI][1]];
      let r = search(ps, AI, seq, depth);
      if (!r.length) return endMove(AI, null);
      // 낮은 레벨은 가끔 최선이 아닌 수
      let pick = r[0];
      if (rng.next() > 0.55 + 0.45 * L && r.length > 1 && r[0].v < 5e4) pick = r[Math.min(r.length - 1, 1 + Math.floor(rng.next() * 2))];
      endMove(AI, pick.m);
    }
    function danger() {
      const big = ps.find((p) => p.o === ME && p.big);
      const at = attacks(ps, AI, Q[AI][0]);
      if (at.has(big.x + ',' + big.y)) say(`위험! 코치의 공개 카드 <b>${CARDS[Q[AI][0]].name}</b>로 네 큰 말을 잡을 수 있어.`, 'warn');
    }
    function finishGame(w) {
      over = true; draw(); panels();
      if (w === ME) {
        const stars = Math.max(1, (moves <= 24 ? 3 : moves <= 40 ? 2 : 1) - (ctx.hints >= 3 ? 1 : 0));
        say('승리! 카드 순서를 미리 설계해서 상대의 공개 카드가 닿지 않는 길로 움직였어.', 'good');
        ctx.finish({ win: true, stars, text: `${moves}수 만에 승리!` });
      } else {
        say('코치의 승리. 상대 공개 카드가 닿는 칸(위험 칸)에 큰 말을 두지 않는 것부터 시작해. 힌트 1단계가 위험 칸을 보여 줘.', 'bad');
        ctx.finish({ win: false, text: '코치가 이겼어.' });
      }
    }

    function hint() {
      if (over) return;
      hintLv++; ctx.useHint();
      if (phase === 'arrange') {
        const order = planOrder(ps, ME, ALL, Q[AI][0] || 'monkey', Q[AI].slice(1), turn === ME, rng, 1).slice(0, arrangeFor);
        say(`추천 순서: <b>${order.map((k) => CARDS[k].name).join(' → ')}</b>. 1칸 카드와 2칸 카드를 번갈아 두면 말들이 서로를 지키며 움직이기 좋아.`, 'tip');
        return;
      }
      if (turn !== ME) return;
      const at = [...attacks(ps, AI, Q[AI][0])];
      if (hintLv % 2 === 1) say(`코치의 공개 카드 <b>${CARDS[Q[AI][0]].name}</b>가 다음 수에 닿는 칸: ${at.map((k) => { const [x, y] = k.split(',').map(Number); return `${'ABCDE'[x]}${5 - y}`; }).join(', ') || '없음'}. 이 칸에 큰 말을 두지 마.`, 'tip');
      else {
        const r = search(ps, ME, [Q[ME][0], Q[AI][0], Q[ME][1]], 3);
        if (r.length) { const m = r[0].m; const p = ps[m.i]; say(`추천 수: ${p.big ? '큰 말' : '작은 말'} ${'ABCDE'[p.x]}${5 - p.y} → ${'ABCDE'[m.x]}${5 - m.y}`, 'tip'); sel = m.i; draw(); }
      }
    }

    // 시작: 첫 배치. 선공 5장, 후공 4장
    arrangeFor = first === ME ? 5 : 4;
    say(n === 1 ? '카드 장기야! 말은 스스로 못 움직이고, <b>네가 미리 정한 카드 순서</b>대로만 움직여. 다섯 수를 한꺼번에 설계해야 해. 먼저 카드 순서를 정해 봐.' : `${first === ME ? '네가 선공' : '코치가 선공'}이야. 카드 순서부터 정해.`, 'info');
    // 코치는 사람의 첫 카드를 모르는 상태에서 먼저 정해 두고, 공개는 동시에 한다
    aiFirst = planOrder(ps, AI, ALL, 'monkey', [], first === AI, rng, L).slice(0, first === AI ? 5 : 4);
    phase = 'arrange';
    draw(); panels();
    return { hint, destroy() { over = true; } };
  },
};
