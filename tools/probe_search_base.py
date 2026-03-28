import duckdb

conn = duckdb.connect()

# Schema of phase3_search_base.parquet
print("=== phase3_search_base.parquet SCHEMA ===")
desc = conn.execute("DESCRIBE SELECT * FROM read_parquet('data/outputs/phase3/phase3_search_base.parquet') LIMIT 1").fetchall()
for d in desc:
    print(" ", d)

# Sample 2 rows
print("\n=== SAMPLE ROWS ===")
rows = conn.execute("SELECT * FROM read_parquet('data/outputs/phase3/phase3_search_base.parquet') LIMIT 2").fetchall()
for r in rows:
    print(" ", r)

# Schema of phase3_leaderboard.csv
print("\n=== phase3_leaderboard.csv SCHEMA ===")
desc2 = conn.execute("DESCRIBE SELECT * FROM read_csv('data/outputs/phase3/phase3_leaderboard.csv') LIMIT 1").fetchall()
for d in desc2:
    print(" ", d)
