// 출제 모드 균형 시뮬레이션: node tools/embeddings/balance.mjs
// "똑똑한 출제자"(후보를 가장 많이 남기는 힌트)와 "보통 출제자"(범위 안 무작위 힌트)의 승률을 스테이지 구간별로 본다.
import fs from 'fs';
globalThis.fetch = async (u) => { const b = fs.readFileSync(new URL(u)); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const W = await import('../../js/games/words.js');
const G = await import('../../js/games/hiddenword.js');
const { Rng, hashStr } = await import('../../js/core.js');
await W.load();
const res = {};
for (let n = 2; n <= 100; n += 2) {
  const p = G.hideParams(n);
  for (const smart of [true, false]) {
    const rng = new Rng(hashStr('bal:' + n + smart));
    const H = G.hideOffer(n).sort((a, b) => G.crowd(b) - G.crowd(a))[0];
    const hints = [];
    const range = W.POOL.filter((w) => w !== H).map((w) => [w, W.sim(H, w)]).filter(([, s]) => s >= p.minSim && s < 90);
    for (let k = 0; k < p.K; k++) {
      const opts = range.filter(([w]) => !hints.some((h) => h.w === w));
      let pick;
      if (smart) {
        const sample = opts.filter((_, i) => i % Math.max(1, Math.floor(opts.length / 120)) === 0);
        pick = sample.map(([w, s]) => [w, s, G.candidates([...hints, { w, s }]).length]).sort((a, b) => b[2] - a[2])[0];
      } else {
        const near = opts.filter(([, s]) => s >= 50); pick = (near.length ? near : opts)[Math.floor(rng.next() * (near.length || opts.length))];
      }
      hints.push({ w: pick[0], s: pick[1] });
    }
    const noise = new Map();
    const noiseOf = (a, b) => { const k = a + '|' + b; if (!noise.has(k)) { let u = 0, v = 0; while (!u) u = rng.next(); while (!v) v = rng.next(); noise.set(k, Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); } return noise.get(k); };
    const win = !G.guessOrder(hints, p.tries, noiseOf, p.sigma).includes(H);
    const band = Math.floor((n - 1) / 20);
    const key = band + (smart ? ' smart' : ' plain');
    res[key] = res[key] || [0, 0]; res[key][0] += win; res[key][1]++;
  }
}
for (const k of Object.keys(res).sort()) console.log(k, Math.round((100 * res[k][0]) / res[k][1]) + '%');
