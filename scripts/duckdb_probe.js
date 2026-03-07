const fs = require('fs');
const path = require('path');
const duckdb = require('duckdb');

const OUT = path.resolve('c:/Users/Wayne/OneDrive/IOD Capstone/data/outputs');

function findParquets(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return findParquets(p);
    return p.endsWith('.parquet') ? [p] : [];
  });
}

const parquets = findParquets(OUT);
console.log('Found parquet files:', parquets.length);
parquets.forEach(p => console.log('-', p));

const db = new duckdb.Database(':memory:');

async function probe() {
  for (const p of parquets) {
    const q = p.replace(/\\/g, '\\\\');
    try {
      await new Promise((res, rej) =>
        db.all(`SELECT COUNT(*) AS cnt FROM read_parquet('${q}')`, (err, r) =>
          err ? rej(err) : (console.log(path.basename(p), 'rows:', r[0].cnt), res())
        )
      );
      await new Promise((res, rej) =>
        db.all(`SELECT * FROM read_parquet('${q}') LIMIT 3`, (err, rows) =>
          err ? rej(err) : (console.log('sample:', rows), res())
        )
      );
    } catch (err) {
      console.error('Error reading', p, err.message || err);
    }
  }
  db.close();
}

probe().catch(e => { console.error(e); process.exit(1); });