# Experiment Register & Subsequent Experiment Plans (`O02.3` / `O02.4`)

| Field | Value |
|---|---|
| **Document ID** | `DOC-EXP-REG` |
| **Version** | `V1.0` |
| **Date** | 2026-12-13 |
| **Governance Rule** | Per Decision `D4`, experiments are executed **progressively**. Only `E1` was approved and executed in `O02`. Experiments **`E2`–`E8` are PLANNED ONLY** and MUST NOT be executed without explicit user approval. |

---

## 1. Master Experiment Register

| Exp ID | Title | Analytical Topics Covered | Status | Compute Target | Linked Requirements & CRs | Report / Spec |
|---|---|---|---|---|---|---|
| **`E1`** | MPNet vs. TF-IDF Taxonomy Comparison | Cluster distribution, coherence, CPC purity, separation, interpretability, coverage, stability, temporal suitability, reproducibility, compute | **Completed — Awaiting `D1` Review** | Local CPU (completed) | `DR-03`, `AR-01`, `CR-001` | [E1-taxonomy-comparison-report.md](E1-taxonomy-comparison-report.md) |
| **`E2`** | Look-Ahead Clustering, Emergence & Left-Truncation Sensitivity | Look-ahead clustering; technology emergence & left truncation | **Planned — Awaiting Approval** | Colab MCP (GPU/High-RAM) | `BR-04`, `AR-01`, `CR-013` | §2.1 below |
| **`E3`** | Windowed Forward Citations & Leakage Quantification | Lifetime citation leakage; fixed-window citation metrics | **Planned — Awaiting Approval** | Colab MCP (High-RAM CPU) or Local DuckDB | `BR-04`, `AR-02`, `CR-012` | §2.2 below |
| **`E4`** | Corpus-Share Volume Normalisation & Sustained-Growth Target | Historical patent volume normalisation; `1994` separation fix | **Planned — Awaiting Approval** | Local CPU | `AR-03`, `AM-07`, `CR-014` | §2.3 below |
| **`E5`** | Covariate Shift, Scale-Invariant Derivatives, `ddof` & Calibration | Covariate shift; `ddof` consistency; probability calibration | **Planned — Awaiting Approval** | Local CPU | `AR-05`, `AM-09`, `CR-012`, `CR-014` | §2.4 below |
| **`E6`** | Observation Window Sensitivity (`3` vs `5` Years) & Horizon Proxy | Observation window sensitivity; non-overlapping 8-yr vs 15-yr proxy | **Planned — Awaiting Approval** | Local CPU | `AR-02`, `AR-04`, `CR-006`, `CR-017` | §2.5 below |
| **`E7`** | Right Censoring (`2021–2025`) & Incomplete `2025` Handling | Citation right censoring; partial-year `2025` truncation | **Planned — Awaiting Approval** | Local CPU | `DR-01`, `AR-05`, `CR-015` | §2.6 below |
| **`E8`** | Out-of-Time Validation, GPS Weighting, Tree Benchmark & Clean Embeddings | Predictive model validation; GPS weighting; shallow Decision Tree; semantic search embedding cleanup | **Planned — Awaiting Approval** | Local CPU | `BR-02`, `FR-05`, `FR-07`, `CR-012`, `CR-016`, `CR-017` | §2.7 below |

---

## 2. Detailed Subsequent Experiment Plans (`E2`–`E8` — Not Executed)

### 2.1 Experiment `E2` — Look-Ahead Clustering, Technology Emergence & Left-Truncation Sensitivity
- **Research Question:** How much do full-horizon (`1976–2025`) clustering look-ahead bias and `1976` left-truncation alter cluster emergence profiles and downstream Phase 2 driver estimates compared to historical-cutoff clustering?
- **Existing Implementation:** `Phase 1 TD-IDF.ipynb` Cells 13 & 21 and Colab `v2` (`mpnet`/`tfidf`) fit vectoriser, SVD/PCA, and `MiniBatchKMeans` simultaneously across `1976–2025`, resulting in `195–200/200` clusters having `birth_year = 1976` (`AM-05`).
- **Proposed Correction:** Fit clustering strictly on a historical training cutoff (e.g., `1976–2000` or `1976–2005`) and project subsequent patents (`2001–2025`) onto fixed centroids/models; additionally evaluate a post-1985 emerging-subcluster cohort (or fine-grained CPC subgroup / residual-distance emergence detector) to test genuinely emerging domains without left truncation.
- **Required Data:** Canonical Phase 1 preprocessed patent text + CPC + publication years (from raw USPTO archives on Colab Drive / `app_lookups/phase1_patent_lookup.parquet` `3.11 GB`).
- **Experimental Design:** Compare (a) static `1976–2025` baseline vs (b) `1976–2000` fit + `2001–2025` out-of-time assignment on: cluster assignment ARI in `1976–2000`, post-2000 CPC purity drift, birth-year / emergence distribution, and downstream Phase 2 driver sign/significance consistency.
- **Acceptance Criteria:** Quantified ARI and Phase 2 coefficient sensitivity table; documented determination of whether static clustering introduces material bias or remains valid with explicit "mature technology domain" scope framing.
- **Computational Requirements:** **Colab MCP** (GPU T4/L4 for MPNet re-embedding or High-RAM CPU for TF-IDF/SVD over ~3M pre-2000 patents + projection; ~30–60 min).
- **Expected Limitations:** Historical-cutoff models cannot discover brand-new post-2000 terminology (e.g., `CRISPR`, `transformer`) unless paired with an out-of-distribution novelty detector.
- **Impacted Requirements & CRs:** `BR-04`, `AR-01`, `AM-05`, `CR-013`.

### 2.2 Experiment `E3` — Lifetime Citation Leakage & Fixed-Window Citation Metrics
- **Research Question:** What is the true association between early citation quality (`early_quality_z`) and later outcomes (`sustained_growth`, `Y_total_impact`, `Y_avg_quality`) once lifetime citation leakage (`1979–2025`) is replaced by strictly fixed-window forward citations?
- **Existing Implementation:** `Phase 2.ipynb` Cell 8 (`patent_citation_counts.parquet`) counts all citations received by each patent through `2025` regardless of citing-patent date (`AM-07`).
- **Proposed Correction:** Join `g_us_patent_citation.tsv` (`citation_patent_id`, `patent_id` [citing]) with `g_patent.tsv` (`patent_date` of both cited and citing patents) to compute strictly causal fixed-window forward citation counts $x_{i}^{(W)} = |\{j \text{ cites } i : y_i \le y_j \le y_i + W\}|$ for $W \in \{2, 3, 5\}$ years; also compare within-year z-score of raw counts vs `log1p` counts vs within-year percentile rank.
- **Required Data:** Raw `g_us_patent_citation.tsv.zip` (77M edges) + `g_patent.tsv.zip` (`patent_id`, `patent_date`) + canonical Phase 1 `cluster_assignments.parquet`.
- **Experimental Design:** Compute `early_quality_z` under both (a) V1.0 lifetime citations and (b) causal $W \in \{2, 3, 5\}$ windowed citations across all `1976–2015` anchors; re-estimate L1 Logit/OLS and L2 Ridge/Logistic models and compare coefficients, p-values, VIFs, and held-out $R^2$/AUC.
- **Acceptance Criteria:** Zero citations with `citing_year > pub_year + W` verified by unit assertion; exact V1.0 vs causal-$W$ delta table for `H1`, `H2`, `H3` (and original `early_quality_z → sustained_growth`) reported.
- **Computational Requirements:** **Colab MCP (High-RAM CPU)** or local DuckDB streaming (~5–15 min over 77M citation rows; no GPU required).
- **Expected Limitations:** Fixed window $W = 3$ right-censors patents granted after `2022` (only `2022` and earlier have a complete 3-year citation window in a `2025` archive).
- **Impacted Requirements & CRs:** `BR-04`, `AR-02`, `AM-07`, `CR-012`.

### 2.3 Experiment `E4` — Historical Patent Volume Normalisation & Sustained-Growth Definition
- **Research Question:** Does defining `sustained_growth` on corpus-normalised patent shares (instead of raw patent counts) eliminate aggregate USPTO inflation confounding and the `1994` Logit separation failure?
- **Existing Implementation:** `sustained_growth = I(mean(count[3..10]) > mean(count[0..2]))` on raw counts (`AM-07`), yielding `196/200` (`98%`) positive in `1994` (`Singular matrix` failure) due to `5.3×` USPTO volume expansion (`1976–2020`).
- **Proposed Correction:** Benchmark three inflation-adjusted target formulations: (a) **Share growth** $\mathbb{I}(\bar{s}_{\text{late}} > \bar{s}_{\text{early}})$ where $s_{c,t} = c_{c,t} / \sum_k c_{k,t}$; (b) **Excess CAGR** over aggregate USPTO growth; (c) **Top-half relative growth rank** within each anchor.
- **Required Data:** Canonical Phase 1 `growth_series.parquet` (already local, ~30 KB).
- **Experimental Design:** Evaluate class balance (`min/max` positive rate across all 40 anchors `1976–2015`), L1 Logit convergence rate (`40/40`), and L1/L2 driver stability (`SNR`) under raw counts vs each normalised target.
- **Acceptance Criteria:** `40/40` L1 Logit anchors converge with zero `Singular matrix` failures; positive class proportion stays within `[0.25, 0.75]` across anchors; transparent comparison of driver stability.
- **Computational Requirements:** **Local CPU** (`< 10 seconds`).
- **Expected Limitations:** Share-based targets enforce a zero-sum framing (a cluster growing slower than the aggregate USPTO average is labelled `0` even if its absolute count rises).
- **Impacted Requirements & CRs:** `AR-03`, `AM-07`, `CR-014`.

### 2.4 Experiment `E5` — Covariate Shift, Scale-Invariant Derivatives, `ddof` & Probability Calibration
- **Research Question:** Can scale-invariant log-share features, consistent `ddof=1`, and cross-sectional/multi-anchor standardisation eliminate the `+1.51 SD` covariate shift and Phase 3 survival probability collapse (`median = 0.1341`, `90/200 < 0.10`)?
- **Existing Implementation:** Raw-count `slope`, `acceleration`, `volatility` (`ddof=1` in training vs `ddof=0` in scoring), scaled by a single `1976`-anchor `StandardScaler` applied to `2021–2023` (`AM-07`, `AM-09`).
- **Proposed Correction:** Compute `early_scale` as log-share (or within-anchor z-score), `slope`/`acceleration`/`volatility` on $\ln(s_{c,t} + \epsilon)$ with consistent `ddof=1`, compare single-anchor `1976` fit vs pooled multi-anchor training (`1976–2014`) with within-anchor feature standardisation, and evaluate Platt / isotonic probability calibration.
- **Required Data:** Canonical Phase 1 `growth_series.parquet` + `E3` windowed citations (or existing citations for isolated feature-scaling ablation).
- **Experimental Design:** Ablation matrix comparing (1) V1.0 baseline, (2) `ddof=1` fix only, (3) log-share scale-invariant derivatives, and (4) pooled multi-anchor + calibration, measuring feature z-shift, Brier score, calibration slope/intercept, log-loss, and `2021–2023` probability distribution.
- **Acceptance Criteria:** Feature mean z-shift between training and scoring slices within `[-0.5, +0.5]`; out-of-time Brier score `< 0.22`; calibration slope within `[0.8, 1.2]`; zero probability collapse (`< 10%` of clusters saturating at `< 0.01` or `> 0.99`).
- **Computational Requirements:** **Local CPU** (`< 15 seconds`).
- **Expected Limitations:** Within-anchor standardisation converts outputs into relative within-cohort probabilities rather than absolute macroeconomic forecasts (consistent with `BR-03`).
- **Impacted Requirements & CRs:** `AR-05`, `BR-03`, `AM-07`, `AM-09`, `CR-012`, `CR-014`.

### 2.5 Experiment `E6` — Observation Window Sensitivity (`3` vs `5` Years) & Horizon Proxy Re-Validation
- **Research Question:** How sensitive are Phase 2 statistical conclusions and predictive performance to the early observation window length (`3` vs `4` vs `5` years, resolving `D3`/`CR-006`), and does an 8-year outcome window genuinely correlate with 15-year *non-overlapping* growth?
- **Existing Implementation:** Implemented notebooks use `3` years (`Years 0–2`), while `constants/analysis.ts` and `stories/06` specify `EARLY_WINDOW_YEARS = 5`; Cell 24 proxy check correlates overlapping raw levels (`Years 3–10` vs `Years 3–17`, `r = 0.9966`).
- **Proposed Correction:** (1) Re-run Phase 2 models across `W_obs ∈ {3, 4, 5}` years (`t ∈ [0..W_obs-1]`, target `t ∈ [W_obs..W_obs+7]`), checking collinearity (`r(slope, accel)`, VIF) and out-of-time AUC/$R^2$. (2) Replace overlapping Cell 24 check with **non-overlapping** `Years 3–10` vs `Years 11–17` correlation on **growth rates and patent shares** (both Pearson $r$ and Spearman $\rho$).
- **Required Data:** Canonical Phase 1 `growth_series.parquet` + `E3` citation panel.
- **Experimental Design:** Side-by-side sensitivity table for `W_obs = 3, 4, 5` (feature variance, slope stability, VIF, L1 significance, out-of-time AUC/$R^2$) plus non-overlapping horizon proxy scatter/correlation report.
- **Acceptance Criteria:** Empirical evidence enabling an informed Decision `D3` on optimal `W_obs` (balancing slope stability with recency/sample retention) and an uninflated non-overlapping horizon proxy metric.
- **Computational Requirements:** **Local CPU** (`< 15 seconds`).
- **Expected Limitations:** A 5-year observation window reduces the number of rolling anchors by 2 years (`1976–2013` instead of `1976–2015`) and delays how early a technology can be scored.
- **Impacted Requirements & CRs:** `AR-02`, `AR-04`, `CR-006`, `CR-017`.

### 2.6 Experiment `E7` — Right Censoring (`2021–2025`) & Incomplete `2025` Handling
- **Research Question:** What is the latest calendar slice that avoids incomplete-year volume truncation (`2025` `-23.5%` drop) and severe citation zero-inflation (`55–96%` zero-cited in `2021–2025`) for reliable Phase 3 scoring?
- **Existing Implementation:** Phase 1 includes partial-year `2025` (`286,024` vs `373,852` in `2024`) in YoY calculations, and Phase 3 scores `2021–2023` where `55.2%–70.9%` of patents have `0` citations (`AM-09`).
- **Proposed Correction:** Evaluate candidate Phase 3 scoring slices (`2019–2021`, `2020–2022`, `2021–2023`, and `2022–2024` volume-only vs citation-included) using `E3` fixed-window citations ($W_{\text{cit}} = 2$ or $3$), and verify trimming/flagging `2025` as partial-year in Phase 1 YoY metrics.
- **Required Data:** Canonical Phase 1 `growth_series.parquet` + `E3` windowed citation counts.
- **Experimental Design:** Measure per-year grant completeness (monthly grant distribution in `2024–2025` if available, or YoY drop), zero-citation fraction under fixed $W_{\text{cit}}$, and rank stability of Phase 3 top-20 clusters across candidate slices.
- **Acceptance Criteria:** Selected scoring slice has full annual grant coverage and complete $W_{\text{cit}}$ citation maturity for every patent in the slice, or explicitly separates volume-only signals from right-censored citation signals.
- **Computational Requirements:** **Local CPU** (`< 10 seconds`).
- **Expected Limitations:** Enforcing full $W_{\text{cit}} = 3$ citation maturity shifts the most recent fully observable scoring slice back to `2020–2022` (reflecting the inherent lag of patent citations).
- **Impacted Requirements & CRs:** `DR-01`, `FR-01`, `AR-05`, `CR-015`.

### 2.7 Experiment `E8` — Out-of-Time Predictive Validation, GPS Weighting, Tree Benchmark & Clean Embeddings
- **Research Question:** (1) How well do Phase 2/3 models generalise **out-of-time** across non-overlapping eras? (2) Should negative-$R^2$ targets (currently Quality `R² = -0.3794`) be gated or re-weighted in GPS? (3) Does a shallow interpretable Decision Tree outperform or match Logistic/Ridge? (4) Does stripping list syntax and TF-IDF scores from `embedding_text` improve semantic search relevance?
- **Existing Implementation:** Phase 3 reports in-sample `1976` AUC (`0.8275`), weights all 3 models equally (1/3 each) in GPS despite Quality `R² = -0.3794`, hardcodes static metrics in `ScoringValidationModal.tsx`, omits Decision Tree, and embeds raw `"['sole (1174.30)', ...]"` strings (`AM-08`–`AM-10`).
- **Proposed Correction:**
  1. Run strict **non-overlapping out-of-time** validation (e.g., train `1976–1986` + `1987–1997`, validate `1998–2008`, test `2009–2019`), reporting AUC-ROC, PR-AUC, Brier score, $R^2$, and MAE.
  2. Compare equal-weighted GPS vs validity-gated GPS (excluding or down-weighting any target whose out-of-time $R^2 \le 0$) and compare Logistic/Ridge vs shallow `DecisionTreeClassifier`/`DecisionTreeRegressor` (`max_depth ∈ {2, 3}`, `min_samples_leaf=10`).
  3. Benchmark cleaned `embedding_text` (`"{cluster_name}. {clean_terms}"`) and verify ONNX quantized vs PyTorch `float32` rank correlation over a 20-query domain benchmark.
- **Required Data:** `E3`–`E5` feature panels + canonical Phase 1/3 metadata + local cached `Xenova/all-MiniLM-L6-v2`.
- **Experimental Design:** Nested temporal cross-validation + ablation across model families and GPS weighting schemes + 20-query semantic retrieval precision@5 benchmark.
- **Acceptance Criteria:** Honest out-of-time metrics replacing hardcoded modal figures; no component with out-of-time $R^2 \le 0$ silently weighted at 33% without explicit disclosure/gating; ONNX vs float32 Spearman $\rho \ge 0.98$; documented Logit vs shallow Tree interpretability/accuracy trade-off.
- **Computational Requirements:** **Local CPU** (`< 30 seconds` total).
- **Expected Limitations:** Only 3–4 strictly non-overlapping 11-year windows exist inside a 50-year corpus (`1976–2025`), so out-of-time estimates will have wider confidence intervals than pooled CV.
- **Impacted Requirements & CRs:** `BR-02`, `FR-05`, `FR-07`, `AR-04`, `AR-05`, `CR-012`, `CR-016`, `CR-017`.

---

## 3. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | O02.3 Experiment Planning | Established Experiment Register (`E1` completed; `E2`–`E8` planned across all 10 analytical integrity dimensions, pending user approval). |
| V1.0.1 | 2026-12-13 | O06A Phase 2 Alignment Planning | Linked `E2`–`E8` to the Phase 2 canonical Taxonomy C reconstruction plan ([O06A-phase2-canonical-alignment-plan.md](../plans/O06A-phase2-canonical-alignment-plan.md)); all experiments `E2`–`E8` remain `Planned` / unexecuted pending user approval. |
| V1.0.2 | 2026-12-13 | O06B Phase 2 Path A | Completed approved Path A historical baseline on Taxonomy C (`data/outputs/phase2/runs/v2-tfidf-pathA-20261213/`); `2007` anchor single-class L2 failure directly confirms `E4` volume-growth confounding; `E2`–`E8` Path B experiments remain `Planned` pending approval. |
| V1.0.3 | 2026-12-13 | O07A Phase 3 Path A | Completed Phase 3 Path A reconstruction on Taxonomy C (`data/outputs/phase3/runs/v2-tfidf-pathA-20261213/`); quantified `ddof=0` vs `ddof=1` (`170/200` rank shifts) and survival probability collapse (`median=0.1315`), confirming `E5`/`E8` motivations. |
