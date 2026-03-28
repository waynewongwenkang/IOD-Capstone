"""
tools/init_phase2_duckdb.py
===========================
Registers all Phase 2 Parquet output files as DuckDB views inside a
persistent database at: data/outputs/phase2/phase2.duckdb

Usage
-----
    py tools/init_phase2_duckdb.py [--phase2-dir PATH] [--force]

Options
    --phase2-dir  Override the default Phase 2 output directory.
    --force       Drop and recreate all views even if they already exist.

Parquet-only coverage
---------------------
CSV files (phase2_model_coefficients.csv, phase2_model_performance.csv,
phase2_hypothesis_tests.csv) are also registered as views so they can be
queried alongside the Parquet outputs for cross-table analysis.

Phase 3 input flag
------------------
Files marked  Phase 3 Input = Yes  are the handover artefacts read by the
Next.js API routes and by Phase 3 notebooks.  The rest are intermediate or
diagnostic outputs useful for ad-hoc SQL exploration.

Outputs
-------
  data/outputs/phase2/phase2.duckdb        persistent DuckDB database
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
# Registry — maps clean view name → file details
# ---------------------------------------------------------------------------

PHASE2_REGISTRY: list[dict] = [
    # --- Primary feature + label file (used by export_phase2_summary.py) ---
    {
        "view": "features_complete",
        "file": "phase2_features_complete.parquet",
        "filetype": "parquet",
        "expected_cols": [
            "cluster_label",
            "early_scale",
            "early_growth_slope",
            "early_acceleration",
            "early_volatility",
            "early_quality_z",
            "sustained_growth",
            "total_cluster_citations",
            "Y_avg_quality",
        ],
        "phase3_input": True,
        "category": "Features",
        "description": "Cluster-level early-stage features plus sustained_growth target label",
    },
    # --- Handover artefacts (canonical schema from Phase 2 README) ---
    {
        "view": "growth_labels",
        "file": "growth_labels.parquet",
        "filetype": "parquet",
        "expected_cols": ["clusterId", "label"],
        "phase3_input": True,
        "category": "Handover",
        "description": "Growth label per cluster: LONG_TERM or SHORT_LIVED",
    },
    {
        "view": "early_stage_features",
        "file": "early_stage_features.parquet",
        "filetype": "parquet",
        "expected_cols": [
            "clusterId",
            "earlyGrowthRate",
            "growthVolatility",
            "initialTechSize",
            "earlyCitationIntensity",
            "citationWeightedImpact",
            "citationDispersion",
            "windowYears",
        ],
        "phase3_input": True,
        "category": "Handover",
        "description": "Early-stage features computed using only the first windowYears of each cluster",
    },
    {
        "view": "model_outputs",
        "file": "model_outputs.parquet",
        "filetype": "parquet",
        "expected_cols": ["clusterId", "predictedLabel", "likelihoodScore", "driverImportance"],
        "phase3_input": True,
        "category": "Handover",
        "description": "Model predictions and interpretable driver outputs per cluster",
    },
    # --- Supporting CSV files ---
    {
        "view": "p2_coefficients_raw",
        "file": "phase2_coefficients_raw.csv",
        "filetype": "csv",
        "expected_cols": [
            "Feature",
            "Survival_Logit_Coef_Raw",
            "Survival_Logit_PValue",
            "Impact_OLS_Beta_Std",
            "Impact_OLS_PValue",
            "Quality_OLS_Beta_Std",
            "Quality_OLS_PValue",
        ],
        "phase3_input": False,
        "category": "Model",
        "description": "Raw + standardised coefficients: Logit has Coef_Raw; OLS models export Beta_Std (refreshed March 2026)",
    },
    {
        "view": "model_coefficients",
        "file": "phase2_model_coefficients.csv",
        "filetype": "csv",
        "expected_cols": [],  # column names vary by model run; no strict validation
        "phase3_input": False,
        "category": "Model",
        "description": "Logistic/Ridge regression coefficients (Survival, Empire, Diamond models)",
    },
    {
        "view": "model_performance",
        "file": "phase2_model_performance.csv",
        "filetype": "csv",
        "expected_cols": [],
        "phase3_input": False,
        "category": "Model",
        "description": "Accuracy metrics per model (Accuracy, ROC-AUC, R², MAE)",
    },
    {
        "view": "hypothesis_tests",
        "file": "phase2_hypothesis_tests.csv",
        "filetype": "csv",
        "expected_cols": [],
        "phase3_input": False,
        "category": "Model",
        "description": "Statistical significance table for H1 and H2",
    },
    # --- Anchor study outputs ---
    {
        "view": "phase2_anchor_inference",
        "file": "phase2_anchor_inference.csv",
        "filetype": "csv",
        "expected_cols": [
            "anchor_year",
            "test_id",
            "test_name",
            "predictor",
            "target",
            "baseline_method",
            "coefficient_raw",
            "std_error",
            "statistic",
            "p_value_two_sided",
            "significant_95_two_sided",
            "significant_99_two_sided",
            "ci95_lower",
            "ci95_upper",
            "ci99_lower",
            "ci99_upper",
        ],
        "phase3_input": False,
        "category": "Anchor Study",
        "description": "Anchor-level raw inferential results with confidence intervals — L1 anchor robustness",
    },
    {
        "view": "phase2_anchor_results",
        "file": "phase2_anchor_results.csv",
        "filetype": "csv",
        "expected_cols": [
            "anchor_year",
            "predictor",
            "survival_coef",
            "impact_coef",
            "quality_coef",
        ],
        "phase3_input": False,
        "category": "Anchor Study",
        "description": "Wide-format anchor coefficient values per predictor per anchor year (40 years × 5 predictors)",
    },
    {
        "view": "phase2_focal_inference",
        "file": "phase2_focal_inference.csv",
        "filetype": "csv",
        "expected_cols": [
            "test_id",
            "test_name",
            "predictor",
            "target",
            "baseline_method",
            "coefficient_raw",
            "std_error",
            "statistic",
            "p_value_two_sided",
            "significant_95_two_sided",
            "significant_99_two_sided",
            "ci95_lower",
            "ci95_upper",
            "ci99_lower",
            "ci99_upper",
        ],
        "phase3_input": False,
        "category": "Findings",
        "description": "L1 focal inference — full-sample test results for all three hypotheses (H1/H2/H3)",
    },
    {
        "view": "phase2_coefficients_standardized",
        "file": "phase2_coefficients_standardized.csv",
        "filetype": "csv",
        "expected_cols": [
            "Feature",
            "Survival_Logit_Beta_Std",
            "Impact_OLS_Beta_Std",
            "Quality_OLS_Beta_Std",
        ],
        "phase3_input": False,
        "category": "Findings",
        "description": "L2 standardised coefficients — comparable beta weights across all three models",
    },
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
    'missing' means columns declared as expected but absent in the file.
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
        description="Initialise Phase 2 DuckDB database from Parquet and CSV files."
    )
    parser.add_argument(
        "--phase2-dir",
        default=str(pathlib.Path(__file__).parent.parent / "data" / "outputs" / "phase2"),
        help="Path to the Phase 2 output directory (default: data/outputs/phase2/)",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Drop and recreate all views even if they already exist.",
    )
    args = parser.parse_args()

    phase2_dir = pathlib.Path(args.phase2_dir).resolve()
    db_path = phase2_dir / "phase2.duckdb"

    print("=" * 70)
    print("Phase 2 DuckDB Initialiser")
    print(f"  Directory : {phase2_dir}")
    print(f"  Database  : {db_path}")
    print("=" * 70)

    if not phase2_dir.exists():
        print(f"ERROR: Phase 2 output directory not found: {phase2_dir}", file=sys.stderr)
        sys.exit(1)

    con = duckdb.connect(str(db_path))

    rows_registered: list[dict] = []
    skipped: list[str] = []

    for entry in PHASE2_REGISTRY:
        file_path = phase2_dir / entry["file"]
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
            # CSV: auto-detect headers
            read_expr = f"read_csv_auto('{posix_path}')"

        con.execute(
            f"CREATE OR REPLACE VIEW {view_name} AS "
            f"SELECT * FROM {read_expr}"
        )

        # Validate schema
        ok, actual_cols, missing = _validate_schema(con, view_name, entry["expected_cols"])
        status = "✅" if ok else "⚠️ "
        p3 = "→ Phase 3" if entry["phase3_input"] else "          "
        print(f"  [{status}] {p3}  {view_name}  ({entry['category']})")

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
            "phase3_input": entry["phase3_input"],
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

    phase3_views = [r["view"] for r in rows_registered if r["phase3_input"]]
    if phase3_views:
        print("  Phase 3 inputs available in DuckDB:")
        for v in phase3_views:
            print(f"    SELECT * FROM {v} LIMIT 5;")
    print("─" * 70)

    has_errors = any(not r["schema_ok"] for r in rows_registered)
    if has_errors:
        print("\nWARNING: Schema validation failed for one or more views — see details above.")
        sys.exit(1)

    print("\nDone.")


if __name__ == "__main__":
    main()
