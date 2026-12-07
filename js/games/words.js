// 단어 임베딩 사전
// 원작처럼 AI 언어 모델의 임베딩으로 유사도를 낸다. 단어 약 3,500개를 다국어 임베딩 모델 두 개
// (paraphrase-multilingual-MiniLM-L12-v2, bge-m3)로 미리 벡터로 바꾸고 평균한 뒤, PCA로 256차원에 압축해 data/emb.bin에 담았다.
// 유사도 = 두 벡터의 코사인 유사도를 0~100% 눈금에 맞춘 값. 만드는 방법은 tools/embeddings/README.md 참고.

export let WORDS = []; // AI가 아는 단어 전체 (입력 가능)
export let POOL = []; // 코치가 힌트·추측 후보로 쓰는 자주 쓰는 단어
export let MODEL = '';
let IDX = new Map(), Q = null, C = null, D = 256, SCALE = 1, MM = 0, KNOTS = [];
let loading = null;

export function load() {
  if (loading) return loading;
  const base = new URL('../../data/', import.meta.url);
  loading = Promise.all([
    fetch(new URL('vocab.json', base)).then((r) => r.json()),
    fetch(new URL('emb.bin', base)).then((r) => r.arrayBuffer()),
  ]).then(([v, buf]) => {
    WORDS = v.words; D = v.dim; SCALE = v.scale; MM = v.mm; KNOTS = v.knots; MODEL = v.model;
    WORDS.forEach((w, i) => IDX.set(w, i));
    POOL = WORDS.filter((w, i) => v.pool[i] === '1');
    Q = new Int8Array(buf, 0, WORDS.length * D);
    C = new Float32Array(buf.slice(WORDS.length * D));
  });
  return loading;
}

export const has = (w) => IDX.has(w);

// 원래 코사인 유사도(약 0~1)
export function cosine(a, b) {
  const i = IDX.get(a), j = IDX.get(b);
  if (i === undefined || j === undefined) return 0;
  let s = 0;
  const oi = i * D, oj = j * D;
  for (let k = 0; k < D; k++) s += Q[oi + k] * Q[oj + k];
  return s * SCALE * SCALE + MM + C[i] + C[j];
}

const cache = new Map();
// 화면에 보이는 유사도(%). 같은 단어는 100, 아무 관계 없는 단어는 대개 10~30
export function sim(a, b) {
  if (a === b) return 100;
  const key = a < b ? a + '|' + b : b + '|' + a;
  let v = cache.get(key);
  if (v !== undefined) return v;
  const c = cosine(a, b);
  v = KNOTS[KNOTS.length - 1][1];
  for (let k = 1; k < KNOTS.length; k++) {
    const [x0, y0] = KNOTS[k - 1], [x1, y1] = KNOTS[k];
    if (c <= x1) { v = c <= x0 ? y0 : y0 + ((c - x0) / (x1 - x0)) * (y1 - y0); break; }
  }
  v = Math.max(1, Math.min(99, Math.round(v)));
  cache.set(key, v);
  return v;
}

// 임베딩 공간에서 w와 가장 가까운 단어들
export function nearest(w, k = 10, from = POOL) {
  return from.filter((x) => x !== w).map((x) => [x, sim(w, x)]).sort((p, q) => q[1] - p[1]).slice(0, k);
}

// 두 단어 모두와 가까운 "연결 단어" (둘 중 낮은 유사도가 가장 높은 단어)
export function bridge(a, b, k = 3, exclude = []) {
  const ex = new Set([a, b, ...exclude]);
  return POOL.filter((x) => !ex.has(x)).map((x) => [x, Math.min(sim(a, x), sim(b, x))]).sort((p, q) => q[1] - p[1]).slice(0, k);
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export function chosung(w) {
  return [...w].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
}

export const GUESS_TARGETS = ['여행', '강아지', '바다', '학교', '자동차', '사진', '요리', '의사', '축구', '비행기', '고양이', '커피', '나무', '병원', '기차', '태양', '별', '선물', '바람', '우주', '피아노', '책', '겨울', '경찰', '소방관', '시험', '음악', '과일', '카메라', '도서관', '돈', '요리사', '반지', '편지', '축제', '교회', '영화', '시계', '지구', '열쇠', '축구공', '희망', '기억', '자유', '비밀', '전략', '결혼', '진실', '마법', '악마'];
export const HIDE_POOL = ['토끼', '수박', '버스', '나무', '빵', '공원', '가수', '모자', '농구', '구름', '펭귄', '케이크', '택시', '선생님', '노래', '사막', '라면', '시장', '연필', '촛불', '고래', '번개', '카페', '배우', '풍선', '보석', '여행', '탐정', '공항', '목도리', '안개', '인형', '지도', '파티', '심장', '로봇', '천사', '유령', '행운', '약속', '용기', '지혜', '권력', '배신', '평화', '상상', '정의', '믿음', '외로움', '경쟁', '거짓말', '운명', '죽음', '전쟁', '시험', '우정', '계획', '협동', '승리', '역사'];
