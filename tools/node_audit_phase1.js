/**
 * tools/node_audit_phase1.js
 * Run:  node tools/node_audit_phase1.js
 * Tests the exact DuckDB queries the route.ts uses, with realistic clusterIds.
 */
const duckdb = require('duckdb');
const path   = require('path');
const fs     = require('fs');

const CA       = path.join(process.cwd(), 'data/outputs/phase1/cluster_assignments.parquet').replace(/\\/g, '/');
const CPC_FULL = path.join(process.cwd(), 'data/outputs/phase1/sampled_preload_cpc_full.parquet').replace(/\\/g, '/');
const GS       = path.join(process.cwd(), 'data/outputs/phase1/growth_series.parquet').replace(/\\/g, '/');
const SUMMARY  = path.join(process.cwd(), 'data/outputs/phase1/phase1_summary.json');

function q(conn, sql) {
  return new Promise((resolve, reject) =>
    conn.all(sql, (err, rows) => err ? reject(err) : resolve(rows || []))
  );
}

async function main() {
  // Read what clusterIds the UI actually sees
  let summaryClusterIds = [];
  try {
    const summary = JSON.parse(fs.readFileSync(SUMMARY, 'utf-8'));
    summaryClusterIds = (summary.clusters || []).slice(0, 5).map(c => ({
      id: c.clusterId,
      name: c.clusterName,
      total: c.totalPatents,
    }));
    console.log('\n=== phase1_summary.json top clusters (what UI uses) ===');
    summaryClusterIds.forEach(({ id, name, total }) =>
      console.log(`  clusterId=${id}  name="${name}"  totalPatents=${total}`)
    );
  } catch (e) {
    console.log('Could not load phase1_summary.json:', e.message);
  }

  const db   = new duckdb.Database(':memory:');
  const conn = db.connect();

  try {
    // 1. What cluster IDs exist in growth_series?
    const gsIds = await q(conn, `
      SELECT clusterId, SUM(count) AS total
      FROM read_parquet('${GS}')
      GROUP BY clusterId
      ORDER BY total DESC
      LIMIT 10
    `);
    console.log('\n=== growth_series top cluster IDs ===');
    gsIds.forEach(r => console.log(`  clusterId=${r.clusterId}  total=${r.total}`));

    // 2. Pick the first clusterId that appears in BOTH summary AND growth_series
    const gsIdSet = new Set(gsIds.map(r => Number(r.clusterId)));
    const uiIds   = summaryClusterIds.map(c => Number(c.id));
    const matchId = uiIds.find(id => gsIdSet.has(id));

    console.log('\n=== ID overlap: summary vs growth_series ===');
    console.log(`  Summary IDs:       ${uiIds.join(', ')}`);
    console.log(`  growth_series IDs: ${gsIds.map(r=>r.clusterId).join(', ')}`);
    console.log(`  First matched ID:  ${matchId ?? 'NONE — IDs do not overlap!'}`);

    // 3. Test with top cluster from cluster_assignments (ground truth)
    const testId = matchId ?? 63;
    const startYear = 2016, endYear = 2025;
    console.log(`\n=== Testing queries with clusterId=${testId}, range ${startYear}-${endYear} ===`);

    // range count from growth_series
    const rcRows = await q(conn, `
      SELECT COALESCE(SUM(count),0) AS rangeCount
      FROM read_parquet('${GS}')
      WHERE clusterId = ${testId}
        AND year >= ${startYear} AND year <= ${endYear}
    `);
    console.log(`  growth_series rangeCount: ${rcRows[0]?.rangeCount}`);

    // sample patents via join
    const sampleRows = await q(conn, `
      SELECT ca.patent_id, ca.year, ca.title, cpc.abstract, cpc.cpc_tokens
      FROM read_parquet('${CA}') ca
      INNER JOIN read_parquet('${CPC_FULL}') cpc
        ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
      WHERE ca.clusterId = ${testId}
        AND ca.year >= ${startYear} AND ca.year <= ${endYear}
      ORDER BY RANDOM()
      LIMIT 5
    `);
    console.log(`  sample patents returned: ${sampleRows.length}`);
    if (sampleRows.length > 0) {
      console.log(`  first patent: id=${sampleRows[0].patent_id} year=${sampleRows[0].year} cpc="${sampleRows[0].cpc_tokens}"`);
    }

    // cpc tokens aggregation
    const cpcRows = await q(conn, `
      SELECT cpc.cpc_tokens
      FROM read_parquet('${CA}') ca
      INNER JOIN read_parquet('${CPC_FULL}') cpc
        ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
      WHERE ca.clusterId = ${testId}
        AND ca.year >= ${startYear} AND ca.year <= ${endYear}
      LIMIT 500
    `);
    console.log(`  cpc token rows: ${cpcRows.length}`);
    if (cpcRows.length > 0) {
      console.log(`  cpc_tokens samples: ${cpcRows.slice(0,3).map(r => JSON.stringify(r.cpc_tokens)).join(' | ')}`);
    }

    // 4. Now test a UI summary ID that might NOT match parquet
    if (!matchId && summaryClusterIds.length > 0) {
      const uiId = Number(summaryClusterIds[0].id);
      console.log(`\n=== MISMATCH TEST: UI clusterId=${uiId} in growth_series ===`);
      const rows = await q(conn, `
        SELECT COUNT(*) AS n FROM read_parquet('${GS}')
        WHERE clusterId = ${uiId}
      `);
      console.log(`  growth_series rows: ${rows[0]?.n}`);

      const caRows = await q(conn, `
        SELECT COUNT(*) AS n FROM read_parquet('${CA}')
        WHERE clusterId = ${uiId}
      `);
      console.log(`  cluster_assignments rows: ${caRows[0]?.n}`);
    }

    // 5. Check top_terms column name
    const TERMS = path.join(process.cwd(), 'data/outputs/phase1/top_terms_by_cluster_tfidf.parquet').replace(/\\/g, '/');
    try {
      const termsSchema = await q(conn, `DESCRIBE SELECT * FROM read_parquet('${TERMS}')`);
      console.log('\n=== top_terms_by_cluster_tfidf schema ===');
      termsSchema.forEach(r => console.log(`  ${r.column_name}: ${r.column_type}`));
      const sampleTerm = await q(conn, `SELECT * FROM read_parquet('${TERMS}') WHERE cluster_id = ${testId} LIMIT 1`);
      console.log(`  terms for clusterId=${testId}:`, JSON.stringify(sampleTerm[0])?.slice(0, 150));
    } catch (e) {
      console.log('  top_terms error:', e.message);
    }

  } finally {
    conn.close();
    db.close();
    console.log('\nDONE');
  }
}

main().catch(console.error);
