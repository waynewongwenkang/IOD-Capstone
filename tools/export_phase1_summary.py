"""
export_phase1_summary.py
------------------------
Converts Phase 1 Parquet outputs into a compact JSON summary file
consumed by the Next.js API route: GET /api/phase1/summary

Usage (local):
    python tools/export_phase1_summary.py

Usage (Colab — run at the end of phase1_clustering.ipynb):
    !python tools/export_phase1_summary.py \
        --assignments /content/drive/MyDrive/Colab Notebooks/Capstone/Phase1/v1/cluster_assignments.parquet \
        --growth      /content/drive/MyDrive/Colab Notebooks/Capstone/Phase1/v1/growth_series.parquet \
        --output      /content/drive/MyDrive/Colab Notebooks/Capstone/Phase1/v1/phase1_summary.json

Outputs:
    data/outputs/phase1/phase1_summary.json
    (or --output path if specified)

Output shape (matches Phase1Summary TypeScript interface in types/index.ts):
{
  "totalClusters": 127,
  "totalPatents": 9361444,
  "yearRange": { "start": 1976, "end": 2023 },
  "clusters": [
    {
      "clusterId": 0,
      "clusterName": "...",
      "totalPatents": 12345,
      "startYear": 1976,
      "endYear": 2023,
      "growthSeries": [
        { "clusterId": 0, "year": 1976, "count": 866 },
        ...
      ]
    },
    ...
    # Debug: Print cluster stats
    cluster_ids = sorted(gs["clusterId"].unique())
    print(f"\nDEBUG: Detected {total_clusters} clusters.")
    print(f"DEBUG: Cluster IDs: {cluster_ids}")
    print(f"DEBUG: Total patents: {total_patents}")
    print(f"DEBUG: Year range: {year_min}–{year_max}")
  ]
}
"""

import argparse
import json
import os
from pathlib import Path

import pandas as pd


# ---------------------------------------------------------------------------
# Defaults (relative to repo root)
# ---------------------------------------------------------------------------
REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ASSIGNMENTS = REPO_ROOT / "data/outputs/phase1/cluster_assignments.parquet"
DEFAULT_GROWTH      = REPO_ROOT / "data/outputs/phase1/growth_series.parquet"
DEFAULT_OUTPUT      = REPO_ROOT / "data/outputs/phase1/phase1_summary.json"


def export_summary(
    assignments_path: Path,
    growth_path: Path,
    output_path: Path,
) -> None:
    print(f"Reading cluster_assignments: {assignments_path}")
    ca = pd.read_parquet(assignments_path, columns=["patent_id", "clusterId", "clusterName"])

    print(f"Reading growth_series:       {growth_path}")
    gs = pd.read_parquet(growth_path)

    # Build cluster name lookup from assignments (one name per clusterId)
    cluster_names: dict[int, str] = (
        ca.drop_duplicates("clusterId")
          .set_index("clusterId")["clusterName"]
          .to_dict()
    )

    # Top-level totals
    total_clusters = int(gs["clusterId"].nunique())
    total_patents  = int(len(ca))
    year_min       = int(gs["year"].min())
    year_max       = int(gs["year"].max())

    # Build per-cluster summaries
    clusters = []
    for cluster_id, group in gs.groupby("clusterId"):
        group_sorted = group.sort_values("year")
        name = cluster_names.get(int(cluster_id), f"Cluster {cluster_id}")
        clusters.append({
            "clusterId":    int(cluster_id),
            "clusterName":  name,
            "totalPatents": int(group_sorted["count"].sum()),
            "startYear":    int(group_sorted["year"].min()),
            "endYear":      int(group_sorted["year"].max()),
            "growthSeries": [
                {
                    "clusterId": int(row["clusterId"]),
                    "year":      int(row["year"]),
                    "count":     int(row["count"]),
                }
                for _, row in group_sorted.iterrows()
            ],
        })

    # Sort clusters by total patents descending for UI display
    clusters.sort(key=lambda c: c["totalPatents"], reverse=True)

    summary = {
        "totalClusters": total_clusters,
        "totalPatents":  total_patents,
        "yearRange":     {"start": year_min, "end": year_max},
        "clusters":      clusters,
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)

    print(f"\n✓ Phase 1 summary written to: {output_path}")
    print(f"  totalClusters : {total_clusters}")
    print(f"  totalPatents  : {total_patents:,}")
    print(f"  yearRange     : {year_min}–{year_max}")
    print(f"  file size     : {output_path.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export Phase 1 Parquet → JSON summary")
    parser.add_argument("--assignments", type=Path, default=DEFAULT_ASSIGNMENTS)
    parser.add_argument("--growth",      type=Path, default=DEFAULT_GROWTH)
    parser.add_argument("--output",      type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    export_summary(args.assignments, args.growth, args.output)
