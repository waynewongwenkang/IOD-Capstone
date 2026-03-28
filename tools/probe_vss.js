const db = require('duckdb');
const d = new db.Database(':memory:');
const c = d.connect();

function q(sql) {
  return new Promise((res, rej) => c.all(sql, (e, r) => e ? rej(e) : res(r)));
}

(async () => {
  await q('INSTALL vss; LOAD vss;');
  const p  = 'data/outputs/phase3/phase3_cluster_embeddings.parquet';
  const lp = 'data/outputs/phase3/phase3_leaderboard.csv';
  const fakeVec = '[' + Array(384).fill('0.01').join(',') + ']::FLOAT[384]';
  const sql = `
    WITH q AS (SELECT ${fakeVec} AS query_vec)
    SELECT
      CAST(e.cluster_label AS BIGINT) AS cluster_label,
      e.cluster_name,
      ROUND(array_cosine_similarity(CAST(e.embedding AS FLOAT[384]), q.query_vec)::DOUBLE * 100) AS sim_pct,
      array_cosine_distance(CAST(e.embedding AS FLOAT[384]), q.query_vec) AS dist,
      ROUND(COALESCE(l.growth_potential_score, 0) * 100) AS gps,
      COALESCE(l.growth_potential_rank, 9999) AS gps_rank
    FROM read_parquet('${p}') e
    CROSS JOIN q
    LEFT JOIN read_csv('${lp}') l ON e.cluster_label = l.cluster_label
    ORDER BY dist
    LIMIT 5
  `;
  const rows = await q(sql);
  console.log(JSON.stringify(rows, (k, v) => typeof v === 'bigint' ? Number(v) : v, 2));
})().catch(e => console.error('ERROR:', e.message));
