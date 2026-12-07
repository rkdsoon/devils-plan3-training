import json, numpy as np
V = json.load(open('vocab.json')); W = [o['w'] for o in V]
a = np.array(json.load(open('vec-mini.json')), np.float32); b = np.array(json.load(open('vec-bge.json')), np.float32)
X = np.concatenate([a * np.sqrt(0.3), b * np.sqrt(0.7)], 1)
mu = X.mean(0); Xc = X - mu
_, _, Vt = np.linalg.svd(Xc, full_matrices=False)
Y = Xc @ Vt[:256].T
scale = np.abs(Y).max() / 127
Q = np.round(Y / scale).astype(np.int8)
c = (Xc @ mu).astype(np.float32); mm = float(mu @ mu)
Yq = Q.astype(np.float32) * scale
S = Yq @ Yq.T + mm + c[:, None] + c[None, :]
iu = np.triu_indices(len(W), 1); vals = S[iu]
ps = [0, 10, 50, 90, 99, 99.9, 99.99, 100]
print({p: round(float(np.percentile(vals, p)), 3) for p in ps})
idx = {w: i for i, w in enumerate(W)}
for w in ['바다', '강아지', '사과', '희망', '학교', '왕', '전쟁', '컴퓨터', '눈', '시간']:
    i = idx[w]; o = np.argsort(-S[i]); o = [j for j in o if j != i][:10]
    print(w, ' '.join(f'{W[j]}{S[i,j]:.2f}' for j in o))
P = [float(np.percentile(vals, p)) for p in [10, 50, 90, 99, 99.9, 99.99]]; knots = [[0, 0]] + [[round(x, 4), y] for x, y in zip(P, [8, 25, 45, 62, 75, 88])] + [[round(float(vals.max()), 4), 97], [1, 100]]; print(knots)
np.save('S.npy', S); json.dump({'scale': float(scale), 'mm': mm, 'knots': knots}, open('meta.json', 'w'))
Q.tofile('Q.bin'); c.tofile('c.bin')
