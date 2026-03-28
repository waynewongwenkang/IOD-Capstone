import duckdb

conn = duckdb.connect()

# Test array_to_string on the actual parquet  
rows = conn.execute("""
SELECT 
  cluster_label,
  cluster_name,
  array_to_string(top_terms, ' ') AS terms_str,
  sample_title,
  summary_band
FROM read_parquet('data/outputs/phase3/phase3_search_base.parquet')
WHERE LOWER(cluster_name) LIKE '%shoe%' OR LOWER(array_to_string(top_terms, ' ')) LIKE '%shoe%'
LIMIT 3
""").fetchall()

print("array_to_string test:")
for r in rows:
    print(f"  label={r[0]}, name={r[1]}")
    print(f"  terms={r[2][:80]}...")
    print(f"  title={r[3]}")
    print()

# Test the full search score query
tokens = ["shoe"]
n = len(tokens)

name_hits  = " + ".join([f"CASE WHEN LOWER(s.cluster_name) LIKE '%{t}%' THEN 1.0 ELSE 0.0 END" for t in tokens])
terms_hits = " + ".join([f"CASE WHEN LOWER(array_to_string(s.top_terms, ' ')) LIKE '%{t}%' THEN 1.0 ELSE 0.0 END" for t in tokens])
title_hits = " + ".join([f"CASE WHEN LOWER(COALESCE(s.sample_title,'')) LIKE '%{t}%' THEN 1.0 ELSE 0.0 END" for t in tokens])
band_hits  = " + ".join([f"CASE WHEN LOWER(COALESCE(s.summary_band,'')) LIKE '%{t}%' THEN 1.0 ELSE 0.0 END" for t in tokens])

score_expr = f"LEAST(100.0, ({name_hits}) / {n}.0 * 40.0 + ({terms_hits}) / {n}.0 * 30.0 + ({title_hits}) / {n}.0 * 20.0 + ({band_hits}) / {n}.0 * 10.0)"

sql = f"""
SELECT
  s.cluster_label,
  s.cluster_name,
  s.top_terms,
  s.sample_title,
  s.summary_band,
  l.growth_potential_score,
  l.growth_potential_rank,
  ROUND({score_expr}) AS search_match_score
FROM read_parquet('data/outputs/phase3/phase3_search_base.parquet') s
LEFT JOIN read_csv('data/outputs/phase3/phase3_leaderboard.csv') l
  ON s.cluster_label = l.cluster_label
WHERE ROUND({score_expr}) > 0
ORDER BY ROUND({score_expr}) DESC, l.growth_potential_score DESC NULLS LAST
LIMIT 3
"""

print("Full search query test:")
rows2 = conn.execute(sql).fetchall()
for r in rows2:
    print(f"  label={r[0]}, name={r[1]}, gps={r[5]}, rank={r[6]}, match={r[7]}")
