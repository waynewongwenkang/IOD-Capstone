"""Quick schema + row-count check for all Phase 2 output files."""
import duckdb
from pathlib import Path

phase2 = Path("data/outputs/phase2")
con = duckdb.connect()

files = {
    "features_complete":  phase2 / "phase2_features_complete.parquet",
    "model_coefficients": phase2 / "phase2_model_coefficients.csv",
    "model_performance":  phase2 / "phase2_model_performance.csv",
    "hypothesis_tests":   phase2 / "phase2_hypothesis_tests.csv",
}

for name, path in files.items():
    p = path.as_posix()
    reader = "read_parquet" if path.suffix == ".parquet" else "read_csv_auto"
    print(f"\n{'='*60}")
    print(f"  {name}  —  {path.name}")
    print(f"{'='*60}")
    count = con.execute(f"SELECT COUNT(*) FROM {reader}('{p}')").fetchone()[0]
    df = con.execute(f"SELECT * FROM {reader}('{p}') LIMIT 5").df()
    print(f"  Rows : {count}")
    print(f"  Cols : {list(df.columns)}")
    print()
    print(df.to_string(index=False, max_cols=10))
