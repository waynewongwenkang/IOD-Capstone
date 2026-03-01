"""
export_phase2_summary.py
------------------------
Converts all four Phase 2 data files into a single JSON summary consumed by
the Next.js API route: GET /api/phase2/summary

Input files (all in data/outputs/phase2/):
    phase2_features_complete.parquet   — cluster features + targets
    phase2_model_coefficients.csv      — the "Trade-off Table"
    phase2_model_performance.csv       — accuracy metrics per model
    phase2_hypothesis_tests.csv        — statistical significance table

Output:
    data/outputs/phase2/phase2_summary.json

Usage:
    py tools/export_phase2_summary.py

Optional overrides:
    py tools/export_phase2_summary.py \\
      --features path/to/phase2_features_complete.parquet \\
      --coeffs   path/to/phase2_model_coefficients.csv \\
      --perf     path/to/phase2_model_performance.csv \\
      --hyp      path/to/phase2_hypothesis_tests.csv \\
      --output   path/to/phase2_summary.json

The JSON shape matches the Phase2Summary TypeScript interface in types/index.ts.
"""

import argparse
import json
import math
from pathlib import Path

import pandas as pd

# ---------------------------------------------------------------------------
# Defaults
# ---------------------------------------------------------------------------
REPO_ROOT = Path(__file__).resolve().parent.parent
PHASE2_DIR = REPO_ROOT / "data/outputs/phase2"

DEFAULT_FEATURES = PHASE2_DIR / "phase2_features_complete.parquet"
DEFAULT_COEFFS   = PHASE2_DIR / "phase2_model_coefficients.csv"
DEFAULT_PERF     = PHASE2_DIR / "phase2_model_performance.csv"
DEFAULT_HYP      = PHASE2_DIR / "phase2_hypothesis_tests.csv"
DEFAULT_OUTPUT   = PHASE2_DIR / "phase2_summary.json"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def safe_float(v) -> float:
    """Convert value to float, returning 0.0 for NaN/Inf."""
    try:
        f = float(v)
        if math.isnan(f) or math.isinf(f):
            return 0.0
        return f
    except (TypeError, ValueError):
        return 0.0


def safe_int(v) -> int:
    try:
        return int(v)
    except (TypeError, ValueError):
        return 0


def load_features(path: Path) -> list[dict]:
    """Read phase2_features_complete.parquet → list of Phase2ClusterFeature dicts."""
    if not path.exists():
        print(f"  ⚠  Features parquet not found: {path}")
        return []
    print(f"  Reading: {path}")
    df = pd.read_parquet(path)
    rows = []
    for _, r in df.iterrows():
        rows.append({
            "cluster_label":           safe_int(r.get("cluster_label", 0)),
            "early_scale":             safe_float(r.get("early_scale", 0)),
            "early_growth_slope":      safe_float(r.get("early_growth_slope", 0)),
            "early_acceleration":      safe_float(r.get("early_acceleration", 0)),
            "early_volatility":        safe_float(r.get("early_volatility", 0)),
            "early_quality_z":           safe_float(r.get("early_quality_z", 0)),
            "early_quality_percentile":  safe_float(r.get("early_quality_percentile", 0)),
            "sustained_growth":          safe_int(r.get("sustained_growth", 0)),
            "avg_citations_per_patent":  safe_float(r.get("avg_citations_per_patent", 0)),
            "total_cluster_citations":   safe_float(r.get("total_cluster_citations", 0)),
            "Y_total_impact":            safe_float(r.get("Y_total_impact", 0)),
            "Y_avg_quality":             safe_float(r.get("Y_avg_quality", 0)),
        })
    return rows


def load_coefficients(path: Path) -> list[dict]:
    """Read phase2_model_coefficients.csv → list of Phase2ModelCoefficient dicts."""
    if not path.exists():
        print(f"  ⚠  Coefficients CSV not found: {path}")
        return []
    print(f"  Reading: {path}")
    df = pd.read_csv(path)
    rows = []
    for _, r in df.iterrows():
        # Feature name column may be 'Unnamed: 0' or 'Feature' / 'feature'
        feature = str(r.get("Unnamed: 0", r.get("Feature", r.get("feature", "")))).strip()
        if not feature:
            continue
        rows.append({
            "feature":  feature,
            "survival": safe_float(r.get("Survival (Sustained Growth)", r.get("survival", 0))),
            "empire":   safe_float(r.get("Empire (Total Impact)", r.get("empire", 0))),
            "diamond":  safe_float(r.get("Diamond (Future Quality)", r.get("diamond", 0))),
        })
    return rows


def load_performance(path: Path) -> list[dict]:
    """Read phase2_model_performance.csv → list of Phase2ModelPerformance dicts."""
    if not path.exists():
        print(f"  ⚠  Performance CSV not found: {path}")
        return []
    print(f"  Reading: {path}")
    df = pd.read_csv(path)
    rows = []
    for _, r in df.iterrows():
        model = str(r.get("Model", r.get("model", ""))).strip()
        if not model:
            continue
        rows.append({
            "model":       model,
            "metric":      str(r.get("Metric", r.get("metric", ""))).strip(),
            "value":       safe_float(r.get("Value", r.get("value", 0))),
            "description": str(r.get("Description", r.get("description", ""))).strip(),
        })
    return rows


def load_hypotheses(path: Path) -> list[dict]:
    """Read phase2_hypothesis_tests.csv → list of Phase2HypothesisTest dicts."""
    if not path.exists():
        print(f"  ⚠  Hypothesis tests CSV not found: {path}")
        return []
    print(f"  Reading: {path}")
    df = pd.read_csv(path)
    rows = []
    for _, r in df.iterrows():
        feature = str(r.get("Feature", r.get("feature", ""))).strip()
        if not feature:
            continue
        rows.append({
            "feature":     feature,
            "coefficient": safe_float(r.get("Coefficient", r.get("coefficient", 0))),
            "pValue":      safe_float(r.get("P-Value", r.get("p_value", r.get("pvalue", 1)))),
            "significance": str(r.get("Significance", r.get("significance", "ns"))).strip(),
            "evidence":    str(r.get("Evidence", r.get("evidence", ""))).strip(),
        })
    return rows


# ---------------------------------------------------------------------------
# Main export
# ---------------------------------------------------------------------------

def export_summary(
    features_path: Path,
    coeffs_path: Path,
    perf_path: Path,
    hyp_path: Path,
    output_path: Path,
) -> None:
    print("\nPhase 2 summary export")
    print("=" * 50)

    features       = load_features(features_path)
    coefficients   = load_coefficients(coeffs_path)
    performance    = load_performance(perf_path)
    hypothesis     = load_hypotheses(hyp_path)

    sustained_count     = sum(1 for f in features if f["sustained_growth"] == 1)
    not_sustained_count = sum(1 for f in features if f["sustained_growth"] == 0)

    # Hypothesis support: evidence column contains "Reject H0" when confirmed
    # H1 — Citation Influence: tested via early_scale feature
    # H2 — Early Signal:       tested via early_growth_slope feature
    h1_row = next((h for h in hypothesis if h["feature"] == "early_scale"), None)
    h2_row = next((h for h in hypothesis if h["feature"] == "early_growth_slope"), None)
    h1_supported = bool(h1_row and h1_row["evidence"].lower().startswith("reject"))
    h2_supported = bool(h2_row and h2_row["evidence"].lower().startswith("reject"))

    summary = {
        "windowYears":       3,  # features computed using Years 0–2 (3 years)
        "totalClusters":     len(features),
        "sustainedCount":    sustained_count,
        "notSustainedCount": not_sustained_count,
        "h1Supported":       h1_supported,
        "h2Supported":       h2_supported,
        "features":          features,
        "modelCoefficients": coefficients,
        "modelPerformance":  performance,
        "hypothesisTests":   hypothesis,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print(f"\n✓ phase2_summary.json written to: {output_path}")
    print(f"  windowYears     : 3")
    print(f"  totalClusters   : {len(features)}")
    print(f"  sustainedCount  : {sustained_count}")
    print(f"  notSustainedCount: {not_sustained_count}")
    print(f"  h1Supported     : {h1_supported}")
    print(f"  h2Supported     : {h2_supported}")
    print(f"  coefficients    : {len(coefficients)} features")
    print(f"  performance rows: {len(performance)}")
    print(f"  hypothesis rows : {len(hypothesis)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Export Phase 2 outputs → phase2_summary.json"
    )
    parser.add_argument("--features", type=Path, default=DEFAULT_FEATURES)
    parser.add_argument("--coeffs",   type=Path, default=DEFAULT_COEFFS)
    parser.add_argument("--perf",     type=Path, default=DEFAULT_PERF)
    parser.add_argument("--hyp",      type=Path, default=DEFAULT_HYP)
    parser.add_argument("--output",   type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    export_summary(
        args.features,
        args.coeffs,
        args.perf,
        args.hyp,
        args.output,
    )
