process.on('uncaughtException', e => { console.error('UE:', e.message); process.exit(1); });
const duckdb = require('duckdb');
const path = require('path');
const db = new duckdb.Database(':memory:');
const conn = db.connect();
const pq = path.join(process.cwd(),'data','outputs','phase3','phase3_search_base.parquet').replace(/\\/g,'/');

conn.all(
  "SELECT cluster_label, cluster_name, sample_title, summary_band " +
  "FROM read_parquet('" + pq + "') ORDER BY cluster_label ASC LIMIT 4",
  (err,rows) => {
    if(err){console.error('query err:', err.message);process.exit(1);}
    rows.forEach((r,i)=>console.log('ROW'+i, JSON.stringify(r,null,2)));
    try{conn.close();}catch(e){}
    try{db.close();}catch(e){}
  }
);
