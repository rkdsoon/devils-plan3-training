// 단어 유사도 맞추기 (데블스 플랜 3 5일차 메인 매치 '히든 워드' 모티브)
import { esc } from '../core.js';
import { WORDS, TAGS, sim, has, sharedConcepts, tagLabel, chosung, GUESS_TARGETS, HIDE_POOL } from './words.js';

const TOL = 6; // 컴퓨터가 "그 정도 유사도면 말이 된다"고 보는 오차

function candidates(hints, exclude = []) {
  const ex = new Set([...hints.map((h) => h.w), ...exclude]);
  return WORDS.filter((w) => !ex.has(w) && hints.every((h) => Math.abs(sim(w, h.w) - h.s) <= TOL));
}
function bar(s) {
  const hue = s >= 70 ? '#e0313f' : s >= 45 ? '#f0b54a' : '#7cc0e8';
  return `<div class="bar" style="height:8px;flex:1"><i style="width:${s}%;background:${hue}"></i></div>`;
}
function vocabHtml() {
  const groups = new Map();
  for (const w of WORDS) {
    const top = TAGS[w][0].split('/')[0];
    if (!groups.has(top)) groups.set(top, []);
    groups.get(top).push(w);
  }
  return [...groups].map(([g, ws]) => `<div style="margin:6px 0"><b style="color:var(--mute);font-size:13px">${esc(g)}</b><div class="row" style="gap:4px;margin-top:4px">${ws.map((w) => `<button class="btn sm" data-w="${esc(w)}" style="min-height:32px;padding:3px 9px">${esc(w)}</button>`).join('')}</div></div>`).join('');
}

export default {
  id: 'hiddenword',
  title: '단어 유사도 맞추기',
  short: '힌트 단어와 숨은 단어의 유사도(%)만 보고 정답을 추리해. 반대로 네가 출제자가 되어 코치를 헷갈리게 만들기도 해.',
  skills: ['language', 'abstract', 'strategy'],
  art: `<svg viewBox="0 0 200 120"><g font-family="Noto Sans KR" font-size="14" fill="#f2ece4"><text x="20" y="32">바다</text><text x="20" y="62">고래</text><text x="20" y="92">여름</text></g><g><rect x="70" y="22" width="110" height="12" rx="6" fill="#26212b"/><rect x="70" y="22" width="82" height="12" rx="6" fill="#e0313f"/><rect x="70" y="52" width="110" height="12" rx="6" fill="#26212b"/><rect x="70" y="52" width="60" height="12" rx="6" fill="#f0b54a"/><rect x="70" y="82" width="110" height="12" rx="6" fill="#26212b"/><rect x="70" y="82" width="38" height="12" rx="6" fill="#7cc0e8"/></g></svg>`,
  rules: [
    '원작: 출제자가 숨은 단어를 정하고 한국어 명사 힌트를 최대 10개 내. 힌트마다 숨은 단어와의 <b>유사도(%)</b>가 공개되고, 다른 사람들은 그걸 보고 정답을 맞혀. 95% 이상인 힌트가 나오면 힌트는 즉시 끝나.',
    '<b>홀수 스테이지 = 추리</b>: 코치가 출제자야. 힌트는 최대 8개, 틀린 추측은 3번까지. 힌트를 적게 보고 맞힐수록 별이 많아.',
    '<b>짝수 스테이지 = 출제</b>: 네가 출제자야. 봉투 속 단어 3개 중 하나를 숨기고 정해진 개수만큼 힌트를 내. 코치가 맞히지 못하면 네 승리.',
    '출제할 때 힌트는 사전에 있는 단어여야 하고, 숨은 단어와 유사도가 <b>정해진 최소치 이상</b>이어야 해(너무 엉뚱한 힌트 금지). 95% 이상이면 그 즉시 힌트가 끝나.',
    '여기서 유사도는 AI 임베딩 대신 <b>개념 태그</b>(예: 동물/포유류, 맥락/바다, 속성/차가움)로 계산해. 그래서 코치가 두 단어가 어떤 개념을 공유하는지 설명해 줄 수 있어.',
    '사용할 수 있는 단어는 약 300개야. 화면 아래 단어장을 열어 고를 수 있어.',
  ],
  bands: [
    { from: 1, to: 20, label: '구체적인 단어: 동물, 음식, 장소' },
    { from: 21, to: 40, label: '사물과 직업' },
    { from: 41, to: 60, label: '상징과 개념' },
    { from: 61, to: 80, label: '추상어' },
    { from: 81, to: 100, label: '고난도: 감정과 관념' },
  ],

  mount(root, ctx) {
    const n = ctx.stage;
    const d = n / 100;
    const say = ctx.coach.say;
    const mode = n % 2 === 1 ? 'guess' : 'hide';
    root.innerHTML = `<div id="hw"></div>
      <details class="rules" style="margin:16px 0 0"><summary>단어장 (눌러서 입력)</summary><div id="vocab">${vocabHtml()}</div></details>`;
    const box = root.querySelector('#hw');
    let input = null;
    root.querySelector('#vocab').addEventListener('click', (e) => {
      const b = e.target.closest('[data-w]'); if (!b || !input) return;
      input.value = b.dataset.w; input.focus();
    });
    let hintLevel = 0;
    let api = {};

    // ═════ 추리 모드 ═════
    if (mode === 'guess') {
      const H = GUESS_TARGETS[Math.floor((n - 1) / 2) % GUESS_TARGETS.length];
      const MAXH = 8, MAXWRONG = 3;
      // 코치(출제자)의 힌트 계획: 낮은 유사도에서 점점 가까워진다. 스테이지가 오를수록 처음 힌트가 더 멀다.
      const lo = Math.round(50 - 28 * d), hi = Math.round(84 - 12 * d);
      const pool = WORDS.filter((w) => w !== H).map((w) => [w, sim(H, w)]).filter(([, s]) => s < 95);
      const plan = [];
      for (let k = 0; k < MAXH; k++) {
        const t = lo + ((hi - lo) * k) / (MAXH - 1);
        const opts = pool.filter(([w]) => !plan.some((p) => p.w === w)).sort((a, b) => Math.abs(a[1] - t) - Math.abs(b[1] - t)).slice(0, 3);
        const [w, s] = opts[Math.floor(ctx.rng.next() * opts.length)];
        plan.push({ w, s });
      }
      let shown = 1, wrong = [], done = false;

      const render = () => {
        box.innerHTML = `
          <div class="row" style="justify-content:space-between;margin-bottom:10px"><h3 style="font-size:22px">숨은 단어를 맞혀 봐</h3><span class="pill">글자 수 <b>${H.length}</b></span></div>
          <div id="hl">${plan.slice(0, shown).map((h, i) => `<div class="row" style="gap:12px;margin:8px 0"><span style="width:22px;color:var(--mute)">${i + 1}</span><b style="width:96px">${esc(h.w)}</b>${bar(h.s)}<b style="width:44px;text-align:right">${h.s}%</b></div>`).join('')}</div>
          ${wrong.length ? `<div style="margin-top:14px;color:var(--mute);font-size:14px">내 추측</div>${wrong.map((g) => `<div class="row" style="gap:12px;margin:6px 0;opacity:.85"><span style="width:22px;color:var(--red2)">✕</span><b style="width:96px">${esc(g.w)}</b>${bar(g.s)}<b style="width:44px;text-align:right">${g.s}%</b></div>`).join('')}` : ''}
          <form class="row" id="f" style="margin-top:16px"><input class="txt" id="in" placeholder="정답 단어 입력" autocomplete="off" ${done ? 'disabled' : ''}><button class="btn primary" ${done ? 'disabled' : ''}>추측</button></form>
          <div class="row" style="margin-top:10px"><button class="btn" id="more" ${done || shown >= MAXH ? 'disabled' : ''}>다음 힌트 (${shown}/${MAXH})</button><button class="btn ghost" id="give" ${done ? 'disabled' : ''}>포기</button></div>`;
        input = box.querySelector('#in');
        box.querySelector('#f').onsubmit = (e) => { e.preventDefault(); guess(input.value.trim()); };
        box.querySelector('#more').onclick = nextHint;
        box.querySelector('#give').onclick = () => lose('포기했어.');
        ctx.setStatus(`<span class="pill">추리</span><span class="pill">힌트 <b>${shown}</b>/${MAXH}</span><span class="pill">남은 추측 <b>${MAXWRONG - wrong.length}</b></span><span class="pill">코치 힌트 <b>${ctx.hints}</b></span>`);
        if (!done) input.focus();
      };
      const commonOfHints = () => {
        const count = new Map();
        for (const h of plan.slice(0, shown)) for (const t of TAGS[h.w]) {
          const p = t.split('/'); const key = p.slice(0, Math.min(2, p.length)).join('/');
          count.set(key, (count.get(key) || 0) + h.s);
        }
        return [...count].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => tagLabel(k));
      };
      function nextHint() {
        if (shown >= MAXH) return;
        shown++; render();
        const h = plan[shown - 1];
        if (shown === 3 || shown === 6) say(`힌트들을 묶는 공통 개념을 찾아봐. 지금 힌트들이 많이 공유하는 건 <b>${commonOfHints().join('</b>, <b>')}</b> 쪽이야. 유사도가 높은 힌트일수록 더 무게를 둬.`, 'tip');
        else if (h.s >= 70) say(`<b>${esc(h.w)}</b>은(는) ${h.s}%로 꽤 가까워. 이 단어의 "종류"와 "쓰임" 두 방향으로 생각해 봐.`, 'info');
      }
      function guess(w) {
        if (done || !w) return;
        if (!has(w)) { say(`'${esc(w)}'은(는) 사전에 없는 단어야. 단어장에서 골라 줘. (추측 횟수는 그대로야)`, 'warn'); return; }
        if (wrong.some((g) => g.w === w) || plan.slice(0, shown).some((h) => h.w === w)) { say('이미 나온 단어야.', 'warn'); return; }
        if (w === H) {
          done = true; render();
          const base = shown <= 3 ? 3 : shown <= 5 ? 2 : 1;
          const stars = Math.max(1, base - (ctx.hints >= 2 ? 1 : 0));
          say(`정답! <b>${esc(H)}</b>. 힌트 ${shown}개 만에 맞혔어. 정답과 가장 가까웠던 단어들: ${plan.slice().sort((a, b) => b.s - a.s).slice(0, 3).map((h) => `${esc(h.w)}(${h.s}%)`).join(', ')}.`, 'good');
          ctx.finish({ win: true, stars, text: `숨은 단어는 '${esc(H)}'였어. 힌트 ${shown}개 사용.` });
          return;
        }
        const s = sim(H, w);
        wrong.push({ w, s });
        const sh = sharedConcepts(H, w);
        say(`'${esc(w)}'은(는) ${s}%. ${sh.length ? `정답과 <b>${sh.map(esc).join(', ')}</b> 개념을 공유해.` : '정답과 공유하는 개념이 거의 없어. 방향을 바꿔 봐.'}`, s >= 60 ? 'info' : 'warn');
        if (wrong.length >= MAXWRONG) return lose('추측 3번을 다 썼어.');
        if (shown < MAXH) nextHint(); else render();
      }
      function lose(why) {
        done = true; render();
        say(`정답은 <b>${esc(H)}</b>였어. 힌트들과 정답이 공유한 개념: ${plan.slice(0, 3).map((h) => `${esc(h.w)} → ${sharedConcepts(H, h.w).map(esc).join('·') || '거의 없음'}`).join(' / ')}`, 'tip');
        ctx.finish({ win: false, text: `${why} 정답은 '${esc(H)}'.` });
      }
      api.hint = () => {
        if (done) return;
        hintLevel++; ctx.useHint();
        const tags = TAGS[H].filter((t) => !t.startsWith('속성') && !t.startsWith('맥락'));
        if (hintLevel === 1) say(`정답은 <b>${esc(tagLabel((tags[0] || TAGS[H][0]).split('/').slice(0, 2).join('/')))}</b> 범주에 속하는 단어야. 범주 → 세부 순서로 좁혀 가는 게 추상화 연습이야.`, 'tip');
        else if (hintLevel === 2) say(`정답이 가진 특징: <b>${TAGS[H].filter((t) => t.startsWith('속성') || t.startsWith('맥락')).slice(0, 2).map(tagLabel).map(esc).join(', ') || '없음'}</b>`, 'tip');
        else say(`초성은 <b>${chosung(H)}</b>야.`, 'tip');
        render();
      };
      say(n === 1 ? '단어 유사도 게임이야! 나는 숨은 단어를 정했고, 힌트 단어와 그 유사도를 하나씩 보여 줄게. 유사도는 두 단어가 공유하는 <b>개념</b>이 많을수록 높아. 공통점을 추상화해서 정답을 찾아봐.' : `추리 ${Math.ceil(n / 2)}번째. 첫 힌트는 일부러 멀리서 시작할게.`, 'info');
      render();
    }

    // ═════ 출제 모드 ═════
    else {
      // 균형은 시뮬레이션으로 맞췄다: 최선의 힌트를 내면 초반 약 85%, 후반 약 40% 승리
      const K = n <= 70 ? 3 : 4;
      const minSim = 25 + Math.round(d * 10);
      const tries = n >= 56 && n <= 70 ? 2 : 1;
      const sigma = Math.max(7, 14 - 8 * d);
      const k = (n / 2 - 1) * 3;
      const offer = [0, 1, 2].map((i) => HIDE_POOL[(k + i) % HIDE_POOL.length]);
      let H = null, hints = [], done = false;

      const choose = () => {
        box.innerHTML = `<h3 style="font-size:22px;margin-bottom:6px">봉투에서 숨길 단어를 골라</h3>
          <p style="color:var(--mute);margin:0 0 14px">코치가 맞히기 어려운 단어가 좋아. 비슷한 단어가 많을수록 헷갈리게 만들기 쉬워.</p>
          <div class="row">${offer.map((w) => `<button class="btn" data-pick="${esc(w)}" style="min-width:110px;font-size:18px">${esc(w)}</button>`).join('')}</div>`;
        box.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => start(b.dataset.pick)));
        ctx.setStatus(`<span class="pill">출제</span><span class="pill">힌트 <b>${K}</b>개</span><span class="pill">최소 유사도 <b>${minSim}%</b></span><span class="pill">코치 추측 <b>${tries}</b>번</span>`);
      };
      const crowd = (w) => WORDS.filter((x) => x !== w && sim(w, x) >= 50).length;
      function start(w) {
        H = w;
        const c = crowd(w);
        say(`'${esc(w)}'을(를) 숨겼어. 이 단어와 50% 이상 비슷한 단어가 사전에 <b>${c}개</b> 있어. ${c >= 8 ? '이웃이 많아서 숨기기 좋은 선택이야.' : '이웃이 적어서 힌트를 조심해서 내야 해.'}`, c >= 8 ? 'good' : 'warn');
        say(`이제 힌트 ${K}개를 내. 규칙상 유사도 ${minSim}% 이상이어야 하고, 95% 이상이면 즉시 끝나. 목표는 <b>후보를 많이 남기는 힌트</b>야. 나는 힌트들의 유사도를 모두 만족하는 단어 중에서 고를 거야.`, 'tip');
        render();
      }
      const render = () => {
        const cand = candidates(hints);
        box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><h3 style="font-size:22px">숨긴 단어: <span style="color:var(--red2)">${esc(H)}</span></h3><span class="pill">코치의 후보 <b>${cand.length}</b>개</span></div>
          <div>${hints.map((h, i) => `<div class="row" style="gap:12px;margin:8px 0"><span style="width:22px;color:var(--mute)">${i + 1}</span><b style="width:96px">${esc(h.w)}</b>${bar(h.s)}<b style="width:44px;text-align:right">${h.s}%</b></div>`).join('')}</div>
          <form class="row" id="f" style="margin-top:16px"><input class="txt" id="in" placeholder="힌트 단어 (${hints.length + 1}/${K})" autocomplete="off" ${done ? 'disabled' : ''}><button class="btn primary" ${done ? 'disabled' : ''}>힌트 내기</button></form>
          <p class="hint-txt" style="text-align:left">유사도는 내기 전에는 보이지 않아. 원작처럼 감으로 판단해야 해.</p>`;
        input = box.querySelector('#in');
        box.querySelector('#f').onsubmit = (e) => { e.preventDefault(); give(input.value.trim()); };
        ctx.setStatus(`<span class="pill">출제</span><span class="pill">힌트 <b>${hints.length}</b>/${K}</span><span class="pill">최소 <b>${minSim}%</b></span><span class="pill">코치 힌트 <b>${ctx.hints}</b></span>`);
        if (!done) input.focus();
      };
      function give(w) {
        if (done || !w) return;
        if (!has(w)) { say(`'${esc(w)}'은(는) 사전에 없어. 단어장에서 골라 줘.`, 'warn'); return; }
        if (w === H) { say('숨긴 단어 자체는 힌트로 낼 수 없어.', 'warn'); return; }
        if (hints.some((h) => h.w === w)) { say('이미 낸 힌트야.', 'warn'); return; }
        const s = sim(H, w);
        if (s < minSim) { say(`'${esc(w)}'은(는) ${s}%라서 무효야(최소 ${minSim}%). 숨긴 단어와 공유하는 개념이 있어야 해. 다른 단어로 다시.`, 'warn'); return; }
        const before = candidates(hints).length;
        hints.push({ w, s });
        const after = candidates(hints).length;
        const sh = sharedConcepts(H, w);
        if (s >= 95) { say(`${s}%! 95% 이상이라 힌트가 즉시 끝나. 너무 가까운 힌트였어.`, 'bad'); return finishHints(); }
        let m = `'${esc(w)}' → ${s}% (공유 개념: ${sh.map(esc).join(', ') || '약함'}). 내 후보가 ${before}개 → <b>${after}개</b>.`;
        if (after <= 3) m += ' 후보가 거의 다 좁혀졌어. 위험해!';
        else if (before - after > before * 0.7) m += ' 정보를 많이 준 힌트야.';
        else m += ' 좋아, 여전히 헷갈려.';
        if (n <= 30) { const top = guessOrder(1)[0]; m += ` (내 어림짐작으로는 지금 1순위가 '${esc(top)}')`; }
        say(m, after <= 3 ? 'warn' : 'info');
        if (hints.length >= K) finishHints(); else render();
      }
      // 코치가 유사도를 "어림"하는 오차. 단어 쌍마다 한 번만 정해서 판단이 흔들리지 않게 한다
      const noise = new Map();
      const noiseOf = (a, b) => {
        const k = a + '|' + b;
        if (!noise.has(k)) { const r = ctx.rng; let u = 0, v = 0; while (!u) u = r.next(); while (!v) v = r.next(); noise.set(k, Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); }
        return noise.get(k);
      };
      function guessOrder(count, exclude = []) {
        const ex = new Set([...hints.map((h) => h.w), ...exclude]);
        return WORDS.filter((w) => !ex.has(w))
          .map((w) => [w, hints.reduce((a, h) => a + (sim(w, h.w) + noiseOf(w, h.w) * sigma - h.s) ** 2, 0)])
          .sort((a, b) => a[1] - b[1]).slice(0, count).map((x) => x[0]);
      }
      function finishHints() {
        done = true; render();
        const final = candidates(hints);
        const guesses = [];
        for (let t = 0; t < tries; t++) guesses.push(guessOrder(1, guesses)[0]);
        const hit = guesses.indexOf(H);
        say(`힌트 끝! 오차 ±6% 안에서 맞는 후보는 ${final.length}개였어${final.length <= 8 ? `: ${final.map(esc).join(', ')}` : ''}. 내 추측은… ${guesses.map((g) => `<b>${esc(g)}</b>`).join(' → ')}`, 'info');
        if (hit >= 0) {
          say(`맞혔다! 힌트들이 '${esc(H)}' 하나로 모였어. 다음엔 여러 단어가 동시에 맞아떨어지는 <b>중간 유사도</b>의 힌트를 써 봐.`, 'tip');
          ctx.finish({ win: false, text: `코치가 '${esc(H)}'를 맞혔어. 후보를 더 많이 남겨야 해.` });
        } else {
          const stars = Math.max(1, (final.length >= 8 ? 3 : final.length >= 4 ? 2 : 1) - (ctx.hints >= 2 ? 1 : 0));
          say(`못 맞혔어! 너는 정보를 주면서도 숨겼어. 이게 출제자의 전략이야.`, 'good');
          ctx.finish({ win: true, stars, text: `코치가 '${esc(H)}'를 맞히지 못했어. 최종 후보 ${final.length}개.` });
        }
      }
      api.hint = () => {
        if (done) return;
        if (!H) { ctx.useHint(); say(`봉투 속 단어별로 50% 이상 비슷한 단어 수: ${offer.map((w) => `${esc(w)} ${crowd(w)}개`).join(', ')}. 이웃이 많은 단어가 숨기기 쉬워.`, 'tip'); return; }
        hintLevel++; ctx.useHint(); render();
        const scored = WORDS.filter((w) => w !== H && !hints.some((h) => h.w === w))
          .map((w) => [w, sim(H, w)]).filter(([, s]) => s >= minSim && s < 95)
          .map(([w, s]) => [w, s, candidates([...hints, { w, s }]).length]).sort((a, b) => b[2] - a[2]);
        if (hintLevel === 1 && scored.length) {
          const ss = scored.slice(0, 8).map((x) => x[1]);
          say(`후보를 많이 남기는 힌트는 유사도 <b>${Math.min(...ss)}~${Math.max(...ss)}%</b> 근처야. 숨긴 단어의 <b>넓은 범주</b>를 공유하지만 세부 특징은 다른 단어를 찾아봐.`, 'tip');
        } else if (scored.length) {
          say(`추천 힌트: ${scored.slice(0, 3).map(([w, s, c]) => `<b>${esc(w)}</b>(${s}%, 후보 ${c}개 남음)`).join(', ')}`, 'tip');
        }
      };
      say(n === 2 ? '이번엔 네가 출제자야! 원작에서 출제자는 다른 사람이 못 맞히게 하면 점수를 얻어. 하지만 힌트는 꼭 내야 하고, 너무 엉뚱하면 안 돼. 이 줄타기가 핵심 전략이야.' : '출제 차례야. 숨길 단어부터 골라.', 'info');
      choose();
    }
    return { hint: () => api.hint && api.hint(), destroy() {} };
  },
};
