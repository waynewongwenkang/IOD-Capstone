/**
 * tools/test_api_endpoint.js
 * Tests the /api/phase1/cluster/:id/range-drilldown endpoint directly via http
 * and also directly runs the exact queries with error-not-swallowed.
 * Run: node tools/test_api_endpoint.js
 */
const http  = require('http');
const duckdb = require('duckdb');
const path   = require('path');

const CA    = path.join(process.cwd(), 'data/outputs/phase1/cluster_assignments.parquet').replace(/\\/g, '/');
const CPC   = path.join(process.cwd(), 'data/outputs/phase1/sampled_preload_cpc_full.parquet').replace(/\\/g, '/');
const GS    = path.join(process.cwd(), 'data/outputs/phase1/growth_series.parquet').replace(/\\/g, '/');
const TERMS = path.join(process.cwd(), 'data/outputs/phase1/top_terms_by_cluster_tfidf.parquet').replace(/\\/g, '/');

const clusterId = 63;
const startYear = 2016;
const endYear   = 2025;
const caFilter  = `AND ca.year >= ${startYear} AND ca.year <= ${endYear}`;

function q(conn, sql, label) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    conn.all(sql, (err, rows) => {
      const ms = Date.now() - t0;
      if (err) {
        console.error(`  [${label}] ERROR after ${ms}ms:`, err.message);
        reject(err);
      } else {
        console.log(`  [${label}] ${rows?.length ?? 0} rows in ${ms}ms`);
        resolve(rows || []);
      }
    });
  });
}

async function runDirectQueries() {
  const db   = new duckdb.Database(':memory:');
  const conn = db.connect();

  console.log('\n── Direct DuckDB query diagnostics ──────────────────────────');

  // 1. growth_series queries (no join)
  await q(conn, `SELECT COALESCE(SUM(count),0) AS rc FROM read_parquet('${GS}') WHERE clusterId=${clusterId} AND year>=${startYear} AND year<=${endYear}`, 'rangeCount');

  // 2. top_terms  — note it's VARCHAR[] array type
  let termsRow = null;
  try {
    const rows = await q(conn, `SELECT top_terms FROM read_parquet('${TERMS}') WHERE cluster_id=${clusterId} LIMIT 1`, 'topTerms');
    termsRow = rows[0];
    if (termsRow) {
      const tt = termsRow.top_terms;
      console.log(`    top_terms type: ${typeof tt}, is array: ${Array.isArray(tt)}`);
      if (Array.isArray(tt)) console.log(`    first 3: ${JSON.stringify(tt.slice(0,3))}`);
      else console.log(`    raw value (first 80 chars): ${String(tt).slice(0,80)}`);
    }
  } catch (e) {
    console.log('  top_terms query threw (caught):', e.message);
  }

  // 3. SAMPLE PATENTS — the problematic join
  console.log('\n  --- SAMPLE PATENTS JOIN ---');
  try {
    const rows = await q(conn, `
      SELECT ca.patent_id, ca.year, ca.title, cpc.abstract, cpc.cpc_tokens
      FROM read_parquet('${CA}') ca
      INNER JOIN read_parquet('${CPC}') cpc
        ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
      WHERE ca.clusterId = ${clusterId}
        ${caFilter}
      ORDER BY RANDOM()
      LIMIT 10
    `, 'samplePatents');
    if (rows.length > 0) console.log('    first row:', JSON.stringify(rows[0]).slice(0, 200));
  } catch (e) {
    console.log('  sample patents threw (caught):', e.message);
  }

  // 4. CPC TOKEN ROWS — the other problematic join
  console.log('\n  --- CPC TOKENS JOIN ---');
  try {
    const rows = await q(conn, `
      SELECT cpc.cpc_tokens
      FROM read_parquet('${CA}') ca
      INNER JOIN read_parquet('${CPC}') cpc
        ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
      WHERE ca.clusterId = ${clusterId}
        ${caFilter}
      LIMIT 500
    `, 'cpcTokenRows');
    if (rows.length > 0) console.log('    cpc_tokens sample:', rows.slice(0,3).map(r=>r.cpc_tokens).join(' | '));
  } catch (e) {
    console.log('  cpc tokens threw (caught):', e.message);
  }

  // 5. Alternative: join via subquery / CTE (more efficient for parquet)
  console.log('\n  --- CTE-BASED SAMPLE (alternative, avoids huge scan) ---');
  try {
    const rows = await q(conn, `
      WITH ids AS (
        SELECT patent_id, year, title
        FROM read_parquet('${CA}')
        WHERE clusterId = ${clusterId}
          AND year >= ${startYear} AND year <= ${endYear}
        LIMIT 2000
      )
      SELECT i.patent_id, i.year, i.title, cpc.abstract, cpc.cpc_tokens
      FROM ids i
      JOIN read_parquet('${CPC}') cpc ON i.patent_id = cpc.patent_id
      ORDER BY RANDOM()
      LIMIT 10
    `, 'samplePatents_CTE');
    if (rows.length > 0) console.log('    first row:', JSON.stringify(rows[0]).slice(0, 200));
  } catch (e) {
    console.log('  CTE sample threw (caught):', e.message);
  }

  // 6. Alternative CPC via CTE
  console.log('\n  --- CTE-BASED CPC (alternative) ---');
  try {
    const rows = await q(conn, `
      WITH ids AS (
        SELECT patent_id
        FROM read_parquet('${CA}')
        WHERE clusterId = ${clusterId}
          AND year >= ${startYear} AND year <= ${endYear}
        LIMIT 5000
      )
      SELECT cpc.cpc_tokens
      FROM ids i
      JOIN read_parquet('${CPC}') cpc ON i.patent_id = cpc.patent_id
    `, 'cpcTokens_CTE');
    console.log('    CTE cpc rows:', rows.length);
    if (rows.length > 0) console.log('    samples:', rows.slice(0,3).map(r=>r.cpc_tokens).join(' | '));
  } catch (e) {
    console.log('  CTE cpc threw (caught):', e.message);
  }

  conn.close();
  db.close();
}

// Also hit the live API if the server is running on port 3000
function testApiEndpoint() {
  const url = `http://localhost:3000/api/phase1/cluster/${clusterId}/range-drilldown?startYear=${startYear}&endYear=${endYear}`;
  console.log(`\n── HTTP API test: GET ${url}`);
  const t0 = Date.now();
  return new Promise((resolve) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try {
          const j = JSON.parse(body);
          console.log(`  status: ${res.statusCode} in ${Date.now()-t0}ms`);
          console.log(`  success: ${j.success}`);
          if (j.data) {
            const d = j.data;
            console.log(`  kpi.rangeCount: ${d.kpi?.rangeCount}`);
            console.log(`  kpi.sharePct:   ${d.kpi?.sharePct}`);
            console.log(`  topTerms.length: ${d.topTerms?.length}`);
            console.log(`  topCpcCodes.length: ${d.topCpcCodes?.length}`);
            console.log(`  samplePatents.length: ${d.samplePatents?.length}`);
            if (d.topCpcCodes?.length) console.log(`  first CPC: ${JSON.stringify(d.topCpcCodes[0])}`);
            if (d.samplePatents?.length) console.log(`  first patent: ${JSON.stringify(d.samplePatents[0]).slice(0,120)}`);
          } else if (j.error) {
            console.log(`  error: ${JSON.stringify(j.error)}`);
          }
        } catch (e) {
          console.log(`  could not parse response (${body.slice(0,200)})`);
        }
        resolve();
      });
    }).on('error', (e) => {
      console.log(`  API not reachable (is dev server running?): ${e.message}`);
      resolve();
    });
  });
}

async function main() {
  await runDirectQueries();
  await testApiEndpoint();
  console.log('\nDONE');
}

main().catch(console.error);
