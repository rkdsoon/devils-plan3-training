# 단어 임베딩 만들기

`data/vocab.json`과 `data/emb.bin`을 다시 만드는 방법입니다. 사이트에는 결과 파일만 쓰이고, 이 폴더는 배포되지 않습니다.

1. 단어 목록: 국립국어원 「한국어 학습용 어휘 목록」(공공누리 제1유형)의 명사와 `extra.txt`를 합친 `vocab.json`(`[{w, g, x}]`, g = 등급 A/B/C, x = 보충 단어)을 만듭니다.
2. `npm i @huggingface/transformers` 뒤 `node embed.mjs`: `paraphrase-multilingual-MiniLM-L12-v2`와 `bge-m3`로 단어 벡터를 만듭니다.
3. `python build.py`: 두 모델을 3:7로 합치고 PCA 256차원 + int8로 압축합니다. 유사도 눈금(knots)은 단어 쌍 분포의 백분위로 정합니다(중앙값 = 25%).
4. 압축 결과를 `data/emb.bin`(int8 벡터 + 단어별 보정값 float32)과 `data/vocab.json`으로 씁니다. `pool`은 코치가 힌트와 추측에 쓰는 자주 쓰는 단어(A·B 등급 또는 보충 단어) 표시입니다.

`node tools/embeddings/balance.mjs`는 출제 모드 난이도를 시뮬레이션합니다.
