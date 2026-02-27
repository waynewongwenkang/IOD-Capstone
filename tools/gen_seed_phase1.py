"""
Generates a seed phase1_summary.json for local development.

SEED DATA ONLY — regenerate from actual Parquet outputs:
    python tools/export_phase1_summary.py
"""
import json
import math
import random


random.seed(42)
YEARS = list(range(1976, 2025))


def smooth_growth(
    start_val: int,
    peak_year: int,
    peak_val: int,
    end_val: int,
    surge_year: int | None = None,
    surge_val: int | None = None,
) -> list[int]:
    series = []
    for y in YEARS:
        if y <= peak_year:
            frac = (y - 1976) / max(1, peak_year - 1976)
            val = start_val + (peak_val - start_val) * (frac ** 1.4)
        else:
            frac = (y - peak_year) / max(1, 2024 - peak_year)
            val = peak_val + (end_val - peak_val) * frac
        if surge_year and surge_val and abs(y - surge_year) <= 3:
            surge_effect = surge_val * math.exp(-0.5 * ((y - surge_year) / 1.5) ** 2)
            val += surge_effect
        noise = random.gauss(0, val * 0.04)
        series.append(max(0, round(val + noise)))
    return series


CLUSTERS_RAW = [
    dict(
        clusterId=4,
        clusterName="Diverse Machines and Processing Systems",
        series=smooth_growth(8000, 2010, 34000, 28000, surge_year=2005, surge_val=3000),
    ),
    dict(
        clusterId=70,
        clusterName="Measurement and Detection Systems",
        series=smooth_growth(3000, 2012, 13500, 11000),
    ),
    dict(
        clusterId=69,
        clusterName="Containers, Closures, and Storage",
        series=smooth_growth(3500, 2007, 11000, 8000),
    ),
    dict(
        clusterId=15,
        clusterName="Wireless Communication Networks",
        series=smooth_growth(100, 2006, 12000, 9500, surge_year=2002, surge_val=2000),
    ),
    dict(
        clusterId=119,
        clusterName="Semiconductor Device Film Fabrication",
        series=smooth_growth(1200, 2003, 9000, 5500),
    ),
    dict(
        clusterId=33,
        clusterName="Medical Imaging and Diagnostics",
        series=smooth_growth(800, 2018, 7500, 7200),
    ),
    dict(
        clusterId=52,
        clusterName="Chemical Synthesis and Processing",
        series=smooth_growth(2000, 2008, 6500, 5000),
    ),
    dict(
        clusterId=78,
        clusterName="Software and Data Management Systems",
        series=smooth_growth(50, 2015, 7800, 7500, surge_year=2010, surge_val=1500),
    ),
    dict(
        clusterId=91,
        clusterName="Electric Power Generation and Distribution",
        series=smooth_growth(900, 2020, 5500, 5400),
    ),
    dict(
        clusterId=109,
        clusterName="Functional Tray and Housing Systems",
        series=smooth_growth(500, 2005, 3800, 2500),
    ),
]


def build_clusters() -> list[dict]:
    clusters = []
    for c in CLUSTERS_RAW:
        total = sum(c["series"])
        growth = [
            {"clusterId": c["clusterId"], "year": YEARS[i], "count": v}
            for i, v in enumerate(c["series"])
        ]
        clusters.append(
            {
                "clusterId": c["clusterId"],
                "clusterName": c["clusterName"],
                "totalPatents": total,
                "startYear": 1976,
                "endYear": 2024,
                "growthSeries": growth,
            }
        )
    clusters.sort(key=lambda x: -x["totalPatents"])
    return clusters


if __name__ == "__main__":
    import argparse
    import pathlib

    parser = argparse.ArgumentParser(
        description=(
            "Generate a synthetic Phase 1 seed summary or read an existing"
            " phase1_summary.json and write a seed copy."
        )
    )
    parser.add_argument(
        "--source",
        help="Path to an existing phase1_summary.json to read (optional).",
        default="data/outputs/phase1/phase1_summary.json",
    )
    parser.add_argument(
        "--out",
        help="Output path for the seed summary file.",
        default="data/outputs/phase1/phase1_summary_seed.json",
    )

    args = parser.parse_args()
    source_path = pathlib.Path(args.source)
    out_path = pathlib.Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if source_path.exists():
        # Read the real summary dynamically and write a seed copy
        with open(source_path, "r", encoding="utf-8") as f:
            real_summary = json.load(f)

        clusters = real_summary.get("clusters", [])
        summary = {
            "__note": (
                "SEED DATA (derived from existing summary)."
                " To regenerate, run tools/export_phase1_summary.py and rerun this script."
            ),
            "totalClusters": real_summary.get("totalClusters", len(clusters)),
            "totalPatents": real_summary.get("totalPatents", sum(c.get("totalPatents", 0) for c in clusters)),
            "yearRange": real_summary.get("yearRange", {"start": 1976, "end": 2024}),
            "clusters": clusters,
        }
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(summary, f, indent=2)

        print(f"Source summary found: {source_path}")
        print(f"Wrote seed copy to: {out_path}")
        print(f"Total clusters in seed: {len(clusters)}")
    else:
        # Fall back to synthetic seed generation (previous behaviour)
        clusters = build_clusters()
        summary = {
            "__note": "SEED DATA — regenerate with python tools/export_phase1_summary.py after placing Parquet files locally.",
            "totalClusters": len(clusters),
            "totalPatents": sum(c["totalPatents"] for c in clusters),
            "yearRange": {"start": 1976, "end": 2024},
            "clusters": clusters,
        }

        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(summary, f, indent=2)

        print(f"No source summary found at: {source_path}")
        print(f"Written synthetic seed to: {out_path}")
        print(f"Total clusters in seed: {len(clusters)}")
