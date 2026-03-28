const duckdb = require('duckdb');
const db = new duckdb.Database(':memory:');
const conn = db.connect();

const files = [
  'data/outputs/phase3/phase3_scored_clusters.parquet',
  'data/outputs/phase3/phase3_sim_scoring_base.parquet',
  'data/outputs/phase3/phase3_search_base.parquet',
];

let pending = files.length;

files.forEach(f => {
  const posix = f.replace(/\\/g, '/');
  conn.all(`DESCRIBE SELECT * FROM read_parquet('${posix}') LIMIT 1`, (err, rows) => {
    console.log('\n=== ' + f + ' ===');
    if (err) { console.error(err.message); }
    else { rows.forEach(r => console.log(r.column_name, '|', r.column_type)); }
    if (--pending === 0) {
      // Also show first row of leaderboard CSV
      conn.all(`DESCRIBE SELECT * FROM read_csv_auto('data/outputs/phase3/phase3_leaderboard.csv') LIMIT 1`, (err2, rows2) => {
        console.log('\n=== phase3_leaderboard.csv ===');
        if (err2) console.error(err2.message);
        else rows2.forEach(r => console.log(r.column_name, '|', r.column_type));
        // Also check model coefficients CSV
        conn.all(`DESCRIBE SELECT * FROM read_csv_auto('data/outputs/phase3/phase3_model_coefficients.csv') LIMIT 1`, (err3, rows3) => {
          console.log('\n=== phase3_model_coefficients.csv ===');
          if (err3) console.error(err3.message);
          else rows3.forEach(r => console.log(r.column_name, '|', r.column_type));
          // ROC points
          conn.all(`DESCRIBE SELECT * FROM read_csv_auto('data/outputs/phase3/phase3_survival_roc_points.csv') LIMIT 1`, (err4, rows4) => {
            console.log('\n=== phase3_survival_roc_points.csv ===');
            if (err4) console.error(err4.message);
            else rows4.forEach(r => console.log(r.column_name, '|', r.column_type));
            conn.close();
            db.close();
          });
        });
      });
    }
  });
});
