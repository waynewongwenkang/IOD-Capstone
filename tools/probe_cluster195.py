import duckdb
conn = duckdb.connect()
sql = """
WITH base AS (
    SELECT patent_id, year, title,
      LOWER(TRIM(title)) AS norm_title,
      CASE WHEN UPPER(TRIM(patent_id)) LIKE 'RE%' THEN 1 ELSE 0 END AS is_reissue
    FROM read_parquet('data/outputs/phase1/cluster_assignments.parquet')
    WHERE clusterId = 195 AND year BETWEEN 2021 AND 2023
      AND title IS NOT NULL AND TRIM(title) <> ''
), deduped AS (
    SELECT MIN(patent_id) AS patent_id, MAX(year) AS year,
           ANY_VALUE(title) AS title, norm_title,
           MIN(is_reissue) AS is_reissue
    FROM base GROUP BY norm_title
)
SELECT patent_id, year, title FROM deduped
ORDER BY is_reissue ASC, year DESC LIMIT 3
"""
rows = conn.execute(sql).fetchall()
for r in rows:
    print(r)
