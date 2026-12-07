import { Rng, hashStr, store, SKILLS, skillName, createCoach, starsHtml, esc } from './core.js';
import colorlink from './games/colorlink.js';
import hiddenword from './games/hiddenword.js';
import magic from './games/magic.js';
import nemo from './games/nemo.js';
import symmetry from './games/symmetry.js';

const GAMES = [colorlink, hiddenword, magic, nemo, symmetry];
const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));
const STAGES = 100;

const app = document.getElementById('app');
const crumbs = document.getElementById('crumbs');
const modal = document.getElementById('modal');
let current = null; // 실행 중인 게임 인스턴스

function route() {
  if (current) { try { current.destroy?.(); } catch (e) { console.error(e); } current = null; }
  closeModal();
  const h = location.hash.slice(1) || 'home';
  let m;
  if ((m = h.match(/^play-([a-z]+)-(\d+)$/)) && byId[m[1]]) return renderPlay(byId[m[1]], Math.min(STAGES, Math.max(1, +m[2])));
  if ((m = h.match(/^game-([a-z]+)$/)) && byId[m[1]]) return renderGame(byId[m[1]]);
  renderHome();
}
window.addEventListener('hashchange', route);

function setCrumbs(items) {
  crumbs.innerHTML = items.map(([t, href]) => (href ? `<a href="${href}">${esc(t)}</a>` : `<span>${esc(t)}</span>`)).join('<span>›</span>');
}

// ── 홈 ──
function radarSvg() {
  const W = 360, H = 320, cx = W / 2, cy = H / 2 + 6, R = 112;
  const vals = SKILLS.map((s) => store.skill(s.id));
  const max = Math.max(30, ...vals) * 1.1;
  const pt = (i, r) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  let g = '';
  for (const k of [0.25, 0.5, 0.75, 1]) g += `<polygon points="${SKILLS.map((_, i) => pt(i, R * k).join(',')).join(' ')}" fill="none" stroke="#342d39"/>`;
  SKILLS.forEach((s, i) => {
    const [x, y] = pt(i, R); g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#342d39"/>`;
    const [lx, ly] = pt(i, R + 26);
    g += `<text x="${lx}" y="${ly}" fill="#d9d0d6" font-size="13" text-anchor="middle" dominant-baseline="middle">${s.name}</text>`;
    g += `<text x="${lx}" y="${ly + 15}" fill="#a59aa3" font-size="11" text-anchor="middle" dominant-baseline="middle">${Math.round(vals[i])}</text>`;
  });
  const poly = SKILLS.map((_, i) => pt(i, Math.max(6, (R * vals[i]) / max)).join(',')).join(' ');
  g += `<polygon points="${poly}" fill="#e0313f55" stroke="#e0313f" stroke-width="2"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="능력치 레이더 차트">${g}</svg>`;
}

function renderHome() {
  setCrumbs([]);
  const total = GAMES.reduce((a, g) => a + store.cleared(g.id), 0);
  app.innerHTML = `
  <section class="hero">
    <div>
      <h1>게임 다섯 개, 스테이지 오백 개.<br><em>코치 데비</em>와 1:1로 붙어 봐.</h1>
      <p>데블스 플랜 3(데드 어게인)에 나온 게임을 혼자서 연습하는 트레이닝 룸이야. 컴퓨터는 네 상대이면서 코치야. 수를 둘 때마다 왜 좋은지, 어디가 위험한지 알려 주고, 네가 성장하면 더 세게 나올 거야.</p>
      <div class="row"><span class="pill">클리어 <b>${total}</b> / ${GAMES.length * STAGES}</span>
      <button class="btn sm ghost" id="unlock">${store.unlockAll() ? '순서대로 열기' : '모든 스테이지 열기'}</button>
      <button class="btn sm ghost" id="reset">기록 초기화</button></div>
    </div>
    <div class="radar">${radarSvg()}</div>
  </section>
  <section class="cards">
    ${GAMES.map((g) => {
      const c = store.cleared(g.id);
      return `<a class="card" href="#game-${g.id}">
        <div class="art">${g.art}</div>
        <h3>${esc(g.title)}</h3>
        <p>${esc(g.short)}</p>
        <div class="tags">${g.skills.map((s) => `<span class="tag">${skillName(s)}</span>`).join('')}</div>
        <div class="bar" aria-label="${c}/100 클리어"><i style="width:${c}%"></i></div>
        <span class="tag" style="align-self:flex-start">${c} / ${STAGES}</span>
      </a>`;
    }).join('')}
  </section>
  <p class="note">규칙은 방송과 팬 정리 자료를 바탕으로 1인용에 맞게 다시 구성했어. 원작과 세부 규칙이 다를 수 있어. 기록은 이 브라우저에만 저장돼.</p>`;
  app.querySelector('#unlock').onclick = () => { store.setUnlockAll(!store.unlockAll()); renderHome(); };
  app.querySelector('#reset').onclick = () => {
    openModal(`<h2>기록을 지울까?</h2><p>모든 별과 능력치가 사라져. 되돌릴 수 없어.</p><div class="row"><button class="btn primary" id="yes">지우기</button><button class="btn" id="no">취소</button></div>`);
    modal.querySelector('#yes').onclick = () => { store.reset(); closeModal(); renderHome(); };
    modal.querySelector('#no').onclick = closeModal;
  };
}

// ── 스테이지 선택 ──
function isOpen(g, n) { return store.unlockAll() || n <= store.maxCleared(g.id) + 1; }

function renderGame(g) {
  setCrumbs([['홈', '#home'], [g.title]]);
  const next = Math.min(STAGES, store.maxCleared(g.id) + 1);
  let html = `<div class="ghead"><div><h1>${esc(g.title)}</h1><p style="color:var(--mute);margin:8px 0 0">${esc(g.short)}</p></div>
    <a class="btn primary" href="#play-${g.id}-${next}" style="text-decoration:none;display:inline-flex;align-items:center">스테이지 ${next} 시작</a></div>
    <details class="rules" open><summary>규칙과 코칭 포인트</summary><ul>${g.rules.map((r) => `<li>${r}</li>`).join('')}</ul></details>`;
  for (const band of g.bands) {
    html += `<div class="stband">${band.from}–${band.to} · ${esc(band.label)}</div><div class="stages">`;
    for (let n = band.from; n <= band.to; n++) {
      const s = store.stars(g.id, n);
      const cls = s ? 'done' : n === next ? 'next' : isOpen(g, n) ? '' : 'locked';
      html += `<a class="st ${cls}" href="#play-${g.id}-${n}">${n}<small>${s ? '★'.repeat(s) : ''}</small></a>`;
    }
    html += '</div>';
  }
  app.innerHTML = html;
}

// ── 플레이 ──
function renderPlay(g, n) {
  if (!isOpen(g, n)) { location.hash = '#game-' + g.id; return; }
  setCrumbs([['홈', '#home'], [g.title, '#game-' + g.id], ['스테이지 ' + n]]);
  const band = g.bands.find((b) => n >= b.from && n <= b.to);
  app.innerHTML = `<div class="stagebar"><h2>${esc(g.title)} · ${n}</h2><div class="status" id="status"></div></div>
  <div class="play"><div><div class="board" id="board"></div><div class="race" id="race"></div></div><aside class="coach" id="coach"></aside></div>`;
  const coach = createCoach(app.querySelector('#coach'));
  const statusEl = app.querySelector('#status');
  let hints = 0, finished = false;
  const ctx = {
    stage: n,
    band,
    rng: new Rng(hashStr(g.id + ':' + n)),
    freshRng: () => new Rng((Math.random() * 2 ** 32) >>> 0),
    coach,
    raceEl: app.querySelector('#race'),
    setStatus(html) { statusEl.innerHTML = html; },
    get hints() { return hints; },
    useHint() { hints++; return hints; },
    get finished() { return finished; },
    finish({ win, stars = 0, text = '' }) {
      if (finished) return;
      finished = true;
      const gains = [];
      if (win) {
        store.record(g.id, n, stars);
        g.skills.forEach((s, i) => {
          const v = Math.round((stars * (1 + n / 40)) * (i === 0 ? 1.2 : 1) * 10) / 10;
          store.addSkill(s, v); gains.push(`<span class="pill">${skillName(s)} <b>+${v}</b></span>`);
        });
      } else {
        g.skills.forEach((s) => { store.addSkill(s, 0.5); gains.push(`<span class="pill">${skillName(s)} <b>+0.5</b></span>`); });
      }
      const nextN = Math.min(STAGES, n + 1);
      setTimeout(() => {
        openModal(`<h2 class="${win ? 'win' : 'lose'}">${win ? '클리어!' : '패배'}</h2>
          ${win ? `<div class="stars">${starsHtml(stars)}</div>` : ''}
          <p>${text}</p>
          <div class="gains">${gains.join('')}</div>
          <div class="row">
            ${win && n < STAGES ? `<a class="btn primary" style="text-decoration:none" href="#play-${g.id}-${nextN}">다음 스테이지</a>` : ''}
            <button class="btn" id="retry">다시 하기</button>
            <button class="btn ghost" id="review">판 다시 보기</button>
            <a class="btn ghost" style="text-decoration:none" href="#game-${g.id}">목록</a>
          </div>`);
        modal.querySelector('#retry').onclick = () => route();
        modal.querySelector('#review').onclick = closeModal;
      }, 900);
    },
  };
  coach.onRules(() => openModal(`<h2>${esc(g.title)} 규칙</h2><ul>${g.rules.map((r) => `<li>${r}</li>`).join('')}</ul><button class="btn" id="ok">닫기</button>`, () => modal.querySelector('#ok').onclick = closeModal));
  try {
    current = g.mount(app.querySelector('#board'), ctx);
  } catch (e) {
    console.error(e);
    coach.say('스테이지를 준비하다 문제가 생겼어. 새로고침해 줄래?', 'bad');
  }
  coach.onHint(() => {
    if (finished || !current?.hint) return;
    current.hint();
  });
}

// ── 모달 ──
function openModal(html, after) {
  modal.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  modal.hidden = false;
  after && after();
}
function closeModal() { modal.hidden = true; modal.innerHTML = ''; }
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

route();
