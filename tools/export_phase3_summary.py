"""
export_phase3_summary.py
------------------------
Converts Phase 3 output files into a single JSON summary consumed by the
Next.js API route: GET /api/phase3/summary

Input files (all in data/outputs/phase3/):
    phase3_leaderboard.csv             — top-50 candidates, sorted by emerging_score desc
    phase3_scored_candidates.parquet   — full 200-row scored set (used for totalScored)

Output:
    data/outputs/phase3/phase3_summary.json

Usage:
    py tools/export_phase3_summary.py

Optional overrides:
    py tools/export_phase3_summary.py \\
      --leaderboard path/to/phase3_leaderboard.csv \\
      --candidates  path/to/phase3_scored_candidates.parquet \\
      --output      path/to/phase3_summary.json

The JSON shape matches the Phase3Summary TypeScript interface in types/index.ts:
{
  windowYears: number           -- 3 (Years 0-2, matching Phase 2 early window)
  totalScored: number           -- count of all scored candidates (200)
  confidenceCounts: {[k]: n}    -- e.g. {"High Confidence": 191, "Low Confidence: Small Team": 9}
  leaderboard: TechScore[]      -- top-50, ordered by emerging_score desc
}

TechScore fields:
  leaderboardRank          -- 1-based rank
  feature_funding_y0_2
  feature_team_size
  feature_patent_count
  feature_market_growth
  pred_survival_prob       -- PRIMARY 0-1 display score
  pred_empire_value
  pred_diamond_rating
  emerging_score           -- raw empire magnitude, used as sort key
  confidence_flag          -- "High Confidence" | "Low Confidence: Small Team"
"""

import argparse
import json
import math
from pathlib import Path
from collections import Counter

import pandas as pd

# ---------------------------------------------------------------------------
# Defaults
# ---------------------------------------------------------------------------
REPO_ROOT  = Path(__file__).resolve().parent.parent
PHASE3_DIR = REPO_ROOT / "data/outputs/phase3"

DEFAULT_LEADERBOARD = PHASE3_DIR / "phase3_leaderboard.csv"
DEFAULT_CANDIDATES  = PHASE3_DIR / "phase3_scored_candidates.parquet"
DEFAULT_OUTPUT      = PHASE3_DIR / "phase3_summary.json"

# Number of early years used (Years 0-2 — matches Phase 2 window)
WINDOW_YEARS = 3


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def safe_float(v) -> float:
    """Convert value to float, returning 0.0 for NaN / Inf."""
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


# ---------------------------------------------------------------------------
# Loaders
# ---------------------------------------------------------------------------

def load_leaderboard(path: Path) -> list[dict]:
    """
    Read phase3_leaderboard.csv and map each row to a TechScore dict.

    Leaderboard is already sorted by emerging_score desc (top-50 rows).
    The first column (column0 / pandas index) provides the original row index —
    we replace it with a clean 1-based leaderboardRank.

    Leakage protection:
    - Only features and scores from Phase 2-trained models are included.
    - No outcome labels from Phase 2 are written into this file.
    """
    if not path.exists():
        print(f"  ⚠  Leaderboard CSV not found: {path}")
        return []
    print(f"  Reading: {path}")
    df = pd.read_csv(path)

    # Sort by emerging_score desc (re-sort in case file order differs)
    if "emerging_score" in df.columns:
        df = df.sort_values("emerging_score", ascending=False).reset_index(drop=True)

    rows = []
    for rank_0, (_, r) in enumerate(df.iterrows()):
        rows.append({
            "leaderboardRank":       rank_0 + 1,
            "feature_funding_y0_2":  safe_float(r.get("feature_funding_y0_2", 0)),
            "feature_team_size":     safe_float(r.get("feature_team_size", 0)),
            "feature_patent_count":  safe_float(r.get("feature_patent_count", 0)),
            "feature_market_growth": safe_float(r.get("feature_market_growth", 0)),
            "pred_survival_prob":    safe_float(r.get("pred_survival_prob", 0)),
            "pred_empire_value":     safe_float(r.get("pred_empire_value", 0)),
            "pred_diamond_rating":   safe_float(r.get("pred_diamond_rating", 0)),
            "emerging_score":        safe_float(r.get("emerging_score", 0)),
            "confidence_flag":       str(r.get("confidence_flag", "")).strip(),
        })
    return rows


def count_total_scored(path: Path) -> int:
    """Return the row count of phase3_scored_candidates.parquet."""
    if not path.exists():
        print(f"  ⚠  Candidates parquet not found: {path}")
        return 0
    print(f"  Reading: {path}")
    df = pd.read_parquet(path)
    return len(df)


# ---------------------------------------------------------------------------
# Main export
# ---------------------------------------------------------------------------

def export_summary(
    leaderboard_path: Path,
    candidates_path: Path,
    output_path: Path,
) -> None:
    print("\nPhase 3 summary export")
    print("=" * 50)

    leaderboard  = load_leaderboard(leaderboard_path)
    total_scored = count_total_scored(candidates_path)

    # Confidence breakdown derived from the leaderboard data
    # (reflects the proportion within the top-50 cohort)
    confidence_counter: Counter = Counter(
        row["confidence_flag"] for row in leaderboard if row["confidence_flag"]
    )
    confidence_counts = dict(confidence_counter)

    summary = {
        "windowYears":      WINDOW_YEARS,
        "totalScored":      total_scored,
        "confidenceCounts": confidence_counts,
        "leaderboard":      leaderboard,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print(f"\n✓ phase3_summary.json written to: {output_path}")
    print(f"  windowYears      : {WINDOW_YEARS}")
    print(f"  totalScored      : {total_scored}")
    print(f"  leaderboard rows : {len(leaderboard)}")
    for flag, count in sorted(confidence_counts.items()):
        print(f"  {flag!r:<34}: {count}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Export Phase 3 outputs → phase3_summary.json"
    )
    parser.add_argument("--leaderboard", type=Path, default=DEFAULT_LEADERBOARD)
    parser.add_argument("--candidates",  type=Path, default=DEFAULT_CANDIDATES)
    parser.add_argument("--output",      type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    export_summary(
        args.leaderboard,
        args.candidates,
        args.output,
    )
