(async ()=>{
  try{
    const duckdb = require('duckdb');
    console.log('duckdb-required-ok', typeof duckdb !== 'undefined');
    const db = new duckdb.Database(':memory:');
    const conn = db.connect();
    const path = 'data/outputs/phase2/phase2_features_complete.parquet'.replace(/\\/g,'/');
    const sql = `SELECT COUNT(*) AS cnt FROM read_parquet('${path}')`;
    conn.all(sql, (err, rows) => {
      if (err) {
        console.error('duckdb-query-error', err && err.message);
        console.error(err);
        try{ conn.close(); db.close(); }catch(e){}
        process.exit(1);
      }
      console.log('duckdb-query-ok', rows);
      try{ conn.close(); db.close(); }catch(e){}
      process.exit(0);
    });
  }catch(e){
    console.error('duckdb-require-error', e && e.message);
    console.error(e);
    process.exit(2);
  }
})();
