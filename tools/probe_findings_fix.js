/**
 * Verifies the fix: resolveRelation now uses a fresh probeConn for stale-view detection,
 * leaving the main conn clean for data-fetch queries.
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

function normPath(p) { return p.replace(/\\/g, '/').replace(/'/g, "''"); }

function allRows(conn, sql) {
  return new Promise((res, rej) => conn.all(sql, (e, r) => (e ? rej(e) : res(r))));
}

async function relationExists(conn, name) {
  const rows = await allRows(conn, `SELECT 1 AS present FROM information_schema.tables WHERE lower(table_name) = lower('${name}') LIMIT 1`);
  return rows.length > 0;
}

// Fixed resolveRelation: uses fresh probeConn to isolate Binder Error from main conn
async function resolveRelation(conn, db, relationName, filePath) {
  if (await relationExists(conn, relationName)) {
    let viewIsUsable = false;
    const probeConn = db.connect();
    try {
      await allRows(probeConn, `SELECT * FROM ${relationName} LIMIT 0`);
      viewIsUsable = true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('Contents of view were altered') || msg.includes('Binder Error')) {
        console.log(`  [STALE] ${relationName} → falling back to CSV`);
      } else {
        throw e;
      }
    } finally {
      try { probeConn.close(); } catch { /* ignore */ }
    }
    if (viewIsUsable) return relationName;
  }
  if (fs.existsSync(filePath)) return `read_csv_auto('${normPath(filePath)}', HEADER=TRUE)`;
  throw new Error(`artifact-missing:${path.basename(filePath)}`);
}

async function run() {
  const db = new duckdb.Database(DB_PATH, { access_mode: 'READ_ONLY' });
  const conn = db.connect();

  console.log('=== Resolving relations (sequential, isolated probeConn) ===');
  const focalRelation = await resolveRelation(conn, db, 'p2_focal_inference', FOCAL_CSV);
  const rawRelation = await resolveRelation(conn, db, 'p2_coefficients_raw', RAW_CSV);
  const stdRelation = await resolveRelation(conn, db, 'p2_coefficients_std', STD_CSV);
  const perfRelation = await resolveRelation(conn, db, 'p2_performance', PERF_CSV);

  console.log('\nResolved sources:');
  console.log('  focal:', focalRelation.slice(0, 70));
  console.log('  raw:  ', rawRelation.slice(0, 70));
  console.log('  std:  ', stdRelation.slice(0, 70));
  console.log('  perf: ', perfRelation.slice(0, 70));

  console.log('\n=== Fetching focalInferenceRows (main conn must be clean) ===');
  try {
    const rows = await allRows(conn, `
      SELECT test_id, predictor, target,
             CAST(coefficient_raw AS DOUBLE) AS coefficient_raw,
             CAST(p_value_two_sided AS DOUBLE) AS p_value_two_sided,
             CAST(ci95_lower AS DOUBLE) AS ci95_lower,
             CAST(ci95_upper AS DOUBLE) AS ci95_upper
      FROM ${focalRelation}
    `);
    console.log(`  focal rows: ${rows.length}`);
    rows.forEach(r => console.log(`    test_id=${r.test_id} predictor=${r.predictor} coeff_raw=${r.coefficient_raw} p=${r.p_value_two_sided}`));
  } catch (e) {
    console.error('  FAILED:', e.message);
  }

  console.log('\n=== Fetching rawCoefficientRows (conn still clean after stale view probe?) ===');
  try {
    const rows = await allRows(conn, `
      SELECT Feature,
             CAST("Survival_Logit_Coef_Raw" AS DOUBLE) AS Survival_Logit_Coef_Raw,
             CAST("Impact_OLS_Beta_Std"      AS DOUBLE) AS Impact_OLS_Beta_Std,
             CAST("Quality_OLS_Beta_Std"     AS DOUBLE) AS Quality_OLS_Beta_Std
      FROM ${rawRelation}
    `);
    console.log(`  raw rows: ${rows.length}`);
    if (rows.length > 0) console.log('  columns:', Object.keys(rows[0]).join(', '));
  } catch (e) {
    console.error('  FAILED:', e.message);
  }

  console.log('\n=== H1/H2/H3 matched focal rows ===');
  try {
    const rows = await allRows(conn, `SELECT test_id, predictor, CAST(coefficient_raw AS DOUBLE) AS coefficient_raw FROM ${focalRelation}`);
    const map = { H1: 'early_growth_slope', H2: 'early_scale', H3: 'early_quality_z' };
    for (const [hyp, predictor] of Object.entries(map)) {
      const row = rows.find(r => r.test_id === hyp);
      if (row) {
        console.log(`  ${hyp}: test_id=${row.test_id} predictor=${row.predictor} β=${row.coefficient_raw}`);
      } else {
        console.log(`  ${hyp}: NO MATCH (predictor expected: ${predictor})`);
      }
    }
  } catch (e) {
    console.error('  FAILED:', e.message);
  }

  conn.close();
  db.close();
  console.log('\n=== Done ===');
}

run().catch(console.error);
