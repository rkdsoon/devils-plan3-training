// 수식 신호등 (데블스 플랜 3 결승 3회전 '수식 신호등' 모티브)
// 9칸 정답 수식을 서로 숨기고, 매 라운드 동시에 수식을 내서 빨강/노랑/초록 신호로 상대 수식을 맞힌다.
import { esc } from '../core.js';

export const LEN = 9;
const OPS = '+-×÷^=';
export const SYMS = '0123456789+-×÷^=';
const isOp = (c) => OPS.includes(c);

// ── 수식 계산 ── 우선순위: ^ (오른쪽 결합) > ×÷ > +-
function parseExpr(s) {
  if (!s.length || isOp(s[0]) || isOp(s[s.length - 1])) return null;
  for (let i = 1; i < s.length; i++) if (isOp(s[i]) && isOp(s[i - 1])) return null;
  const toks = [];
  let num = '';
  for (const c of s) {
    if (isOp(c)) { toks.push(num); toks.push(c); num = ''; } else num += c;
  }
  toks.push(num);
  for (let i = 0; i < toks.length; i += 2) if (toks[i].length > 1 && toks[i][0] === '0') return null; // 0으로 시작하는 수 금지
  let i = 0;
  const power = () => {
    const base = +toks[i]; i++;
    if (toks[i] === '^') { i++; const e = power(); if (e === null) return null; const v = Math.pow(base, e); return Number.isFinite(v) ? v : null; }
    return base;
  };
  const term = () => {
    let v = power(); if (v === null) return null;
    while (toks[i] === '×' || toks[i] === '÷') {
      const op = toks[i]; i++;
      const r = power(); if (r === null) return null;
      if (op === '÷') { if (r === 0) return null; v /= r; } else v *= r;
    }
    return v;
  };
  let v = term(); if (v === null) return null;
  while (toks[i] === '+' || toks[i] === '-') {
    const op = toks[i]; i++;
    const r = term(); if (r === null) return null;
    v = op === '+' ? v + r : v - r;
  }
  return v;
}
const near = (a, b) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
// 원작의 정답 수식 조건: 9칸, 등호 1개 이상, 성립, 기호 연속 금지, 0으로 시작하는 수 금지
export function checkEquation(s) {
  if (s.length !== LEN) return '9칸을 모두 채워야 해.';
  if (![...s].every((c) => SYMS.includes(c))) return '쓸 수 없는 문자가 있어.';
  if (!s.includes('=')) return '등호(=)가 1개 이상 있어야 해.';
  const parts = s.split('=');
  const vals = parts.map(parseExpr);
  if (vals.some((v) => v === null)) return '기호가 이웃하거나, 0으로 시작하는 수가 있거나, 계산할 수 없는 부분이 있어.';
  if (!vals.every((v) => near(v, vals[0]))) return '수식이 성립하지 않아.';
  return null;
}

// 신호: 2 = 초록, 1 = 노랑, 0 = 빨강. 초록을 먼저 칠하고, 남은 개수만큼 앞에서부터 노랑
export function signal(guess, secret) {
  const res = Array(LEN).fill(0);
  const left = {};
  for (let i = 0; i < LEN; i++) { if (guess[i] === secret[i]) res[i] = 2; else left[secret[i]] = (left[secret[i]] || 0) + 1; }
  for (let i = 0; i < LEN; i++) if (res[i] !== 2 && left[guess[i]]) { res[i] = 1; left[guess[i]]--; }
  return res;
}

// ── 단서 정리 ──
export function constraints(history) {
  const fixed = Array(LEN).fill(null), banned = Array.from({ length: LEN }, () => new Set());
  const minC = {}, maxC = {};
  for (const { g, r } of history) {
    const cnt = {}, red = new Set();
    for (let i = 0; i < LEN; i++) {
      if (r[i] === 2) fixed[i] = g[i];
      else banned[i].add(g[i]);
      if (r[i] > 0) cnt[g[i]] = (cnt[g[i]] || 0) + 1; else red.add(g[i]);
    }
    for (const c in cnt) minC[c] = Math.max(minC[c] || 0, cnt[c]);
    for (const c of red) maxC[c] = Math.min(maxC[c] ?? 99, cnt[c] || 0);
  }
  return { fixed, banned, minC, maxC };
}
export const consistent = (s, history) => history.every(({ g, r }) => signal(g, s).every((v, i) => v === r[i]));

// 단서를 만족하는 수식을 찾는다 (무작위 순서 깊이 우선 탐색 + 계산 예산). 못 찾으면 null
export function findCandidate(history, rng, budget = 400000) {
  const { fixed, banned, minC, maxC } = constraints(history);
  const allowed = [];
  for (let i = 0; i < LEN; i++) {
    if (fixed[i]) { allowed.push([fixed[i]]); continue; }
    const a = [...SYMS].filter((c) => !banned[i].has(c) && (maxC[c] ?? 99) > 0);
    allowed.push(rng.shuffle(a));
  }
  const cnt = {};
  const buf = [];
  let nodes = 0;
  const need = () => { let k = 0; for (const c in minC) k += Math.max(0, minC[c] - (cnt[c] || 0)); return k; };
  const dfs = (i) => {
    if (++nodes > budget) return null;
    if (i === LEN) {
      const s = buf.join('');
      if (!s.includes('=') || checkEquation(s)) return null;
      return consistent(s, history) ? s : null;
    }
    if (need() > LEN - i) return null;
    for (const c of allowed[i]) {
      const prev = buf[i - 1];
      if (isOp(c) && (i === 0 || i === LEN - 1 || isOp(prev))) continue;
      if (!isOp(c) && prev === '0' && (i === 1 || isOp(buf[i - 2]))) continue; // 0으로 시작하는 여러 자리 수
      if ((cnt[c] || 0) + 1 > (maxC[c] ?? 99)) continue;
      buf[i] = c; cnt[c] = (cnt[c] || 0) + 1;
      const r = dfs(i + 1);
      cnt[c]--;
      if (r) return r;
      if (nodes > budget) return null;
    }
    return null;
  };
  return dfs(0);
}

// 코치의 정답 수식 만들기: 스테이지가 오를수록 ^, 등호 2개, 경우의 수가 많은 꼴이 나온다
function randExpr(rng, len, ops) {
  for (let t = 0; t < 200; t++) {
    let s = '';
    while (s.length < len) {
      const room = len - s.length;
      if (s.length && !isOp(s[s.length - 1]) && room >= 2 && rng.chance(0.38)) s += rng.pick(ops);
      else s += s.length && !isOp(s[s.length - 1]) && s[s.length - 1] === '0' && (s.length === 1 || isOp(s[s.length - 2])) ? rng.pick('+-×') : String(rng.int(s.length && !isOp(s[s.length - 1]) ? 0 : 1, 9));
    }
    if (!isOp(s[s.length - 1]) && parseExpr(s) !== null) return s;
  }
  return null;
}
export function makeSecret(n, rng) {
  const ops = n <= 20 ? '+-' : n <= 45 ? '+-×÷' : '+-×÷^';
  for (let t = 0; t < 4000; t++) {
    if (n > 75 && rng.chance(0.35)) {
      // 등호 2개: 식=수=식 꼴 (예: 2^2=4=2+2)
      const a = rng.int(3, 4);
      const x = randExpr(rng, a, ops); if (!x || !/[^0-9]/.test(x)) continue;
      const v = parseExpr(x); if (!Number.isInteger(v) || v < 0) continue;
      const y = String(v), c = LEN - a - y.length - 2;
      if (c < 3) continue;
      for (let k = 0; k < 300; k++) {
        const z = randExpr(rng, c, ops);
        if (z && /[^0-9]/.test(z) && near(parseExpr(z), v)) { const s = rng.chance(0.5) ? `${x}=${y}=${z}` : `${y}=${x}=${z}`; if (!checkEquation(s)) return s; }
      }
      continue;
    }
    const lhs = rng.int(4, 6);
    const e = randExpr(rng, lhs, ops);
    if (!e || !/[^0-9]/.test(e)) continue; // 연산 기호가 하나는 있어야 한다
    const v = parseExpr(e);
    if (!Number.isInteger(v) || v < 0) continue;
    const rhs = String(v);
    if (rhs.length !== LEN - lhs - 1) continue;
    const s = rng.chance(n > 50 ? 0.4 : 0.1) ? `${rhs}=${e}` : `${e}=${rhs}`;
    if (!checkEquation(s)) return s;
  }
  return '105-87=18';
}
const OPENERS = ['108-94=14', '67+35=102'];

const COL = ['#5a2a30', '#8a6a1e', '#1f6b45'];
const NAME = ['빨강', '노랑', '초록'];

export default {
  id: 'equation',
  title: '수식 신호등',
  short: '서로 9칸짜리 수식을 숨기고, 빨강·노랑·초록 신호만 보고 상대 수식을 먼저 맞혀. 결승전 마지막 게임이었던 계산과 추론의 대결이야.',
  skills: ['math', 'abstract', 'strategy'],
  art: `<svg viewBox="0 0 200 120"><g font-family="Noto Sans KR" font-weight="700" font-size="16" text-anchor="middle">${'47=2^5+15'.split('').map((c, i) => `<rect x="${10 + i * 20}" y="44" width="18" height="30" rx="4" fill="${['#1f6b45', '#8a6a1e', '#1f6b45', '#5a2a30', '#1f6b45', '#8a6a1e', '#1f6b45', '#5a2a30', '#1f6b45'][i]}"/><text x="${19 + i * 20}" y="65" fill="#f2ece4">${c}</text>`).join('')}</g></svg>`,
  rules: [
    '두 사람은 각자 <b>9칸짜리 정답 수식</b>을 몰래 정해. 0~9와 ＋ － × ÷ = ^를 쓸 수 있고 같은 문자를 여러 번 써도 돼.',
    '정답 수식은 <b>성립</b>해야 하고 등호가 1개 이상 있어야 해. 기호를 연속으로 쓰거나, 0으로 시작하는 수(05)를 쓰거나, 곱셈 기호를 빼먹는 건 안 돼. 계산 순서는 ^ → ×÷ → ＋－야(0^0 같은 애매한 식은 피하는 게 좋아).',
    '매 라운드 두 사람이 <b>동시에</b> 아무 9칸을 내. 추리용 수식은 성립하지 않아도 돼. 칸마다 <b>초록</b>(그 자리에 있음) · <b>노랑</b>(있지만 자리가 다름) · <b>빨강</b>(없음)이 공개돼.',
    '같은 문자를 정답보다 많이 내면 초록을 먼저 칠하고, 남은 개수만큼 앞쪽부터 노랑, 나머지는 빨강이야.',
    '모든 칸이 초록이면 승리. 같은 라운드에 둘 다 맞히면 무승부야. 12라운드 안에 아무도 못 맞혀도 무승부.',
    '원작 해설처럼 <b>경우의 수가 많은 수식</b>(예: 0=0×ABCDE, 등호 2개)이 숨기기 좋아. 코치는 단서에 맞는 수식을 찾아 추리하는데, 경우의 수가 많을수록 오래 걸려.',
  ],
  bands: [
    { from: 1, to: 20, label: '＋－만 쓰는 코치 수식' }, { from: 21, to: 45, label: '×÷ 추가' }, { from: 46, to: 75, label: '^ 추가 · 수식이 등호 오른쪽에도' }, { from: 76, to: 100, label: '등호 2개 · 코치 고수' },
  ],

  mount(root, ctx) {
    const n = ctx.stage;
    const L = (n - 1) / 99;
    const say = ctx.coach.say;
    const rng = ctx.rng;
    const secretAI = makeSecret(n, rng);
    let secretMe = null, round = 0, over = false, hintLv = 0;
    const mine = [], theirs = []; // {g, r}
    let draft = '';
    const MAXR = 12;
    const budget = Math.round(150000 + 1400000 * L);

    root.innerHTML = `<div id="eq" style="display:flex;flex-direction:column;gap:14px"></div>`;
    const box = root.querySelector('#eq');

    const tile = (c, r, big = true) => `<span style="display:inline-flex;align-items:center;justify-content:center;width:${big ? 40 : 26}px;height:${big ? 44 : 28}px;border-radius:7px;font-weight:800;font-size:${big ? 20 : 14}px;background:${r === undefined ? '#26212b' : COL[r]};border:1px solid ${r === undefined ? 'var(--line)' : 'transparent'}">${c ? esc(c) : ''}</span>`;
    const rowHtml = (s, r, big) => `<div style="display:flex;gap:4px">${[...Array(LEN)].map((_, i) => tile(s[i] || '', r ? r[i] : undefined, big)).join('')}</div>`;
    const keypad = () => `<div style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;max-width:440px">${[...SYMS].map((c) => `<button class="btn sm" data-k="${c}" style="font-weight:800;font-size:17px;padding:4px 0">${c}</button>`).join('')}<button class="btn sm" data-k="back" style="grid-column:span 4">지우기</button><button class="btn sm primary" data-k="enter" style="grid-column:span 4">제출</button></div>`;

    function render() {
      if (!secretMe) {
        box.innerHTML = `<h3 style="font-size:22px;margin:0">내 정답 수식을 정해</h3>
          <p style="color:var(--mute);margin:0">코치가 이 수식을 맞히려고 할 거야. 9칸, 성립, 등호 1개 이상.</p>
          ${rowHtml(draft, null, true)}${keypad()}`;
      } else {
        box.innerHTML = `<div class="row" style="justify-content:space-between"><h3 style="font-size:20px;margin:0">코치 수식 맞히기</h3><span class="pill">라운드 <b>${Math.min(round + 1, MAXR)}</b>/${MAXR}</span></div>
          <div style="display:flex;flex-direction:column;gap:5px">${mine.map((h) => rowHtml(h.g, h.r, true)).join('')}${over ? '' : rowHtml(draft, null, true)}</div>
          ${over ? '' : keypad()}
          <details class="rules" style="margin:0" ${theirs.length ? 'open' : ''}><summary>코치의 추리 · 내 수식 <b style="letter-spacing:2px">${esc(secretMe)}</b></summary><div style="display:flex;flex-direction:column;gap:4px;margin-top:8px">${theirs.map((h) => (h.g ? rowHtml(h.g, h.r, false) : '<span style="color:var(--mute);font-size:13px">이번 라운드엔 단서에 맞는 식을 못 찾아 제출하지 못했어</span>')).join('') || '<span style="color:var(--mute)">아직 없음</span>'}</div></details>`;
      }
      box.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => key(b.dataset.k)));
      ctx.setStatus(`<span class="pill">라운드 <b>${round + 1}</b></span><span class="pill">힌트 <b>${ctx.hints}</b></span>`);
    }
    function key(k) {
      if (over) return;
      if (k === 'back') draft = draft.slice(0, -1);
      else if (k === 'enter') return submit();
      else if (draft.length < LEN) draft += k;
      render();
    }
    const onKey = (e) => {
      if (over || e.ctrlKey || e.metaKey) return;
      const map = { '*': '×', x: '×', X: '×', '/': '÷', Enter: 'enter', Backspace: 'back' };
      const k = map[e.key] || e.key;
      if (k === 'enter' || k === 'back' || (SYMS.includes(k) && k.length === 1)) { e.preventDefault(); key(k); }
    };
    document.addEventListener('keydown', onKey);

    function submit() {
      if (!secretMe) {
        const err = checkEquation(draft);
        if (err) { say(err, 'warn'); return; }
        secretMe = draft; draft = '';
        const digits = new Set(secretMe.replace(/[^0-9]/g, '')).size;
        say(`정답 수식 <b>${esc(secretMe)}</b> 확정. ${secretMe.split('=').length > 2 ? '등호 2개는 상대가 "등호 하나"라고 착각하게 만드는 좋은 트릭이야.' : digits >= 6 ? '서로 다른 숫자가 많아서 맞히기 까다로울 거야.' : '숫자 종류가 적으면 상대가 빨리 좁힐 수 있어.'} 이제 코치의 수식을 맞혀 봐.`, 'info');
        say('추리 수식은 성립하지 않아도 돼. 처음 두 라운드는 <b>서로 다른 숫자와 기호를 최대한 많이</b> 넣어서 빨강을 걸러 내는 게 정석이야.', 'tip');
        render();
        return;
      }
      if (draft.length !== LEN) { say('9칸을 모두 채워서 내야 해.', 'warn'); return; }
      const g = draft; draft = '';
      mine.push({ g, r: signal(g, secretAI) });
      // 코치도 같은 라운드에 제출
      let ag;
      if (round < OPENERS.length) ag = OPENERS[round];
      else {
        // 낮은 레벨 코치는 최근 라운드 단서를 늦게 반영한다 (입문 2라운드, 중급 1라운드 늦게)
        const known = theirs.filter((h) => h.g);
        const lag = L < 0.3 ? 2 : L < 0.6 ? 1 : 0;
        const hist = known.slice(0, Math.max(1, known.length - lag));
        ag = findCandidate(hist, rng, budget);
      }
      theirs.push(ag ? { g: ag, r: signal(ag, secretMe) } : { g: null, r: null });
      round++;
      const meWin = mine[mine.length - 1].r.every((v) => v === 2);
      const aiWin = ag && theirs[theirs.length - 1].r.every((v) => v === 2);
      const r = mine[mine.length - 1].r;
      if (meWin && aiWin) { over = true; render(); say(`둘 다 ${round}라운드에 맞혔어. 무승부야. 원작이라면 재경기!`, 'info'); return ctx.finish({ win: false, text: '같은 라운드에 둘 다 맞혀 무승부. 다시 도전해 봐.' }); }
      if (meWin) {
        over = true; render();
        const stars = Math.max(1, (round <= 4 ? 3 : round <= 6 ? 2 : 1) - (ctx.hints >= 2 ? 1 : 0));
        say(`정답! 코치의 수식은 <b>${esc(secretAI)}</b>. ${round}라운드 만에 맞혔어.`, 'good');
        return ctx.finish({ win: true, stars, text: `${round}라운드 만에 코치의 수식을 맞혔어.` });
      }
      if (aiWin) { over = true; render(); say(`코치가 먼저 네 수식을 맞혔어. 코치의 수식은 <b>${esc(secretAI)}</b>였어.`, 'bad'); return ctx.finish({ win: false, text: `코치가 ${round}라운드에 네 수식을 맞혔어.` }); }
      if (round >= MAXR) { over = true; render(); say(`${MAXR}라운드가 끝났어. 코치의 수식은 <b>${esc(secretAI)}</b>였어.`, 'info'); return ctx.finish({ win: false, text: '아무도 못 맞혀 무승부.' }); }
      render();
      const g2 = r.filter((v) => v === 2).length, y = r.filter((v) => v === 1).length;
      say(`초록 ${g2} · 노랑 ${y} · 빨강 ${LEN - g2 - y}. ${ag ? `코치는 <b>${esc(ag)}</b>를 냈어.` : '코치는 이번 라운드에 식을 못 만들었어.'}`, 'info');
      if (round === 2) say('이제 빨강으로 지워진 문자를 빼고, <b>등호(=)의 자리</b>부터 정해 봐. 등호 자리가 정해지면 양쪽 길이가 정해져서 계산으로 좁힐 수 있어.', 'tip');
    }

    function hint() {
      if (over || !secretMe) return;
      hintLv++; ctx.useHint();
      const { fixed, banned, minC, maxC } = constraints(mine);
      if (hintLv === 1 || !mine.length) {
        const known = fixed.map((c, i) => (c ? `${i + 1}번=${c}` : null)).filter(Boolean);
        const out = Object.entries(maxC).filter(([, v]) => v === 0).map(([c]) => c);
        const must = Object.entries(minC).map(([c, v]) => `${c}${v > 1 ? `×${v}` : ''}`);
        say(`지금까지의 단서: 확정 ${known.join(', ') || '없음'} · 반드시 포함 ${must.join(' ') || '없음'} · 없는 문자 ${out.join(' ') || '없음'}. 노랑은 "그 자리엔 아니다"라는 정보도 같이 줘.`, 'tip');
      } else {
        const c = findCandidate(mine, ctx.freshRng ? ctx.freshRng() : rng, 2000000);
        say(c ? `지금 단서를 모두 만족하는 수식 하나: <b>${esc(c)}</b>. 이런 후보가 여러 개면 서로를 구별할 수 있는 수식을 내는 게 더 빠를 수도 있어.` : '단서를 만족하는 수식을 아직 못 찾았어. 등호 자리를 먼저 확정해 봐.', 'tip');
      }
    }

    say(n === 1 ? '수식 신호등이야! 결승전 마지막 게임이었지. 먼저 <b>네 정답 수식</b>을 정해. 예: <b>12+35=47</b>은 8칸이니 한 칸 더 필요해 → <b>12+35=047</b>은 0으로 시작해서 안 돼. <b>45-17=28</b>? 8칸. <b>105-87=18</b>처럼 9칸을 맞춰야 해.' : '먼저 네 정답 수식을 정해. 코치도 이미 숨겼어.', 'info');
    render();
    return { hint, destroy() { over = true; document.removeEventListener('keydown', onKey); } };
  },
};
