"""
O07A — Canonical Phase 3 Analytical Reconstruction (Historical Methodology — Path A).

Reconstructs Phase 3 scoring (2021–2023 slice) on canonical Taxonomy C (v2 TF-IDF)
using the existing trained Phase 2 Path A models (v2-tfidf-pathA-20261213) without
retraining models or overwriting historical Taxonomy A artifacts.
"""

from __future__ import annotations

import hashlib
import json
import os
import platform
import sys
import time
import tracemalloc
from datetime import datetime, timezone
from pathlib import Path

import duckdb
import joblib
import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.metrics import roc_auc_score, roc_curve

REPO_ROOT = Path(__file__).resolve().parent.parent
DUCKDB_PATH = REPO_ROOT / "data" / "projectDuckDB.duckdb"
PHASE2_RUN_ID = "v2-tfidf-pathA-20261213"
PHASE2_DIR = REPO_ROOT / "data" / "outputs" / "phase2" / "runs" / PHASE2_RUN_ID
PHASE3_RUN_ID = "v2-tfidf-pathA-20261213"
OUT_DIR = REPO_ROOT / "data" / "outputs" / "phase3" / "runs" / PHASE3_RUN_ID

BASELINE_ANCHOR_YEAR = 1976
SIM_YEARS = [2021, 2022, 2023]
FEATURE_COLS = [
    "early_scale",
    "early_growth_slope",
    "early_acceleration",
    "early_volatility",
    "early_quality_z",
]


def sha256_file(path: Path) -> str:
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def make_band(series: pd.Series) -> pd.Series:
    ranked = series.rank(method="first")
    return pd.qcut(ranked, 3, labels=["Low", "Medium", "High"])


def score_slice(df_feat: pd.DataFrame, scaler, m_surv, m_imp, m_qual) -> pd.DataFrame:
    df = df_feat.copy()
    X_sim = df[FEATURE_COLS].copy()
    X_scaled = scaler.transform(X_sim)

    df["pred_survival_probability"] = m_surv.predict_proba(X_scaled)[:, 1]
    df["pred_impact_score"] = m_imp.predict(X_scaled)
    df["pred_quality_score"] = m_qual.predict(X_scaled)

    df["survival_rank"] = df["pred_survival_probability"].rank(ascending=False, method="dense")
    df["impact_rank"] = df["pred_impact_score"].rank(ascending=False, method="dense")
    df["quality_rank"] = df["pred_quality_score"].rank(ascending=False, method="dense")

    df["survival_pct_rank"] = df["pred_survival_probability"].rank(pct=True)
    df["impact_pct_rank"] = df["pred_impact_score"].rank(pct=True)
    df["quality_pct_rank"] = df["pred_quality_score"].rank(pct=True)

    df["growth_potential_score"] = (
        df["survival_pct_rank"] + df["impact_pct_rank"] + df["quality_pct_rank"]
    ) / 3.0
    df["growth_potential_rank"] = df["growth_potential_score"].rank(
        ascending=False, method="dense"
    )

    df["survival_band"] = make_band(df["pred_survival_probability"])
    df["impact_band"] = make_band(df["pred_impact_score"])
    df["quality_band"] = make_band(df["pred_quality_score"])
    df["summary_band"] = (
        df["survival_band"].astype(str)
        + " survival / "
        + df["impact_band"].astype(str)
        + " impact / "
        + df["quality_band"].astype(str)
        + " quality"
    )
    return df


def main() -> None:
    t0 = time.perf_counter()
    tracemalloc.start()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # ── 1. Verify Phase 2 compatibility ──
    with open(PHASE2_DIR / "phase2_manifest.json", "r", encoding="utf-8") as f:
        p2_manifest = json.load(f)
    with open(PHASE2_DIR / "phase2_model_metadata.json", "r", encoding="utf-8") as f:
        p2_meta = json.load(f)

    assert p2_manifest["taxonomyTrack"] == "tfidf"
    assert p2_meta["featureColumns"] == FEATURE_COLS
    phase1_run_id = p2_manifest["phase1RunId"]

    scaler = joblib.load(PHASE2_DIR / "feature_scaler.joblib")
    model_survival = joblib.load(PHASE2_DIR / "model_survival.joblib")
    model_impact = joblib.load(PHASE2_DIR / "model_impact.joblib")
    model_quality = joblib.load(PHASE2_DIR / "model_quality.joblib")

    # ── 2. Read compact canonical Taxonomy C inputs from DuckDB + Phase 2 citation metrics ──
    t_duck = time.perf_counter()
    con = duckdb.connect(str(DUCKDB_PATH), read_only=True)
    growth_df = con.execute(
        "SELECT clusterId AS cluster_label, year, count FROM phase1_growth_series ORDER BY clusterId, year"
    ).fetchdf()
    meta_df = con.execute(
        """
        SELECT
            a.clusterId AS cluster_label,
            MIN(a.clusterName) AS cluster_name,
            MIN(a.title) AS sample_title,
            t.top_terms
        FROM phase1_cluster_assignments a
        JOIN phase1_top_terms t ON t.clusterId = a.clusterId
        GROUP BY a.clusterId, t.top_terms
        ORDER BY a.clusterId
        """
    ).fetchdf()
    con.close()
    duck_elapsed = time.perf_counter() - t_duck

    assert len(meta_df) == 200, f"Expected 200 clusters, got {len(meta_df)}"
    meta_df["top_terms"] = meta_df["top_terms"].apply(
        lambda s: [x.strip() for x in str(s).split("|") if x.strip()]
    )

    birth_years = (
        growth_df[growth_df["count"] > 0]
        .groupby("cluster_label")["year"]
        .min()
        .reset_index(name="birth_year")
    )

    # Zero-filled 2021-2023 grid
    clusters = sorted(meta_df["cluster_label"].unique().tolist())
    years_grid = pd.MultiIndex.from_product(
        [clusters, SIM_YEARS], names=["cluster_label", "year"]
    ).to_frame(index=False)
    growth_slice = years_grid.merge(
        growth_df[["cluster_label", "year", "count"]],
        on=["cluster_label", "year"],
        how="left",
    ).fillna(0)

    # Citation quality over 2021-2023 from precomputed Phase 2 cluster-year metrics
    cy_df = pd.read_parquet(PHASE2_DIR / "phase2_cluster_year_citation_metrics.parquet")
    sim_cy = (
        cy_df[cy_df["year"].isin(SIM_YEARS)]
        .groupby("cluster_label")
        .agg(p=("patent_count", "sum"), z=("sum_citation_z", "sum"))
        .reset_index()
    )
    sim_cy["early_quality_z"] = np.where(sim_cy["p"] > 0, sim_cy["z"] / sim_cy["p"], 0.0)

    def build_sim_features(ddof_val: int) -> pd.DataFrame:
        def _metrics(grp: pd.DataFrame) -> pd.Series:
            counts = grp.sort_values("year")["count"].values.astype(float)
            return pd.Series(
                {
                    "early_scale": float(np.log1p(counts.sum())),
                    "early_growth_slope": float(np.polyfit([0, 1, 2], counts, 1)[0]),
                    "early_acceleration": float((counts[2] - counts[1]) - (counts[1] - counts[0])),
                    "early_volatility": float(np.std(counts, ddof=ddof_val)),
                }
            )

        feats = growth_slice.groupby("cluster_label").apply(_metrics, include_groups=False).reset_index()
        feats = feats.merge(sim_cy[["cluster_label", "early_quality_z"]], on="cluster_label", how="left")
        feats["early_quality_z"] = feats["early_quality_z"].fillna(0.0)
        return feats

    # Historical behaviour (ddof=0)
    sim_features_ddof0 = build_sim_features(ddof_val=0)
    df_scored_base = sim_features_ddof0.merge(meta_df, on="cluster_label", how="left").merge(
        birth_years, on="cluster_label", how="left"
    )
    df_scored_base.to_parquet(OUT_DIR / "phase3_sim_scoring_base.parquet", index=False)

    df_scored = score_slice(df_scored_base, scaler, model_survival, model_impact, model_quality)
    df_scored.to_parquet(OUT_DIR / "phase3_scored_clusters.parquet", index=False)

    # Counterfactual ddof=1 impact analysis (in-memory only — no methodology override)
    sim_features_ddof1 = build_sim_features(ddof_val=1)
    df_scored_ddof1 = score_slice(
        sim_features_ddof1.merge(meta_df, on="cluster_label", how="left"),
        scaler,
        model_survival,
        model_impact,
        model_quality,
    )
    cmp_df = df_scored[["cluster_label", "growth_potential_score", "growth_potential_rank"]].merge(
        df_scored_ddof1[["cluster_label", "growth_potential_score", "growth_potential_rank"]],
        on="cluster_label",
        suffixes=("_ddof0", "_ddof1"),
    )
    rank_diff = (cmp_df["growth_potential_rank_ddof0"] - cmp_df["growth_potential_rank_ddof1"]).abs()
    ddof_impact = {
        "clustersWithChangedRank": int((rank_diff > 0).sum()),
        "totalClusters": int(len(cmp_df)),
        "maxAbsRankDelta": int(rank_diff.max()),
        "spearmanRho": float(
            spearmanr(cmp_df["growth_potential_score_ddof0"], cmp_df["growth_potential_score_ddof1"]).statistic
        ),
    }

    # Leaderboard CSV
    leaderboard_cols = [
        "cluster_label", "cluster_name", "top_terms", "sample_title", "birth_year",
        "pred_survival_probability", "pred_impact_score", "pred_quality_score",
        "survival_rank", "impact_rank", "quality_rank",
        "growth_potential_score", "growth_potential_rank", "summary_band",
    ]
    leaderboard_df = df_scored[leaderboard_cols].sort_values("growth_potential_rank", ascending=True)
    leaderboard_df.to_csv(OUT_DIR / "phase3_leaderboard.csv", index=False)

    # Model coefficients CSV
    coef_df = pd.DataFrame(
        {
            "feature": FEATURE_COLS,
            "survival_coef": model_survival.coef_[0],
            "impact_coef": model_impact.coef_,
            "quality_coef": model_quality.coef_,
        }
    )
    coef_long = pd.melt(coef_df, id_vars=["feature"], var_name="model_name", value_name="coefficient")
    coef_long["model_name"] = coef_long["model_name"].map(
        {"survival_coef": "survival", "impact_coef": "impact", "quality_coef": "quality"}
    )
    coef_long.to_csv(OUT_DIR / "phase3_model_coefficients.csv", index=False)

    # In-sample 1976 baseline ROC curve (reconstructed from Phase 2 Path A 1976 anchor)
    all_grid = pd.MultiIndex.from_product(
        [clusters, list(range(1976, 1987))], names=["cluster_label", "year"]
    ).to_frame(index=False)
    g76 = all_grid.merge(growth_df, on=["cluster_label", "year"], how="left").fillna(0)
    g76["rel_year"] = g76["year"] - 1976
    obs76 = g76[g76["rel_year"].isin([0, 1, 2])]
    tgt76 = g76[g76["rel_year"].isin(range(3, 11))]
    y76 = (
        tgt76.groupby("cluster_label")["count"].mean() > obs76.groupby("cluster_label")["count"].mean()
    ).astype(int)
    # Build 1976 features using Phase 2 ddof=1 training convention
    s76 = obs76.groupby("cluster_label")["count"].sum().apply(np.log1p)
    sl76 = obs76.groupby("cluster_label").apply(
        lambda g: float(np.polyfit(g["rel_year"], g["count"], 1)[0]), include_groups=False
    )
    piv76 = obs76.pivot(index="cluster_label", columns="rel_year", values="count").fillna(0)
    ac76 = (piv76[2] - piv76[1]) - (piv76[1] - piv76[0])
    vo76 = obs76.groupby("cluster_label")["count"].std().fillna(0)
    q76_cy = cy_df[cy_df["year"].isin([1976, 1977, 1978])].groupby("cluster_label").agg(
        p=("patent_count", "sum"), z=("sum_citation_z", "sum")
    )
    q76 = pd.Series(
        np.where(q76_cy["p"] > 0, q76_cy["z"] / q76_cy["p"], 0.0), index=q76_cy.index
    ).reindex(clusters, fill_value=0.0)
    X76 = pd.DataFrame(
        {
            "early_scale": s76,
            "early_growth_slope": sl76,
            "early_acceleration": ac76,
            "early_volatility": vo76,
            "early_quality_z": q76,
        }
    ).loc[clusters]
    y_true_76 = y76.loc[clusters].values
    y_score_76 = model_survival.predict_proba(scaler.transform(X76[FEATURE_COLS]))[:, 1]
    in_sample_auc = float(roc_auc_score(y_true_76, y_score_76))
    fpr, tpr, thresholds = roc_curve(y_true_76, y_score_76)
    pd.DataFrame({"fpr": fpr, "tpr": tpr, "threshold": thresholds}).to_csv(
        OUT_DIR / "phase3_survival_roc_points.csv", index=False
    )

    # Search base Parquet
    search_base = df_scored[
        ["cluster_label", "cluster_name", "top_terms", "sample_title", "summary_band"]
    ].copy()
    search_base["summary_band"] = search_base["summary_band"].astype(str)
    search_base = search_base.fillna("")
    search_base["search_text"] = (
        search_base["cluster_name"].astype(str)
        + " "
        + search_base["top_terms"].apply(lambda t: " ".join(t) if isinstance(t, list) else str(t))
        + " "
        + search_base["sample_title"].astype(str)
        + " "
        + search_base["summary_band"].astype(str)
    )
    search_base["search_text_lower"] = search_base["search_text"].str.lower()
    search_base.to_parquet(OUT_DIR / "phase3_search_base.parquet", index=False)

    # Clean embedding_text preparation for O07A.3 Node @xenova/transformers script
    emb_input = df_scored[["cluster_label", "cluster_name", "top_terms"]].copy()
    emb_input["embedding_text"] = (
        emb_input["cluster_name"].astype(str)
        + ". "
        + emb_input["top_terms"].apply(lambda t: ", ".join(t) if isinstance(t, list) else str(t))
    )
    emb_input.to_json(OUT_DIR / "_embedding_inputs.json", orient="records")

    # Training & summary JSONs
    training_summary = {
        "taxonomyTrack": "tfidf",
        "phase1RunId": phase1_run_id,
        "phase2RunId": PHASE2_RUN_ID,
        "phase3RunId": PHASE3_RUN_ID,
        "methodologyPath": "pathA_reproduction",
        "training_rows": int(len(X76)),
        "feature_columns": FEATURE_COLS,
        "survival_auc_roc_training": in_sample_auc,
        "birth_year_note": "Rolling recent-cohort backtesting was not feasible; 195/200 clusters begin in 1976.",
        "scoring_note": "Phase 3 applies fixed Phase 2 Path A models to the 2021-2023 slice.",
    }
    with open(OUT_DIR / "phase3_training_summary.json", "w", encoding="utf-8") as f:
        json.dump(training_summary, f, indent=2)

    methods_card = f"""# Phase 3 Methods (Canonical Taxonomy C — Path A)

- **Phase 1 Run:** `{phase1_run_id}` (`tfidf`)
- **Phase 2 Run:** `{PHASE2_RUN_ID}` (`pathA_reproduction`)
- **Phase 3 Run:** `{PHASE3_RUN_ID}`
- **Scoring Slice:** `2021–2023` (historical `ddof=0` volatility preserved; `ddof=1` shifts `{ddof_impact['clustersWithChangedRank']}/200` ranks)
- **Known Limitations:** Lifetime citation leakage, `2021–2023` citation right-censoring (`32.21%` matched), covariate shift from 1976 to 2021–2023, and non-prospective validation (`in-sample 1976 Survival AUC-ROC = {in_sample_auc:.4f}`).
"""
    with open(OUT_DIR / "phase3_methods_card.md", "w", encoding="utf-8") as f:
        f.write(methods_card)

    current_mem, peak_mem = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    total_elapsed = time.perf_counter() - t0

    model_metadata = {
        "taxonomyTrack": "tfidf",
        "phase1RunId": phase1_run_id,
        "phase2RunId": PHASE2_RUN_ID,
        "phase3RunId": PHASE3_RUN_ID,
        "methodologyPath": "pathA_reproduction",
        "scoringWindow": SIM_YEARS,
        "featureColumns": FEATURE_COLS,
        "volatilityDdofHistorical": 0,
        "ddof0VsDdof1Impact": ddof_impact,
        "inSampleTrainingSurvivalAucRoc": round(in_sample_auc, 6),
        "limitations": [
            "Lifetime citation leakage inherited from Phase 2 Path A",
            "2021-2023 citation right-censoring (32.21% matched in patent_citation_counts.parquet)",
            "Covariate shift when applying 1976-anchor scaler to 2021-2023 patent volumes",
            "ddof=0 inference volatility vs ddof=1 training volatility",
            "Equal 1/3 GPS weighting despite non-prospective model validation",
        ],
    }
    with open(OUT_DIR / "phase3_model_metadata.json", "w", encoding="utf-8") as f:
        json.dump(model_metadata, f, indent=2)

    print(f"=== O07A Phase 3 Scoring Complete ({PHASE3_RUN_ID}) ===")
    print(f"Python: {sys.executable} ({platform.python_version()}) | OS: {platform.platform()} | CPU: {platform.processor()}")
    print(f"Elapsed: {total_elapsed:.2f}s (DuckDB={duck_elapsed:.2f}s) | Peak Python traced RAM: {peak_mem/(1024*1024):.2f} MB")
    print(f"In-sample 1976 Survival AUC-ROC: {in_sample_auc:.6f}")
    print(f"ddof=0 vs ddof=1 impact: {ddof_impact}")
    print("Top 5 Canonical Taxonomy C Phase 3 Leaderboard:")
    print(
        leaderboard_df[
            ["growth_potential_rank", "cluster_label", "cluster_name", "growth_potential_score", "pred_survival_probability"]
        ]
        .head(5)
        .to_string(index=False)
    )


if __name__ == "__main__":
    main()
