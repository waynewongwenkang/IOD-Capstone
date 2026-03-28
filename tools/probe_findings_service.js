/**
 * tools/probe_findings_service.js
 * Diagnose why the Findings service returns empty focalInferenceRows at runtime.
 * Run: node tools/probe_findings_service.js
 */

'use strict';

const duckdb = require('duckdb');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const PHASE2_DIR = path.join(ROOT, 'data', 'outputs', 'phase2');
const PHASE2_DB_PATH = path.join(PHASE2_DIR, 'phase2.duckdb');
const FOCAL_CSV = path.join(PHASE2_DIR, 'phase2_focal_inference.csv');
const RAW_CSV = path.join(PHASE2_DIR, 'phase2_coefficients_raw.csv');
const STD_CSV = path.join(PHASE2_DIR, 'phase2_coefficients_standardized.csv');
const PERF_CSV = path.join(PHASE2_DIR, 'phase2_performance.csv');

function allRows(conn, sql) {
  return new Promise((resolve, reject) => {
    conn.all(sql, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

function normPath(p) {
  return p.replace(/\\/g, '/').replace(/'/g, "''");
}

async function run() {
  console.log('=== Phase 2 Findings Service Probe ===\n');

  // 1. File existence
  console.log('[1] File existence:');
  for (const [name, fpath] of [
    ['phase2.duckdb',        PHASE2_DB_PATH],
    ['focal_inference.csv',  FOCAL_CSV],
    ['coefficients_raw.csv', RAW_CSV],
    ['coefficients_std.csv', STD_CSV],
    ['performance.csv',      PERF_CSV],
  ]) {
    console.log(`  ${fs.existsSync(fpath) ? '✅' : '❌'} ${name}`);
    console.log(`     ${fpath}`);
  }
  console.log('');

  // 2. Open DB (mirrors openDuckDBDatabase)
  let db;
  const dbExists = fs.existsSync(PHASE2_DB_PATH);
  if (dbExists) {
    try {
      db = new duckdb.Database(PHASE2_DB_PATH, { access_mode: 'READ_ONLY' });
      console.log('[2] DB opened: READ_ONLY mode\n');
    } catch (e) {
      console.log('[2] READ_ONLY open FAILED:', e.message);
      try {
        db = new duckdb.Database();
        console.log('[2] DB opened: default\n');
      } catch (e2) {
        db = new duckdb.Database(':memory:');
        console.log('[2] DB opened: :memory:\n');
      }
    }
  } else {
    db = new duckdb.Database(':memory:');
    console.log('[2] DB opened: :memory: (file not found)\n');
  }

  const conn = db.connect();

  // 3. Check which views actually exist in the DB
  console.log('[3] View existence in DB (information_schema.tables):');
  for (const viewName of ['p2_focal_inference', 'p2_coefficients_raw', 'p2_coefficients_std', 'p2_performance',
                           'phase2_focal_inference', 'phase2_coefficients_standardized']) {
    const rows = await allRows(conn,
      `SELECT 1 AS present FROM information_schema.tables WHERE lower(table_name) = lower('${viewName}') LIMIT 1`
    );
    console.log(`  ${rows.length > 0 ? '✅' : '❌'} ${viewName}`);
  }
  console.log('');

  // 4. Test read_csv_auto queries (the fallback path the service uses)
  console.log('[4] Direct read_csv_auto queries:\n');

  // 4a. Focal inference
  try {
    const rows = await allRows(conn,
      `SELECT test_id, test_name, predictor, target, coefficient_raw
       FROM read_csv_auto('${normPath(FOCAL_CSV)}', HEADER=TRUE)`
    );
    console.log(`  focal_inference: ${rows.length} rows`);
    rows.forEach(r => console.log('   ', JSON.stringify(r)));
  } catch (e) {
    console.log('  ❌ focal_inference QUERY FAILED:', e.message);
  }
  console.log('');

  // 4b. Coefficients raw
  try {
    const rows = await allRows(conn,
      `SELECT Feature,
              CAST("Survival_Logit_Coef_Raw" AS DOUBLE) AS Survival_Logit_Coef_Raw,
              CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
              CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std
       FROM read_csv_auto('${normPath(RAW_CSV)}', HEADER=TRUE)`
    );
    console.log(`  coefficients_raw: ${rows.length} rows`);
    rows.forEach(r => console.log('   ', JSON.stringify(r)));
  } catch (e) {
    console.log('  ❌ coefficients_raw QUERY FAILED:', e.message);
  }
  console.log('');

  // 4c. Standardized coefficients
  try {
    const rows = await allRows(conn,
      `SELECT Feature,
              CAST("Survival_Logit_Beta_Std" AS DOUBLE) AS Survival_Logit_Beta_Std,
              CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
              CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std
       FROM read_csv_auto('${normPath(STD_CSV)}', HEADER=TRUE)`
    );
    console.log(`  coefficients_standardized: ${rows.length} rows`);
    rows.forEach(r => console.log('   ', JSON.stringify(r)));
  } catch (e) {
    console.log('  ❌ coefficients_standardized QUERY FAILED:', e.message);
  }
  console.log('');

  // 4d. Performance
  try {
    const rows = await allRows(conn,
      `SELECT target, model, metric, CAST(value AS DOUBLE) AS value
       FROM read_csv_auto('${normPath(PERF_CSV)}', HEADER=TRUE)
       WHERE (target = 'Survival' AND model = 'L2_Logistic_Beta' AND metric = 'ROC-AUC')
          OR (target = 'Impact'   AND model = 'Ridge_Beta'       AND metric = 'R2')
          OR (target = 'Quality'  AND model = 'Ridge_Beta'       AND metric = 'R2')`
    );
    console.log(`  performance: ${rows.length} rows`);
    rows.forEach(r => console.log('   ', JSON.stringify(r)));
  } catch (e) {
    console.log('  ❌ performance QUERY FAILED:', e.message);
  }
  console.log('');

  // 5. Also try querying the DuckDB registered views directly
  console.log('[5] Query registered DuckDB view (phase2_focal_inference):');
  try {
    const rows = await allRows(conn,
      `SELECT test_id, test_name, predictor, coefficient_raw FROM phase2_focal_inference LIMIT 5`
    );
    console.log(`  phase2_focal_inference: ${rows.length} rows`);
    rows.forEach(r => console.log('   ', JSON.stringify(r)));
  } catch (e) {
    console.log('  ❌ FAILED:', e.message);
  }

  conn.close();
  db.close(() => {});
}

run().catch(e => { console.error('Fatal:', e); process.exit(1); });
