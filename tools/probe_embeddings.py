import duckdb, numpy as np

con = duckdb.connect()
p = "data/outputs/phase3/phase3_cluster_embeddings.parquet"
desc = con.execute(f"DESCRIBE SELECT * FROM read_parquet('{p}')").fetchall()
print("DESCRIBE:")
for d in desc:
    print(" ", d)

rows = con.execute(f"SELECT * FROM read_parquet('{p}') LIMIT 2").fetchall()
print("\nROWS:")
for row in rows:
    print("  cluster_label:", row[0])
    # find embedding column by checking length
    for i, val in enumerate(row):
        try:
            arr = np.array(val, dtype=float)
            if arr.ndim == 1 and arr.shape[0] > 10:
                print(f"  col[{i}] = array len={arr.shape[0]} dtype={arr.dtype}")
        except Exception:
            pass
