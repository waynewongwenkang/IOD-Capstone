import fs from 'fs';
import path from 'path';
import { pipeline, env } from '@xenova/transformers';

const RUN_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase3', 'runs', 'v2-tfidf-pathA-20261213');
env.cacheDir = path.join(process.cwd(), '.cache', 'transformers');
env.useFSCache = true;
env.allowLocalModels = true;
env.allowRemoteModels = false;

const t0 = performance.now();
const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');

const rows = JSON.parse(fs.readFileSync(path.join(RUN_DIR, '_embedding_inputs.json'), 'utf8'));
const outRows = [];
for (const r of rows) {
  const out = await extractor(r.embedding_text, { pooling: 'mean', normalize: true });
  outRows.push({
    cluster_label: r.cluster_label,
    cluster_name: r.cluster_name,
    top_terms: r.top_terms,
    embedding_text: r.embedding_text,
    embedding: Array.from(out.data),
  });
}

const queries = ['Battery', 'Artificial intelligence', 'Water treatment', 'Semiconductor'];
const queryVecs = {};
for (const q of queries) {
  const out = await extractor(q, { pooling: 'mean', normalize: true });
  queryVecs[q] = Array.from(out.data);
}

fs.writeFileSync(path.join(RUN_DIR, '_embedding_outputs.json'), JSON.stringify({ rows: outRows, queryVecs }));
const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);
const memMB = (process.memoryUsage().rss / (1024 * 1024)).toFixed(2);
console.log(`Node @xenova/transformers offline complete: rows=${outRows.length}, dim=${outRows[0].embedding.length}, elapsed=${elapsedSec}s, rss=${memMB} MB`);
