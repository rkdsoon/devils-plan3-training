// 컬러링크 해답 탐색기 (워커와 메인 스레드 모두에서 사용)
// cells: 길이 W*H 배열. -1 = 빈 칸, 0..13 = 색 번호.
// 규칙: 같은 색 두 말을 상하좌우로 이은 경로(양 끝 포함 MIN칸 이상), 경로끼리 겹치거나 교차 금지.
// 짝이 없는 말은 빈 칸에 짝을 놓아 MIN칸 경로를 만들 수 있으면 된다.

export const MIN_LEN = 6;

function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Timeout extends Error {}

export function solve(W, H, cellsIn, budgetMs = 1500) {
  const N = W * H;
  const cells = Array.from(cellsIn);
  const t0 = Date.now();
  const deadline = t0 + budgetMs;
  let nodes = 0;
  const nb = [];
  for (let i = 0; i < N; i++) {
    const x = i % W, y = (i / W) | 0, l = [];
    if (y > 0) l.push(i - W);
    if (x < W - 1) l.push(i + 1);
    if (y < H - 1) l.push(i + W);
    if (x > 0) l.push(i - 1);
    nb.push(l);
  }
  const man = (a, b) => Math.abs((a % W) - (b % W)) + Math.abs(((a / W) | 0) - ((b / W) | 0));
  const free = new Uint8Array(N);
  const pos = new Map();
  for (let i = 0; i < N; i++) {
    if (cells[i] < 0) free[i] = 1;
    else { if (!pos.has(cells[i])) pos.set(cells[i], []); pos.get(cells[i]).push(i); }
  }
  const colors = [...pos.keys()];
  const freeCountInit = free.reduce((a, b) => a + b, 0);

  // 빠른 판정: 빈 이웃이 없는 말
  for (const c of colors) {
    for (const p of pos.get(c)) {
      if (!nb[p].some((q) => free[q])) {
        return { status: 'unsolvable', reason: { type: 'trapped', color: c, cell: p }, ms: Date.now() - t0, nodes };
      }
    }
  }

  const bfsDist = (a, b) => {
    // a에서 출발해 빈 칸만 지나 b(말)에 닿는 최소 이동 수
    const dist = new Int16Array(N).fill(-1);
    const q = [a]; dist[a] = 0;
    for (let h = 0; h < q.length; h++) {
      const u = q[h];
      for (const v of nb[u]) {
        if (dist[v] >= 0) continue;
        if (v === b) return dist[u] + 1;
        if (!free[v]) continue;
        dist[v] = dist[u] + 1; q.push(v);
      }
    }
    return -1;
  };
  const regionAtLeast = (a, need) => {
    const seen = new Uint8Array(N); seen[a] = 1;
    const q = [a]; let cnt = 0;
    for (let h = 0; h < q.length; h++) {
      for (const v of nb[q[h]]) {
        if (seen[v] || !free[v]) continue;
        seen[v] = 1; cnt++; if (cnt >= need) return true; q.push(v);
      }
    }
    return false;
  };

  const paths = new Map();
  let deadlineNow = deadline;
  const tick = () => { if ((++nodes & 511) === 0 && Date.now() > deadlineNow) throw new Timeout(); };
  const freeNb = (i) => { let k = 0; for (const v of nb[i]) if (free[v]) k++; return k; };

  // 남은 색들이 아직 가능해 보이는지 + 다음에 풀 색 고르기
  const comp = new Int32Array(N);
  function labelComponents() {
    comp.fill(-1);
    const sizes = [];
    for (let s = 0; s < N; s++) {
      if (!free[s] || comp[s] >= 0) continue;
      const id = sizes.length; let cnt = 0;
      const q = [s]; comp[s] = id;
      for (let h = 0; h < q.length; h++) { cnt++; for (const v of nb[q[h]]) if (free[v] && comp[v] < 0) { comp[v] = id; q.push(v); } }
      sizes.push(cnt);
    }
    return sizes;
  }
  const compsAround = (p) => { const s = new Set(); for (const v of nb[p]) if (free[v]) s.add(comp[v]); return s; };

  function analyse(rem) {
    let best = null, bestScore = Infinity, need = 0;
    const sizes = labelComponents();
    const load = new Array(sizes.length).fill(0);
    for (const c of rem) {
      const p = pos.get(c);
      if (p.length === 2) {
        const fa = freeNb(p[0]), fb = freeNb(p[1]);
        if (!fa || !fb) return { dead: true, color: c };
        const d = bfsDist(p[0], p[1]);
        if (d < 0) return { dead: true, color: c };
        const k = Math.max(MIN_LEN - 2, d - 1);
        need += k;
        // 같은 빈 칸 덩어리를 쓸 수밖에 없는 색끼리 공간을 나눠야 한다
        const ca = compsAround(p[0]), cb = compsAround(p[1]);
        const both = [...ca].filter((x) => cb.has(x));
        if (both.length === 1) { load[both[0]] += k; if (load[both[0]] > sizes[both[0]]) return { dead: true, color: c, crowd: true }; }
        const score = Math.min(fa, fb) * 100 + (fa + fb) * 10 - Math.min(d, 9);
        if (score < bestScore) { bestScore = score; best = c; }
      } else {
        const big = [...compsAround(p[0])].filter((x) => sizes[x] >= MIN_LEN - 1);
        if (!big.length) return { dead: true, color: c };
        need += MIN_LEN - 1;
        if (big.length === 1) { load[big[0]] += MIN_LEN - 1; if (load[big[0]] > sizes[big[0]]) return { dead: true, color: c, crowd: true }; }
      }
    }
    if (best === null) best = rem[0];
    return { dead: false, next: best, need };
  }
  let freeCount = freeCountInit;

  // maxExtra: 최소 길이보다 더 돌아갈 수 있는 걸음 수(무한이면 완전 탐색). rnd: 무작위 순서
  function rec(rem, maxExtra, rnd) {
    if (!rem.length) return true;
    const a = analyse(rem);
    if (a.dead || a.need > freeCount) return false;
    const c = a.next;
    const rest = rem.filter((x) => x !== c);
    const p = pos.get(c);
    const path = [p[0]];
    const order = (cur, B) => {
      const cand = nb[cur].slice();
      const key = new Map(cand.map((v) => [v, (B >= 0 ? man(v, B) * 4 : 0) + (free[v] ? freeNb(v) : 0) + (rnd ? rnd() * 5 : 0)]));
      return cand.sort((u, v) => key.get(u) - key.get(v));
    };
    if (p.length === 2) {
      const A = p[0], B = p[1];
      const d0 = Math.max(MIN_LEN - 1, bfsDist(A, B));
      let s0 = d0; if ((s0 - man(A, B)) & 1) s0++;
      const dfs = (cur, r) => {
        tick();
        for (const v of order(cur, B)) {
          if (v === B) {
            if (r === 1) {
              path.push(B); paths.set(c, path.slice());
              if (rec(rest, maxExtra, rnd)) return true;
              path.pop(); paths.delete(c);
            }
            continue;
          }
          if (!free[v] || r <= 1) continue;
          if (man(v, B) > r - 1) continue;
          free[v] = 0; freeCount--; path.push(v);
          if (dfs(v, r - 1)) return true;
          path.pop(); free[v] = 1; freeCount++;
        }
        return false;
      };
      for (let s = s0; s - 1 <= freeCount && s <= s0 + maxExtra; s += 2) {
        if (dfs(A, s)) return true;
      }
      return false;
    } else {
      // 짝 없는 말: 정확히 MIN_LEN칸 경로를 만들고 끝에 짝을 놓는다
      const dfs = (cur, r) => {
        tick();
        for (const v of order(cur, -1)) {
          if (!free[v]) continue;
          free[v] = 0; freeCount--; path.push(v);
          if (r === 1) {
            paths.set(c, path.slice());
            if (rec(rest, maxExtra, rnd)) return true;
            paths.delete(c);
          } else if (dfs(v, r - 1)) return true;
          path.pop(); free[v] = 1; freeCount++;
        }
        return false;
      };
      return dfs(p[0], MIN_LEN - 1);
    }
  }

  const success = () => ({
    status: 'solvable',
    paths: [...paths.entries()].map(([color, cells]) => ({ color, cells, paired: pos.get(color).length === 2 })),
    slack: freeCount, room, ms: Date.now() - t0, nodes,
  });
  const a0 = analyse(colors);
  const room = a0.dead ? 0 : Math.max(0, freeCountInit - a0.need);
  const snapshot = free.slice();
  const restore = () => { free.set(snapshot); freeCount = freeCountInit; paths.clear(); };

  if (a0.dead) return { status: 'unsolvable', reason: { type: 'search' }, room: 0, ms: Date.now() - t0, nodes };

  // 1단계: 협상형 라우팅(PathFinder). 겹침을 허용하되 겹친 칸의 비용을 계속 올려 가며 다시 잇는다.
  const rnd = rngOf(N * 31 + colors.length * 7 + 1);
  const nego = negotiate(Math.min(budgetMs * 0.4, 1500));
  if (nego) {
    for (const [c, cells] of nego) { paths.set(c, cells); for (const v of cells) if (free[v]) { free[v] = 0; freeCount--; } }
    const r = success();
    restore();
    return r;
  }

  function negotiate(ms) {
    const end = Date.now() + ms;
    const hist = new Float32Array(N);
    const occ = new Int16Array(N);
    const routes = new Map();
    const exitPenalty = new Float32Array(N);
    // 다른 색 말의 출구를 막지 않도록, 빈 이웃이 적은 말 주변 칸에 약한 벌점
    for (const c of colors) for (const p of pos.get(c)) {
      const f = freeNb(p);
      if (f <= 2) for (const v of nb[p]) if (free[v]) exitPenalty[v] += f === 1 ? 3 : 0.8;
    }
    let pf = 0.6;
    const order = colors.slice();
    const costOf = (v) => (1 + hist[v]) * (1 + pf * occ[v]) + exitPenalty[v] * 0.5; // occ에는 자기 경로가 이미 빠져 있다
    const routeOne = (c) => {
      const p = pos.get(c);
      const A = p[0];
      if (p.length === 2) {
        const B = p[1];
        // 다익스트라
        const dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1);
        dist[A] = 0;
        const heap = [[0, A]];
        while (heap.length) {
          let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i;
          const [dcur, u] = heap.splice(bi, 1)[0];
          if (dcur > dist[u]) continue;
          if (u === B) break;
          for (const v of nb[u]) {
            if (v !== B && !free[v]) continue;
            const nd = dcur + (v === B ? 0 : costOf(v));
            if (nd < dist[v]) { dist[v] = nd; prev[v] = u; heap.push([nd, v]); }
          }
        }
        if (dist[B] === Infinity) return null;
        const path = []; for (let v = B; v !== -1; v = prev[v]) path.push(v);
        path.reverse();
        if (path.length >= MIN_LEN) return path;
        // 너무 짧으면: 길이 6~10칸의 단순 경로 중 비용이 가장 싼 것
        let best = null, bestCost = Infinity;
        const cur = [A], seen = new Set([A]);
        let budget = 20000;
        const dfs = (u, cost) => {
          if (--budget < 0 || cost >= bestCost) return;
          for (const v of nb[u]) {
            if (v === B) { if (cur.length + 1 >= MIN_LEN && cost < bestCost) { bestCost = cost; best = [...cur, B]; } continue; }
            if (!free[v] || seen.has(v) || cur.length >= 9) continue;
            if (man(v, B) + cur.length + 1 > 10) continue;
            seen.add(v); cur.push(v);
            dfs(v, cost + costOf(v));
            cur.pop(); seen.delete(v);
          }
        };
        dfs(A, 0);
        return best;
      }
      // 짝 없는 말: 비용이 가장 싼 6칸 경로
      let best = null, bestCost = Infinity;
      const cur = [A], seen = new Set([A]);
      const dfs = (u, cost) => {
        if (cost >= bestCost) return;
        if (cur.length === MIN_LEN) { bestCost = cost; best = cur.slice(); return; }
        for (const v of nb[u]) {
          if (!free[v] || seen.has(v)) continue;
          seen.add(v); cur.push(v);
          dfs(v, cost + costOf(v));
          cur.pop(); seen.delete(v);
        }
      };
      dfs(A, 0);
      return best;
    };
    for (let it = 0; it < 200 && Date.now() < end; it++) {
      let failed = false;
      for (const c of order) {
        const old = routes.get(c);
        if (old) for (const v of old) if (free[v]) occ[v]--;
        const r = routeOne(c);
        if (!r) { failed = true; routes.delete(c); continue; }
        routes.set(c, r);
        for (const v of r) if (free[v]) occ[v]++;
      }
      let over = 0;
      for (let v = 0; v < N; v++) if (occ[v] > 1) { over++; hist[v] += (occ[v] - 1) * (0.5 + rnd() * 0.5); }
      if (!failed && over === 0) return routes;
      pf = Math.min(pf * 1.3, 50);
      // 순서를 섞어 같은 실패가 반복되지 않게
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    }
    return null;
  }

  // 1.5단계: 짧은 무작위 탐색 여러 번
  const phase1End = t0 + budgetMs * 0.5;
  for (let k = 0; Date.now() < phase1End && k < 40; k++) {
    deadlineNow = Math.min(phase1End, Date.now() + Math.max(15, budgetMs / 20));
    try {
      if (rec(colors, 2 + (k % 4) * 2, k === 0 ? null : rnd)) return success();
    } catch (e) { if (!(e instanceof Timeout)) throw e; }
    restore();
  }
  // 2단계: 완전 탐색 (해답이 없다는 것까지 확인)
  deadlineNow = deadline;
  try {
    if (rec(colors, Infinity, null)) return success();
    return { status: 'unsolvable', reason: { type: 'search' }, ms: Date.now() - t0, nodes };
  } catch (e) {
    if (e instanceof Timeout) return { status: 'unknown', ms: Date.now() - t0, nodes };
    throw e;
  }
}

// ── 컴퓨터의 수 고르기 ──
// remain: 색별 남은 개수 배열. need: 이번 턴에 놓을 개수(1 또는 2).
export function aiMove(W, H, cells, remain, need, level, seed) {
  const rnd = rngOf(seed);
  const N = W * H;
  const empties = [];
  for (let i = 0; i < N; i++) if (cells[i] < 0) empties.push(i);
  const avail = remain.map((r, c) => (r > 0 ? c : -1)).filter((c) => c >= 0);
  const onBoard = new Map();
  cells.forEach((c, i) => { if (c >= 0) { if (!onBoard.has(c)) onBoard.set(c, []); onBoard.get(c).push(i); } });
  if (!empties.length || !avail.length) return { pieces: [], status: 'none' };
  need = Math.min(need, avail.length, empties.length);

  const nbCount = (i, board) => {
    const x = i % W, y = (i / W) | 0; let k = 0;
    if (y === 0 || board[i - W] >= 0) k++;
    if (y === H - 1 || board[i + W] >= 0) k++;
    if (x === 0 || board[i - 1] >= 0) k++;
    if (x === W - 1 || board[i + 1] >= 0) k++;
    return k; // 막힌 방향 수
  };
  const pickCell = (board, color) => {
    const opts = [];
    for (const i of empties) if (board[i] < 0) opts.push(i);
    if (level <= 1 || rnd() < 0.3) return opts[Math.floor(rnd() * opts.length)];
    // 레벨이 높을수록 경로를 꼬이게 만드는 자리를 선호: 같은 색 말과 가까움, 막힌 방향이 많음
    const mate = onBoard.get(color)?.[0];
    let best = opts[0], bs = -Infinity;
    for (let k = 0; k < 10; k++) {
      const i = opts[Math.floor(rnd() * opts.length)];
      let s = nbCount(i, board) * 2 + rnd() * 3;
      if (mate !== undefined) {
        const d = Math.abs((i % W) - (mate % W)) + Math.abs(((i / W) | 0) - ((mate / W) | 0));
        s += d <= 3 ? 4 - d : 0;
      }
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  };
  const makeCandidate = () => {
    const board = cells.slice();
    const used = new Set();
    const pieces = [];
    for (let k = 0; k < need; k++) {
      const choices = avail.filter((c) => !used.has(c));
      if (!choices.length) break;
      const pairing = choices.filter((c) => onBoard.has(c) && remain[c] > 0);
      const fresh = choices.filter((c) => !onBoard.has(c));
      let color;
      if (pairing.length && (rnd() < 0.55 || !fresh.length)) color = pairing[Math.floor(rnd() * pairing.length)];
      else color = (fresh.length ? fresh : choices)[Math.floor(rnd() * (fresh.length ? fresh : choices).length)];
      const cell = pickCell(board, color);
      if (cell === undefined) break;
      board[cell] = color; used.add(color); pieces.push({ color, cell });
    }
    return { board, pieces };
  };

  const tries = level <= 1 ? 6 : level === 2 ? 14 : 26;
  const per = level <= 1 ? 200 : 260;
  let best = null, bluff = null, fallback = null;
  const seen = new Set();
  for (let t = 0; t < tries * 2 && t < 60; t++) {
    const cand = makeCandidate();
    const key = cand.pieces.map((p) => p.color + '@' + p.cell).sort().join('|');
    if (seen.has(key)) continue; seen.add(key);
    if (!fallback) fallback = cand;
    const r = solve(W, H, cand.board, per);
    if (r.status === 'solvable') {
      const score = r.slack + rnd() * (level >= 3 ? 1 : 6);
      if (!best || score < best.score) best = { ...cand, score, slack: r.slack };
      if (level <= 1) break;
    } else if (r.status === 'unknown' && !bluff) bluff = cand;
    if (seen.size >= tries) break;
  }
  if (best) return { pieces: best.pieces, status: 'safe', slack: best.slack };
  if (bluff) return { pieces: bluff.pieces, status: 'bluff' };
  return { pieces: fallback.pieces, status: 'desperate' };
}

// ── 퍼즐 생성 ──
// 해답이 있는 판: 서로 겹치지 않는 경로를 무작위로 깔고 양 끝만 남긴다.
export function genSolvable(W, H, nColors, seed, unpaired = 0) {
  const rnd = rngOf(seed);
  const N = W * H;
  for (let attempt = 0; attempt < 400; attempt++) {
    const used = new Uint8Array(N);
    const cells = new Array(N).fill(-1);
    const sol = [];
    let ok = true;
    for (let c = 0; c < nColors && ok; c++) {
      let placed = false;
      for (let k = 0; k < 120 && !placed; k++) {
        const start = Math.floor(rnd() * N);
        if (used[start]) continue;
        const len = MIN_LEN + Math.floor(rnd() * (2 + W / 4));
        const path = [start];
        const mark = new Set([start]);
        let cur = start;
        while (path.length < len) {
          const x = cur % W, y = (cur / W) | 0;
          const opts = [];
          if (y > 0) opts.push(cur - W);
          if (y < H - 1) opts.push(cur + W);
          if (x > 0) opts.push(cur - 1);
          if (x < W - 1) opts.push(cur + 1);
          const ok2 = opts.filter((v) => !used[v] && !mark.has(v));
          if (!ok2.length) break;
          cur = ok2[Math.floor(rnd() * ok2.length)];
          path.push(cur); mark.add(cur);
        }
        if (path.length < MIN_LEN) continue;
        // 양 끝이 맨해튼 거리로 너무 멀면 경로가 단조로우니 약간 꼬인 것 선호
        path.forEach((v) => (used[v] = 1));
        const A = path[0], B = path[path.length - 1];
        cells[A] = c;
        if (c >= nColors - unpaired) sol.push({ color: c, cells: path.slice(0, MIN_LEN), paired: false });
        else { cells[B] = c; sol.push({ color: c, cells: path, paired: true }); }
        placed = true;
      }
      if (!placed) ok = false;
    }
    if (ok) return { cells, solution: sol };
  }
  return null;
}

// 해답이 없는 판: 풀 수 있는 판에 말을 더해 막힌 판을 만든다(탐색기로 확인).
export function genUnsolvable(W, H, nColors, seed) {
  const rnd = rngOf(seed);
  for (let attempt = 0; attempt < 40; attempt++) {
    const base = genSolvable(W, H, nColors - 1, Math.floor(rnd() * 1e9));
    if (!base) continue;
    const empties = base.cells.map((c, i) => (c < 0 ? i : -1)).filter((i) => i >= 0);
    for (let k = 0; k < 40; k++) {
      const cells = base.cells.slice();
      const a = empties[Math.floor(rnd() * empties.length)];
      const b = empties[Math.floor(rnd() * empties.length)];
      if (a === b) continue;
      cells[a] = nColors - 1; cells[b] = nColors - 1;
      const r = solve(W, H, cells, 400);
      if (r.status === 'unsolvable') return { cells, reason: r.reason };
    }
  }
  return null;
}
