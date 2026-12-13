"""
O06B — Phase 2 Historical Methodology Reconstruction (Path A) on Canonical Taxonomy C (v2 TF-IDF).

Reproduces AM-07 and AM-08 verbatim on canonical Taxonomy C (data/projectDuckDB.duckdb +
data/outputs/phase2/patent_citation_counts.parquet) into a separate versioned output directory
without overwriting any historical Taxonomy A artifacts.
"""

from __future__ import annotations

import hashlib
import json
import os
import platform
import time
import tracemalloc
from datetime import datetime, timezone
from pathlib import Path

import duckdb
import joblib
import numpy as np
import pandas as pd
import sklearn
import statsmodels
import statsmodels.api as sm
from scipy.stats import linregress
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import r2_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.utils import resample
from statsmodels.stats.outliers_influence import variance_inflation_factor

REPO_ROOT = Path(__file__).resolve().parent.parent
DUCKDB_PATH = REPO_ROOT / "data" / "projectDuckDB.duckdb"
CITATIONS_PATH = REPO_ROOT / "data" / "outputs" / "phase2" / "patent_citation_counts.parquet"
PHASE1_MANIFEST_PATH = REPO_ROOT / "data" / "outputs" / "phase1" / "tfidf" / "phase1_tfidf_manifest.json"
PHASE1_SUMMARY_PATH = REPO_ROOT / "data" / "outputs" / "phase1" / "phase1_summary.json"

PHASE2_RUN_ID = "v2-tfidf-pathA-20261213"
OUT_DIR = REPO_ROOT / "data" / "outputs" / "phase2" / "runs" / PHASE2_RUN_ID

BASELINE_ANCHOR = 1976
OBS_WINDOW = [0, 1, 2]
TARGET_WINDOW = list(range(3, 11))
PREDICTORS = [
    "early_scale",
    "early_growth_slope",
    "early_acceleration",
    "early_volatility",
    "early_quality_z",
]
TARGETS = ["sustained_growth", "Y_total_impact", "Y_avg_quality"]
LOGISTIC_CONFIG = {
    "C": 1.0,
    "solver": "lbfgs",
    "max_iter": 1000,
    "random_state": 42,
}
RIDGE_CONFIG = {"alpha": 1.0, "random_state": 42}


def sha256_file(path: Path) -> str:
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def get_stat_value(model, pred: str) -> float:
    if hasattr(model, "zvalues"):
        return float(model.zvalues[pred])
    return float(model.tvalues[pred])


def classify_snr(snr: float) -> str:
    if not np.isfinite(snr):
        return "Weak / Era-Dependent"
    if abs(snr) >= 2.0:
        return "Universal Driver"
    if abs(snr) >= 1.0:
        return "Moderate"
    return "Weak / Era-Dependent"


def main() -> None:
    t0 = time.perf_counter()
    tracemalloc.start()

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    with open(PHASE1_MANIFEST_PATH, "r", encoding="utf-8") as f:
        p1_manifest = json.load(f)
    phase1_run_id = f"v2-{p1_manifest['track']}-{p1_manifest['timestamp']}"

    # ── 1. Stream patent-level citations into (clusterId, year) metrics via READ_ONLY DuckDB ──
    t_duck = time.perf_counter()
    con = duckdb.connect(str(DUCKDB_PATH), read_only=True)
    cit_sql_path = str(CITATIONS_PATH).replace("\\", "/")

    cy_df = con.execute(
        f"""
        WITH pat AS (
            SELECT
                p.patent_id,
                p.year,
                p.clusterId,
                COALESCE(c.citation_count, 0)::DOUBLE AS cit_cnt
            FROM phase1_cluster_assignments p
            LEFT JOIN read_parquet('{cit_sql_path}') c
                ON p.patent_id = c.patent_id
        ),
        yr_stats AS (
            SELECT
                year,
                AVG(cit_cnt) AS mu,
                STDDEV_SAMP(cit_cnt) AS sigma
            FROM pat
            GROUP BY year
        ),
        ranked AS (
            SELECT
                pat.clusterId AS cluster_label,
                pat.year,
                pat.cit_cnt,
                CASE
                    WHEN ys.sigma IS NULL OR ys.sigma = 0 THEN 0.0
                    ELSE (pat.cit_cnt - ys.mu) / ys.sigma
                END AS citation_z,
                ROW_NUMBER() OVER (PARTITION BY pat.year ORDER BY pat.cit_cnt ASC) AS rn,
                COUNT(*) OVER (PARTITION BY pat.year) AS n_year
            FROM pat
            JOIN yr_stats ys ON pat.year = ys.year
        ),
        pct AS (
            SELECT
                cluster_label,
                year,
                cit_cnt,
                citation_z,
                AVG(rn) OVER (PARTITION BY year, cit_cnt) / n_year AS citation_percentile
            FROM ranked
        )
        SELECT
            cluster_label,
            year,
            COUNT(*)::BIGINT AS patent_count,
            SUM(cit_cnt)::DOUBLE AS sum_citations,
            SUM(citation_z)::DOUBLE AS sum_citation_z,
            SUM(citation_percentile)::DOUBLE AS sum_citation_pct
        FROM pct
        GROUP BY cluster_label, year
        ORDER BY cluster_label, year
        """
    ).fetchdf()

    raw_growth_df = con.execute(
        "SELECT clusterId AS cluster_label, year, count FROM phase1_growth_series ORDER BY clusterId, year"
    ).fetchdf()
    con.close()
    duck_elapsed = time.perf_counter() - t_duck

    # Persist reusable cluster-year citation metrics (O06A.7 compatibility)
    cy_df.to_parquet(OUT_DIR / "phase2_cluster_year_citation_metrics.parquet", index=False)

    # Zero-fill growth_df across all (cluster_label, 1976..2025) to preserve DR-04
    all_clusters = sorted(raw_growth_df["cluster_label"].unique().tolist())
    all_years = list(range(1976, 2026))
    full_grid = pd.MultiIndex.from_product(
        [all_clusters, all_years], names=["cluster_label", "year"]
    ).to_frame(index=False)
    growth_df = full_grid.merge(raw_growth_df, on=["cluster_label", "year"], how="left")
    growth_df["count"] = growth_df["count"].fillna(0).astype(int)

    # ── 2. Cohort-birth features (AM-07 Cell 3/7/8/9/10) ──
    active_years = growth_df[growth_df["count"] > 0]
    birth_years = active_years.groupby("cluster_label")["year"].min().reset_index(name="birth_year")
    cohort_growth = growth_df.merge(birth_years, on="cluster_label", how="inner")
    cohort_growth["relative_year"] = cohort_growth["year"] - cohort_growth["birth_year"]
    max_rel = cohort_growth.groupby("cluster_label")["relative_year"].max()
    eligible_cohort = max_rel[max_rel >= 10].index
    cohort_growth = cohort_growth[cohort_growth["cluster_label"].isin(eligible_cohort)].copy()

    cohort_cy = cy_df.merge(birth_years, on="cluster_label", how="inner")
    cohort_cy["relative_year"] = cohort_cy["year"] - cohort_cy["birth_year"]
    cohort_cy = cohort_cy[cohort_cy["cluster_label"].isin(eligible_cohort)].copy()

    obs_df = cohort_growth[cohort_growth["relative_year"].isin(OBS_WINDOW)].copy()
    scale_df = obs_df.groupby("cluster_label")["count"].sum().apply(np.log1p).reset_index(name="early_scale")

    def get_slope(g: pd.DataFrame) -> float:
        if len(g) > 1:
            return float(linregress(g["relative_year"], g["count"]).slope)
        return 0.0

    slope_df = obs_df.groupby("cluster_label").apply(get_slope, include_groups=False).reset_index(name="early_growth_slope")
    obs_pivot = obs_df.pivot(index="cluster_label", columns="relative_year", values="count").fillna(0)
    for yr in OBS_WINDOW:
        if yr not in obs_pivot.columns:
            obs_pivot[yr] = 0
    obs_pivot["early_acceleration"] = (obs_pivot[2] - obs_pivot[1]) - (obs_pivot[1] - obs_pivot[0])
    accel_df = obs_pivot[["early_acceleration"]].reset_index()
    vol_df = obs_df.groupby("cluster_label")["count"].std().fillna(0).reset_index(name="early_volatility")

    early_cy = cohort_cy[cohort_cy["relative_year"].isin(OBS_WINDOW)].groupby("cluster_label").agg(
        p=("patent_count", "sum"), z=("sum_citation_z", "sum")
    ).reset_index()
    early_cy["early_quality_z"] = np.where(early_cy["p"] > 0, early_cy["z"] / early_cy["p"], 0.0)
    quality_df = early_cy[["cluster_label", "early_quality_z"]]

    early_means = obs_df.groupby("cluster_label")["count"].mean().reset_index(name="early_mean")
    tgt_stats = (
        cohort_growth[cohort_growth["relative_year"].isin(TARGET_WINDOW)]
        .groupby("cluster_label")["count"]
        .mean()
        .reset_index(name="late_mean")
    )
    surv_df = early_means.merge(tgt_stats, on="cluster_label", how="outer").fillna(0)
    surv_df["sustained_growth"] = (surv_df["late_mean"] > surv_df["early_mean"]).astype(int)

    fut_cy = cohort_cy[cohort_cy["relative_year"].isin(TARGET_WINDOW)].groupby("cluster_label").agg(
        p=("patent_count", "sum"), c=("sum_citations", "sum"), q=("sum_citation_pct", "sum")
    ).reset_index()
    fut_cy["Y_total_impact"] = np.log1p(fut_cy["c"])
    fut_cy["Y_avg_quality"] = np.where(fut_cy["p"] > 0, fut_cy["q"] / fut_cy["p"], 0.5)

    features_df = (
        scale_df.merge(slope_df, on="cluster_label")
        .merge(accel_df, on="cluster_label")
        .merge(vol_df, on="cluster_label")
        .merge(quality_df, on="cluster_label", how="left")
        .merge(surv_df[["cluster_label", "sustained_growth"]], on="cluster_label")
        .merge(fut_cy[["cluster_label", "Y_total_impact", "Y_avg_quality"]], on="cluster_label", how="left")
    )
    features_df["early_quality_z"] = features_df["early_quality_z"].fillna(0.0)
    features_df["Y_total_impact"] = features_df["Y_total_impact"].fillna(0.0)
    features_df["Y_avg_quality"] = features_df["Y_avg_quality"].fillna(0.5)
    features_df.to_parquet(OUT_DIR / "phase2_features.parquet", index=False)

    # ── 3. Calendar-anchor helper (AM-07 Cell 5) ──
    def compute_calendar_metrics(anchor_year: int) -> pd.DataFrame:
        df_slice = growth_df[
            (growth_df["year"] >= anchor_year) & (growth_df["year"] <= anchor_year + 10)
        ].copy()
        if df_slice.empty:
            return pd.DataFrame()
        df_slice["relative_year"] = df_slice["year"] - anchor_year
        obs = df_slice[df_slice["relative_year"].isin([0, 1, 2])]
        target_df = df_slice[df_slice["relative_year"].isin(range(3, 11))]
        eligible = sorted(set(obs["cluster_label"].unique()).intersection(set(target_df["cluster_label"].unique())))
        if len(eligible) < 15:
            return pd.DataFrame()
        obs = obs[obs["cluster_label"].isin(eligible)]
        target_df = target_df[target_df["cluster_label"].isin(eligible)]

        s_df = obs.groupby("cluster_label")["count"].sum().apply(np.log1p).reset_index(name="early_scale")
        sl_df = obs.groupby("cluster_label").apply(get_slope, include_groups=False).reset_index(name="early_growth_slope")
        piv = obs.pivot(index="cluster_label", columns="relative_year", values="count").fillna(0)
        for yr in [0, 1, 2]:
            if yr not in piv.columns:
                piv[yr] = 0
        ac_df = piv.assign(early_acceleration=(piv[2] - piv[1]) - (piv[1] - piv[0])).reset_index()[
            ["cluster_label", "early_acceleration"]
        ]
        v_df = obs.groupby("cluster_label")["count"].std().fillna(0).reset_index(name="early_volatility")

        eq = cy_df[
            (cy_df["cluster_label"].isin(eligible))
            & (cy_df["year"] >= anchor_year)
            & (cy_df["year"] <= anchor_year + 2)
        ].groupby("cluster_label").agg(p=("patent_count", "sum"), z=("sum_citation_z", "sum")).reset_index()
        eq["early_quality_z"] = np.where(eq["p"] > 0, eq["z"] / eq["p"], 0.0)

        feats = (
            s_df.merge(sl_df, on="cluster_label")
            .merge(ac_df, on="cluster_label")
            .merge(v_df, on="cluster_label")
            .merge(eq[["cluster_label", "early_quality_z"]], on="cluster_label", how="left")
            .fillna(0)
        )

        late_m = target_df.groupby("cluster_label")["count"].mean().reset_index(name="late_mean")
        early_m = obs.groupby("cluster_label")["count"].mean().reset_index(name="early_mean")
        sv = early_m.merge(late_m, on="cluster_label")
        sv["sustained_growth"] = (sv["late_mean"] > sv["early_mean"]).astype(int)

        imp_cy = cy_df[
            (cy_df["cluster_label"].isin(eligible))
            & (cy_df["year"] >= anchor_year + 3)
            & (cy_df["year"] <= anchor_year + 10)
        ].groupby("cluster_label").agg(p=("patent_count", "sum"), c=("sum_citations", "sum"), q=("sum_citation_pct", "sum")).reset_index()
        imp_cy["Y_total_impact"] = np.log1p(imp_cy["c"])
        imp_cy["Y_avg_quality"] = np.where(imp_cy["p"] > 0, imp_cy["q"] / imp_cy["p"], 0.5)

        out = (
            feats.merge(sv[["cluster_label", "sustained_growth"]], on="cluster_label")
            .merge(imp_cy[["cluster_label", "Y_total_impact", "Y_avg_quality"]], on="cluster_label", how="left")
        )
        out["Y_total_impact"] = out["Y_total_impact"].fillna(0.0)
        out["Y_avg_quality"] = out["Y_avg_quality"].fillna(0.5)
        return out

    # ── 4. Layer 1 Baseline Inference (1976 anchor, Cell 12) ──
    baseline_df = compute_calendar_metrics(BASELINE_ANCHOR).dropna(subset=PREDICTORS + TARGETS).copy()
    X_const = sm.add_constant(baseline_df[PREDICTORS], has_constant="add")
    model_surv_l1 = sm.Logit(baseline_df["sustained_growth"], X_const).fit(disp=0)
    model_imp_l1 = sm.OLS(baseline_df["Y_total_impact"], X_const).fit()
    model_qual_l1 = sm.OLS(baseline_df["Y_avg_quality"], X_const).fit()

    hypotheses = [
        {"id": "H1", "name": "Momentum", "pred": "early_growth_slope", "target_col": "sustained_growth", "model": model_surv_l1, "method": "Logit"},
        {"id": "H2", "name": "Scale", "pred": "early_scale", "target_col": "Y_total_impact", "model": model_imp_l1, "method": "OLS"},
        {"id": "H3", "name": "Quality", "pred": "early_quality_z", "target_col": "Y_avg_quality", "model": model_qual_l1, "method": "OLS"},
    ]
    focal_rows = []
    for h in hypotheses:
        m = h["model"]
        pred = h["pred"]
        ci95 = m.conf_int(alpha=0.05).loc[pred]
        ci99 = m.conf_int(alpha=0.01).loc[pred]
        pval = float(m.pvalues[pred])
        focal_rows.append({
            "test_id": h["id"],
            "test_name": h["name"],
            "predictor": pred,
            "target": h["target_col"],
            "baseline_method": h["method"],
            "coefficient_raw": round(float(m.params[pred]), 6),
            "std_error": round(float(m.bse[pred]), 6),
            "statistic": round(get_stat_value(m, pred), 6),
            "p_value_two_sided": round(pval, 6),
            "significant_95_two_sided": bool(pval < 0.05),
            "significant_99_two_sided": bool(pval < 0.01),
            "ci95_lower": round(float(ci95[0]), 6),
            "ci95_upper": round(float(ci95[1]), 6),
            "ci99_lower": round(float(ci99[0]), 6),
            "ci99_upper": round(float(ci99[1]), 6),
        })
    focal_df = pd.DataFrame(focal_rows)
    focal_df.to_csv(OUT_DIR / "phase2_focal_inference.csv", index=False)

    raw_coefs_df = pd.DataFrame({
        "Survival_Logit_Coef_Raw": model_surv_l1.params[1:],
        "Survival_Logit_PValue": model_surv_l1.pvalues[1:],
        "Impact_OLS_Beta_Std": model_imp_l1.params[1:],
        "Impact_OLS_PValue": model_imp_l1.pvalues[1:],
        "Quality_OLS_Beta_Std": model_qual_l1.params[1:],
        "Quality_OLS_PValue": model_qual_l1.pvalues[1:],
    }).reset_index().rename(columns={"index": "Feature"})
    raw_coefs_df.to_csv(OUT_DIR / "phase2_coefficients_raw.csv", index=False)

    # ── 5. Layer 2 Standardized Models + 80/20 Split + Trained Models (Cell 14 & Phase 3 Cell 8) ──
    X_base = baseline_df[PREDICTORS].copy()
    y_base = baseline_df[TARGETS].copy()

    scaler = StandardScaler()
    X_base_scaled = scaler.fit_transform(X_base)
    model_surv_std = LogisticRegression(**LOGISTIC_CONFIG).fit(X_base_scaled, y_base["sustained_growth"])
    model_imp_std = Ridge(**RIDGE_CONFIG).fit(X_base_scaled, y_base["Y_total_impact"])
    model_qual_std = Ridge(**RIDGE_CONFIG).fit(X_base_scaled, y_base["Y_avg_quality"])

    joblib.dump(scaler, OUT_DIR / "feature_scaler.joblib")
    joblib.dump(model_surv_std, OUT_DIR / "model_survival.joblib")
    joblib.dump(model_imp_std, OUT_DIR / "model_impact.joblib")
    joblib.dump(model_qual_std, OUT_DIR / "model_quality.joblib")

    synthesis_std = pd.DataFrame({
        "Feature": PREDICTORS,
        "Survival_Logit_Beta_Std": model_surv_std.coef_[0],
        "Impact_OLS_Beta_Std": model_imp_std.coef_,
        "Quality_OLS_Beta_Std": model_qual_std.coef_,
    })
    synthesis_std.to_csv(OUT_DIR / "phase2_coefficients_standardized.csv", index=False)
    synthesis_std.to_csv(OUT_DIR / "phase2_coefficients.csv", index=False)

    X_train, X_test, y_train, y_test = train_test_split(
        X_base, y_base, test_size=0.2, random_state=42, stratify=y_base["sustained_growth"]
    )
    scaler_perf = StandardScaler()
    X_tr_s = scaler_perf.fit_transform(X_train)
    X_te_s = scaler_perf.transform(X_test)
    m_surv_p = LogisticRegression(**LOGISTIC_CONFIG).fit(X_tr_s, y_train["sustained_growth"])
    m_imp_p = Ridge(**RIDGE_CONFIG).fit(X_tr_s, y_train["Y_total_impact"])
    m_qual_p = Ridge(**RIDGE_CONFIG).fit(X_tr_s, y_train["Y_avg_quality"])

    perf_df = pd.DataFrame([
        {"target": "Survival", "model": "L2_Logistic_Beta", "metric": "ROC-AUC", "value": roc_auc_score(y_test["sustained_growth"], m_surv_p.predict_proba(X_te_s)[:, 1])},
        {"target": "Impact", "model": "Ridge_Beta", "metric": "R2", "value": r2_score(y_test["Y_total_impact"], m_imp_p.predict(X_te_s))},
        {"target": "Quality", "model": "Ridge_Beta", "metric": "R2", "value": r2_score(y_test["Y_avg_quality"], m_qual_p.predict(X_te_s))},
    ])
    perf_df.to_csv(OUT_DIR / "phase2_performance.csv", index=False)

    # Diagnostics: Correlation & VIF (Cell 26)
    X_base.corr().to_csv(OUT_DIR / "predictor_correlation.csv")
    vif_df = pd.DataFrame({
        "Predictor": PREDICTORS,
        "VIF": [float(variance_inflation_factor(X_base.values, i)) for i in range(len(PREDICTORS))],
    })
    vif_df.to_csv(OUT_DIR / "predictor_vif.csv", index=False)

    # ── 6. Rolling Anchor Study (1976–2015, Cell 17) ──
    all_anchor_inf, all_anchor_res = [], []
    anchor_failures = []
    min_anchor, max_anchor = int(growth_df["year"].min()), int(growth_df["year"].max()) - 10

    for anchor in range(min_anchor, max_anchor + 1):
        df_a = compute_calendar_metrics(anchor)
        if len(df_a) < 15:
            continue
        Xc = sm.add_constant(df_a[PREDICTORS], has_constant="add")
        for h in hypotheses:
            try:
                if h["method"] == "Logit":
                    mod = sm.Logit(df_a[h["target_col"]], Xc).fit(disp=0)
                else:
                    mod = sm.OLS(df_a[h["target_col"]], Xc).fit()
                pval = float(mod.pvalues[h["pred"]])
                all_anchor_inf.append({
                    "anchor_year": anchor, "test_id": h["id"], "test_name": h["name"],
                    "predictor": h["pred"], "target": h["target_col"], "baseline_method": h["method"],
                    "coefficient_raw": round(float(mod.params[h["pred"]]), 6),
                    "std_error": round(float(mod.bse[h["pred"]]), 6),
                    "statistic": round(get_stat_value(mod, h["pred"]), 6),
                    "p_value_two_sided": round(pval, 6),
                    "significant_95_two_sided": bool(pval < 0.05),
                    "significant_99_two_sided": bool(pval < 0.01),
                    "ci95_lower": round(float(mod.conf_int(0.05).loc[h["pred"], 0]), 6),
                    "ci95_upper": round(float(mod.conf_int(0.05).loc[h["pred"], 1]), 6),
                    "ci99_lower": round(float(mod.conf_int(0.01).loc[h["pred"], 0]), 6),
                    "ci99_upper": round(float(mod.conf_int(0.01).loc[h["pred"], 1]), 6),
                })
            except Exception as exc:
                anchor_failures.append({"anchor_year": anchor, "test_id": h["id"], "error": str(exc)})

        try:
            sc = StandardScaler()
            Xs = sc.fit_transform(df_a[PREDICTORS])
            lr = LogisticRegression(**LOGISTIC_CONFIG).fit(Xs, df_a["sustained_growth"])
            ri = Ridge(**RIDGE_CONFIG).fit(Xs, df_a["Y_total_impact"])
            rq = Ridge(**RIDGE_CONFIG).fit(Xs, df_a["Y_avg_quality"])
            for i, f in enumerate(PREDICTORS):
                all_anchor_res.append({
                    "anchor_year": anchor, "predictor": f,
                    "survival_coef": float(lr.coef_[0][i]),
                    "impact_coef": float(ri.coef_[i]),
                    "quality_coef": float(rq.coef_[i]),
                })
        except Exception as exc:
            anchor_failures.append({"anchor_year": anchor, "test_id": "L2", "error": str(exc)})

    anchor_inf_df = pd.DataFrame(all_anchor_inf)
    anchor_res_df = pd.DataFrame(all_anchor_res)
    anchor_inf_df.to_csv(OUT_DIR / "phase2_anchor_inference.csv", index=False)
    anchor_res_df.to_csv(OUT_DIR / "phase2_anchor_results.csv", index=False)

    anchor_summary = anchor_res_df.groupby("predictor").agg(
        {"survival_coef": ["mean", "std"], "impact_coef": ["mean", "std"], "quality_coef": ["mean", "std"]}
    ).reset_index()
    anchor_summary.to_csv(OUT_DIR / "phase2_anchor_summary.csv", index=False)

    # ── 7. Separate Implementation Fix (CR-016): Populated SNR Exports ──
    signal_rows = []
    focal_map = {
        ("early_growth_slope", "survival"): "H1 Momentum",
        ("early_scale", "impact"): "H2 Scale",
        ("early_quality_z", "quality"): "H3 Quality",
    }
    for t_col, t_name in [("survival_coef", "survival"), ("impact_coef", "impact"), ("quality_coef", "quality")]:
        for pred in PREDICTORS:
            sub = anchor_res_df[anchor_res_df["predictor"] == pred][t_col]
            mu = float(sub.mean())
            sd = float(sub.std(ddof=1))
            snr = mu / sd if sd > 0 else 0.0
            std_coef = float(
                synthesis_std.loc[synthesis_std["Feature"] == pred, {
                    "survival": "Survival_Logit_Beta_Std",
                    "impact": "Impact_OLS_Beta_Std",
                    "quality": "Quality_OLS_Beta_Std",
                }[t_name]].iloc[0]
            )
            signal_rows.append({
                "hypothesis": focal_map.get((pred, t_name), "Exploratory"),
                "predictor": pred,
                "target": t_name,
                "coefficient": round(std_coef, 4),
                "snr": round(snr, 4),
                "classification": classify_snr(snr),
            })
    signal_df = pd.DataFrame(signal_rows)
    signal_df.to_csv(OUT_DIR / "phase2_signal_summary.csv", index=False)
    hyp_summary_df = signal_df[signal_df["hypothesis"] != "Exploratory"].copy()
    hyp_summary_df.to_csv(OUT_DIR / "phase2_hypothesis_summary.csv", index=False)

    # ── 8. Summary JSON, Manifest & Model Metadata ──
    in_sample_auc = float(roc_auc_score(y_base["sustained_growth"], model_surv_std.predict_proba(X_base_scaled)[:, 1]))
    sustained_cnt = int(features_df["sustained_growth"].sum())
    not_sustained_cnt = int(len(features_df) - sustained_cnt)

    summary_json = {
        "taxonomyTrack": "tfidf",
        "phase1RunId": phase1_run_id,
        "phase2RunId": PHASE2_RUN_ID,
        "methodologyPath": "pathA_reproduction",
        "windowYears": 3,
        "baselineAnchor": BASELINE_ANCHOR,
        "baselineRows": int(len(baseline_df)),
        "totalClusters": int(len(features_df)),
        "sustainedCount": sustained_cnt,
        "notSustainedCount": not_sustained_cnt,
        "focalInference": focal_rows,
        "performance": perf_df.to_dict(orient="records"),
        "inSampleTrainingSurvivalAucRoc": round(in_sample_auc, 6),
        "signalSummary": signal_rows,
        "vif": vif_df.to_dict(orient="records"),
    }
    with open(OUT_DIR / "phase2_summary.json", "w", encoding="utf-8") as f:
        json.dump(summary_json, f, indent=2)

    current_mem, peak_mem = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    total_elapsed = time.perf_counter() - t0

    model_metadata = {
        "taxonomyTrack": "tfidf",
        "phase1RunId": phase1_run_id,
        "phase2RunId": PHASE2_RUN_ID,
        "methodologyPath": "pathA_reproduction",
        "featureColumns": PREDICTORS,
        "targets": TARGETS,
        "windowConfig": {"obsWindow": OBS_WINDOW, "targetWindow": TARGET_WINDOW, "baselineAnchor": BASELINE_ANCHOR, "ddof": 1},
        "hyperparameters": {"logistic": LOGISTIC_CONFIG, "ridge": RIDGE_CONFIG, "trainTestSplit": {"testSize": 0.2, "randomState": 42}},
        "metrics": {
            "inSampleSurvivalAucRoc": round(in_sample_auc, 6),
            "split80_20": perf_df.to_dict(orient="records"),
        },
        "validationNote": "Historical Path A reproduction only; inherits lifetime citation leakage, raw-count volume growth, and negative Quality R2. Not a validated prospective predictive model.",
    }
    with open(OUT_DIR / "phase2_model_metadata.json", "w", encoding="utf-8") as f:
        json.dump(model_metadata, f, indent=2)

    manifest = {
        "phase2RunId": PHASE2_RUN_ID,
        "taxonomyTrack": "tfidf",
        "phase1RunId": phase1_run_id,
        "methodologyPath": "pathA_reproduction",
        "generatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "environment": {
            "python": platform.python_version(),
            "platform": platform.platform(),
            "duckdb": duckdb.__version__,
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "scikit_learn": sklearn.__version__,
            "statsmodels": statsmodels.__version__,
        },
        "inputs": {
            "projectDuckDB": {"path": "data/projectDuckDB.duckdb", "sha256": sha256_file(DUCKDB_PATH)},
            "patentCitationCounts": {"path": "data/outputs/phase2/patent_citation_counts.parquet", "sha256": sha256_file(CITATIONS_PATH)},
            "phase1Summary": {"path": "data/outputs/phase1/phase1_summary.json", "sha256": sha256_file(PHASE1_SUMMARY_PATH)},
        },
        "timingSeconds": {"duckdbAggregation": round(duck_elapsed, 3), "total": round(total_elapsed, 3)},
        "peakTracedPythonMemoryMB": round(peak_mem / (1024 * 1024), 2),
        "anchorFailures": anchor_failures,
    }
    with open(OUT_DIR / "phase2_manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"=== O06B Path A Reconstruction Complete ({PHASE2_RUN_ID}) ===")
    print(f"Elapsed: total={total_elapsed:.2f}s (DuckDB={duck_elapsed:.2f}s), Peak Python traced RAM={peak_mem/(1024*1024):.2f} MB")
    print(f"Cohort features: {len(features_df)} clusters | sustained={sustained_cnt}, tapered={not_sustained_cnt}")
    print(f"1976 baseline rows: {len(baseline_df)} | in-sample survival AUC={in_sample_auc:.4f}")
    print("80/20 Performance:\n", perf_df.to_string(index=False))
    print("Focal Inference:\n", focal_df[["test_id", "test_name", "coefficient_raw", "std_error", "statistic", "p_value_two_sided"]].to_string(index=False))
    print("Anchor failures:", len(anchor_failures), anchor_failures[:3])


if __name__ == "__main__":
    main()
