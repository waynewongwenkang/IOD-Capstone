import duckdb

conn = duckdb.connect()

# Count total rows
cnt = conn.execute("SELECT COUNT(*) FROM read_parquet('data/outputs/phase3/phase3_search_base.parquet')").fetchone()[0]
print(f"Total clusters: {cnt}")

def search(tokens_raw):
    tokens = [t.lower().strip() for t in tokens_raw if t.strip()]
    n = len(tokens)
    if not tokens:
        return []
    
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
      ROUND(COALESCE(l.growth_potential_score, 0) * 100) AS gps,
      COALESCE(l.growth_potential_rank, 9999) AS gps_rank,
      ROUND({score_expr}) AS search_match_score
    FROM read_parquet('data/outputs/phase3/phase3_search_base.parquet') s
    LEFT JOIN read_csv('data/outputs/phase3/phase3_leaderboard.csv') l
      ON s.cluster_label = l.cluster_label
    WHERE ROUND({score_expr}) > 0
    ORDER BY ROUND({score_expr}) DESC, l.growth_potential_score DESC NULLS LAST
    LIMIT 8
    """
    return conn.execute(sql).fetchall()

print("\n=== Query: 'shoe' ===")
for r in search(["shoe"]):
    print(f"  [{r[7]}] {r[1]} | gps={r[5]} | title={r[3]}")

print("\n=== Query: 'vehicle sensor' ===")
for r in search(["vehicle", "sensor"]):
    print(f"  [{r[7]}] {r[1]} | gps={r[5]} | title={r[3]}")

print("\n=== Query: 'wireless communication' ===")
for r in search(["wireless", "communication"]):
    print(f"  [{r[7]}] {r[1]} | gps={r[5]} | title={r[3]}")

print("\n=== Query: 'medical imaging' ===")
for r in search(["medical", "imaging"]):
    print(f"  [{r[7]}] {r[1]} | gps={r[5]} | title={r[3]}")
