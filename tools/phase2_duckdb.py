"""
tools/phase2_duckdb.py
======================
DuckDB-backed read-only data layer for Phase 2 notebook outputs.

Follows the Phase 2 export contract exactly.  No columns are renamed,
transformed, or derived here — this layer is purely a thin registration
and access shim.

Usage (standalone)
------------------
    python tools/phase2_duckdb.py
    python tools/phase2_duckdb.py --data-path data/phase2 --db-path data/phase2/phase2.duckdb

Usage (as a library)
--------------------
    from tools.phase2_duckdb import init_duckdb_phase2, get_hypothesis_results

    conn = init_duckdb_phase2(
        db_path="data/phase2/phase2.duckdb",
        data_path="data/phase2",
    )
    df = conn.execute("SELECT * FROM p2_hypothesis_summary").df()

FastAPI integration
-------------------
    @app.get("/phase2/hypotheses")
    def hypotheses():
        conn = init_duckdb_phase2(DB_PATH, DATA_PATH)
        return get_hypothesis_results(conn).to_dict(orient="records")

Phase 2 export contract
-----------------------
All source files live under `data_path` (default: data/phase2).
Tables are READ-ONLY views — no inserts or mutations are permitted.

File → table mapping
--------------------
phase2_features.parquet              → phase2_features
phase2_coefficients_raw.csv          → p2_coefficients_raw
phase2_coefficients_standardized.csv → p2_coefficients_std
phase2_coefficients.csv              → p2_coefficients
phase2_performance.csv               → p2_performance
phase2_anchor_results.csv            → p2_anchor_results
phase2_anchor_summary.csv            → p2_anchor_summary
phase2_hypothesis_summary.csv        → p2_hypothesis_summary
phase2_signal_summary.csv            → p2_signal_summary
predictor_correlation.csv            → p2_predictor_corr
predictor_vif.csv                    → p2_predictor_vif
phase2_export_manifest.csv           → p2_manifest
"""

from __future__ import annotations

import pathlib
import sys
from typing import Any

try:
    import duckdb
except ImportError:
    print(
        "ERROR: duckdb is not installed.  Run: pip install duckdb",
        file=sys.stderr,
    )
    sys.exit(1)

try:
    import pandas as pd
except ImportError:
    pd = None  # type: ignore[assignment]

# ---------------------------------------------------------------------------
# Phase 2 export contract — do NOT modify names without updating the notebooks
# ---------------------------------------------------------------------------

# Each entry: (source_filename, table_name, reader)
#   reader = "parquet"  → CREATE VIEW AS SELECT * FROM read_parquet(...)
#   reader = "csv"      → CREATE VIEW AS SELECT * FROM read_csv_auto(...)
_REGISTRY: list[tuple[str, str, str]] = [
    ("phase2_features.parquet",              "phase2_features",      "parquet"),
    ("phase2_coefficients_raw.csv",          "p2_coefficients_raw",  "csv"),
    ("phase2_coefficients_standardized.csv", "p2_coefficients_std",  "csv"),
    ("phase2_coefficients.csv",              "p2_coefficients",      "csv"),
    ("phase2_performance.csv",               "p2_performance",       "csv"),
    ("phase2_anchor_results.csv",            "p2_anchor_results",    "csv"),
    ("phase2_anchor_summary.csv",            "p2_anchor_summary",    "csv"),
    ("phase2_hypothesis_summary.csv",        "p2_hypothesis_summary","csv"),
    ("phase2_signal_summary.csv",            "p2_signal_summary",    "csv"),
    ("predictor_correlation.csv",            "p2_predictor_corr",    "csv"),
    ("predictor_vif.csv",                    "p2_predictor_vif",     "csv"),
    ("phase2_export_manifest.csv",           "p2_manifest",          "csv"),
]


# ---------------------------------------------------------------------------
# Validation constants
# ---------------------------------------------------------------------------

_EXPECTED_HYPOTHESIS_ROWS = 3

_REQUIRED_STD_COLS = {
    "Survival_Logit_Beta_Std",
    "Impact_OLS_Beta_Std",
    "Quality_OLS_Beta_Std",
}


# ---------------------------------------------------------------------------
# Core init
# ---------------------------------------------------------------------------

def init_duckdb_phase2(
    db_path: str = "data/phase2/phase2.duckdb",
    data_path: str = "data/phase2",
) -> "duckdb.DuckDBPyConnection":
    """
    Initialize a DuckDB connection and register all Phase 2 export files as views.

    Files that are missing on disk are skipped with a warning; this allows
    partial registration when only a subset of outputs has been exported.

    Parameters
    ----------
    db_path:    Path to the persistent DuckDB file.  Use ":memory:" for an
                in-memory database (useful in tests and notebooks).
    data_path:  Directory that contains the Phase 2 export files.

    Returns
    -------
    duckdb.DuckDBPyConnection  — open connection with all available views registered.
    """
    data_dir = pathlib.Path(data_path).resolve()
    db_dir = pathlib.Path(db_path).parent
    db_dir.mkdir(parents=True, exist_ok=True)

    conn = duckdb.connect(str(db_path))

    registered: list[str] = []
    skipped: list[str] = []

    for filename, table_name, reader in _REGISTRY:
        file_path = data_dir / filename

        if not file_path.exists():
            skipped.append(f"  SKIP  {table_name:<28}  ({filename} not found)")
            continue

        # Use POSIX path separators so DuckDB handles them on all platforms
        posix_path = file_path.as_posix()

        if reader == "parquet":
            ddl = f"CREATE OR REPLACE VIEW {table_name} AS SELECT * FROM read_parquet('{posix_path}')"
        else:
            ddl = f"CREATE OR REPLACE VIEW {table_name} AS SELECT * FROM read_csv_auto('{posix_path}')"

        conn.execute(ddl)
        registered.append(f"  OK    {table_name:<28}  ← {filename}")

    print(f"[phase2_duckdb] database: {db_path}")
    print(f"[phase2_duckdb] data dir: {data_dir}")
    print(f"[phase2_duckdb] registered {len(registered)} / {len(_REGISTRY)} tables")
    for line in registered:
        print(line)
    for line in skipped:
        print(line)

    return conn


# ---------------------------------------------------------------------------
# Introspection helpers
# ---------------------------------------------------------------------------

def get_phase2_tables(conn: "duckdb.DuckDBPyConnection") -> list[str]:
    """Return the list of table/view names currently registered in the connection."""
    rows = conn.execute("SHOW TABLES").fetchall()
    return [row[0] for row in rows]


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------

def validate_phase2_tables(conn: "duckdb.DuckDBPyConnection") -> dict[str, Any]:
    """
    Run schema and content checks against the registered Phase 2 tables.

    Checks performed
    ----------------
    - All 12 contract tables exist.
    - p2_hypothesis_summary has exactly 3 rows (one per hypothesis).
    - p2_signal_summary has more than 3 rows.
    - p2_coefficients_std contains the three required standardized Beta columns.

    Returns
    -------
    dict with keys:
        "passed"  : bool — True only when every check passes.
        "results" : list[dict] — per-check detail.
    """
    results: list[dict] = []
    existing = set(get_phase2_tables(conn))

    # Check 1 — all tables present
    for _, table_name, _ in _REGISTRY:
        ok = table_name in existing
        results.append({
            "check": "table_exists",
            "table": table_name,
            "passed": ok,
            "detail": "OK" if ok else "MISSING",
        })

    # Check 2 — hypothesis summary row count
    if "p2_hypothesis_summary" in existing:
        n = conn.execute("SELECT COUNT(*) FROM p2_hypothesis_summary").fetchone()[0]
        ok = n == _EXPECTED_HYPOTHESIS_ROWS
        results.append({
            "check": "hypothesis_row_count",
            "table": "p2_hypothesis_summary",
            "passed": ok,
            "detail": f"expected {_EXPECTED_HYPOTHESIS_ROWS}, found {n}",
        })

    # Check 3 — signal summary has more than 3 rows
    if "p2_signal_summary" in existing:
        n = conn.execute("SELECT COUNT(*) FROM p2_signal_summary").fetchone()[0]
        ok = n > 3
        results.append({
            "check": "signal_summary_row_count",
            "table": "p2_signal_summary",
            "passed": ok,
            "detail": f"found {n} rows (expected > 3)",
        })

    # Check 4 — standardized coefficient columns
    if "p2_coefficients_std" in existing:
        cols = {
            row[0]
            for row in conn.execute(
                "SELECT column_name FROM (DESCRIBE p2_coefficients_std)"
            ).fetchall()
        }
        missing_cols = _REQUIRED_STD_COLS - cols
        ok = len(missing_cols) == 0
        results.append({
            "check": "std_coefficient_columns",
            "table": "p2_coefficients_std",
            "passed": ok,
            "detail": "OK" if ok else f"missing columns: {missing_cols}",
        })

    passed = all(r["passed"] for r in results)

    print(f"\n[phase2_duckdb] validation — {'PASSED' if passed else 'FAILED'}")
    for r in results:
        status = "PASS" if r["passed"] else "FAIL"
        print(f"  {status}  [{r['check']}] {r['table']} — {r['detail']}")

    return {"passed": passed, "results": results}


# ---------------------------------------------------------------------------
# Query helpers — READ-ONLY, no transforms
# ---------------------------------------------------------------------------

def get_hypothesis_results(conn: "duckdb.DuckDBPyConnection"):
    """Return all rows from p2_hypothesis_summary."""
    return conn.execute("SELECT * FROM p2_hypothesis_summary").df()


def get_signal_summary(conn: "duckdb.DuckDBPyConnection"):
    """Return all rows from p2_signal_summary."""
    return conn.execute("SELECT * FROM p2_signal_summary").df()


def get_standardized_coefficients(conn: "duckdb.DuckDBPyConnection"):
    """Return all rows from p2_coefficients_std (standardized Beta values)."""
    return conn.execute("SELECT * FROM p2_coefficients_std").df()


def get_model_performance(conn: "duckdb.DuckDBPyConnection"):
    """Return all rows from p2_performance."""
    return conn.execute("SELECT * FROM p2_performance").df()


# ---------------------------------------------------------------------------
# CLI entry point — smoke-test the registration and validation
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Initialize and validate the Phase 2 DuckDB data layer."
    )
    parser.add_argument(
        "--data-path",
        default="data/phase2",
        help="Directory containing Phase 2 export files (default: data/phase2)",
    )
    parser.add_argument(
        "--db-path",
        default="data/phase2/phase2.duckdb",
        help="DuckDB file path (default: data/phase2/phase2.duckdb). Use ':memory:' for ephemeral.",
    )
    parser.add_argument(
        "--validate",
        action="store_true",
        default=True,
        help="Run schema/content validation after registration (default: True)",
    )
    args = parser.parse_args()

    conn = init_duckdb_phase2(db_path=args.db_path, data_path=args.data_path)

    if args.validate:
        result = validate_phase2_tables(conn)
        sys.exit(0 if result["passed"] else 1)

    conn.close()
