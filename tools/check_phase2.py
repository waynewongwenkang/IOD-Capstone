"""
Phase 2 Output Data Contract — Ingestion Diagnostics
=====================================================
Validates every file listed in the Phase 2 Output Data Contract against:
  - Presence on disk
  - Detected columns vs expected contract schema
  - App consumption status (which files are / are not yet wired into
    lib/phase2-service.ts)

Run from the repo root:
    python tools/check_phase2.py

Requirements:
    pip install duckdb pandas
"""
from __future__ import annotations

import textwrap
from pathlib import Path
from typing import Any

import duckdb
import pandas as pd

# ── Paths ─────────────────────────────────────────────────────────────────────

PHASE2_DIR = Path("data/outputs/phase2")

# ── Data Contract ─────────────────────────────────────────────────────────────
# Each entry describes one output file.
#   expected_cols : ordered list of column names that must be present.
#   app_consumed  : True if lib/phase2-service.ts already reads this file.
#   app_alias     : the alias filename the service currently uses (if different).
#   tier          : "Core" | "Supporting" | "Diagnostic"

CONTRACT: list[dict[str, Any]] = [
    # ── Core (Must Load) ──────────────────────────────────────────────────────
    {
        "filename": "phase2_features.parquet",
        "tier": "Core",
        "app_consumed": True,
        "app_alias": "phase2_features_complete.parquet",
        "expected_cols": [
            "cluster_label",
            "early_scale",
            "early_growth_slope",
            "early_acceleration",
            "early_volatility",
            "early_quality_z",
            "early_quality_percentile",
            "sustained_growth",
            "total_cluster_citations",
            "avg_citations_per_patent",
            "Y_total_impact",
            "Y_avg_quality",
        ],
    },
    {
        "filename": "phase2_hypothesis_summary.csv",
        "tier": "Core",
        "app_consumed": False,
        "app_alias": None,  # service uses legacy phase2_hypothesis_tests.csv
        "expected_cols": ["predictor", "hypothesis", "target", "direction", "classification"],
    },
    {
        "filename": "phase2_anchor_results.csv",
        "tier": "Core",
        "app_consumed": False,
        "app_alias": None,
        "expected_cols": [
            "anchor_year",
            "predictor",
            "target",
            "coefficient",
            "sign",
            "absolute_value",
            "rank",
        ],
    },
    # ── Supporting (Analysis) ─────────────────────────────────────────────────
    {
        "filename": "phase2_anchor_summary.csv",
        "tier": "Supporting",
        "app_consumed": False,
        "app_alias": None,
        "expected_cols": ["predictor", "target", "mean_coef", "std_coef", "cv", "snr", "classification"],
    },
    {
        "filename": "phase2_coefficients.csv",
        "tier": "Supporting",
        "app_consumed": True,
        "app_alias": "phase2_model_coefficients.csv",
        "expected_cols": ["Feature", "Survival_Logit_Beta", "Impact_OLS_Beta", "Quality_OLS_Beta"],
    },
    {
        "filename": "phase2_performance.csv",
        "tier": "Supporting",
        "app_consumed": True,
        "app_alias": "phase2_model_performance.csv",
        "expected_cols": ["model", "metric", "value"],
    },
    # ── Diagnostic (Appendix) ─────────────────────────────────────────────────
    {
        "filename": "predictor_correlation.csv",
        "tier": "Diagnostic",
        "app_consumed": False,
        "app_alias": None,
        "expected_cols": [],  # square matrix — column set varies with features
    },
    {
        "filename": "predictor_vif.csv",
        "tier": "Diagnostic",
        "app_consumed": False,
        "app_alias": None,
        "expected_cols": ["feature", "VIF"],
    },
]

# ── Helpers ───────────────────────────────────────────────────────────────────

RESET  = "\x1b[0m"
BOLD   = "\x1b[1m"
RED    = "\x1b[31m"
GREEN  = "\x1b[32m"
YELLOW = "\x1b[33m"
CYAN   = "\x1b[36m"
DIM    = "\x1b[2m"


def _ok(msg: str)   -> str: return f"{GREEN}✔  {msg}{RESET}"
def _warn(msg: str) -> str: return f"{YELLOW}⚠  {msg}{RESET}"
def _err(msg: str)  -> str: return f"{RED}✘  {msg}{RESET}"
def _info(msg: str) -> str: return f"{CYAN}ℹ  {msg}{RESET}"


def read_columns(path: Path, con: duckdb.DuckDBPyConnection) -> list[str] | None:
    """Return column names from a Parquet or CSV file using DuckDB. Returns None on error."""
    p = path.as_posix()
    reader = "read_parquet" if path.suffix == ".parquet" else "read_csv_auto"
    try:
        df: pd.DataFrame = con.execute(f"SELECT * FROM {reader}('{p}') LIMIT 0").df()
        return list(df.columns)
    except Exception as exc:
        return None


def read_rows_and_sample(
    path: Path, con: duckdb.DuckDBPyConnection, n: int = 3
) -> tuple[int, pd.DataFrame | None]:
    """Return (row_count, sample_df). On error returns (0, None)."""
    p = path.as_posix()
    reader = "read_parquet" if path.suffix == ".parquet" else "read_csv_auto"
    try:
        count: int = con.execute(f"SELECT COUNT(*) FROM {reader}('{p}')").fetchone()[0]
        sample: pd.DataFrame = con.execute(f"SELECT * FROM {reader}('{p}') LIMIT {n}").df()
        return count, sample
    except Exception:
        return 0, None


# ── Main diagnostics ──────────────────────────────────────────────────────────

def run_diagnostics() -> None:
    con = duckdb.connect()

    summary_rows: list[dict[str, Any]] = []

    print(f"\n{BOLD}{'═' * 72}{RESET}")
    print(f"{BOLD}  Phase 2 Output Data Contract — Ingestion Diagnostics{RESET}")
    print(f"{BOLD}{'═' * 72}{RESET}")
    print(f"  Directory: {PHASE2_DIR.resolve()}\n")

    for entry in CONTRACT:
        filename: str = entry["filename"]
        tier: str = entry["tier"]
        expected: list[str] = entry["expected_cols"]
        consumed: bool = entry["app_consumed"]
        alias: str | None = entry["app_alias"]

        path = PHASE2_DIR / filename
        exists = path.exists()

        print(f"{BOLD}{'-' * 72}{RESET}")
        tier_color = {"Core": GREEN, "Supporting": YELLOW, "Diagnostic": DIM}.get(tier, "")
        print(f"  {BOLD}{filename}{RESET}  {tier_color}[{tier}]{RESET}")

        # ── File existence ────────────────────────────────────────────────────
        if exists:
            print(_ok("File exists"))
        else:
            print(_err(f"File NOT found at {path}"))
            summary_rows.append({
                "File": filename, "Tier": tier, "Exists": "✘",
                "Columns OK": "–", "App Consumed": "✔" if consumed else "–",
                "Notes": "MISSING",
            })
            continue

        # ── Column detection + schema validation ──────────────────────────────
        detected = read_columns(path, con)
        if detected is None:
            print(_err("Could not read file (corrupt or unsupported format)"))
            summary_rows.append({
                "File": filename, "Tier": tier, "Exists": "✔",
                "Columns OK": "✘", "App Consumed": "✔" if consumed else "–",
                "Notes": "READ ERROR",
            })
            continue

        print(_info(f"Detected {len(detected)} column(s): {detected}"))

        if not expected:
            col_status = "–"
            print(_info("No column contract defined (dynamic/matrix schema) — skipping schema check"))
        else:
            missing = [c for c in expected if c not in detected]
            extra   = [c for c in detected if c not in expected]
            if not missing and not extra:
                col_status = "✔"
                print(_ok("Schema matches contract"))
            else:
                col_status = "partial" if not missing else "✘"
                if missing:
                    print(_err(f"Missing required columns: {missing}"))
                if extra:
                    print(_warn(f"Extra columns (not in contract): {extra}"))

        # ── Row count + preview ───────────────────────────────────────────────
        row_count, sample = read_rows_and_sample(path, con)
        print(f"  Rows: {row_count}")
        if sample is not None and not sample.empty:
            preview = textwrap.indent(
                sample.to_string(index=False, max_cols=6, max_colwidth=20), "    "
            )
            print(f"  Sample (first 3 rows):\n{preview}")

        # ── App consumption status ────────────────────────────────────────────
        if consumed:
            if alias:
                print(_warn(
                    f"App consumed via different alias: '{alias}'\n"
                    f"  {DIM}(lib/phase2-service.ts uses the alias, not the contract filename){RESET}"
                ))
                notes = f"alias={alias}"
            else:
                print(_ok("App consuming this file directly"))
                notes = ""
        else:
            print(_err("NOT YET consumed by app (lib/phase2-service.ts)"))
            notes = "NOT WIRED"

        summary_rows.append({
            "File": filename,
            "Tier": tier,
            "Exists": "✔",
            "Columns OK": col_status,
            "App Consumed": "✔" if consumed else "–",
            "Notes": notes,
        })

    # ── Summary table ─────────────────────────────────────────────────────────
    print(f"\n{BOLD}{'═' * 72}{RESET}")
    print(f"{BOLD}  SUMMARY{RESET}")
    print(f"{BOLD}{'═' * 72}{RESET}\n")

    summary_df = pd.DataFrame(summary_rows)
    print(summary_df.to_string(index=False))

    # ── Action items ──────────────────────────────────────────────────────────
    not_consumed = [r for r in summary_rows if r["App Consumed"] == "–" and r["Exists"] == "✔"]
    aliased      = [r for r in summary_rows if "alias=" in r.get("Notes", "")]
    missing_files= [r for r in summary_rows if r["Exists"] == "✘"]

    print(f"\n{BOLD}  Action Items{RESET}")

    if missing_files:
        print(f"\n  {RED}[BLOCKING] Missing files — run the Phase 2 notebook first:{RESET}")
        for r in missing_files:
            print(f"    • {r['File']}")

    if aliased:
        print(f"\n  {YELLOW}[RENAME] Service aliases differ from contract names:{RESET}")
        for r in aliased:
            alias_name = r["Notes"].replace("alias=", "")
            print(f"    • {alias_name}  →  {r['File']}  (or update lib/phase2-service.ts paths)")

    if not_consumed:
        print(f"\n  {CYAN}[TODO] Files ready but not yet wired into lib/phase2-service.ts:{RESET}")
        for r in not_consumed:
            print(f"    • {r['File']}  [{r['Tier']}]")

    if not missing_files and not not_consumed and not aliased:
        print(f"\n  {GREEN}All files are present, schema-valid, and consumed. Nothing to action.{RESET}")

    print(f"\n{BOLD}{'═' * 72}{RESET}\n")
    con.close()


if __name__ == "__main__":
    run_diagnostics()
