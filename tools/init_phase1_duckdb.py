"""
tools/init_phase1_duckdb.py
===========================
Registers all Phase 1 Parquet output files as DuckDB views inside a
persistent database at: data/outputs/phase1/phase1.duckdb

Usage
-----
    py tools/init_phase1_duckdb.py [--phase1-dir PATH] [--force]

Options
    --phase1-dir  Override the default Phase 1 output directory.
    --force       Drop and recreate all views even if they already exist.

Parquet-only coverage
---------------------
.npy  (svd_features, pca_features, cluster_labels) and .joblib (model
artefacts) files are NOT loaded into DuckDB — they are consumed directly by
scikit-learn pipelines, not by SQL analysis.

Phase 2 input flag
------------------
Files marked  Phase 2 Input = Yes  are the handover artefacts read by the
Next.js API routes and by Phase 2 notebooks.  The rest are intermediate or
diagnostic outputs that are useful for ad-hoc SQL exploration.

Outputs
-------
  data/outputs/phase1/phase1.duckdb        persistent DuckDB database
  (console)                                schema validation report
"""

from __future__ import annotations

import argparse
import os
import pathlib
import sys

try:
    import duckdb
except ImportError:
    print("ERROR: duckdb is not installed.  Run: py -m pip install duckdb", file=sys.stderr)
    sys.exit(1)

# ---------------------------------------------------------------------------
# Registry — maps clean view name → Parquet file details
# ---------------------------------------------------------------------------
PHASE1_REGISTRY: list[dict] = [
    {
        "view": "sampled_preload_cpc_full",
        "file": "sampled_preload_cpc_full.parquet",
        "expected_cols": ["patent_id", "year", "title", "abstract", "cpc_tokens", "text_with_cpc"],
        "phase2_input": False,
        "category": "Data",
        "description": "Raw patent records with CPC tokens — 9.3M rows",
    },
    {
        "view": "clusters_tfidf",
        "file": "clusters_tfidf.parquet",
        "expected_cols": ["patent_id", "year", "cluster_label"],
        "phase2_input": False,
        "category": "Clustering",
        "description": "Per-patent cluster label assignments (raw)",
    },
    {
        "view": "top_terms_by_cluster",
        "file": "top_terms_by_cluster_tfidf.parquet",
        "expected_cols": ["cluster_id", "n_docs", "top_terms"],
        "phase2_input": True,
        "category": "Labels",
        "description": "Top TF-IDF terms per cluster — used to generate cluster names",
    },
    {
        "view": "cluster_names",
        "file": "cluster_names_v2_tfidf.parquet",
        "expected_cols": ["cluster_label", "cluster_name_v2"],
        "phase2_input": True,
        "category": "Labels",
        "description": "Human-readable cluster names (v2)",
    },
    {
        "view": "cluster_year_counts",
        "file": "cluster_year_counts_tfidf.parquet",
        "expected_cols": ["cluster_label", "year", "count"],
        "phase2_input": False,
        "category": "Analysis",
        "description": "Annual patent counts per cluster (pre-handover format)",
    },
    # --- Handover artefacts (Phase 2 inputs) ---
    {
        "view": "cluster_assignments",
        "file": "cluster_assignments.parquet",
        "expected_cols": ["patent_id", "year", "clusterId", "clusterName", "title"],
        "phase2_input": True,
        "category": "Handover",
        "description": "Normalised cluster assignments read by API + Phase 2",
    },
    {
        "view": "growth_series",
        "file": "growth_series.parquet",
        "expected_cols": ["clusterId", "year", "count"],
        "phase2_input": True,
        "category": "Handover",
        "description": "Annual patent counts per clusterId — primary growth input for Phase 2",
    },
]

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _posix(p: pathlib.Path) -> str:
    """Return a POSIX-style path string safe for DuckDB SQL literals."""
    return p.as_posix()


def _validate_schema(
    con: duckdb.DuckDBPyConnection,
    view: str,
    expected: list[str],
) -> tuple[bool, list[str], list[str]]:
    """
    Return (ok, actual_cols, missing_cols).
    'missing' means columns declared as expected but absent in the Parquet.
    Extra columns are allowed (non-blocking).
    """
    try:
        actual = [
            row[0]
            for row in con.execute(f"DESCRIBE {view}").fetchall()
        ]
    except Exception:
        return False, [], expected

    missing = [c for c in expected if c not in actual]
    return len(missing) == 0, actual, missing


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Initialise Phase 1 DuckDB database from Parquet files.")
    parser.add_argument(
        "--phase1-dir",
        default=str(pathlib.Path(__file__).parent.parent / "data" / "outputs" / "phase1"),
        help="Path to the Phase 1 output directory (default: data/outputs/phase1/)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Drop and recreate all views even if they already exist.",
    )
    args = parser.parse_args()

    phase1_dir = pathlib.Path(args.phase1_dir).resolve()
    db_path = phase1_dir / "phase1.duckdb"

    print("=" * 70)
    print("Phase 1 DuckDB Initialiser")
    print(f"  Directory : {phase1_dir}")
    print(f"  Database  : {db_path}")
    print("=" * 70)

    if not phase1_dir.exists():
        print(f"ERROR: Phase 1 output directory not found: {phase1_dir}", file=sys.stderr)
        sys.exit(1)

    con = duckdb.connect(str(db_path))

    rows_registered: list[dict] = []
    skipped: list[str] = []

    for entry in PHASE1_REGISTRY:
        parquet_path = phase1_dir / entry["file"]
        view_name = entry["view"]

        if not parquet_path.exists():
            skipped.append(entry["file"])
            print(f"  [SKIP]  {entry['file']} — file not found")
            continue

        # Drop view first if --force
        if args.force:
            con.execute(f"DROP VIEW IF EXISTS {view_name}")

        # Create view (idempotent with OR REPLACE)
        posix_path = _posix(parquet_path)
        con.execute(
            f"CREATE OR REPLACE VIEW {view_name} AS "
            f"SELECT * FROM read_parquet('{posix_path}')"
        )

        # Validate schema
        ok, actual_cols, missing = _validate_schema(con, view_name, entry["expected_cols"])
        status = "✅" if ok else "⚠️ "
        p2 = "→ Phase 2" if entry["phase2_input"] else "          "
        print(f"  [{status}] {p2}  {view_name}  ({entry['category']})")

        if not ok:
            print(f"         Missing columns: {missing}")
            print(f"         Actual columns : {actual_cols}")

        # Quick row count (skip for very large tables by default)
        row_count: int | str = "—"
        try:
            result = con.execute(f"SELECT COUNT(*) FROM {view_name}").fetchone()
            row_count = f"{result[0]:,}" if result else "—"
        except Exception:
            pass

        rows_registered.append({
            "view": view_name,
            "file": entry["file"],
            "rows": row_count,
            "cols": len(actual_cols),
            "phase2_input": entry["phase2_input"],
            "schema_ok": ok,
        })

    con.close()

    # Summary
    print()
    print("─" * 70)
    print(f"  Registered : {len(rows_registered)} view(s)")
    print(f"  Skipped    : {len(skipped)} file(s) not yet present")
    if skipped:
        for f in skipped:
            print(f"               • {f}")
    print(f"  Database   : {db_path}")
    print()

    phase2_views = [r["view"] for r in rows_registered if r["phase2_input"]]
    if phase2_views:
        print("  Phase 2 inputs available in DuckDB:")
        for v in phase2_views:
            print(f"    SELECT * FROM {v} LIMIT 5;")
    print("─" * 70)

    has_errors = any(not r["schema_ok"] for r in rows_registered)
    if has_errors:
        print("\nWARNING: Schema validation failed for one or more views — see details above.")
        sys.exit(1)

    print("\nDone.")


if __name__ == "__main__":
    main()
