const duckdb = require('duckdb');
const db = new duckdb.Database(':memory:');
const conn = db.connect();
conn.all("SELECT * FROM read_csv_auto('data/outputs/phase3/phase3_leaderboard.csv') LIMIT 3", (err, rows) => {
  if (err) console.error(err.message);
  else console.log(JSON.stringify(rows, null, 2));
  conn.close(); db.close();
});
