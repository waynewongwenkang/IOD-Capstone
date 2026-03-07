const path = require('path');
const duckdb = require('duckdb');

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet').replace(/\\/g, '/');
const TOP_TERMS_PARQUET = path.join(PHASE1_DIR, 'top_terms_by_cluster_tfidf.parquet').replace(/\\/g, '/');
const GROWTH_PARQUET = path.join(PHASE1_DIR, 'growth_series.parquet').replace(/\\/g, '/');

async function run(clusterId) {
  const db = new duckdb.Database(':memory:');
  const conn = db.connect();

  const assignmentsSrc = `read_parquet('${ASSIGNMENTS_PARQUET}')`;
  const topTermsSrc = `read_parquet('${TOP_TERMS_PARQUET}')`;
  const growthSrc = `read_parquet('${GROWTH_PARQUET}')`;

  const nameSql = `SELECT ANY_VALUE(clusterName) as clusterName FROM ${assignmentsSrc} WHERE clusterId = ${clusterId}`;
  const ttSql = `SELECT top_terms FROM ${topTermsSrc} WHERE cluster_id = ${clusterId} LIMIT 1`;
  const sampleSql = `SELECT patent_id, title, year FROM ${assignmentsSrc} WHERE clusterId = ${clusterId} ORDER BY year DESC LIMIT 1`;
  const aggSql = `SELECT SUM(count) AS totalPatents, MIN(year) AS startYear, MAX(year) AS endYear FROM ${growthSrc} WHERE clusterId = ${clusterId}`;

  const nameRow = await new Promise((resolve, reject) => conn.all(nameSql, (e, rows) => (e ? reject(e) : resolve(rows && rows[0]))));
  const ttRow = await new Promise((resolve, reject) => conn.all(ttSql, (e, rows) => (e ? reject(e) : resolve(rows && rows[0]))));
  const sampleRow = await new Promise((resolve, reject) => conn.all(sampleSql, (e, rows) => (e ? reject(e) : resolve(rows && rows[0]))));
  const aggRow = await new Promise((resolve, reject) => conn.all(aggSql, (e, rows) => (e ? reject(e) : resolve(rows && rows[0]))));

  console.log('nameRow:', nameRow);
  console.log('ttRow:', ttRow);
  console.log('sampleRow:', sampleRow);
  console.log('aggRow:', aggRow);

  conn.close();
  db.close();
}

const cid = process.argv[2] ? Number(process.argv[2]) : 63;
run(cid).catch((err) => { console.error(err); process.exit(1); });
