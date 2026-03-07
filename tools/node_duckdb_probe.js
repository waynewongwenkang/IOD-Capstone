// tools/node_duckdb_probe.js
// Run with: node tools/node_duckdb_probe.js
// Tests require('duckdb') and reads a small parquet file (if present)

const path = require('path');
try {
  const duckdb = require('duckdb');
  console.log('duckdb (node) ok, version:', duckdb && duckdb.version ? duckdb.version : '(no version)');
  const db = new duckdb.Database(':memory:');
  const conn = db.connect();
  const samplePath = path.join(process.cwd(), 'data', 'outputs', 'phase2', 'phase2_features.parquet');
  const fs = require('fs');
  if (!fs.existsSync(samplePath)) {
    console.log('Sample parquet not found at', samplePath);
    process.exit(0);
  }
  const p = samplePath.replace(/\\/g, '/');
  conn.all(`SELECT count(*) as c FROM read_parquet('${p}')`, (err, res) => {
    if (err) {
      console.error('ERROR reading parquet via node duckdb:', err);
      process.exit(1);
    }
    console.log('row count:', res && res[0] && res[0].c);
    conn.all(`SELECT * FROM read_parquet('${p}') LIMIT 3`, (err2, rows) => {
      if (err2) { console.error('ERROR sampling parquet:', err2); process.exit(1); }
      console.log('samples:', rows);
      process.exit(0);
    });
  });
} catch (e) {
  console.error('require(\'duckdb\') failed:', e && e.message ? e.message : e);
  process.exit(2);
}
