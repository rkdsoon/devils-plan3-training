// 컬러링크 (데블스 플랜 3 결승 2회전 '컬러 링크' 모티브)
import { esc, sleep, createRace, fmtTime } from '../core.js';
import { MIN_LEN } from './cl-solver.js';

const COLORS = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#a24bd6', '#46f0f0', '#f032e6', '#bcf60c', '#fabebe', '#1aa6a6', '#e6beff', '#b07a3a', '#fffac8'];
const LETTERS = 'ABCDEFGHIJKLMN';
const NAMES = ['빨강', '초록', '노랑', '파랑', '주황', '보라', '하늘', '분홍', '연두', '살구', '청록', '라벤더', '갈색', '크림'];
const lightText = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 140; };
const chip = (c) => `<b style="color:${COLORS[c]}">${NAMES[c]}(${LETTERS[c]})</b>`;

const TIPS = [
  '같은 색 두 말이 가까이 붙어 있으면, 6칸을 채우려고 <b>빙 돌아가야</b> 해. 상대 공간을 많이 빼앗는 수야.',
  '벽이나 구석에 붙은 말은 나갈 방향이 적어. <b>빈 이웃이 하나뿐인 말</b>은 그 칸이 막히는 순간 갇혀.',
  '짝 없는 말은 주변에 빈 칸 5개만 이어져 있으면 돼. <b>짝을 놓는 차례가 곧 공격 기회</b>야.',
  '두 쌍을 <b>X자로 엇갈리게</b> 두면 한쪽 경로가 다른 쌍을 크게 돌아가야 해. 평면에서 선은 교차할 수 없거든.',
  '불가능 선언은 확신이 있을 때만. 해답이 있으면 상대가 증명하고 점수를 가져가.',
  '판이 찰수록 안전한 수가 줄어. 핵심은 <b>상대 차례에 둘 곳이 없게</b> 만드는 거야.',
  '폭 1칸짜리 통로는 <b>병목</b>이야. 통로 입구에 말 하나만 둬도 그 길을 쓰던 경로 전체가 막혀.',
  '여유 칸(경로에 꼭 필요한 칸을 빼고 남는 빈 칸)을 세는 습관을 들여 봐. 여유가 0에 가까우면 다음 수는 거의 다 위험해.',
];

// ── 워커 래퍼 ──
function makeWorker() {
  const w = new Worker(new URL('./cl-worker.js', import.meta.url), { type: 'module' });
  let seq = 0; const pending = new Map();
  w.onmessage = (e) => { const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.error ? p.rej(new Error(e.data.error)) : p.res(e.data.result); };
  return {
    call(cmd, ...args) { return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); w.postMessage({ id, cmd, args }); }); },
    terminate() { w.terminate(); },
  };
}

function stageConfig(n) {
  if (n <= 10) return { type: 'proof', size: n <= 3 ? 5 : n <= 7 ? 6 : 7, colors: n <= 2 ? 2 : n <= 5 ? 3 : n <= 8 ? 4 : 5, unpaired: n >= 8 ? 1 : 0 };
  if (n <= 20) return { type: 'judge', size: n <= 15 ? 6 : 7, colors: n <= 15 ? 5 : 6 };
  const k = n - 21; // 0..79
  const size = 6 + Math.min(4, Math.floor(k / 16));
  const inBand = k % 16;
  const level = n % 10 === 0 ? 3 : inBand < 6 ? 1 : inBand < 12 ? 2 : 3;
  return { type: 'match', size, colors: Math.min(14, Math.round(size * 1.4)), level };
}

export default {
  id: 'colorlink',
  title: '컬러링크',
  short: '같은 색 말을 6칸 이상 경로로 이어야 하는 판. 번갈아 말을 놓다가, 해답이 없다고 생각되면 "불가능!"을 외쳐.',
  skills: ['strategy', 'spatial', 'focus'],
  art: `<svg viewBox="0 0 200 120"><g stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M30 30 H90 V90 H140" stroke="#e6194b"/><path d="M50 95 V55 H70" stroke="#4363d8"/><path d="M110 30 H170 V70" stroke="#ffe119"/></g><g><circle cx="30" cy="30" r="11" fill="#e6194b"/><circle cx="140" cy="90" r="11" fill="#e6194b"/><circle cx="50" cy="95" r="11" fill="#4363d8"/><circle cx="70" cy="55" r="11" fill="#4363d8"/><circle cx="110" cy="30" r="11" fill="#ffe119"/><circle cx="170" cy="70" r="11" fill="#ffe119"/></g></svg>`,
  rules: [
    '말은 14가지 색이 2개씩 있어. 같은 색 두 말은 <b>상하좌우로 이어진 경로</b>로 연결돼야 해.',
    '경로는 <b>양 끝 말을 포함해 6칸 이상</b>이어야 하고, 다른 경로와 <b>겹치거나 교차할 수 없어</b>. 빈 칸은 남아도 돼.',
    '첫 차례에는 말 1개, 그 뒤로는 차례마다 <b>서로 다른 색 2개</b>를 빈 칸에 놓아. 놓는 순간에는 해답이 있는지 검사하지 않아서 블러핑도 가능해.',
    '내 차례에 놓는 대신 <b>"불가능!"을 선언</b>할 수 있어. 그러면 직전에 놓은 사람이 짝 없는 말의 짝까지 놓고 모든 경로를 그려 증명해야 해(5분).',
    '증명 성공이면 증명한 쪽, 실패하면 선언한 쪽이 이겨. (원작은 5판 3선승, 여기서는 한 스테이지 = 한 판)',
    '말이 모두 놓였는데 해답이 남아 있으면, 차례가 된 쪽은 선언하거나 패배를 인정해야 해. (원작에 없는 보충 규칙)',
    '스테이지 1–10은 경로 그리기 연습, 11–20은 해답 유무 판단 훈련, 21–100은 코치와의 실전이야.',
  ],
  bands: [
    { from: 1, to: 10, label: '증명 연습: 경로를 직접 그려 보기' },
    { from: 11, to: 20, label: '판단 훈련: 해답이 있을까 없을까' },
    { from: 21, to: 36, label: '실전 6×6' },
    { from: 37, to: 52, label: '실전 7×7' },
    { from: 53, to: 68, label: '실전 8×8' },
    { from: 69, to: 84, label: '실전 9×9' },
    { from: 85, to: 100, label: '실전 10×10 (방송 규격)' },
  ],

  mount(root, ctx) {
    const cfg = stageConfig(ctx.stage);
    const W = cfg.size, H = cfg.size, N = W * H;
    const worker = makeWorker();
    let alive = true;
    const S = {
      cells: new Array(N).fill(-1),
      remain: new Array(14).fill(0),
      nColors: cfg.colors,
      phase: 'loading',
      turnPlaced: [],
      selColor: -1,
      draw: new Map(), // 증명 경로 color → [cells]
      solution: null,
      lastMover: null,
      hintLevel: 0,
      ghost: [],
      totalPlaced: 0,
      evalCache: null,
    };
    for (let c = 0; c < cfg.colors; c++) S.remain[c] = 2;

    root.innerHTML = `<div class="cl"><svg class="clsvg" style="width:100%;max-width:min(620px,78vh);display:block;margin:0 auto;touch-action:none"></svg>
      <div class="palette" id="pal"></div><div class="row" id="acts" style="justify-content:center;margin-top:12px"></div><p class="hint-txt" id="tip"></p></div>`;
    const svg = root.querySelector('svg');
    const pal = root.querySelector('#pal');
    const acts = root.querySelector('#acts');
    const tipEl = root.querySelector('#tip');
    const CS = 60, PAD = 8, VB = W * CS + PAD * 2;
    svg.setAttribute('viewBox', `0 0 ${VB} ${VB}`);
    const cxy = (i) => [PAD + (i % W) * CS + CS / 2, PAD + ((i / W) | 0) * CS + CS / 2];
    const say = ctx.coach.say;
    let race = null, proofTimer = null;

    // ── 그리기 ──
    function render() {
      let g = '';
      for (let i = 0; i < N; i++) {
        const [x, y] = cxy(i);
        g += `<rect x="${x - CS / 2 + 2}" y="${y - CS / 2 + 2}" width="${CS - 4}" height="${CS - 4}" rx="8" fill="#221d26"/>`;
      }
      const drawPath = (cells, color, op = 1, dash = '') => {
        if (cells.length < 2) return '';
        const pts = cells.map((i) => cxy(i).join(',')).join(' ');
        return `<polyline points="${pts}" fill="none" stroke="${COLORS[color]}" stroke-width="${CS * 0.32}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}" ${dash}/>`;
      };
      if (S.solution) for (const p of S.solution) g += drawPath(p.cells, p.color, 0.85);
      for (const [c, cells] of S.draw) {
        g += drawPath(cells, c, 0.9);
        const end = cells[cells.length - 1];
        const ok = isComplete(c, cells);
        if (S.cells[end] < 0) { const [x, y] = cxy(end); g += `<circle cx="${x}" cy="${y}" r="${CS * 0.3}" fill="none" stroke="${COLORS[c]}" stroke-width="4" stroke-dasharray="5 4"/>`; }
        const [lx, ly] = cxy(end);
        g += `<text x="${lx + CS * 0.32}" y="${ly - CS * 0.3}" font-size="15" font-weight="700" fill="${ok ? '#5fd39a' : '#f2ece4'}" text-anchor="middle">${cells.length}</text>`;
      }
      if (S.solution) for (const p of S.solution) if (!p.paired) { const e = p.cells[p.cells.length - 1]; const [x, y] = cxy(e); g += `<circle cx="${x}" cy="${y}" r="${CS * 0.32}" fill="none" stroke="${COLORS[p.color]}" stroke-width="4" stroke-dasharray="5 4"/>`; }
      for (const gh of S.ghost) { const [x, y] = cxy(gh.cell); g += `<circle cx="${x}" cy="${y}" r="${CS * 0.36}" fill="${COLORS[gh.color]}" opacity=".35" stroke="#fff" stroke-dasharray="4 4"/>`; }
      for (let i = 0; i < N; i++) {
        const c = S.cells[i]; if (c < 0) continue;
        const [x, y] = cxy(i);
        const fresh = S.turnPlaced.some((p) => p.cell === i) || (S.aiLast || []).includes(i);
        g += `<circle cx="${x}" cy="${y}" r="${CS * 0.38}" fill="${COLORS[c]}" stroke="${fresh ? '#fff' : '#0008'}" stroke-width="${fresh ? 4 : 2}"/>`;
        g += `<text x="${x}" y="${y + 6}" font-size="19" font-weight="700" text-anchor="middle" fill="${lightText(COLORS[c]) ? '#fff' : '#111'}">${LETTERS[c]}</text>`;
      }
      svg.innerHTML = g;
    }
    function renderPalette() {
      if (S.phase !== 'human') { pal.innerHTML = ''; return; }
      const usedNow = new Set(S.turnPlaced.map((p) => p.color));
      pal.innerHTML = Array.from({ length: S.nColors }, (_, c) => {
        const dis = S.remain[c] <= 0 || usedNow.has(c);
        const sel = S.selColor === c;
        return `<button class="btn sm" data-c="${c}" ${dis ? 'disabled' : ''} aria-pressed="${sel}" title="${NAMES[c]}" style="background:${COLORS[c]};color:${lightText(COLORS[c]) ? '#fff' : '#111'};border:3px solid ${sel ? '#fff' : 'transparent'};min-width:52px;font-weight:700">${LETTERS[c]} ×${S.remain[c]}</button>`;
      }).join('');
    }
    function setActs(html) { acts.innerHTML = html; }
    function status() {
      const left = S.remain.reduce((a, b) => a + b, 0);
      const who = { human: '<span class="pill red">내 차례</span>', ai: '<span class="pill">코치 생각 중…</span>', prove: '<span class="pill red">증명 중</span>', judge: '<span class="pill red">판단</span>' }[S.phase] || '';
      ctx.setStatus(`${who}<span class="pill">${W}×${H}</span>${cfg.type === 'match' ? `<span class="pill">남은 말 <b>${left}</b></span><span class="pill">코치 레벨 <b>${cfg.level}</b></span>` : ''}<span class="pill">힌트 <b>${ctx.hints}</b></span>`);
    }

    // ── 좌표 ──
    function cellAt(ev) {
      const r = svg.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width) * VB - PAD, y = ((ev.clientY - r.top) / r.height) * VB - PAD;
      const cx = Math.floor(x / CS), cy = Math.floor(y / CS);
      if (cx < 0 || cy < 0 || cx >= W || cy >= H) return -1;
      return cy * W + cx;
    }
    const adj = (a, b) => (Math.abs(a - b) === W) || (Math.abs(a - b) === 1 && Math.floor(a / W) === Math.floor(b / W));
    const partnerOf = (c, i) => { for (let k = 0; k < N; k++) if (k !== i && S.cells[k] === c) return k; return -1; };
    function isComplete(c, cells) {
      if (cells.length < MIN_LEN) return false;
      const start = cells[0], end = cells[cells.length - 1];
      const mate = partnerOf(c, start);
      if (mate >= 0) return end === mate;
      return S.cells[end] < 0;
    }

    // ── 입력: 놓기 & 경로 그리기 ──
    let drawing = null; // {color, cells}
    svg.addEventListener('pointerdown', (ev) => {
      const i = cellAt(ev); if (i < 0) return;
      if (S.phase === 'human') return placeAt(i);
      if (S.phase === 'prove') {
        const c = S.cells[i];
        if (c >= 0) { S.draw.set(c, [i]); drawing = { color: c }; }
        else {
          for (const [col, cells] of S.draw) {
            const k = cells.indexOf(i);
            if (k >= 0) { S.draw.set(col, cells.slice(0, k + 1)); drawing = { color: col }; break; }
          }
        }
        if (drawing) { svg.setPointerCapture(ev.pointerId); render(); }
      }
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!drawing) return;
      const i = cellAt(ev); if (i < 0) return;
      const cells = S.draw.get(drawing.color);
      const last = cells[cells.length - 1];
      if (i === last) return;
      if (cells.length >= 2 && i === cells[cells.length - 2]) { cells.pop(); render(); return; }
      if (!adj(i, last)) return;
      if (isComplete(drawing.color, cells) && S.cells[last] >= 0) return; // 이미 짝에 닿음
      const usedByOther = [...S.draw].some(([c, cs]) => c !== drawing.color && cs.includes(i));
      if (usedByOther || cells.includes(i)) return;
      if (S.cells[i] >= 0) {
        if (S.cells[i] === drawing.color && i !== cells[0]) { cells.push(i); render(); }
        return;
      }
      cells.push(i); render();
    });
    const endDraw = () => {
      if (!drawing) return;
      const c = drawing.color; drawing = null;
      const cells = S.draw.get(c);
      if (cells.length <= 1) S.draw.delete(c);
      else if (cells.length < MIN_LEN && S.cells[cells[cells.length - 1]] === c) say(`${chip(c)} 경로가 ${cells.length}칸이야. 양 끝 포함 <b>6칸 이상</b>이어야 해. 돌아가는 길을 찾아봐.`, 'warn');
      render(); checkProofProgress();
    };
    svg.addEventListener('pointerup', endDraw);
    svg.addEventListener('pointercancel', endDraw);
    pal.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      S.selColor = +b.dataset.c; renderPalette();
    });

    function placeAt(i) {
      const mine = S.turnPlaced.findIndex((p) => p.cell === i);
      if (mine >= 0) { // 이번 차례에 놓은 말 되돌리기
        const p = S.turnPlaced.splice(mine, 1)[0];
        S.cells[i] = -1; S.remain[p.color]++; render(); renderPalette(); humanActs(); return;
      }
      if (S.cells[i] >= 0) return;
      const need = needCount();
      if (S.turnPlaced.length >= need) { tipEl.textContent = '이번 차례에 놓을 말을 다 놓았어. 확정하거나, 놓은 말을 눌러 되돌려.'; return; }
      if (S.selColor < 0 || S.remain[S.selColor] <= 0 || S.turnPlaced.some((p) => p.color === S.selColor)) { tipEl.textContent = '아래에서 색을 먼저 골라.'; return; }
      S.cells[i] = S.selColor; S.remain[S.selColor]--; S.turnPlaced.push({ cell: i, color: S.selColor });
      S.ghost = [];
      const nextC = S.remain.findIndex((r, c) => c < S.nColors && r > 0 && !S.turnPlaced.some((p) => p.color === c));
      if (S.remain[S.selColor] <= 0 || S.turnPlaced.length) S.selColor = S.turnPlaced.length < need ? nextC : -1;
      render(); renderPalette(); humanActs();
    }
    function needCount() {
      const availColors = S.remain.filter((r, c) => c < S.nColors && r > 0).length + S.turnPlaced.length;
      return Math.min(S.totalPlaced === 0 ? 1 : 2, availColors);
    }

    // ── 실전 ──
    function humanActs() {
      const need = needCount();
      const piecesLeft = S.remain.reduce((a, b) => a + b, 0) + S.turnPlaced.length;
      const canDeclare = S.turnPlaced.length === 0 && S.totalPlaced > 0 && S.lastMover === 'ai';
      if (piecesLeft === 0) {
        setActs(`<button class="btn primary" id="decl">불가능! 선언</button><button class="btn" id="concede">해답이 있다고 인정 (패배)</button>`);
        tipEl.textContent = '말이 모두 놓였어. 해답이 없다고 생각하면 선언하고, 있다고 생각하면 인정해야 해.';
      } else {
        setActs(`<button class="btn primary" id="ok" ${S.turnPlaced.length === need ? '' : 'disabled'}>확정 (${S.turnPlaced.length}/${need})</button>
          <button class="btn" id="decl" ${canDeclare ? '' : 'disabled'}>불가능! 선언</button>`);
        tipEl.textContent = S.turnPlaced.length ? '놓은 말을 다시 누르면 되돌릴 수 있어.' : `색을 고르고 빈 칸을 눌러 말 ${need}개를 놓아. ${need === 2 ? '두 말은 서로 다른 색이어야 해.' : ''}`;
      }
      acts.querySelector('#ok')?.addEventListener('click', confirmMove);
      acts.querySelector('#decl')?.addEventListener('click', humanDeclare);
      acts.querySelector('#concede')?.addEventListener('click', () => endMatch(false, '말이 모두 놓였고 해답이 남아 있다고 인정했어. 마지막 말을 놓은 코치의 승리야.'));
      status();
    }

    async function evalBoard(budget = 1500) { return worker.call('solve', W, H, S.cells.slice(), budget); }

    async function startHumanTurn() {
      S.phase = 'human'; S.turnPlaced = []; S.hintLevel = 0;
      S.selColor = S.remain.findIndex((r, c) => c < S.nColors && r > 0);
      render(); renderPalette(); humanActs();
      // 다음 힌트를 위해 현재 판 평가를 미리 계산
      S.evalCache = null;
      if (S.totalPlaced > 0) evalBoard(2500).then((r) => { if (alive) S.evalCache = r; });
    }

    async function confirmMove() {
      const placed = S.turnPlaced.slice();
      S.aiLast = [];
      S.totalPlaced += placed.length; S.lastMover = 'human'; S.turnPlaced = [];
      S.phase = 'ai'; renderPalette(); setActs(''); status(); render();
      const before = S.evalCache;
      const r = await evalBoard(1800);
      if (!alive) return;
      const desc = placed.map((p) => chip(p.color)).join(', ');
      if (r.status === 'unsolvable') {
        say(`방금 ${desc}를 놓은 뒤로 <b>해답이 사라졌어</b>. ${reasonText(r.reason)} 상대가 알아채고 선언하면 네가 져. 블러핑으로 버텨 보자.`, 'warn');
      } else if (r.status === 'solvable') {
        const b = before?.status === 'solvable' ? before.room : null;
        let m = `안전한 수야. 경로에 꼭 필요한 칸을 빼고 남는 <b>여유 칸은 약 ${r.room}개</b>`;
        if (b !== null) m += ` (직전 ${b}개 → ${r.room}개)`;
        m += '.';
        if (b !== null && b - r.room >= 6) m += ' 공간을 크게 줄였어. 상대가 둘 곳이 빠르게 줄고 있어.';
        else if (r.room <= 4) m += ' 판이 거의 찼어. 다음 차례부터는 안전한 수가 매우 드물 거야.';
        const pair = placed.find((p) => S.cells.filter((c) => c === p.color).length === 2);
        if (pair) {
          const other = partnerOf(pair.color, pair.cell);
          const d = Math.abs((other % W) - (pair.cell % W)) + Math.abs(Math.floor(other / W) - Math.floor(pair.cell / W));
          if (d <= 2) m += ` ${chip(pair.color)} 짝을 ${d}칸 거리에 붙였네. 6칸을 채우려면 크게 돌아야 하니 압박이 커.`;
        }
        say(m, 'good');
      } else say('내 계산으로는 이 판의 해답을 <b>찾지 못했어</b>. 아마 없을 가능성이 커. 다만 확실히 증명하지도 못했으니, 상대가 선언할지는 배짱 싸움이야.', 'warn');
      await sleep(500);
      aiTurn();
    }

    async function aiTurn() {
      if (!alive) return;
      S.phase = 'ai'; status();
      const notice = cfg.level === 1 ? 0.5 : cfg.level === 2 ? 0.85 : 1;
      const piecesLeft = S.remain.reduce((a, b) => a + b, 0);
      if (S.totalPlaced > 0) {
        const r = await evalBoard(3000);
        if (!alive) return;
        if (r.status === 'unsolvable' && ctx.rng.next() < notice) return aiDeclare(r);
        // 해답을 못 찾았지만 증명도 못 한 판: 레벨이 높을수록 과감하게 선언한다(틀리면 코치가 진다)
        const gamble = cfg.level === 1 ? 0 : cfg.level === 2 ? 0.4 : 0.75;
        if (r.status === 'unknown' && ctx.rng.next() < gamble) return aiDeclare(r);
        if (piecesLeft === 0) {
          if (r.status === 'solvable') return endMatch(true, '말이 모두 놓였는데 해답이 남아 있어. 마지막 말을 놓은 네가 이겼어!', r.paths);
          return aiDeclare(r);
        }
        if (r.status === 'unsolvable') say('(코치는 이번에 판이 막힌 걸 놓쳤어. 실전에서도 상대가 늘 알아채는 건 아니야.)', 'tip');
      }
      await sleep(250);
      const need = S.totalPlaced === 0 ? 1 : 2;
      const mv = await worker.call('ai', W, H, S.cells.slice(), S.remain.slice(), need, cfg.level, Math.floor(ctx.rng.next() * 1e9));
      if (!alive) return;
      for (const p of mv.pieces) {
        S.cells[p.cell] = p.color; S.remain[p.color]--; S.turnPlaced.push(p);
        render(); await sleep(450); if (!alive) return;
      }
      S.totalPlaced += mv.pieces.length; S.lastMover = 'ai';
      const desc = mv.pieces.map((p) => `${chip(p.color)} → ${Math.floor(p.cell / W) + 1}행 ${(p.cell % W) + 1}열`).join(', ');
      let m = `나는 ${desc}에 놓았어.`;
      if (cfg.level === 1 && mv.status === 'safe') m += ' 레벨 1이라 무리하지 않는 안전한 수를 골랐어.';
      if (cfg.level >= 2 && mv.slack !== undefined && mv.slack <= 6) m += ' 남는 공간을 최대한 줄이려고 했어. 네 차례가 쉽지 않을 거야.';
      say(m, 'info');
      if (S.totalPlaced >= 6 && ctx.rng.next() < 0.35) say(TIPS[Math.floor(ctx.rng.next() * TIPS.length)], 'tip');
      S.aiLast = mv.pieces.map((p) => p.cell);
      startHumanTurn();
    }

    async function humanDeclare() {
      S.phase = 'ai'; setActs(''); renderPalette(); status();
      say('"불가능!" 선언을 받았어. 내가 증명해 볼게…', 'info');
      const r = await evalBoard(7000);
      if (!alive) return;
      if (r.status === 'solvable') {
        S.solution = r.paths; render();
        endMatch(false, '해답이 있었어. 코치가 모든 경로를 그려 증명했어. 선언은 확신이 있을 때만!', r.paths);
      } else if (r.status === 'unsolvable') {
        say(`정확한 선언이야! ${reasonText(r.reason)}`, 'good');
        endMatch(true, '정확한 불가능 선언! 코치가 증명하지 못했어.');
      } else {
        say('제한 시간 안에 모든 경로를 그리지 못했어. 아마 정말로 해답이 없는 판일 거야.', 'good');
        endMatch(true, '코치가 증명에 실패했어. 원작 규칙대로 증명 실패는 선언자의 승리야.');
      }
    }

    function aiDeclare(r) {
      const lead = r.status === 'unknown' ? '<b>"불가능!"</b> 내가 아무리 찾아도 길이 안 보여. 해답이 없다는 데 걸어 볼게.' : '<b>"불가능!"</b> 이 판에는 해답이 없어.';
      say(lead + ' 네가 직전에 놓았으니, 모든 경로를 그려서 증명해 봐. 제한 시간 5분.', 'bad');
      S.aiReason = r;
      startProof(5 * 60 * 1000, true);
    }

    // ── 증명 모드 ──
    function startProof(limitMs, fromDeclare) {
      S.phase = 'prove'; S.draw = new Map(); renderPalette(); render(); status();
      tipEl.textContent = '말에서 시작해 손가락/마우스로 드래그해 경로를 그려. 짝 없는 말은 6칸째 빈 칸에서 손을 떼면 거기에 짝이 놓여.';
      setActs(`<button class="btn primary" id="submit">증명 제출</button><button class="btn" id="clr">모두 지우기</button><button class="btn ghost" id="giveup">포기</button>`);
      acts.querySelector('#submit').onclick = () => submitProof(fromDeclare);
      acts.querySelector('#clr').onclick = () => { S.draw.clear(); render(); };
      acts.querySelector('#giveup').onclick = () => proofFailed(fromDeclare, '증명을 포기했어.');
      if (limitMs) {
        const end = performance.now() + limitMs;
        proofTimer = setInterval(() => {
          const left = end - performance.now();
          ctx.setStatus(`<span class="pill red">증명 ${fmtTime(left)}</span><span class="pill">힌트 <b>${ctx.hints}</b></span>`);
          if (left <= 0) { clearInterval(proofTimer); proofFailed(fromDeclare, '시간이 다 됐어.'); }
        }, 250);
      }
    }
    function colorsOnBoard() { return [...new Set(S.cells.filter((c) => c >= 0))]; }
    function checkProofProgress() {
      if (S.phase !== 'prove') return;
      const all = colorsOnBoard();
      const done = all.filter((c) => S.draw.has(c) && isComplete(c, S.draw.get(c)));
      tipEl.textContent = `완성된 경로 ${done.length} / ${all.length}`;
      if (done.length === all.length && cfg.type !== 'match') submitProof(false);
    }
    function submitProof(fromDeclare) {
      const all = colorsOnBoard();
      const missing = all.filter((c) => !(S.draw.has(c) && isComplete(c, S.draw.get(c))));
      if (missing.length) { say(`아직 완성되지 않은 경로가 있어: ${missing.map(chip).join(', ')}`, 'warn'); return; }
      clearInterval(proofTimer);
      if (race) race.stop();
      if (cfg.type === 'match') {
        endMatch(true, fromDeclare ? '증명 성공! 코치의 불가능 선언은 틀렸어. 블러핑이었다면 성공한 셈이야.' : '증명 성공!');
      } else {
        const late = race && race.finished;
        const stars = late ? 1 : ctx.hints === 0 ? 3 : ctx.hints <= 2 ? 2 : 1;
        S.phase = 'done'; setActs('');
        say('모든 경로를 이었어. 경로가 서로 길을 내주는 순서를 생각하는 게 핵심이야.', 'good');
        ctx.finish({ win: true, stars, text: late ? '완성했지만 코치가 먼저 풀었어. 다음엔 더 빨리!' : '경로를 모두 이었어!' });
      }
    }
    async function proofFailed(fromDeclare, why) {
      clearInterval(proofTimer);
      S.phase = 'done'; setActs('');
      let r = S.aiReason;
      if (!r || r.status === 'unknown') r = await evalBoard(6000);
      if (!alive) return;
      if (r.status === 'solvable') { S.draw.clear(); S.solution = r.paths; render(); }
      endMatch(false, `${why} ${r.status === 'solvable' ? '사실 해답은 있었어. 판 다시 보기로 확인해 봐.' : reasonText(r.reason)}`);
    }

    function reasonText(reason) {
      if (!reason) return '';
      if (reason.type === 'trapped') {
        return `${chip(reason.color)} 말(${Math.floor(reason.cell / W) + 1}행 ${(reason.cell % W) + 1}열)은 사방이 막혀서 경로가 나갈 수 없어.`;
      }
      return '경로를 어떻게 배치해도 모두 이을 방법이 없어. 공간이 부족하거나 경로끼리 길을 막아.';
    }

    function endMatch(win, text, paths) {
      if (ctx.finished) return;
      S.phase = 'done'; clearInterval(proofTimer); setActs(''); renderPalette();
      if (paths) { S.solution = paths; render(); }
      say(win ? '좋은 판이었어. 판 다시 보기로 흐름을 복기해 봐.' : '이번 판의 교훈: ' + TIPS[(ctx.stage + ctx.hints) % TIPS.length], win ? 'good' : 'tip');
      const stars = ctx.hints === 0 ? 3 : ctx.hints <= 2 ? 2 : 1;
      ctx.finish({ win, stars, text });
    }

    // ── 판단 훈련 ──
    function startJudge(truth, reason) {
      S.phase = 'judge'; status();
      tipEl.textContent = '이 판의 모든 짝을 6칸 이상 경로로 이을 수 있을까?';
      setActs(`<button class="btn primary" id="yes">해답 있음</button><button class="btn" id="no">해답 없음 (불가능!)</button>`);
      acts.querySelector('#yes').onclick = () => {
        if (truth) { say('맞아, 해답이 있어. 그럼 직접 그려서 증명해 봐.', 'good'); startProof(0, false); race = createRace(ctx.raceEl, '코치 증명', 40000 + ctx.stage * 3000, () => alive && say('코치는 증명을 끝냈어. 너도 끝까지 그려 봐 (별 1개).', 'info')); }
        else { S.phase = 'done'; setActs(''); endMatch(false, `이 판은 해답이 없어. ${reasonText(reason)}`); }
      };
      acts.querySelector('#no').onclick = async () => {
        if (!truth) { say(`정답! ${reasonText(reason)}`, 'good'); S.phase = 'done'; setActs(''); const stars = ctx.hints === 0 ? 3 : 2; ctx.finish({ win: true, stars, text: '불가능을 정확히 알아봤어.' }); }
        else { const r = await evalBoard(3000); endMatch(false, '해답이 있었어. 판 다시 보기로 코치의 해답을 확인해 봐.', r.paths); }
      };
    }

    // ── 힌트 ──
    const doHint = async () => {
      if (S.phase === 'human') {
        S.hintLevel++; ctx.useHint(); status();
        if (S.hintLevel === 1) {
          say(TIPS[(ctx.stage + ctx.hints) % TIPS.length], 'tip');
        } else if (S.hintLevel === 2) {
          const r = S.evalCache || await evalBoard(2500);
          if (!alive) return;
          if (S.totalPlaced === 0) say('첫 수는 판 어디에 둬도 안전해. 가운데보다 벽 근처에 두면 나중에 상대 경로를 압박하기 좋아.', 'tip');
          else if (r.status === 'unsolvable') say(`지금 판에는 <b>해답이 없어</b>. ${reasonText(r.reason)} 선언할 타이밍이야!`, 'warn');
          else if (r.status === 'solvable') say(`지금 판에는 해답이 있어(여유 칸 약 ${r.room}개). 선언하면 져. 상대를 압박하는 수를 찾아봐.`, 'info');
          else say('나도 이 판의 해답을 찾지 못했어. 해답이 없을 가능성이 커. 선언해 볼 만한 판이야. 단, 확실하진 않아.', 'warn');
        } else {
          const mv = await worker.call('ai', W, H, S.cells.slice(), S.remain.slice(), needCount() - S.turnPlaced.length || 1, 3, 7 + ctx.hints);
          if (!alive) return;
          S.ghost = mv.pieces; render();
          say(`추천 수를 반투명하게 표시했어: ${mv.pieces.map((p) => chip(p.color)).join(', ')}. ${mv.status === 'safe' ? '해답을 유지하면서 여유 칸을 가장 줄이는 수야.' : '안전한 수가 안 보여. 블러핑할 수밖에 없는 상황이야.'}`, 'tip');
        }
      } else if (S.phase === 'prove') {
        ctx.useHint(); status();
        const r = await evalBoard(3000);
        if (!alive) return;
        if (r.status !== 'solvable') { say('지금은 나도 해답을 못 찾겠어…', 'warn'); return; }
        const todo = r.paths.find((p) => !(S.draw.has(p.color) && isComplete(p.color, S.draw.get(p.color))));
        if (todo) {
          for (const [c, cells] of [...S.draw]) if (c !== todo.color && cells.some((i) => todo.cells.includes(i))) S.draw.delete(c);
          S.draw.set(todo.color, todo.cells.slice()); render();
          say(`${chip(todo.color)} 경로 하나를 그려 줬어. 이 경로와 겹치던 선은 지웠어.`, 'tip');
          checkProofProgress();
        }
      } else if (S.phase === 'judge') {
        ctx.useHint(); status();
        say('확인 순서: ① 사방이 막힌 말이 있나? ② 같은 색 두 말이 빈 칸으로 이어지나? ③ 서로 엇갈린 쌍들이 공간을 나눠 쓸 수 있나?', 'tip');
      }
    };

    // ── 시작 ──
    (async () => {
      const seed = Math.floor(ctx.rng.next() * 1e9);
      if (cfg.type === 'proof') {
        const g = await worker.call('genSolvable', W, H, cfg.colors, seed, cfg.unpaired);
        if (!alive) return;
        S.cells = g.cells; render();
        say(ctx.stage === 1
          ? '컬러링크에 온 걸 환영해! 먼저 경로 그리기부터 연습하자. 같은 색 말 하나를 누른 채로 끌어서 짝까지 이어 봐. <b>양 끝 포함 6칸 이상</b>, 다른 선과 겹치면 안 돼.'
          : `경로 그리기 연습 ${ctx.stage}. ${cfg.unpaired ? '짝 없는 말이 있어. 그 말에서 6칸을 그리고 손을 떼면 그 자리에 짝이 놓여.' : '선끼리 길을 막지 않는 순서를 생각해 봐.'}`, 'info');
        race = createRace(ctx.raceEl, '코치 증명', 30000 + ctx.stage * 6000, () => alive && say('코치가 먼저 다 이었어. 너도 완성하면 별 1개로 클리어야.', 'info'));
        startProof(0, false);
      } else if (cfg.type === 'judge') {
        const truth = ctx.rng.next() < 0.5;
        let g = truth ? await worker.call('genSolvable', W, H, cfg.colors, seed, 0) : await worker.call('genUnsolvable', W, H, cfg.colors, seed);
        let actual = truth;
        if (!g) { g = await worker.call('genSolvable', W, H, cfg.colors, seed, 0); actual = true; }
        if (!alive) return;
        S.cells = g.cells; render();
        say(ctx.stage === 11 ? '이제 판단 훈련이야. 실전에서 "불가능!"을 외칠지 말지 정하는 감각을 기르는 단계지. 판을 보고 해답이 있는지 판단해 봐.' : '이 판, 이을 수 있을까?', 'info');
        startJudge(actual, g.reason);
      } else {
        render();
        const humanFirst = ctx.stage % 2 === 1;
        say(`실전이야. ${W}×${H} 판, 색 ${cfg.colors}가지(각 2개), 코치 레벨 ${cfg.level}. ${humanFirst ? '네가 먼저 1개를 놓아.' : '내가 먼저 1개를 놓을게.'}`, 'info');
        if (ctx.stage === 21) say('실전 전략의 기본: 내 차례에는 <b>해답을 유지하면서</b> 남는 공간을 줄이고, 상대가 막힌 판을 만들면 <b>선언</b>으로 잡아.', 'tip');
        if (humanFirst) startHumanTurn(); else aiTurn();
      }
    })().catch((e) => { console.error(e); say('준비 중 오류가 났어. 새로고침해 줘.', 'bad'); });

    return {
      hint: () => doHint(),
      destroy() { alive = false; worker.terminate(); clearInterval(proofTimer); race && race.stop(); },
    };
  },
};
