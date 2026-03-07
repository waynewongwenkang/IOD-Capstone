"""
audit_phase1_pipeline.py
Diagnose why the Technology Cluster Explorer shows empty CPC / sample-patent panels.
Run from project root:  python tools/audit_phase1_pipeline.py
"""
import duckdb

CA   = "data/outputs/phase1/cluster_assignments.parquet"
CPC  = "data/outputs/phase1/sampled_preload_cpc_full.parquet"
GS   = "data/outputs/phase1/growth_series.parquet"
TERMS = "data/outputs/phase1/top_terms_by_cluster_tfidf.parquet"

con = duckdb.connect()

SEP = "\n" + "─" * 70

# ── 1. Schemas ────────────────────────────────────────────────────────────────
print(SEP)
print("1. cluster_assignments schema")
print(con.execute(f"DESCRIBE SELECT * FROM '{CA}'").fetchdf().to_string(index=False))

print(SEP)
print("2. sampled_preload_cpc_full schema")
print(con.execute(f"DESCRIBE SELECT * FROM '{CPC}'").fetchdf().to_string(index=False))

print(SEP)
print("3. growth_series schema")
print(con.execute(f"DESCRIBE SELECT * FROM '{GS}'").fetchdf().to_string(index=False))

# ── 2. Row counts ─────────────────────────────────────────────────────────────
print(SEP)
print("4. Row counts")
for label, path in [("cluster_assignments", CA), ("sampled_preload_cpc_full", CPC), ("growth_series", GS)]:
    n = con.execute(f"SELECT COUNT(*) FROM '{path}'").fetchone()[0]
    print(f"  {label}: {n:,}")

# ── 3. Year coverage ──────────────────────────────────────────────────────────
print(SEP)
print("5. Year coverage in sampled_preload_cpc_full")
# detect year column name
cols_cpc = [r[0] for r in con.execute(f"DESCRIBE SELECT * FROM '{CPC}'").fetchall()]
year_col_cpc = next((c for c in cols_cpc if "year" in c.lower()), None)
print(f"  year-like columns: {[c for c in cols_cpc if 'year' in c.lower()]}")
if year_col_cpc:
    row = con.execute(f"SELECT MIN({year_col_cpc}), MAX({year_col_cpc}) FROM '{CPC}'").fetchone()
    print(f"  MIN={row[0]}, MAX={row[1]}")

print(SEP)
print("6. Year coverage in cluster_assignments")
cols_ca = [r[0] for r in con.execute(f"DESCRIBE SELECT * FROM '{CA}'").fetchall()]
year_col_ca = next((c for c in cols_ca if "year" in c.lower()), None)
print(f"  year-like columns: {[c for c in cols_ca if 'year' in c.lower()]}")
if year_col_ca:
    row = con.execute(f"SELECT MIN({year_col_ca}), MAX({year_col_ca}) FROM '{CA}'").fetchone()
    print(f"  MIN={row[0]}, MAX={row[1]}")

# ── 4. Top cluster IDs ────────────────────────────────────────────────────────
print(SEP)
print("7. Top 5 clusters by patent count in cluster_assignments")
# find clusterId column
cluster_col = next((c for c in cols_ca if "cluster" in c.lower() and "name" not in c.lower()), None)
print(f"  cluster-like columns: {[c for c in cols_ca if 'cluster' in c.lower()]}")
if cluster_col and year_col_ca:
    df = con.execute(f"""
        SELECT {cluster_col} AS clusterId, COUNT(*) AS n
        FROM '{CA}'
        GROUP BY {cluster_col}
        ORDER BY n DESC
        LIMIT 5
    """).fetchdf()
    print(df.to_string(index=False))

# ── 5. Sample cluster — year distribution ─────────────────────────────────────
print(SEP)
print("8. Year distribution for top cluster in cluster_assignments")
if cluster_col and year_col_ca:
    top_cid = con.execute(f"""
        SELECT {cluster_col} FROM '{CA}'
        GROUP BY {cluster_col} ORDER BY COUNT(*) DESC LIMIT 1
    """).fetchone()[0]
    print(f"  Testing clusterId = {top_cid}")
    df = con.execute(f"""
        SELECT {year_col_ca} AS year, COUNT(*) AS n
        FROM '{CA}'
        WHERE {cluster_col} = {top_cid}
        GROUP BY {year_col_ca}
        ORDER BY {year_col_ca}
    """).fetchdf()
    print(df.to_string(index=False))

# ── 6. patent_id type comparison ─────────────────────────────────────────────
print(SEP)
print("9. patent_id types")
pid_ca  = con.execute(f"DESCRIBE SELECT patent_id FROM '{CA}'").fetchone()
pid_cpc = con.execute(f"DESCRIBE SELECT patent_id FROM '{CPC}'").fetchone()
print(f"  cluster_assignments.patent_id:       {pid_ca}")
print(f"  sampled_preload_cpc_full.patent_id:  {pid_cpc}")

# Sample values
ca_ids  = con.execute(f"SELECT patent_id FROM '{CA}'  LIMIT 5").fetchall()
cpc_ids = con.execute(f"SELECT patent_id FROM '{CPC}' LIMIT 5").fetchall()
print(f"  CA sample ids:  {[r[0] for r in ca_ids]}")
print(f"  CPC sample ids: {[r[0] for r in cpc_ids]}")

# ── 7. Join test ──────────────────────────────────────────────────────────────
print(SEP)
print("10. Join test — exact type match")
n_exact = con.execute(f"""
    SELECT COUNT(*)
    FROM '{CA}' ca
    JOIN '{CPC}' cpc ON ca.patent_id = cpc.patent_id
    WHERE ca.{cluster_col} = {top_cid}
""").fetchone()[0]
print(f"  exact match rows for cluster {top_cid}: {n_exact}")

print(SEP)
print("11. Join test — CAST both to VARCHAR")
n_cast = con.execute(f"""
    SELECT COUNT(*)
    FROM '{CA}' ca
    JOIN '{CPC}' cpc ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
    WHERE ca.{cluster_col} = {top_cid}
""").fetchone()[0]
print(f"  VARCHAR cast rows for cluster {top_cid}: {n_cast}")

# ── 8. CPC token format ───────────────────────────────────────────────────────
print(SEP)
print("12. CPC token format — 10 samples")
for row in con.execute(f"SELECT cpc_tokens FROM '{CPC}' WHERE cpc_tokens IS NOT NULL LIMIT 10").fetchall():
    print(f"  repr: {repr(row[0][:120] if isinstance(row[0], str) else row[0])}")

# ── 9. Join + range test ──────────────────────────────────────────────────────
print(SEP)
print("13. Join + year range test (2010–2020) for top cluster")
n_range = con.execute(f"""
    SELECT COUNT(*)
    FROM '{CA}' ca
    JOIN '{CPC}' cpc ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
    WHERE ca.{cluster_col} = {top_cid}
      AND ca.{year_col_ca} BETWEEN 2010 AND 2020
""").fetchone()[0]
print(f"  rows for cluster {top_cid}, 2010–2020: {n_range}")

# ── 10. Check if cpc_tokens uses the year column in CPC vs CA ─────────────────
print(SEP)
print("14. Does sampled_preload_cpc_full have its OWN year, and does it overlap?")
if year_col_cpc:
    df_cpc_yrs = con.execute(f"""
        SELECT {year_col_cpc} AS year, COUNT(*) AS n
        FROM '{CPC}'
        GROUP BY {year_col_cpc}
        ORDER BY {year_col_cpc}
        LIMIT 10
    """).fetchdf()
    print(df_cpc_yrs.to_string(index=False))

print(SEP)
print("DONE")
