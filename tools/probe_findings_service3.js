/**
 * tools/probe_findings_service3.js
 * Verify the fixed resolveRelation logic: stale view detection + CSV fallback.
 * Run: node tools/probe_findings_service3.js
 */

'use strict';

const duckdb = require('duckdb');
const path = require('path');
const fs = require('fs');
const { promisify } = require('util');

const ROOT = path.join(__dirname, '..');
const PHASE2_DIR = path.join(ROOT, 'data', 'outputs', 'phase2');
const PHASE2_DB_PATH = path.join(PHASE2_DIR, 'phase2.duckdb');
const FOCAL_CSV   = path.join(PHASE2_DIR, 'phase2_focal_inference.csv');
const RAW_CSV     = path.join(PHASE2_DIR, 'phase2_coefficients_raw.csv');
const STD_CSV     = path.join(PHASE2_DIR, 'phase2_coefficients_standardized.csv');
const PERF_CSV    = path.join(PHASE2_DIR, 'phase2_performance.csv');

function allRows(conn, sql) {
  return new Promise((resolve, reject) => {
    conn.all(sql, (err, rows) => { err ? reject(err) : resolve(rows || []); });
  });
}

function normPath(p) { return p.replace(/\\/g, '/').replace(/'/g, "''"); }

async function fileExists(p) {
  try { await fs.promises.access(p); return true; } catch { return false; }
}

/** Mirrors the FIXED resolveRelation from phase2-findings-service.ts */
async function resolveRelation(conn, relationName, filePath) {
  // Step 1: Does the view/table exist in the DB?
  const rows = await allRows(conn,
    `SELECT 1 AS present FROM information_schema.tables WHERE lower(table_name) = lower('${relationName}') LIMIT 1`
  );
  const exists = rows.length > 0;

  if (exists) {
    // Step 2: Schema-validate before trusting the view (DuckDB caches column names at CREATE VIEW time)
    try {
      await allRows(conn, `SELECT * FROM ${relationName} LIMIT 0`);
      console.log(`  ✅ resolveRelation('${relationName}') -> view (valid)`);
      return relationName;
    } catch (e) {
      const msg = e.message || String(e);
      if (msg.includes('Contents of view were altered') || msg.includes('Binder Error')) {
        console.warn(`  ⚠️  resolveRelation('${relationName}') -> stale view detected: ${msg.slice(0, 100)}`);
        console.warn(`      Falling back to CSV.`);
        // fall through
      } else {
        throw e;
      }
    }
  } else {
    console.log(`  ℹ️  resolveRelation('${relationName}') -> view not found`);
  }

  if (await fileExists(filePath)) {
    const expr = `read_csv_auto('${normPath(filePath)}', HEADER=TRUE)`;
    console.log(`  ✅ resolveRelation('${relationName}') -> CSV fallback`);
    return expr;
  }

  throw new Error(`artifact-missing: ${path.basename(filePath)}`);
}

async function run() {
  console.log('=== Phase 2 Findings Service Probe #3 — fixed resolveRelation ===\n');

  const db = new duckdb.Database(PHASE2_DB_PATH, { access_mode: 'READ_ONLY' });
  const conn = db.connect();

  console.log('[1] Resolving all 4 relations (mirrors loadArtifactsViaDuckDB):');
  const [focalRelation, rawRelation, stdRelation, perfRelation] = await Promise.all([
    resolveRelation(conn, 'p2_focal_inference', FOCAL_CSV),
    resolveRelation(conn, 'p2_coefficients_raw', RAW_CSV),
    resolveRelation(conn, 'p2_coefficients_std', STD_CSV),
    resolveRelation(conn, 'p2_performance',       PERF_CSV),
  ]);

  console.log('\n[2] Resolved relations:');
  console.log(`  focalRelation:  ${focalRelation.slice(0, 60)}...`);
  console.log(`  rawRelation:    ${rawRelation.slice(0, 60)}...`);
  console.log(`  stdRelation:    ${stdRelation.slice(0, 60)}...`);
  console.log(`  perfRelation:   ${perfRelation.slice(0, 60)}...`);

  console.log('\n[3] Running actual service SQL queries:');

  // Focal inference
  const focal = await allRows(conn,
    `SELECT test_id, test_name, predictor, target, baseline_method,
            CAST(coefficient_raw AS DOUBLE) AS coefficient_raw,
            CAST(std_error AS DOUBLE) AS std_error,
            CAST(p_value_two_sided AS DOUBLE) AS p_value_two_sided,
            significant_95_two_sided, significant_99_two_sided,
            CAST(ci95_lower AS DOUBLE) AS ci95_lower,
            CAST(ci95_upper AS DOUBLE) AS ci95_upper
     FROM ${focalRelation}`
  );
  console.log(`\n  focal_inference: ${focal.length} rows`);
  focal.forEach(r => {
    console.log(`    ${r.test_id} | ${r.test_name} | β=${r.coefficient_raw} | p=${r.p_value_two_sided}`);
  });

  // Raw coefficients (the one that was stale)
  const raw = await allRows(conn,
    `SELECT Feature,
            CAST("Survival_Logit_Coef_Raw" AS DOUBLE) AS Survival_Logit_Coef_Raw,
            CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
            CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std
     FROM ${rawRelation}`
  );
  console.log(`\n  coefficients_raw: ${raw.length} rows`);
  raw.forEach(r => console.log(`    ${r.Feature} | surv=${r.Survival_Logit_Coef_Raw?.toFixed(4)} | imp=${r.Impact_OLS_Beta_Std?.toFixed(4)} | qual=${r.Quality_OLS_Beta_Std?.toFixed(4)}`));

  // Standardized
  const std = await allRows(conn,
    `SELECT Feature,
            CAST("Survival_Logit_Beta_Std" AS DOUBLE) AS Survival_Logit_Beta_Std,
            CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
            CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std
     FROM ${stdRelation}`
  );
  console.log(`\n  coefficients_std: ${std.length} rows`);
  std.forEach(r => console.log(`    ${r.Feature} | survStd=${r.Survival_Logit_Beta_Std?.toFixed(4)}`));

  // Performance
  const perf = await allRows(conn,
    `SELECT target, model, metric, CAST(value AS DOUBLE) AS value
     FROM ${perfRelation}
     WHERE (target = 'Survival' AND model = 'L2_Logistic_Beta' AND metric = 'ROC-AUC')
        OR (target = 'Impact'   AND model = 'Ridge_Beta'       AND metric = 'R2')
        OR (target = 'Quality'  AND model = 'Ridge_Beta'       AND metric = 'R2')`
  );
  console.log(`\n  performance: ${perf.length} rows`);
  perf.forEach(r => console.log(`    ${r.target} | ${r.model} | ${r.metric}=${r.value?.toFixed(4)}`));

  console.log('\n[4] Summary — expected match vs TEST_CONFIGS:');
  const H1 = focal.find(r => r.test_id === 'H1');
  const H2 = focal.find(r => r.test_id === 'H2');
  const H3 = focal.find(r => r.test_id === 'H3');
  console.log(`  H1 matched: ${H1 ? '✅' : '❌'} | β=${H1?.coefficient_raw} | predictor=${H1?.predictor}`);
  console.log(`  H2 matched: ${H2 ? '✅' : '❌'} | β=${H2?.coefficient_raw} | predictor=${H2?.predictor}`);
  console.log(`  H3 matched: ${H3 ? '✅' : '❌'} | β=${H3?.coefficient_raw} | predictor=${H3?.predictor}`);

  conn.close();
  db.close(() => {});
}

run().catch(e => { console.error('Fatal:', e); process.exit(1); });
