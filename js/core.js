// 공용 도구: 난수, 저장, 능력치, 코치 패널, 레이스(컴퓨터 진행도)

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export class Rng {
  constructor(seed) { this.f = mulberry32(seed); }
  next() { return this.f(); }
  int(a, b) { return a + Math.floor(this.f() * (b - a + 1)); }
  pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  chance(p) { return this.f() < p; }
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── 능력치 ──
export const SKILLS = [
  { id: 'strategy', name: '전략적 사고' },
  { id: 'abstract', name: '추상화' },
  { id: 'language', name: '언어' },
  { id: 'math', name: '수리' },
  { id: 'spatial', name: '공간지각' },
  { id: 'focus', name: '집중력' },
];
export const skillName = (id) => SKILLS.find((s) => s.id === id)?.name || id;

// ── 저장 ──
const KEY = 'dp3-training-v1';
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
let state = load();
state.games ||= {};
state.skills ||= {};
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 저장 불가 환경 */ } }

export const store = {
  stars(game, n) { return state.games[game]?.[n] || 0; },
  cleared(game) { return Object.keys(state.games[game] || {}).length; },
  maxCleared(game) { const k = Object.keys(state.games[game] || {}).map(Number); return k.length ? Math.max(...k) : 0; },
  record(game, n, stars) {
    state.games[game] ||= {};
    state.games[game][n] = Math.max(stars, state.games[game][n] || 0);
    save();
  },
  addSkill(id, v) { state.skills[id] = (state.skills[id] || 0) + v; save(); },
  skill(id) { return state.skills[id] || 0; },
  unlockAll() { return !!state.unlockAll; },
  setUnlockAll(v) { state.unlockAll = v; save(); },
  reset() { state = { games: {}, skills: {} }; save(); },
};

// ── 코치 ──
export const COACH_SVG = `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="#2c2532"/><path d="M11 12 L17 20 L31 20 L37 12 L36 28 Q24 44 12 28 Z" fill="#e0313f"/><circle cx="19" cy="27" r="2.6" fill="#f2ece4"/><circle cx="29" cy="27" r="2.6" fill="#f2ece4"/><path d="M19 34 Q24 37 29 34" stroke="#f2ece4" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;

export function createCoach(root) {
  root.innerHTML = `<header>${COACH_SVG}<div><b>코치 데비</b><span>상대이자 코치 · 네가 성장하도록 도울게</span></div></header>
  <div class="log" aria-live="polite"></div>
  <footer><button class="btn sm" data-hint>힌트 받기</button><button class="btn sm ghost" data-rules>규칙 다시 보기</button></footer>`;
  const log = root.querySelector('.log');
  const hintBtn = root.querySelector('[data-hint]');
  const rulesBtn = root.querySelector('[data-rules]');
  const KIND_LABEL = { info: '코치', good: '좋아요', warn: '주의', bad: '아쉬워요', tip: '전략 노트' };
  return {
    say(html, kind = 'info') {
      const d = document.createElement('div');
      d.className = 'msg ' + kind;
      d.innerHTML = `<span class="k">${KIND_LABEL[kind] || '코치'}</span>${html}`;
      log.appendChild(d);
      log.scrollTop = log.scrollHeight;
      return d;
    },
    clear() { log.innerHTML = ''; },
    onHint(fn) { hintBtn.onclick = fn; },
    onRules(fn) { rulesBtn.onclick = fn; },
    hintEnabled(v) { hintBtn.disabled = !v; },
  };
}

// ── 컴퓨터 진행도(레이스) ──
// totalMs 동안 진행. onDone 호출. pause/stop 지원.
export function createRace(el, label, totalMs, onDone) {
  el.innerHTML = `<span>${esc(label)}</span><div class="bar"><i style="width:0%"></i></div><span class="t">0%</span>`;
  const fill = el.querySelector('i');
  const t = el.querySelector('.t');
  let elapsed = 0, last = performance.now(), running = true, done = false, raf = 0;
  const tick = (now) => {
    if (running && !done) {
      elapsed += now - last;
      const p = Math.min(1, elapsed / totalMs);
      fill.style.width = (p * 100).toFixed(1) + '%';
      t.textContent = Math.floor(p * 100) + '%';
      if (p >= 1) { done = true; onDone && onDone(); }
    }
    last = now;
    if (!done) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return {
    pause() { running = false; },
    resume() { running = true; last = performance.now(); },
    stop() { done = true; cancelAnimationFrame(raf); },
    addTime(ms) { totalMs += ms; },
    get progress() { return Math.min(1, elapsed / totalMs); },
    get finished() { return done && elapsed >= totalMs; },
  };
}

export function fmtTime(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// 별 표시
export function starsHtml(n) {
  return [1, 2, 3].map((i) => (i <= n ? '★' : '<span class="off">★</span>')).join('');
}
