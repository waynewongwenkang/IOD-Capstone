// Diagnostic script: inspect top_terms_by_cluster_tfidf.parquet using duckdb
// Usage: node scripts/inspect_top_terms.js [clusterId]

const path = require('path');

function tryRequireDuckDB() {
  try {
    return require('duckdb');
  } catch (e) {
    console.error('duckdb module not available:', e.message);
    process.exit(2);
  }
}

async function main() {
  const duckdb = tryRequireDuckDB();
  const PHASE1 = path.join(process.cwd(), 'data', 'outputs', 'phase1');
  const file = path.join(PHASE1, 'top_terms_by_cluster_tfidf.parquet');

  const dbFile = path.join(process.cwd(), 'data', 'outputs', 'phase1', 'phase1.duckdb');
  const fs = require('fs');
  const db = fs.existsSync(dbFile) ? new duckdb.Database(dbFile) : new duckdb.Database(':memory:');
  const conn = db.connect();
  const posix = file.replace(/\\/g, '/');
  const src = `read_parquet('${posix}')`;

  const clusterArg = process.argv[2];
  const where = clusterArg ? `WHERE cluster_id = ${Number(clusterArg)}` : '';

  const sql = `SELECT * FROM ${src} ${where} LIMIT 20`;
  conn.all(sql, (err, rows) => {
    if (err) {
      console.error('Query failed:', err && err.message ? err.message : err);
      try { conn.close(); } catch(e){}
      try { db.close(); } catch(e){}
      process.exit(3);
    }

    console.log('Rows:', Array.isArray(rows) ? rows.length : 0);
    console.dir(rows, { depth: 4, maxArrayLength: 50 });

    try { conn.close(); } catch(e){}
    try { db.close(); } catch(e){}
  });
}

main();
