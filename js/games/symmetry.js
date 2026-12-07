// 대칭 도형 맞추기 (데블스 플랜 3 유배지 '대칭 퍼즐' 모티브)
import { createRace } from '../core.js';

const PCOL = ['#e0313f', '#7cc0e8', '#f0b54a', '#5fd39a', '#b48ce8', '#ff8fa3'];
const norm = (cells) => { const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1])); return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]); };
const rot = (cells) => norm(cells.map(([x, y]) => [-y, x]));
const flip = (cells) => norm(cells.map(([x, y]) => [-x, y]));
const K = (x, y) => x + ',' + y;

export function config(s) {
  const P = s <= 10 ? 2 : s <= 30 ? 3 : s <= 55 ? 4 : s <= 80 ? 5 : 6;
  return { P, flip: s > 40, diag: s > 60, B: P >= 5 ? 12 : 10 };
}

// 대칭 도형을 먼저 키우고 조각으로 자른다 → 해답이 반드시 있다
export function generate(cfg, rng) {
  for (let tries = 0; tries < 500; tries++) {
    const axis = cfg.diag && rng.chance(0.4) ? 'diag' : rng.pick(['between', 'on']);
    const mir = axis === 'diag' ? ([x, y]) => [y, x] : axis === 'between' ? ([x, y]) => [-1 - x, y] : ([x, y]) => [-x, y];
    const S = new Map();
    const add = (c) => { S.set(K(...c), c); const m = mir(c); S.set(K(...m), m); };
    add(axis === 'between' ? [0, 0] : [0, 0]);
    const target = cfg.P * rng.int(3, 4) + rng.int(0, 2);
    while (S.size < target) {
      const cells = [...S.values()];
      const [x, y] = rng.pick(cells);
      const [dx, dy] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      const c = [x + dx, y + dy];
      if (!S.has(K(...c))) add(c);
    }
    // 조각으로 나누기
    const cells = [...S.values()];
    const owner = new Map();
    const seeds = rng.shuffle(cells.slice()).slice(0, cfg.P);
    seeds.forEach((c, i) => owner.set(K(...c), i));
    let grew = true;
    while (owner.size < cells.length && grew) {
      grew = false;
      for (const i of rng.shuffle([...Array(cfg.P).keys()])) {
        const mine = cells.filter((c) => owner.get(K(...c)) === i);
        const front = [];
        for (const [x, y] of mine) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(x + dx, y + dy); if (S.has(k) && !owner.has(k)) front.push(k); }
        if (front.length && mine.length < 6) { owner.set(rng.pick(front), i); grew = true; }
      }
    }
    if (owner.size < cells.length) continue;
    const pieces = Array.from({ length: cfg.P }, (_, i) => cells.filter((c) => owner.get(K(...c)) === i));
    if (pieces.some((p) => p.length < 2 || p.length > 6)) continue;
    // 조각 수가 같은 두 조각이 서로 거울상이기만 한 너무 쉬운 경우는 2조각 단계에서만 허용
    const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
    const solution = pieces.map((p) => { const n = norm(p); const ox = Math.min(...p.map((c) => c[0])) - mx, oy = Math.min(...p.map((c) => c[1])) - my; return { shape: n, ox, oy }; });
    return { axis, solution, size: cells.length };
  }
  return null;
}

export function symmetryOf(cells) {
  if (!cells.length) return { ok: false, miss: Infinity };
  const set = new Set(cells.map((c) => K(...c)));
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const tests = [
    ['세로축', ([x, y]) => [x0 + x1 - x, y]],
    ['가로축', ([x, y]) => [x, y0 + y1 - y]],
  ];
  if (x1 - x0 === y1 - y0) {
    tests.push(['↘ 대각선', ([x, y]) => [x0 + (y - y0), y0 + (x - x0)]]);
    tests.push(['↙ 대각선', ([x, y]) => [x0 + (y1 - y), y0 + (x1 - x)]]);
  }
  let best = { ok: false, miss: Infinity };
  for (const [name, f] of tests) {
    const miss = cells.filter((c) => !set.has(K(...f(c)))).length;
    if (miss < best.miss) best = { ok: miss === 0, miss, name };
  }
  return best;
}
function connected(cells) {
  const set = new Set(cells.map((c) => K(...c)));
  const seen = new Set([K(...cells[0])]); const q = [cells[0]];
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = K(x + dx, y + dy); if (set.has(k) && !seen.has(k)) { seen.add(k); q.push([x + dx, y + dy]); } } }
  return seen.size === cells.length;
}

export default {
  id: 'symmetry',
  title: '대칭 도형 맞추기',
  short: '주어진 조각을 모두 이어 붙여, 한 번 접었을 때 양쪽이 꼭 겹치는 대칭 도형을 만들어. 대칭축도 네가 찾아야 해.',
  skills: ['spatial', 'abstract', 'focus'],
  art: `<svg viewBox="0 0 200 120"><line x1="100" y1="6" x2="100" y2="114" stroke="#f2ece4" stroke-dasharray="5 5"/><g stroke="#0f0d11" stroke-width="2"><rect x="60" y="20" width="20" height="20" fill="#e0313f"/><rect x="80" y="20" width="20" height="20" fill="#e0313f"/><rect x="80" y="40" width="20" height="20" fill="#e0313f"/><rect x="100" y="20" width="20" height="20" fill="#7cc0e8"/><rect x="120" y="20" width="20" height="20" fill="#7cc0e8"/><rect x="100" y="40" width="20" height="20" fill="#7cc0e8"/><rect x="80" y="60" width="20" height="20" fill="#f0b54a"/><rect x="100" y="60" width="20" height="20" fill="#f0b54a"/><rect x="80" y="80" width="20" height="20" fill="#f0b54a"/><rect x="100" y="80" width="20" height="20" fill="#f0b54a"/></g></svg>`,
  rules: [
    '조각(격자 블록) 몇 개가 주어져. <b>모든 조각을 겹치지 않게 이어 붙여 하나의 도형</b>을 만들어야 해.',
    '완성한 도형은 <b>한 번 접었을 때 양쪽이 정확히 겹치는</b> 선대칭 도형이어야 해. 목표 그림은 없고, 대칭축(세로·가로·대각선)도 스스로 찾아야 해.',
    '조각은 R 키나 버튼으로 90° 돌릴 수 있어. 스테이지 41부터는 F 키로 <b>뒤집기</b>도 가능하고, 61부터는 대각선 대칭이 정답인 판도 나와.',
    '원작은 먼저 완성하고 벨을 누르는 쪽이 이기는 대결이었어. 여기서는 코치가 같은 조각으로 경쟁해.',
    '조작: 아래 조각을 누르고 판 위 칸을 눌러 놓아. 놓인 조각을 누르면 다시 집어 들 수 있어.',
  ],
  bands: [
    { from: 1, to: 10, label: '조각 2개' }, { from: 11, to: 30, label: '조각 3개' }, { from: 31, to: 55, label: '조각 4개 · 41부터 뒤집기' }, { from: 56, to: 80, label: '조각 5개 · 61부터 대각선' }, { from: 81, to: 100, label: '조각 6개' },
  ],

  mount(root, ctx) {
    const cfg = config(ctx.stage);
    const rng = ctx.rng;
    const say = ctx.coach.say;
    const gen = generate(cfg, rng);
    const B = cfg.B, CS = 40;
    const pieces = gen.solution.map((s, i) => {
      let shape = s.shape;
      for (let r = rng.int(0, 3); r > 0; r--) shape = rot(shape);
      if (cfg.flip && rng.chance(0.5)) shape = flip(shape);
      return { id: i, shape, at: null };
    });
    let held = pieces[0].id, hover = null, done = false;

    root.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:12px">
      <svg id="bd" viewBox="0 0 ${B * CS} ${B * CS}" style="width:100%;max-width:min(520px,70vh);touch-action:none;background:#120f15;border-radius:12px"></svg>
      <div class="row" style="justify-content:center"><button class="btn sm" id="rot">회전 (R)</button>${cfg.flip ? '<button class="btn sm" id="flp">뒤집기 (F)</button>' : ''}<button class="btn sm ghost" id="back">판 비우기</button></div>
      <div id="tray" class="row" style="justify-content:center;gap:10px"></div></div>`;
    const bd = root.querySelector('#bd'), tray = root.querySelector('#tray');

    const occupied = (except) => {
      const m = new Map();
      for (const p of pieces) if (p.at && p.id !== except) for (const [x, y] of p.shape) m.set(K(p.at[0] + x, p.at[1] + y), p.id);
      return m;
    };
    const fits = (p, at) => { const occ = occupied(p.id); return p.shape.every(([x, y]) => { const X = at[0] + x, Y = at[1] + y; return X >= 0 && Y >= 0 && X < B && Y < B && !occ.has(K(X, Y)); }); };
    const pieceSvg = (shape, color, ox, oy, s, op = 1, stroke = '#0f0d11') => shape.map(([x, y]) => `<rect x="${(ox + x) * s + 1}" y="${(oy + y) * s + 1}" width="${s - 2}" height="${s - 2}" rx="4" fill="${color}" opacity="${op}" stroke="${stroke}" stroke-width="2"/>`).join('');

    function render() {
      let s = '';
      for (let i = 0; i <= B; i++) s += `<line x1="${i * CS}" y1="0" x2="${i * CS}" y2="${B * CS}" stroke="#2a2430"/><line x1="0" y1="${i * CS}" x2="${B * CS}" y2="${i * CS}" stroke="#2a2430"/>`;
      for (const p of pieces) if (p.at) s += pieceSvg(p.shape, PCOL[p.id], p.at[0], p.at[1], CS);
      const hp = pieces.find((p) => p.id === held);
      if (hp && hover && !done) s += pieceSvg(hp.shape, PCOL[hp.id], hover[0], hover[1], CS, fits(hp, hover) ? 0.5 : 0.22, '#fff');
      if (done && sym.ok) s += axisLine();
      bd.innerHTML = s;
      tray.innerHTML = pieces.filter((p) => !p.at).map((p) => {
        const w = Math.max(...p.shape.map((c) => c[0])) + 1, h = Math.max(...p.shape.map((c) => c[1])) + 1;
        return `<button class="btn" data-p="${p.id}" aria-pressed="${p.id === held}" style="padding:8px;border:2px solid ${p.id === held ? '#fff' : 'var(--line)'}"><svg width="${w * 22}" height="${h * 22}" viewBox="0 0 ${w * 22} ${h * 22}">${pieceSvg(p.shape, PCOL[p.id], 0, 0, 22)}</svg></button>`;
      }).join('') || '<span style="color:var(--mute)">모든 조각을 놓았어</span>';
      ctx.setStatus(`<span class="pill">조각 <b>${pieces.filter((p) => p.at).length}</b>/${pieces.length}</span><span class="pill">칸 <b>${gen.size}</b></span>${cfg.flip ? '<span class="pill">뒤집기 가능</span>' : ''}<span class="pill">힌트 <b>${ctx.hints}</b></span>`);
    }
    let sym = { ok: false };
    function axisLine() {
      const cells = []; for (const p of pieces) for (const [x, y] of p.shape) cells.push([p.at[0] + x, p.at[1] + y]);
      const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
      const x0 = Math.min(...xs) * CS, x1 = (Math.max(...xs) + 1) * CS, y0 = Math.min(...ys) * CS, y1 = (Math.max(...ys) + 1) * CS;
      const st = 'stroke="#fff" stroke-width="3" stroke-dasharray="8 6"';
      if (sym.name === '세로축') return `<line x1="${(x0 + x1) / 2}" y1="${y0 - 10}" x2="${(x0 + x1) / 2}" y2="${y1 + 10}" ${st}/>`;
      if (sym.name === '가로축') return `<line x1="${x0 - 10}" y1="${(y0 + y1) / 2}" x2="${x1 + 10}" y2="${(y0 + y1) / 2}" ${st}/>`;
      if (sym.name === '↘ 대각선') return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" ${st}/>`;
      return `<line x1="${x1}" y1="${y0}" x2="${x0}" y2="${y1}" ${st}/>`;
    }
    const cellAt = (e) => { const r = bd.getBoundingClientRect(); return [Math.floor(((e.clientX - r.left) / r.width) * B), Math.floor(((e.clientY - r.top) / r.height) * B)]; };
    bd.addEventListener('pointermove', (e) => { if (done) return; const c = cellAt(e); if (!hover || c[0] !== hover[0] || c[1] !== hover[1]) { hover = c; render(); } });
    bd.addEventListener('pointerleave', () => { hover = null; render(); });
    bd.addEventListener('click', (e) => {
      if (done) return;
      const c = cellAt(e);
      const owner = occupied(-1).get(K(...c));
      const hp = pieces.find((p) => p.id === held);
      if (hp && fits(hp, c)) { hp.at = c; held = pieces.find((p) => !p.at)?.id ?? null; hover = null; render(); check(); return; }
      if (owner !== undefined) { const p = pieces[owner]; p.at = null; held = p.id; render(); return; }
      if (hp) say('그 자리에는 놓을 수 없어. 다른 조각과 겹치거나 판 밖으로 나가.', 'warn');
    });
    tray.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { held = +b.dataset.p; render(); } });
    const doRot = () => { const p = pieces.find((q) => q.id === held); if (p) { p.shape = rot(p.shape); render(); } };
    const doFlip = () => { if (!cfg.flip) return; const p = pieces.find((q) => q.id === held); if (p) { p.shape = flip(p.shape); render(); } };
    root.querySelector('#rot').onclick = doRot;
    root.querySelector('#flp')?.addEventListener('click', doFlip);
    root.querySelector('#back').onclick = () => { if (done) return; pieces.forEach((p) => (p.at = null)); held = 0; render(); };
    const onKey = (e) => { if (e.key === 'r' || e.key === 'R' || e.key === 'ㄱ') doRot(); if (e.key === 'f' || e.key === 'F' || e.key === 'ㄹ') doFlip(); };
    document.addEventListener('keydown', onKey);

    function check() {
      if (pieces.some((p) => !p.at)) return;
      const cells = []; for (const p of pieces) for (const [x, y] of p.shape) cells.push([p.at[0] + x, p.at[1] + y]);
      if (!connected(cells)) { say('조각이 모두 이어져 있지 않아. 하나의 도형이 되도록 붙여 줘.', 'warn'); return; }
      sym = symmetryOf(cells);
      if (!sym.ok) { say(`아직 대칭이 아니야. ${sym.name} 기준으로 맞지 않는 칸이 ${sym.miss}개야. 그 축을 기준으로 생각해 봐.`, 'warn'); return; }
      done = true; race.stop(); render();
      const late = race.finished;
      const stars = late ? 1 : ctx.hints === 0 ? 3 : ctx.hints <= 2 ? 2 : 1;
      say(`완성! <b>${sym.name}</b> 대칭이야. 조각을 머릿속으로 돌려 보는 게 공간지각 훈련의 핵심이야.`, 'good');
      ctx.finish({ win: true, stars, text: late ? '완성했지만 코치가 먼저 벨을 눌렀어.' : `${sym.name} 대칭 도형 완성!` });
    }

    let hl = 0;
    function hint() {
      if (done) return;
      hl++; ctx.useHint(); render();
      if (hl === 1) {
        const odd = gen.size % 2;
        say(`전체 칸 수는 ${gen.size}개야. ${odd ? '홀수니까 <b>대칭축 위에 놓이는 칸</b>이 반드시 있어(축이 칸 한가운데를 지나).' : '짝수라서 축이 칸 사이를 지나는 경우가 많아.'} ${gen.axis === 'diag' ? '이번 판은 <b>대각선</b> 대칭이 정답이야. 도형의 가로·세로 크기가 같아야 해.' : '세로나 가로 대칭으로 풀 수 있어.'} 크기가 같은 조각끼리는 축을 사이에 두고 마주 보는 짝일 가능성이 높아.`, 'tip');
        return;
      }
      // 해답 조각을 하나씩 정위치에 놓아 준다 (판 가운데 기준)
      const w = Math.max(...gen.solution.flatMap((s) => s.shape.map((c) => c[0] + s.ox))) + 1, h = Math.max(...gen.solution.flatMap((s) => s.shape.map((c) => c[1] + s.oy))) + 1;
      const bx = Math.floor((B - w) / 2), by = Math.floor((B - h) / 2);
      const k = Math.min(pieces.length, hl - 1);
      pieces.forEach((p) => (p.at = null));
      for (let i = 0; i < k; i++) { pieces[i].shape = gen.solution[i].shape; pieces[i].at = [bx + gen.solution[i].ox, by + gen.solution[i].oy]; }
      held = pieces.find((p) => !p.at)?.id ?? null;
      render();
      say(`해답 조각 ${k}개를 제자리에 놓았어. 나머지 조각을 어떻게 돌려야 맞을지 봐.`, 'tip');
      check();
    }

    const d = ctx.stage / 100;
    const race = createRace(ctx.raceEl, '코치 조립', (cfg.P * (12000 - 5000 * d) + 15000) * (cfg.flip ? 1.2 : 1), () => !done && say('<b>땡!</b> 코치가 먼저 벨을 눌렀어. 너도 완성하면 별 1개로 클리어야.', 'info'));
    if (ctx.stage === 1) say('대칭 퍼즐이야! 조각을 모두 붙여서 <b>반으로 접으면 꼭 겹치는</b> 도형을 만들어. 목표 그림은 없어. 어떤 대칭 도형이든 돼. 조각을 누르고 판을 눌러 놓아 봐.', 'info');
    else if (ctx.stage === 41) say('이제 조각을 <b>뒤집을 수</b> 있어(F). 거울상 조각을 알아보는 눈이 필요해.', 'info');
    else if (ctx.stage === 61) say('대각선 대칭이 나오기 시작해. 도형을 45° 기울여 상상해 봐.', 'info');
    else say(`조각 ${cfg.P}개, 총 ${gen.size}칸. 코치도 조립을 시작했어.`, 'info');
    render();
    return { hint, destroy() { race.stop(); document.removeEventListener('keydown', onKey); } };
  },
};
