// 네모 세기 (데블스 플랜 3 1일차 메인 매치 미니게임 '네모 세기' 모티브)
import { esc, createRace } from '../core.js';

function allRects(g, R, C) {
  const out = [];
  for (let r1 = 0; r1 < R; r1++) for (let c1 = 0; c1 < C; c1++) for (let r2 = r1; r2 < R; r2++) for (let c2 = c1; c2 < C; c2++) {
    let s = 0;
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) s += g[r * C + c];
    out.push({ r1, c1, r2, c2, s });
  }
  return out;
}
const key = (q) => `${q.r1},${q.c1},${q.r2},${q.c2}`;
const area = (q) => (q.r2 - q.r1 + 1) * (q.c2 - q.c1 + 1);

function config(s) {
  const size = s <= 20 ? 3 : s <= 40 ? 4 : s <= 60 ? 5 : s <= 80 ? 6 : 7;
  const d = s / 100;
  const blank = s % 5 === 0 ? 0.6 : 0.08 + 0.3 * d; // 5의 배수 스테이지는 원작처럼 대부분 빈칸인 판
  const maxV = s <= 10 ? 5 : 9;
  return { size, blank, maxV, lo: 2 + Math.floor(d * 4), hi: 5 + Math.floor(d * 16) };
}

export default {
  id: 'nemo',
  title: '네모 세기',
  short: '숫자 판에서 칸 숫자의 합이 목표 수가 되는 직사각형을 빠짐없이 세. 버저 승부라 답은 한 번뿐이야.',
  skills: ['math', 'focus', 'strategy'],
  art: `<svg viewBox="0 0 200 120"><g font-family="Noto Sans KR" font-weight="700" font-size="18" fill="#f2ece4" text-anchor="middle">${[[3, '', 1, 4], [2, 5, '', 1], ['', 4, 2, 3]].map((r, i) => r.map((v, j) => `<rect x="${36 + j * 33}" y="${12 + i * 33}" width="30" height="30" rx="5" fill="#26212b"/><text x="${51 + j * 33}" y="${33 + i * 33}">${v}</text>`).join('')).join('')}</g><rect x="68" y="11" width="64" height="65" rx="6" fill="none" stroke="#e0313f" stroke-width="4"/></svg>`,
  rules: [
    '판의 칸에는 숫자가 있거나 빈칸(0)이야. <b>안에 든 숫자의 합이 목표 수와 같은 직사각형</b>이 몇 개인지 세.',
    '1칸짜리 네모도, 서로 겹치거나 다른 네모 안에 들어 있는 네모도 <b>각각 한 개</b>로 세. 정사각형도 직사각형이야. 0개도 답이 될 수 있어.',
    '원작처럼 <b>답은 한 번</b>만 낼 수 있어. 틀리면 그 문제는 끝나. 코치도 시간이 지나면 버저를 누르는데, 코치가 맞히면 네가 져. 코치가 틀리면 그때부터 시간은 무제한이야.',
    '판 위를 드래그하면 네모를 표시해 둘 수 있어(합은 안 보여 줘. 계산은 네 몫이야). 표시한 개수를 그대로 답으로 낼 수 있어.',
    '방송에서도 정답자는 암산 속도보다 <b>세는 순서</b>에서 갈렸어. 왼쪽 위 꼭짓점을 고정하고 크기를 늘려 가는 식으로 체계적으로 세는 연습을 해.',
  ],
  bands: [
    { from: 1, to: 20, label: '3×3' }, { from: 21, to: 40, label: '4×4' }, { from: 41, to: 60, label: '5×5' }, { from: 61, to: 80, label: '6×6' }, { from: 81, to: 100, label: '7×7 · 5의 배수는 빈칸이 많은 판' },
  ],

  mount(root, ctx) {
    const cfg = config(ctx.stage);
    const R = cfg.size, C = cfg.size;
    const rng = ctx.rng;
    const say = ctx.coach.say;
    let g, T, answers;
    for (let attempt = 0; attempt < 200; attempt++) {
      g = Array.from({ length: R * C }, () => (rng.chance(cfg.blank) ? 0 : rng.int(1, cfg.maxV)));
      if (g.every((v) => !v)) continue;
      const rects = allRects(g, R, C);
      const cnt = new Map();
      for (const q of rects) if (q.s > 0) cnt.set(q.s, (cnt.get(q.s) || 0) + 1);
      const ok = [...cnt].filter(([s, c]) => (attempt > 150 ? c >= 1 : c >= cfg.lo && c <= cfg.hi) && s >= 3);
      if (ok.length) { T = rng.pick(ok)[0]; answers = rects.filter((q) => q.s === T); break; }
    }
    const ans = answers.length;
    const marks = new Map();
    let done = false, compOut = false, drag = null, flash = null, reveal = null;
    const CS = Math.min(68, Math.floor(Math.min(520, Math.max(240, (root.clientWidth || 600) - 40)) / C) - 3);

    root.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:14px">
      <div class="row"><span class="pill" style="font-size:18px;padding:6px 16px">목표 합 <b style="color:var(--red2);font-size:22px">${T}</b></span><span class="pill">표시한 네모 <b id="mc">0</b></span></div>
      <div style="position:relative;touch-action:none" id="wrap">
        <div class="grid" id="g" style="grid-template-columns:repeat(${C},${CS}px)">${g.map((v, i) => `<div class="cell" style="height:${CS}px;font-size:${CS * 0.42}px;color:${v ? '#f2ece4' : 'transparent'}">${v || '·'}</div>`).join('')}</div>
        <svg id="ov" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></svg>
      </div>
      <form class="row" id="f"><input class="txt" id="in" type="number" min="0" inputmode="numeric" placeholder="네모 개수" style="flex:0 0 130px"><button class="btn primary">버저! 답하기</button><button type="button" class="btn ghost" id="undo">마지막 표시 지우기</button><button type="button" class="btn ghost" id="clr">표시 모두 지우기</button></form>
      <div id="list" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:640px"></div></div>`;
    const wrap = root.querySelector('#wrap'), ov = root.querySelector('#ov'), input = root.querySelector('#in');
    const pitch = CS + 3;
    const rectSvg = (q, color, w = 3, dash = '') => `<rect x="${q.c1 * pitch + 2}" y="${q.r1 * pitch + 2}" width="${(q.c2 - q.c1 + 1) * pitch - 7}" height="${(q.r2 - q.r1 + 1) * pitch - 7}" rx="7" fill="${color}22" stroke="${color}" stroke-width="${w}" ${dash}/>`;
    const PALET = ['#e0313f', '#7cc0e8', '#f0b54a', '#5fd39a', '#b48ce8', '#ff8fa3', '#46f0f0'];
    function draw() {
      let s = '';
      if (reveal) reveal.forEach((q, i) => (s += rectSvg(q, PALET[i % PALET.length], 3)));
      else [...marks.values()].forEach((q, i) => (s += rectSvg(q, PALET[i % PALET.length], 3)));
      if (drag) s += rectSvg(norm(drag), '#ffffff', 2, 'stroke-dasharray="6 4"');
      if (flash) s += rectSvg(flash, '#ffffff', 5);
      ov.innerHTML = s;
      root.querySelector('#mc').textContent = marks.size;
      root.querySelector('#list').innerHTML = reveal ? '' : [...marks.values()].map((q, i) => `<button class="btn sm" data-del="${key(q)}" style="border-color:${PALET[i % PALET.length]}">${q.r2 - q.r1 + 1}×${q.c2 - q.c1 + 1} @${q.r1 + 1}행${q.c1 + 1}열 ✕</button>`).join('');
    }
    const norm = (d) => ({ r1: Math.min(d.a[0], d.b[0]), c1: Math.min(d.a[1], d.b[1]), r2: Math.max(d.a[0], d.b[0]), c2: Math.max(d.a[1], d.b[1]) });
    const at = (e) => {
      const r = wrap.getBoundingClientRect();
      const c = Math.floor((e.clientX - r.left) / pitch), rr = Math.floor((e.clientY - r.top) / pitch);
      return [Math.max(0, Math.min(R - 1, rr)), Math.max(0, Math.min(C - 1, c))];
    };
    wrap.addEventListener('pointerdown', (e) => { if (done) return; const p = at(e); drag = { a: p, b: p }; wrap.setPointerCapture(e.pointerId); draw(); });
    wrap.addEventListener('pointermove', (e) => { if (!drag) return; drag.b = at(e); draw(); });
    const up = () => {
      if (!drag) return;
      const q = norm(drag); drag = null;
      const k = key(q);
      if (marks.has(k)) marks.delete(k); else marks.set(k, q);
      input.value = marks.size; draw();
    };
    wrap.addEventListener('pointerup', up); wrap.addEventListener('pointercancel', up);
    root.querySelector('#list').addEventListener('click', (e) => { const b = e.target.closest('[data-del]'); if (b) { marks.delete(b.dataset.del); input.value = marks.size; draw(); } });
    root.querySelector('#undo').onclick = () => { const k = [...marks.keys()].pop(); if (k) marks.delete(k); input.value = marks.size; draw(); };
    root.querySelector('#clr').onclick = () => { marks.clear(); input.value = ''; draw(); };
    root.querySelector('#f').onsubmit = (e) => { e.preventDefault(); if (input.value !== '') answer(+input.value); };

    function status() {
      ctx.setStatus(`<span class="pill">${R}×${C}</span><span class="pill">목표 <b>${T}</b></span>${compOut ? '<span class="pill">코치 탈락</span>' : ''}<span class="pill">힌트 <b>${ctx.hints}</b></span>`);
    }
    function review() {
      reveal = answers.slice(); draw();
      const markedKeys = new Set(marks.keys());
      const wrongMarks = [...marks.values()].filter((q) => !answers.some((a) => key(a) === key(q)));
      const missed = answers.filter((a) => !markedKeys.has(key(a)));
      const byArea = new Map(); answers.forEach((q) => byArea.set(area(q), (byArea.get(area(q)) || 0) + 1));
      let m = `정답 네모 ${ans}개를 모두 표시했어. 넓이별: ${[...byArea].sort((a, b) => a[0] - b[0]).map(([a, c]) => `${a}칸 ${c}개`).join(', ')}.`;
      if (marks.size) m += ` 네 표시 중 틀린 것 ${wrongMarks.length}개, 놓친 것 ${missed.length}개.`;
      if (missed.length && missed.every((q) => area(q) > 2)) m += ' 큰 네모를 놓쳤어. 작은 것부터 큰 것 순으로 세면 빠뜨리지 않아.';
      else if (missed.some((q) => q.r1 === q.r2 || q.c1 === q.c2)) m += ' 한 줄짜리(1×k) 네모를 놓쳤어. 가로줄, 세로줄 띠를 먼저 훑어봐.';
      say(m, 'tip');
    }
    function answer(v) {
      if (done) return;
      done = true; race.stop();
      if (v === ans) {
        say(`정답! ${ans}개. ${marks.size === ans ? '표시를 이용해 체계적으로 센 게 통했어.' : ''}`, 'good');
        const stars = ctx.hints === 0 ? 3 : ctx.hints <= 2 ? 2 : 1;
        review();
        ctx.finish({ win: true, stars, text: `목표 합 ${T}인 네모는 ${ans}개. 정답!` });
      } else {
        say(`아쉬워. 네 답은 ${v}, 정답은 <b>${ans}</b>개야.`, 'bad');
        review();
        ctx.finish({ win: false, text: `정답은 ${ans}개였어. 판 다시 보기로 모든 네모를 확인해 봐.` });
      }
    }
    // 코치 버저
    const d = ctx.stage / 100;
    const thinkMs = (R * C * 2600 + 12000) * (1 - 0.4 * d);
    const pRight = 0.5 + 0.42 * d;
    const race = createRace(ctx.raceEl, '코치 버저', thinkMs, () => {
      if (done) return;
      const right = rng.next() < pRight;
      if (right) {
        done = true;
        say(`<b>삐-!</b> 코치: "${ans}개." 정답이야. 이번엔 내가 빨랐어.`, 'bad');
        review();
        ctx.finish({ win: false, text: `코치가 먼저 정답(${ans}개)을 말했어. 다음엔 더 빨리!` });
      } else {
        compOut = true; status();
        const wrongV = Math.max(0, ans + (rng.chance(0.5) ? 1 : -1) * rng.int(1, 2));
        say(`<b>삐-!</b> 코치: "${wrongV}개." …틀렸어! 나는 이 문제에서 탈락이야. 이제 시간 제한 없이 천천히 세 봐.`, 'good');
      }
    });

    let hl = 0;
    function hint() {
      if (done) return;
      hl++; ctx.useHint(); status();
      if (hl === 1) {
        const big = g.filter((v) => v > T).length;
        say(`세는 순서를 정해: <b>왼쪽 위 칸을 하나 고정</b>하고 오른쪽·아래로 넓혀 가. 합이 ${T}을(를) 넘으면 그 방향은 더 볼 필요 없어.${big ? ` 그리고 ${T}보다 큰 숫자가 든 칸(${big}개)은 어떤 네모에도 들어갈 수 없어.` : ''}${g.includes(0) ? ' 빈칸(0)은 합을 바꾸지 않으니 빈칸으로 늘린 네모도 따로 세야 해!' : ''}`, 'tip');
      } else if (hl === 2) {
        const one = answers.filter((q) => area(q) === 1).length;
        const line = answers.filter((q) => area(q) > 1 && (q.r1 === q.r2 || q.c1 === q.c2)).length;
        say(`힌트: 1칸짜리 정답은 <b>${one}개</b>, 한 줄짜리(1×k, k≥2)는 <b>${line}개</b>야. 나머지는 2줄 이상인 네모야.`, 'tip');
      } else {
        const q = answers.find((a) => !marks.has(key(a)));
        if (!q) { say('네가 표시한 네모 중에 정답이 다 들어 있어. 혹시 틀린 표시도 섞여 있는지 확인해 봐.', 'tip'); return; }
        flash = q; draw(); setTimeout(() => { flash = null; draw(); }, 1800);
        say(`아직 표시하지 않은 정답 하나를 잠깐 보여 줬어(${q.r1 + 1}행 ${q.c1 + 1}열에서 시작).`, 'tip');
      }
    }
    if (ctx.stage === 1) say('네모 세기야! 칸 숫자를 더한 값이 목표 합이 되는 직사각형을 모두 세. 1칸짜리도 네모야. 판을 드래그하면 네모를 표시해 둘 수 있어. 코치도 버저를 노리고 있으니 서둘러!', 'info');
    else if (ctx.stage % 5 === 0) say('이번 판은 빈칸이 많아. 빈칸은 0이라서 숫자 하나를 감싼 네모가 여러 개 생길 수 있어. 함정에 주의!', 'warn');
    else say(`${R}×${C} 판, 목표 합 ${T}. 코치 버저까지 약 ${Math.round(thinkMs / 1000)}초.`, 'info');
    status(); draw();
    return { hint, destroy() { race.stop(); } };
  },
};
