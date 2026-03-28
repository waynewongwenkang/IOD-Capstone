import duckdb
import json

conn = duckdb.connect()

# Schema check
desc = conn.execute("DESCRIBE SELECT * FROM read_parquet('data/outputs/phase3/phase3_scored_clusters.parquet') LIMIT 1").fetchall()
print("SCHEMA:")
for d in desc:
    print(" ", d)

# Sample rows
print("\nSample rows (footwear/sole):")
rows = conn.execute(
    "SELECT * FROM read_parquet('data/outputs/phase3/phase3_scored_clusters.parquet') "
    "WHERE LOWER(cluster_name) LIKE '%footwear%' OR LOWER(cluster_name) LIKE '%sole%' LIMIT 5"
).fetchall()
for r in rows:
    print(" ", r)

# If not found, show top 5 by rank
if not rows:
    print("\nNo footwear match - showing top 5 by growth_potential_rank:")
    rows2 = conn.execute(
        "SELECT cluster_label, cluster_name, growth_potential_score, growth_potential_rank, "
        "survival_pct_rank, impact_pct_rank, quality_pct_rank, summary_band, top_terms "
        "FROM read_parquet('data/outputs/phase3/phase3_scored_clusters.parquet') "
        "ORDER BY growth_potential_rank LIMIT 5"
    ).fetchall()
    for r in rows2:
        print(" ", r)
