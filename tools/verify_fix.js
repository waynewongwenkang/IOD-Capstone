/**
 * tools/verify_fix.js
 * Verifies the BigInt fix and CTE-based queries work correctly.
 * Run: node tools/verify_fix.js
 */
const duckdb = require('duckdb');
const path   = require('path');
const http   = require('http');

const CA    = path.join(process.cwd(), 'data/outputs/phase1/cluster_assignments.parquet').replace(/\\/g, '/');
const CPC   = path.join(process.cwd(), 'data/outputs/phase1/sampled_preload_cpc_full.parquet').replace(/\\/g, '/');
const GS    = path.join(process.cwd(), 'data/outputs/phase1/growth_series.parquet').replace(/\\/g, '/');
const TERMS = path.join(process.cwd(), 'data/outputs/phase1/top_terms_by_cluster_tfidf.parquet').replace(/\\/g, '/');

const clusterId = 63;
const startYear = 2016;
const endYear   = 2025;
const caFilter  = `AND year >= ${startYear} AND year <= ${endYear}`;

function q(conn, sql) {
  return new Promise((resolve, reject) =>
    conn.all(sql, (err, rows) => err ? reject(err) : resolve(rows || []))
  );
}

async function main() {
  const db   = new duckdb.Database(':memory:');
  const conn = db.connect();

  console.log('=== Fixed query verification ===\n');

  // 1. growth_series rangeCount
  const rcRows = await q(conn, `SELECT COALESCE(SUM(count),0) AS rangeCount FROM read_parquet('${GS}') WHERE clusterId=${clusterId} AND year>=${startYear} AND year<=${endYear}`);
  const rangeCount = Number(rcRows[0]?.rangeCount ?? 0);
  console.log(`rangeCount: ${rangeCount} (type: ${typeof rangeCount})`);

  // 2. yearSeries with explicit CAST
  const ysRows = await q(conn, `
    SELECT CAST(year AS INTEGER) AS year, CAST(count AS BIGINT) AS count
    FROM read_parquet('${GS}')
    WHERE clusterId=${clusterId} AND year>=${startYear} AND year<=${endYear}
    ORDER BY year ASC
  `);
  const yearSeries = ysRows.map(r => ({ year: Number(r.year), count: Number(r.count) }));
  const last = yearSeries[yearSeries.length - 1];
  const prev = yearSeries[yearSeries.length - 2];
  const yoyAbs  = (last && prev) ? last.count - prev.count : null;
  const yoyPct  = (yoyAbs !== null && prev.count > 0) ? (yoyAbs / prev.count) * 100 : null;
  const peakEntry = yearSeries.reduce((b,c) => c.count > b.count ? c : b, yearSeries[0]);
  const peakYear  = peakEntry?.year ?? null;
  console.log(`yearSeries length: ${yearSeries.length}, peakYear: ${peakYear} (type: ${typeof peakYear})`);
  console.log(`yoyAbs: ${yoyAbs} (type: ${typeof yoyAbs}), yoyPct: ${yoyPct?.toFixed(2)}%`);

  // 3. CTE sample patents
  const t0 = Date.now();
  const sampleRows = await q(conn, `
    WITH ca_ids AS (
      SELECT patent_id, CAST(year AS INTEGER) AS year, title
      FROM read_parquet('${CA}')
      WHERE clusterId = ${clusterId}
        AND year >= ${startYear} AND year <= ${endYear}
      LIMIT 2000
    )
    SELECT i.patent_id, i.year, i.title, cpc.abstract, cpc.cpc_tokens
    FROM ca_ids i
    INNER JOIN read_parquet('${CPC}') cpc ON i.patent_id = cpc.patent_id
    ORDER BY RANDOM()
    LIMIT 10
  `);
  const sampleMs = Date.now() - t0;
  const samplePatents = sampleRows.map(r => ({
    patent_id: String(r.patent_id ?? ''),
    year: Number(r.year),
    title: String(r.title ?? ''),
    abstract: String(r.abstract ?? '').slice(0, 80) + '...',
    cpc_tokens: String(r.cpc_tokens ?? ''),
  }));
  console.log(`\nsample patents: ${samplePatents.length} rows in ${sampleMs}ms`);
  if (samplePatents.length) console.log('  first:', JSON.stringify(samplePatents[0]).slice(0, 180));

  // 4. CTE CPC tokens
  const t1 = Date.now();
  const cpcRows = await q(conn, `
    WITH ca_ids AS (
      SELECT patent_id
      FROM read_parquet('${CA}')
      WHERE clusterId = ${clusterId}
        AND year >= ${startYear} AND year <= ${endYear}
      LIMIT 5000
    )
    SELECT cpc.cpc_tokens
    FROM ca_ids i
    INNER JOIN read_parquet('${CPC}') cpc ON i.patent_id = cpc.patent_id
  `);
  const cpcMs = Date.now() - t1;
  console.log(`\ncpc token rows: ${cpcRows.length} in ${cpcMs}ms`);
  // Aggregate CPC subclass freq
  const freq = new Map();
  for (const r of cpcRows) {
    const tokens = String(r.cpc_tokens || '').split(/\s+/).filter(Boolean);
    for (const t of tokens) {
      if (t.length >= 4 && /^[A-H][0-9A-Z][0-9A-Z][A-Z]$/i.test(t.slice(0,4))) {
        const sub = t.slice(0,4).toUpperCase();
        freq.set(sub, (freq.get(sub) ?? 0) + 1);
      }
    }
  }
  const topCpc = [...freq.entries()].sort((a,b) => b[1]-a[1]).slice(0,5);
  console.log('top CPC codes:', topCpc.map(([c,n]) => `${c}:${n}`).join(', '));

  // 5. JSON.stringify test — the thing that was failing
  const fullResponse = {
    success: true,
    data: {
      clusterId,
      clusterName: 'Test cluster',
      kpi: {
        rangeCount,
        rangeTotalAll: 1000000,
        sharePct: 5.5,
        yoy: yoyAbs !== null ? Number(yoyAbs) : null,
        yoyPct: yoyPct !== null ? Number(yoyPct) : null,
        peakYear: peakYear !== null ? Number(peakYear) : null,
        allTimeCount: 806114,
        startYear: startYear,
        endYear: endYear,
      },
      topTerms: ['test'],
      topCpcCodes: topCpc.slice(0,3).map(([code, fr]) => ({ code, freq: fr, title: null, label: code })),
      samplePatents,
    },
  };

  try {
    const serialized = JSON.stringify(fullResponse);
    console.log('\n✅ JSON.stringify succeeded — no BigInt serialization errors');
    console.log(`   response body size: ${(serialized.length / 1024).toFixed(1)} KB`);
  } catch (e) {
    console.log('\n❌ JSON.stringify FAILED:', e.message);
  }

  conn.close();
  db.close();

  // 6. Live API test
  console.log('\n── Live API test (needs dev server on :3000) ──');
  const url = `http://localhost:3000/api/phase1/cluster/${clusterId}/range-drilldown?startYear=${startYear}&endYear=${endYear}`;
  await new Promise(resolve => {
    http.get(url, res => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        try {
          const j = JSON.parse(body);
          console.log(`  HTTP ${res.statusCode}`);
          console.log(`  success: ${j.success}`);
          if (j.data) {
            console.log(`  kpi.rangeCount:       ${j.data.kpi?.rangeCount}`);
            console.log(`  kpi.peakYear:         ${j.data.kpi?.peakYear}`);
            console.log(`  kpi.yoy:              ${j.data.kpi?.yoy}`);
            console.log(`  topTerms.length:      ${j.data.topTerms?.length}`);
            console.log(`  topCpcCodes.length:   ${j.data.topCpcCodes?.length}`);
            console.log(`  samplePatents.length: ${j.data.samplePatents?.length}`);
            if (j.data.topCpcCodes?.[0]) console.log(`  top CPC: ${JSON.stringify(j.data.topCpcCodes[0])}`);
          } else {
            console.log(`  error: ${JSON.stringify(j.error)}`);
          }
        } catch { console.log('  (could not parse)'); }
        resolve(null);
      });
    }).on('error', e => { console.log(`  server not running: ${e.message}`); resolve(null); });
  });

  console.log('\nDONE');
}

main().catch(console.error);
