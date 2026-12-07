// 단어 유사도 맞추기 (데블스 플랜 3 5일차 메인 매치 '히든 워드' 모티브)
// 유사도는 원작처럼 AI 언어 모델의 임베딩으로 계산한다 (words.js 참고).
import { esc } from '../core.js';
import { POOL, sim, has, load, nearest, bridge, chosung, GUESS_TARGETS, HIDE_POOL } from './words.js';

export const TOL = 5; // 코치가 "그 정도 유사도면 말이 된다"고 보는 오차

// 출제 모드 난이도. 시뮬레이션(tools/embeddings/balance.mjs)으로 맞췄다
export function hideParams(n) {
  const d = n / 100;
  return {
    K: n <= 50 ? 3 : 4, // 내야 하는 힌트 수
    minSim: 30 + Math.round(d * 10), // 힌트의 최소 유사도
    tries: n <= 30 ? 1 : n <= 60 ? 2 : 3, // 코치의 추측 횟수
    sigma: 6 - 4 * d, // 코치가 유사도를 어림할 때의 오차
  };
}
export function hideOffer(n) {
  const k = (n / 2 - 1) * 3;
  return [0, 1, 2].map((i) => HIDE_POOL[(k + i) % HIDE_POOL.length]);
}
export function candidates(hints, exclude = []) {
  const ex = new Set([...hints.map((h) => h.w), ...exclude]);
  return POOL.filter((w) => !ex.has(w) && hints.every((h) => Math.abs(sim(w, h.w) - h.s) <= TOL));
}
// 코치의 추측 순서: 힌트 유사도와의 차이(어림 오차 포함)가 가장 작은 단어부터
export function guessOrder(hints, count, noiseOf, sigma, exclude = []) {
  const ex = new Set([...hints.map((h) => h.w), ...exclude]);
  return POOL.filter((w) => !ex.has(w))
    .map((w) => [w, hints.reduce((a, h) => a + (sim(w, h.w) + noiseOf(w, h.w) * sigma - h.s) ** 2, 0)])
    .sort((a, b) => a[1] - b[1]).slice(0, count).map((x) => x[0]);
}
export const crowd = (w) => POOL.filter((x) => x !== w && sim(w, x) >= 55).length;

function bar(s) {
  const hue = s >= 70 ? '#e0313f' : s >= 45 ? '#f0b54a' : '#7cc0e8';
  return `<div class="bar" style="height:8px;flex:1"><i style="width:${s}%;background:${hue}"></i></div>`;
}
const row = (i, w, s, mark) => `<div class="row" style="gap:12px;margin:8px 0;flex-wrap:nowrap"><span style="width:22px;color:${mark ? 'var(--red2)' : 'var(--mute)'}">${mark || i}</span><b style="width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(w)}</b>${bar(s)}<b style="width:44px;text-align:right">${s}%</b></div>`;
const list = (ps) => ps.map(([w, s]) => `${esc(w)}(${s}%)`).join(', ');

export default {
  id: 'hiddenword',
  title: '단어 유사도 맞추기',
  short: 'AI가 매긴 힌트 단어와 숨은 단어의 유사도(%)만 보고 정답을 추리해. 반대로 네가 출제자가 되어 코치를 헷갈리게 만들기도 해.',
  skills: ['language', 'abstract', 'strategy'],
  art: `<svg viewBox="0 0 200 120"><g font-family="Noto Sans KR" font-size="14" fill="#f2ece4"><text x="20" y="32">바다</text><text x="20" y="62">고래</text><text x="20" y="92">여름</text></g><g><rect x="70" y="22" width="110" height="12" rx="6" fill="#26212b"/><rect x="70" y="22" width="82" height="12" rx="6" fill="#e0313f"/><rect x="70" y="52" width="110" height="12" rx="6" fill="#26212b"/><rect x="70" y="52" width="60" height="12" rx="6" fill="#f0b54a"/><rect x="70" y="82" width="110" height="12" rx="6" fill="#26212b"/><rect x="70" y="82" width="38" height="12" rx="6" fill="#7cc0e8"/></g></svg>`,
  rules: [
    '원작: 출제자가 숨은 단어를 정하고 한국어 명사 힌트를 최대 10개 내. 힌트마다 AI가 계산한 숨은 단어와의 <b>유사도(%)</b>가 공개되고, 다른 사람들은 그걸 보고 정답을 맞혀. 95% 이상인 힌트가 나오면 힌트는 즉시 끝나.',
    '<b>홀수 스테이지 = 추리</b>: 코치가 출제자야. 힌트는 최대 8개, 틀린 추측은 3번까지. 힌트를 적게 보고 맞힐수록 별이 많아.',
    '<b>짝수 스테이지 = 출제</b>: 네가 출제자야. 봉투 속 단어 3개 중 하나를 숨기고 정해진 개수만큼 힌트를 내. 코치가 맞히지 못하면 네 승리.',
    '출제할 때 힌트는 숨은 단어와 유사도가 <b>정해진 최소치 이상</b>이어야 해(너무 엉뚱한 힌트 금지). 유사도는 내기 전에는 보이지 않아.',
    '유사도는 <b>AI 임베딩</b>으로 계산해. AI 언어 모델이 단어마다 수백 개 숫자로 된 "의미 좌표"를 만들고, 두 좌표의 방향이 비슷할수록 유사도가 높아. 뜻이 비슷한 단어뿐 아니라 <b>같은 상황에서 함께 쓰이는 단어</b>, 생김새(글자)가 비슷한 단어도 가깝게 나올 수 있어. 사람의 감각과 다른 AI의 감각을 읽어 내는 것도 실력이야.',
    'AI가 아는 명사는 약 3,500개야. 목록은 보여 주지 않으니 떠오르는 단어를 직접 입력해. 모르는 단어를 넣으면 횟수 차감 없이 다시 입력할 수 있어.',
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
    root.innerHTML = `<div id="hw"><p style="color:var(--mute)">AI 단어 사전을 불러오는 중…</p></div>`;
    const box = root.querySelector('#hw');
    let input = null;
    let hintLevel = 0;
    let api = {};
    let alive = true;
    const unknown = (w) => say(`'${esc(w)}'은(는) AI 사전에 없는 단어야. 비슷한 뜻의 다른 명사로 바꿔 봐. (횟수는 그대로야)`, 'warn');

    // ═════ 추리 모드 ═════
    function guessMode() {
      const H = GUESS_TARGETS[Math.floor((n - 1) / 2) % GUESS_TARGETS.length];
      const MAXH = 8, MAXWRONG = 3;
      // 코치(출제자)의 힌트 계획: 낮은 유사도에서 점점 가까워진다. 스테이지가 오를수록 처음 힌트가 더 멀다.
      const lo = Math.round(60 - 28 * d), hi = Math.round(86 - 10 * d);
      // 글자가 겹치는 단어는 뺀다: AI가 글자 모양 때문에 가깝다고 보는 경우라 추리에 도움이 안 된다
      const pool = POOL.filter((w) => w !== H && ![...w].some((ch) => H.includes(ch))).map((w) => [w, sim(H, w)]).filter(([, s]) => s < 92);
      const top = Math.max(...pool.map((p) => p[1]));
      const hiT = Math.min(hi, top), loT = Math.min(lo, hiT - 14);
      const plan = [];
      for (let k = 0; k < MAXH; k++) {
        const t = loT + ((hiT - loT) * k) / (MAXH - 1);
        const opts = pool.filter(([w]) => !plan.some((p) => p.w === w)).sort((a, b) => Math.abs(a[1] - t) - Math.abs(b[1] - t)).slice(0, 3);
        const [w, s] = opts[Math.floor(ctx.rng.next() * opts.length)];
        plan.push({ w, s });
      }
      plan.sort((a, b) => a.s - b.s); // 멀리서 시작해 점점 가까워진다
      let shown = 1, wrong = [], done = false;
      const best = () => plan.slice(0, shown).reduce((a, h) => (h.s > a.s ? h : a));

      const render = () => {
        box.innerHTML = `
          <div class="row" style="justify-content:space-between;margin-bottom:10px"><h3 style="font-size:22px">숨은 단어를 맞혀 봐</h3><span class="pill">글자 수 <b>${H.length}</b></span></div>
          <div id="hl">${plan.slice(0, shown).map((h, i) => row(i + 1, h.w, h.s)).join('')}</div>
          ${wrong.length ? `<div style="margin-top:14px;color:var(--mute);font-size:14px">내 추측</div>${wrong.map((g) => row(0, g.w, g.s, '✕')).join('')}` : ''}
          <form class="row" id="f" style="margin-top:16px"><input class="txt" id="in" placeholder="정답 단어 입력" autocomplete="off" ${done ? 'disabled' : ''}><button class="btn primary" ${done ? 'disabled' : ''}>추측</button></form>
          <div class="row" style="margin-top:10px"><button class="btn" id="more" ${done || shown >= MAXH ? 'disabled' : ''}>다음 힌트 (${shown}/${MAXH})</button><button class="btn ghost" id="give" ${done ? 'disabled' : ''}>포기</button></div>`;
        input = box.querySelector('#in');
        box.querySelector('#f').onsubmit = (e) => { e.preventDefault(); guess(input.value.trim()); };
        box.querySelector('#more').onclick = nextHint;
        box.querySelector('#give').onclick = () => lose('포기했어.');
        ctx.setStatus(`<span class="pill">추리</span><span class="pill">힌트 <b>${shown}</b>/${MAXH}</span><span class="pill">남은 추측 <b>${MAXWRONG - wrong.length}</b></span><span class="pill">코치 힌트 <b>${ctx.hints}</b></span>`);
        if (!done) input.focus();
      };
      function nextHint() {
        if (shown >= MAXH) return;
        shown++; render();
        const h = plan[shown - 1];
        const top = plan.slice(0, shown).sort((a, b) => b.s - a.s).slice(0, 2);
        if (shown === 3 || shown === 6) say(`힌트를 하나씩 보지 말고 <b>교집합</b>을 찾아봐. 지금 가장 가까운 두 힌트는 <b>${esc(top[0].w)}</b>(${top[0].s}%)와 <b>${esc(top[1].w)}</b>(${top[1].s}%)야. 둘 다와 가까운 단어가 정답 후보야. 유사도가 낮은 힌트는 "그쪽 방향은 아니다"라는 정보야.`, 'tip');
        else if (h.s >= 70) say(`<b>${esc(h.w)}</b>은(는) ${h.s}%로 꽤 가까워. AI는 뜻만이 아니라 <b>함께 쓰이는 상황</b>도 가깝다고 봐. "${esc(h.w)}이(가) 나오는 장면"을 떠올려 봐.`, 'info');
      }
      function guess(w) {
        if (done || !w) return;
        if (wrong.some((g) => g.w === w) || plan.slice(0, shown).some((h) => h.w === w)) { say('이미 나온 단어야.', 'warn'); return; }
        if (w === H) {
          done = true; render();
          const base = shown <= 3 ? 3 : shown <= 5 ? 2 : 1;
          const stars = Math.max(1, base - (ctx.hints >= 2 ? 1 : 0));
          say(`정답! <b>${esc(H)}</b>. 힌트 ${shown}개 만에 맞혔어. AI가 보기에 '${esc(H)}'의 가장 가까운 이웃은 ${list(nearest(H, 5))}이야.`, 'good');
          ctx.finish({ win: true, stars, text: `숨은 단어는 '${esc(H)}'였어. 힌트 ${shown}개 사용.` });
          return;
        }
        if (!has(w)) return unknown(w);
        const s = sim(H, w);
        wrong.push({ w, s });
        const b = best();
        const cmp = s > b.s ? `지금까지 가장 가까운 힌트 '${esc(b.w)}'(${b.s}%)보다 <b>더 가까워</b>. 이 근처를 파 봐.` : s >= b.s - 10 ? `가장 가까운 힌트 '${esc(b.w)}'(${b.s}%)와 비슷한 거리야. 방향은 맞는데 한 걸음 더 들어가야 해.` : `가장 가까운 힌트 '${esc(b.w)}'(${b.s}%)보다 한참 멀어. 방향을 바꿔 봐.`;
        say(`'${esc(w)}'은(는) ${s}%. ${cmp}`, s >= b.s - 10 ? 'info' : 'warn');
        if (wrong.length >= MAXWRONG) return lose('추측 3번을 다 썼어.');
        if (shown < MAXH) nextHint(); else render();
      }
      function lose(why) {
        done = true; render();
        const top = plan.slice(0, shown).sort((a, b) => b.s - a.s)[0];
        say(`정답은 <b>${esc(H)}</b>였어. AI가 보기에 '${esc(H)}'의 이웃은 ${list(nearest(H, 5))}. 가장 가까웠던 힌트 '${esc(top.w)}'와 정답을 이어 주는 단어는 ${list(bridge(H, top.w, 3))}였어.`, 'tip');
        ctx.finish({ win: false, text: `${why} 정답은 '${esc(H)}'.` });
      }
      api.hint = () => {
        if (done) return;
        hintLevel++; ctx.useHint();
        const shownW = new Set(plan.slice(0, shown).map((h) => h.w));
        const near = nearest(H, 60).filter(([w]) => !shownW.has(w) && ![...w].some((ch) => H.includes(ch)));
        if (hintLevel === 1) { const p = near[Math.min(near.length - 1, 12)]; say(`보너스 힌트: <b>${esc(p[0])}</b>은(는) 정답과 ${p[1]}%야. 이 단어와 지금 힌트들의 공통점을 추상화해 봐.`, 'tip'); }
        else if (hintLevel === 2) { const p = near[Math.min(near.length - 1, 3)]; say(`더 가까운 힌트: <b>${esc(p[0])}</b>은(는) 정답과 ${p[1]}%야.`, 'tip'); }
        else say(`초성은 <b>${chosung(H)}</b>야.`, 'tip');
        render();
      };
      say(n === 1 ? '단어 유사도 게임이야! 나는 숨은 단어를 정했고, 힌트 단어와 그 유사도를 하나씩 보여 줄게. 유사도는 AI가 두 단어의 의미 좌표가 얼마나 가까운지 잰 값이야. 힌트들의 공통점을 추상화해서 정답을 찾아봐.' : `추리 ${Math.ceil(n / 2)}번째. 첫 힌트는 일부러 멀리서 시작할게.`, 'info');
      render();
    }

    // ═════ 출제 모드 ═════
    function hideMode() {
      const { K, minSim, tries, sigma } = hideParams(n);
      const offer = hideOffer(n);
      let H = null, hints = [], done = false;

      const choose = () => {
        box.innerHTML = `<h3 style="font-size:22px;margin-bottom:6px">봉투에서 숨길 단어를 골라</h3>
          <p style="color:var(--mute);margin:0 0 14px">코치가 맞히기 어려운 단어가 좋아. AI가 보기에 비슷한 단어가 많을수록 헷갈리게 만들기 쉬워.</p>
          <div class="row">${offer.map((w) => `<button class="btn" data-pick="${esc(w)}" style="min-width:110px;font-size:18px">${esc(w)}</button>`).join('')}</div>`;
        box.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => start(b.dataset.pick)));
        ctx.setStatus(`<span class="pill">출제</span><span class="pill">힌트 <b>${K}</b>개</span><span class="pill">최소 유사도 <b>${minSim}%</b></span><span class="pill">코치 추측 <b>${tries}</b>번</span>`);
      };
      function start(w) {
        H = w;
        const c = crowd(w);
        say(`'${esc(w)}'을(를) 숨겼어. AI가 보기에 이 단어와 55% 이상 비슷한 단어가 <b>${c}개</b> 있어. ${c >= 15 ? '이웃이 많아서 숨기기 좋은 선택이야.' : '이웃이 적어서 힌트를 조심해서 내야 해.'}`, c >= 15 ? 'good' : 'warn');
        say(`이제 힌트 ${K}개를 내. 규칙상 유사도 ${minSim}% 이상이어야 하고, 95% 이상이면 즉시 끝나. 목표는 <b>후보를 많이 남기는 힌트</b>야. 나는 힌트들의 유사도와 가장 잘 맞는 단어를 고를 거고, 추측은 ${tries}번 할 수 있어.`, 'tip');
        render();
      }
      const render = () => {
        const cand = candidates(hints);
        box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><h3 style="font-size:22px">숨긴 단어: <span style="color:var(--red2)">${esc(H)}</span></h3><span class="pill">코치의 후보 <b>${cand.length}</b>개</span></div>
          <div>${hints.map((h, i) => row(i + 1, h.w, h.s)).join('')}</div>
          <form class="row" id="f" style="margin-top:16px"><input class="txt" id="in" placeholder="힌트 단어 (${hints.length + 1}/${K})" autocomplete="off" ${done ? 'disabled' : ''}><button class="btn primary" ${done ? 'disabled' : ''}>힌트 내기</button></form>
          <p class="hint-txt" style="text-align:left">유사도는 내기 전에는 보이지 않아. 원작처럼 AI의 감각을 예상해서 내야 해.</p>`;
        input = box.querySelector('#in');
        box.querySelector('#f').onsubmit = (e) => { e.preventDefault(); give(input.value.trim()); };
        ctx.setStatus(`<span class="pill">출제</span><span class="pill">힌트 <b>${hints.length}</b>/${K}</span><span class="pill">최소 <b>${minSim}%</b></span><span class="pill">코치 힌트 <b>${ctx.hints}</b></span>`);
        if (!done) input.focus();
      };
      // 코치가 유사도를 "어림"하는 오차. 단어 쌍마다 한 번만 정해서 판단이 흔들리지 않게 한다
      const noise = new Map();
      const noiseOf = (a, b) => {
        const k = a + '|' + b;
        if (!noise.has(k)) { const r = ctx.rng; let u = 0, v = 0; while (!u) u = r.next(); while (!v) v = r.next(); noise.set(k, Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); }
        return noise.get(k);
      };
      function give(w) {
        if (done || !w) return;
        if (w === H) { say('숨긴 단어 자체는 힌트로 낼 수 없어.', 'warn'); return; }
        if (hints.some((h) => h.w === w)) { say('이미 낸 힌트야.', 'warn'); return; }
        if (!has(w)) return unknown(w);
        const s = sim(H, w);
        if (s < minSim) { say(`'${esc(w)}'은(는) ${s}%라서 무효야(최소 ${minSim}%). AI가 보기에 숨긴 단어와 너무 멀어. 다른 단어로 다시.`, 'warn'); return; }
        const before = candidates(hints).length;
        hints.push({ w, s });
        const after = candidates(hints).length;
        if (s >= 95) { say(`${s}%! 95% 이상이라 힌트가 즉시 끝나. 너무 가까운 힌트였어.`, 'bad'); return finishHints(); }
        let m = `'${esc(w)}' → ${s}%. 오차 ±${TOL}% 안에서 맞는 내 후보가 ${before}개 → <b>${after}개</b>.`;
        if (after <= 3) m += ' 후보가 거의 다 좁혀졌어. 위험해!';
        else if (before - after > before * 0.8) m += ' 정보를 많이 준 힌트야.';
        else m += ' 좋아, 여전히 헷갈려.';
        if (n <= 30) { const top = guessOrder(hints, 1, noiseOf, sigma)[0]; m += ` (내 어림짐작으로는 지금 1순위가 '${esc(top)}')`; }
        say(m, after <= 3 ? 'warn' : 'info');
        if (hints.length >= K) finishHints(); else render();
      }
      function finishHints() {
        done = true; render();
        const final = candidates(hints);
        const guesses = guessOrder(hints, tries, noiseOf, sigma);
        const hit = guesses.indexOf(H);
        say(`힌트 끝! 오차 ±${TOL}% 안에서 맞는 후보는 ${final.length}개였어${final.length <= 8 ? `: ${final.map(esc).join(', ')}` : ''}. 내 추측은… ${guesses.map((g) => `<b>${esc(g)}</b>`).join(' → ')}`, 'info');
        if (hit >= 0) {
          say(`맞혔다! 힌트들이 '${esc(H)}' 하나로 모였어. 다음엔 여러 단어와 동시에 비슷한 <b>중간 유사도</b>의 힌트를 써 봐. AI가 보기에 '${esc(H)}'의 이웃은 ${list(nearest(H, 5))}이야.`, 'tip');
          ctx.finish({ win: false, text: `코치가 '${esc(H)}'를 맞혔어. 후보를 더 많이 남겨야 해.` });
        } else {
          const stars = Math.max(1, (final.length >= 8 ? 3 : final.length >= 4 ? 2 : 1) - (ctx.hints >= 2 ? 1 : 0));
          say(`못 맞혔어! 너는 정보를 주면서도 숨겼어. 이게 출제자의 전략이야.`, 'good');
          ctx.finish({ win: true, stars, text: `코치가 '${esc(H)}'를 맞히지 못했어. 최종 후보 ${final.length}개.` });
        }
      }
      api.hint = () => {
        if (done) return;
        if (!H) { ctx.useHint(); say(`봉투 속 단어별로 AI 유사도 55% 이상인 이웃 수: ${offer.map((w) => `${esc(w)} ${crowd(w)}개`).join(', ')}. 이웃이 많은 단어가 숨기기 쉬워.`, 'tip'); return; }
        hintLevel++; ctx.useHint(); render();
        // 후보 계산이 무거우니 유사도 범위 안의 단어 일부만 평가한다
        const near = POOL.filter((w) => w !== H && !hints.some((h) => h.w === w)).map((w) => [w, sim(H, w)]).filter(([, s]) => s >= minSim && s < 90)
          .sort((a, b) => a[1] - b[1]).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 120)) === 0);
        const scored = near.map(([w, s]) => [w, s, candidates([...hints, { w, s }]).length]).sort((a, b) => b[2] - a[2]);
        if (hintLevel === 1 && scored.length) {
          const ss = scored.slice(0, 8).map((x) => x[1]);
          say(`후보를 많이 남기는 힌트는 유사도 <b>${Math.min(...ss)}~${Math.max(...ss)}%</b> 근처야. 숨긴 단어와 <b>넓은 분야</b>는 같지만 세부는 다른 단어를 찾아봐.`, 'tip');
        } else if (scored.length) {
          say(`추천 힌트: ${scored.slice(0, 3).map(([w, s, c]) => `<b>${esc(w)}</b>(${s}%, 후보 ${c}개 남음)`).join(', ')}`, 'tip');
        }
      };
      say(n === 2 ? '이번엔 네가 출제자야! 원작에서 출제자는 다른 사람이 못 맞히게 하면 점수를 얻어. 하지만 힌트는 꼭 내야 하고, 너무 엉뚱하면 안 돼. 이 줄타기가 핵심 전략이야.' : '출제 차례야. 숨길 단어부터 골라.', 'info');
      choose();
    }

    load().then(() => { if (alive) (mode === 'guess' ? guessMode : hideMode)(); })
      .catch(() => { box.innerHTML = '<p>AI 단어 사전을 불러오지 못했어. 새로고침해 줘.</p>'; });
    return { hint: () => api.hint && api.hint(), destroy() { alive = false; } };
  },
};
