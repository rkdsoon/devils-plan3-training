import { pipeline } from '@huggingface/transformers';
import fs from 'fs';
const V = JSON.parse(fs.readFileSync('vocab.json', 'utf8')).map((o) => o.w);
for (const [name, model, pool] of [['mini', 'Xenova/paraphrase-multilingual-MiniLM-L12-v2', 'mean'], ['bge', 'Xenova/bge-m3', 'cls']]) {
  const ext = await pipeline('feature-extraction', model, { dtype: 'q8' });
  const out = [];
  for (let i = 0; i < V.length; i += 32) {
    const o = await ext(V.slice(i, i + 32), { pooling: pool, normalize: true });
    const d = o.dims[1];
    for (let j = 0; j < o.dims[0]; j++) out.push(Array.from(o.data.slice(j * d, (j + 1) * d)));
    if (i % 640 === 0) console.log(name, i);
  }
  fs.writeFileSync(`vec-${name}.json`, JSON.stringify(out));
}
console.log('done');
