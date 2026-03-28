/**
 * tools/probe_findings_service2.js
 * Second probe: query the registered p2_* views to check if they error.
 * Run: node tools/probe_findings_service2.js
 */

'use strict';

const duckdb = require('duckdb');
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const PHASE2_DIR = path.join(ROOT, 'data', 'outputs', 'phase2');
const PHASE2_DB_PATH = path.join(PHASE2_DIR, 'phase2.duckdb');

function allRows(conn, sql) {
  return new Promise((resolve, reject) => {
    conn.all(sql, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

async function run() {
  console.log('=== Phase 2 Findings Service Probe #2 — registered p2_* views ===\n');

  const db = new duckdb.Database(PHASE2_DB_PATH, { access_mode: 'READ_ONLY' });
  const conn = db.connect();

  // List ALL views/tables in the DB
  console.log('[A] All tables/views in phase2.duckdb:');
  const all = await allRows(conn, `SELECT table_name, table_type FROM information_schema.tables ORDER BY table_name`);
  all.forEach(r => console.log(' ', r.table_name, '-', r.table_type));
  console.log('');

  // Show view definitions
  console.log('[B] View definitions (sql column):');
  try {
    const views = await allRows(conn, `SELECT view_name, sql FROM duckdb_views() ORDER BY view_name`);
    views.forEach(v => console.log(`\n  -- ${v.view_name} --\n  ${v.sql}`));
  } catch(e) {
    console.log('  duckdb_views() failed:', e.message);
    // fallback
    try {
      const views = await allRows(conn, `SELECT name, sql FROM sqlite_master WHERE type='view' ORDER BY name`);
      views.forEach(v => console.log(`  ${v.name}: ${v.sql}`));
    } catch(e2) {
      console.log('  sqlite_master also failed:', e2.message);
    }
  }
  console.log('');

  // Query each p2_* view
  for (const view of ['p2_coefficients_raw', 'p2_coefficients_std', 'p2_performance']) {
    console.log(`[C] Query ${view} (DESCRIBE):`);
    try {
      const rows = await allRows(conn, `DESCRIBE ${view}`);
      rows.forEach(r => console.log('  ', r.column_name, r.column_type));
    } catch(e) {
      console.log('  ❌ DESCRIBE failed:', e.message);
    }
    console.log(`[C] Query ${view} (SELECT * LIMIT 2):`);
    try {
      const rows = await allRows(conn, `SELECT * FROM ${view} LIMIT 2`);
      console.log('  rows:', rows.length);
      rows.forEach(r => console.log('  ', JSON.stringify(r)));
    } catch(e) {
      console.log('  ❌ SELECT failed:', e.message);
    }
    console.log('');
  }

  // Simulate the EXACT service SQL with CAST for p2_coefficients_raw
  console.log('[D] Simulate service SQL against p2_coefficients_raw:');
  const serviceSql = `SELECT Feature,
          CAST("Survival_Logit_Coef_Raw" AS DOUBLE) AS Survival_Logit_Coef_Raw,
          CAST("Survival_Logit_PValue"   AS DOUBLE) AS Survival_Logit_PValue,
          CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
          CAST("Impact_OLS_PValue"       AS DOUBLE) AS Impact_OLS_PValue,
          CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std,
          CAST("Quality_OLS_PValue"      AS DOUBLE) AS Quality_OLS_PValue
        FROM p2_coefficients_raw`;
  try {
    const rows = await allRows(conn, serviceSql);
    console.log('  ✅ rows:', rows.length);
    rows.forEach(r => console.log('  ', JSON.stringify(r)));
  } catch(e) {
    console.log('  ❌ FAILED:', e.message);
  }
  console.log('');

  // Simulate service SQL against p2_coefficients_std  
  console.log('[E] Simulate service SQL against p2_coefficients_std:');
  const stdSql = `SELECT Feature,
          CAST("Survival_Logit_Beta_Std" AS DOUBLE) AS Survival_Logit_Beta_Std,
          CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
          CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std
        FROM p2_coefficients_std`;
  try {
    const rows = await allRows(conn, stdSql);
    console.log('  ✅ rows:', rows.length);
    rows.forEach(r => console.log('  ', JSON.stringify(r)));
  } catch(e) {
    console.log('  ❌ FAILED:', e.message);
  }
  console.log('');

  // Test the Promise.all concurrent pattern (4 simultaneous information_schema queries)
  console.log('[F] Concurrent information_schema.tables queries (mirrors Promise.all in service):');
  try {
    const results = await Promise.all([
      allRows(conn, `SELECT 1 AS present FROM information_schema.tables WHERE lower(table_name) = lower('p2_focal_inference') LIMIT 1`),
      allRows(conn, `SELECT 1 AS present FROM information_schema.tables WHERE lower(table_name) = lower('p2_coefficients_raw') LIMIT 1`),
      allRows(conn, `SELECT 1 AS present FROM information_schema.tables WHERE lower(table_name) = lower('p2_coefficients_std') LIMIT 1`),
      allRows(conn, `SELECT 1 AS present FROM information_schema.tables WHERE lower(table_name) = lower('p2_performance') LIMIT 1`),
    ]);
    results.forEach((r, i) => console.log(`  view ${i}: found=${r.length > 0}`));
  } catch(e) {
    console.log('  ❌ Concurrent queries FAILED:', e.message);
  }

  conn.close();
  db.close(() => {});
}

run().catch(e => { console.error('Fatal:', e); process.exit(1); });
