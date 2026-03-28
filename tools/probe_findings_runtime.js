/**
 * Probes the exact runtime path used by the FindingsService:
 * 1. Lists all DuckDB relations
 * 2. Tests each key view for stale/broken state
 * 3. Queries phase2_focal_inference rows and logs test_id / coefficient_raw
 */
const duckdb = require('duckdb');
const path = require('path');
const fs = require('fs');

const PHASE2_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase2');
const DB_PATH = path.join(PHASE2_DIR, 'phase2.duckdb');
const FOCAL_CSV = path.join(PHASE2_DIR, 'phase2_focal_inference.csv');
const RAW_CSV = path.join(PHASE2_DIR, 'phase2_coefficients_raw.csv');
const STD_CSV = path.join(PHASE2_DIR, 'phase2_coefficients_standardized.csv');
const PERF_CSV = path.join(PHASE2_DIR, 'phase2_performance.csv');

console.log('--- Probe: FindingsService runtime source ---');
console.log('DB path:', DB_PATH);
console.log('DB exists:', fs.existsSync(DB_PATH));
console.log('FOCAL_CSV exists:', fs.existsSync(FOCAL_CSV));

const db = new duckdb.Database(DB_PATH, { access_mode: 'READ_ONLY' });
const conn = db.connect();

function allRows(sql) {
  return new Promise((res, rej) =>
    conn.all(sql, (e, r) => (e ? rej(e) : res(r)))
  );
}

async function safeCount(name) {
  try {
    const r = await allRows(`SELECT count(*) AS n FROM ${name}`);
    return `${r[0].n} rows`;
  } catch (e) {
    return `ERROR: ${e.message.slice(0, 140)}`;
  }
}

async function safeProbe(name) {
  try {
    await allRows(`SELECT * FROM ${name} LIMIT 0`);
    return 'schema OK';
  } catch (e) {
    return `STALE/BROKEN: ${e.message.slice(0, 140)}`;
  }
}

function normPath(p) {
  return p.replace(/\\/g, '/').replace(/'/g, "''");
}

async function run() {
  // 1. List all relations in DuckDB
  const tables = await allRows(
    "SELECT table_name, table_type FROM information_schema.tables ORDER BY table_name"
  );
  console.log('\n== DuckDB relations ==');
  tables.forEach((t) => console.log(` [${t.table_type}] ${t.table_name}`));

  // 2. Test each key view
  const views = [
    ['p2_focal_inference', FOCAL_CSV],
    ['p2_coefficients_raw', RAW_CSV],
    ['p2_coefficients_std', STD_CSV],
    ['p2_performance', PERF_CSV],
  ];

  console.log('\n== View status ==');
  for (const [name, csvPath] of views) {
    const schemaStatus = await safeProbe(name);
    const countStatus = await safeCount(name);
    console.log(`  ${name}: schema=${schemaStatus} | count=${countStatus}`);
    if (schemaStatus.startsWith('STALE')) {
      console.log(`    -> CSV fallback would be: read_csv_auto('${normPath(csvPath)}')`);
      console.log(`    -> CSV exists: ${fs.existsSync(csvPath)}`);
    }
  }

  // 3. Query focal inference via CSV directly (as resolveRelation would fall back to)
  console.log('\n== phase2_focal_inference.csv (direct CSV read) ==');
  try {
    const rows = await allRows(`SELECT * FROM read_csv_auto('${normPath(FOCAL_CSV)}', HEADER=TRUE)`);
    console.log(`  row count: ${rows.length}`);
    rows.forEach((r) => console.log(`  test_id=${r.test_id} predictor=${r.predictor} coefficient_raw=${r.coefficient_raw}`));
  } catch (e) {
    console.log(`  ERROR: ${e.message}`);
  }

  // 4. Simulate resolveRelation for each artifact
  console.log('\n== Simulated resolveRelation (mirrors service logic) ==');
  for (const [name, csvPath] of views) {
    let source;
    const existsInDb = tables.some((t) => t.table_name.toLowerCase() === name.toLowerCase());
    if (existsInDb) {
      const probe = await safeProbe(name);
      if (probe === 'schema OK') {
        source = `DuckDB view: ${name}`;
      } else {
        source = `CSV fallback (stale view): ${path.basename(csvPath)}`;
      }
    } else {
      source = `CSV fallback (no view): ${path.basename(csvPath)}`;
    }
    console.log(`  ${name} -> ${source}`);
  }

  // 5. Full query of focal inference through resolved source
  console.log('\n== Full focal inference query (resolved source) ==');
  const existsInDb = tables.some((t) => t.table_name.toLowerCase() === 'p2_focal_inference');
  let focalSource;
  if (existsInDb) {
    const probe = await safeProbe('p2_focal_inference');
    focalSource = probe === 'schema OK' ? 'p2_focal_inference' : `read_csv_auto('${normPath(FOCAL_CSV)}', HEADER=TRUE)`;
  } else {
    focalSource = `read_csv_auto('${normPath(FOCAL_CSV)}', HEADER=TRUE)`;
  }
  console.log(`  Using source: ${focalSource}`);
  try {
    const rows = await allRows(`SELECT test_id, predictor, target, CAST(coefficient_raw AS DOUBLE) AS coefficient_raw FROM ${focalSource}`);
    console.log(`  Rows returned: ${rows.length}`);
    rows.forEach((r) =>
      console.log(`    test_id=${r.test_id} predictor=${r.predictor} coeff=${r.coefficient_raw}`)
    );
  } catch (e) {
    console.log(`  QUERY FAILED: ${e.message}`);
  }

  // 6. Check raw coefficients source for column names
  console.log('\n== Raw coefficients columns ==');
  const existsRawInDb = tables.some((t) => t.table_name.toLowerCase() === 'p2_coefficients_raw');
  let rawSource;
  if (existsRawInDb) {
    const probe = await safeProbe('p2_coefficients_raw');
    rawSource = probe === 'schema OK' ? 'p2_coefficients_raw' : `read_csv_auto('${normPath(RAW_CSV)}', HEADER=TRUE)`;
  } else {
    rawSource = `read_csv_auto('${normPath(RAW_CSV)}', HEADER=TRUE)`;
  }
  console.log(`  Using source: ${rawSource}`);
  try {
    const rows = await allRows(`SELECT * FROM ${rawSource} LIMIT 2`);
    if (rows.length > 0) {
      console.log(`  Columns: ${Object.keys(rows[0]).join(', ')}`);
      rows.forEach((r, i) => console.log(`  row[${i}]: ${JSON.stringify(r)}`));
    } else {
      console.log('  (empty)');
    }
  } catch (e) {
    console.log(`  QUERY FAILED: ${e.message}`);
  }
}

run()
  .catch(console.error)
  .finally(() => {
    conn.close();
    db.close();
  });
