"""
tools/init_phase3_duckdb.py
===========================
Registers all Phase 3 Parquet output files as DuckDB views inside a
persistent database at: data/outputs/phase3/phase3.duckdb

Usage
-----
    py tools/init_phase3_duckdb.py [--phase3-dir PATH] [--force]

Options
    --phase3-dir  Override the default Phase 3 output directory.
    --force       Drop and recreate all views even if they already exist.

Phase 3 outputs
---------------
Phase 3 applies the Phase 2 trained model to recent/emerging clusters and
produces relative growth likelihood scores.  Only early-stage data is used;
no future information is permitted.

Outputs
-------
  data/outputs/phase3/phase3.duckdb        persistent DuckDB database
  (console)                                schema validation report
"""

from __future__ import annotations

import argparse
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

PHASE3_REGISTRY: list[dict] = [
    {
        "view": "likelihood_scores",
        "file": "likelihood_scores.parquet",
        "filetype": "parquet",
        "expected_cols": ["clusterId", "likelihoodScore", "rank", "windowYears"],
        "category": "Scoring",
        "description": (
            "Relative growth likelihood scores for emerging clusters. "
            "Scores are relative indicators, not absolute predictions. "
            "Rankings are computed relative to peer clusters in the same scoring cohort."
        ),
    },
    # Additional Phase 3 outputs can be added here as the notebook evolves.
    # For example:
    #   {
    #       "view": "emerging_cluster_features",
    #       "file": "emerging_cluster_features.parquet",
    #       "filetype": "parquet",
    #       "expected_cols": ["clusterId", "earlyGrowthRate", "growthVolatility", ...],
    #       "category": "Features",
    #       "description": "Early-stage features for emerging clusters (Phase 3 scoring input)",
    #   },
]

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _posix(p: pathlib.Path) -> str:
    """Return a POSIX-style path string safe for DuckDB SQL literals."""
    return p.as_posix()


def _validate_schema(
    con: "duckdb.DuckDBPyConnection",
    view: str,
    expected: list[str],
) -> tuple[bool, list[str], list[str]]:
    """
    Return (ok, actual_cols, missing_cols).
    'missing' means columns declared as expected but absent in the Parquet.
    Extra columns are allowed (non-blocking).
    An empty expected list always returns ok=True.
    """
    if not expected:
        try:
            actual = [row[0] for row in con.execute(f"DESCRIBE {view}").fetchall()]
        except Exception:
            return True, [], []
        return True, actual, []

    try:
        actual = [row[0] for row in con.execute(f"DESCRIBE {view}").fetchall()]
    except Exception:
        return False, [], expected

    missing = [c for c in expected if c not in actual]
    return len(missing) == 0, actual, missing


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(
        description="Initialise Phase 3 DuckDB database from Parquet files."
    )
    parser.add_argument(
        "--phase3-dir",
        default=str(pathlib.Path(__file__).parent.parent / "data" / "outputs" / "phase3"),
        help="Path to the Phase 3 output directory (default: data/outputs/phase3/)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Drop and recreate all views even if they already exist.",
    )
    args = parser.parse_args()

    phase3_dir = pathlib.Path(args.phase3_dir).resolve()
    db_path = phase3_dir / "phase3.duckdb"

    print("=" * 70)
    print("Phase 3 DuckDB Initialiser")
    print(f"  Directory : {phase3_dir}")
    print(f"  Database  : {db_path}")
    print("=" * 70)

    if not phase3_dir.exists():
        print(f"ERROR: Phase 3 output directory not found: {phase3_dir}", file=sys.stderr)
        sys.exit(1)

    con = duckdb.connect(str(db_path))

    rows_registered: list[dict] = []
    skipped: list[str] = []

    for entry in PHASE3_REGISTRY:
        file_path = phase3_dir / entry["file"]
        view_name = entry["view"]
        filetype = entry["filetype"]

        if not file_path.exists():
            skipped.append(entry["file"])
            print(f"  [SKIP]  {entry['file']} — file not found")
            continue

        # Drop view first if --force
        if args.force:
            con.execute(f"DROP VIEW IF EXISTS {view_name}")

        # Create view (idempotent with OR REPLACE)
        posix_path = _posix(file_path)
        if filetype == "parquet":
            read_expr = f"read_parquet('{posix_path}')"
        else:
            read_expr = f"read_csv_auto('{posix_path}')"

        con.execute(
            f"CREATE OR REPLACE VIEW {view_name} AS "
            f"SELECT * FROM {read_expr}"
        )

        # Validate schema
        ok, actual_cols, missing = _validate_schema(con, view_name, entry["expected_cols"])
        status = "✅" if ok else "⚠️ "
        print(f"  [{status}]            {view_name}  ({entry['category']})")

        if not ok:
            print(f"         Missing columns: {missing}")
            print(f"         Actual columns : {actual_cols}")

        # Quick row count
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
            "cols": len(actual_cols) if actual_cols else "?",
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

    if rows_registered:
        print("  Available views:")
        for r in rows_registered:
            print(f"    SELECT * FROM {r['view']} LIMIT 5;")
    print("─" * 70)

    has_errors = any(not r["schema_ok"] for r in rows_registered)
    if has_errors:
        print("\nWARNING: Schema validation failed for one or more views — see details above.")
        sys.exit(1)

    print("\nDone.")


if __name__ == "__main__":
    main()
