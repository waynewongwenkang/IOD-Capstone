# O01 — Analytical Integrity and Logic Audit Report

| Field | Value |
|---|---|
| **Document ID** | `DOC-AUD-O01` |
| **Audit Scope** | Analytical, Logical, Temporal, and Statistical Integrity of the Three-Phase Research Framework |
| **Baseline Referenced** | `V1.0` — As-Is Baseline ([docs/README.md](../README.md)) |
| **Audit Date** | 2026-12-13 |
| **Execution Mode** | Strictly read-only inspection (no code, notebook, DB, model, or artifact modifications) |
| **D00 Count Reconciliation** | Reconciled BRD/RTM requirement count from `27` (erroneous summary label in D00) to **`31` unique requirements** (`5 BR + 11 FR + 6 NFR + 4 DR + 5 AR`). |

---

## Executive Summary

This audit evaluates the logical, temporal, and statistical integrity of the existing three-phase USPTO PatentsView research pipeline prior to any redevelopment or optimisation. All findings distinguish strictly between **confirmed empirical findings** (verified directly from code, notebooks, DuckDB/Parquet/CSV/Joblib artifacts, and read-only computations) and **unverified hypotheses/risks**.

### Top Confirmed Integrity Risks (Ranked by Severity)

| Severity | Finding | Linked IDs |
|---|---|---|
| **Critical** | **Three Incompatible Cluster Taxonomies (`A`, `B`, `C`) Actively Mixed in Production UI:** `Phase1AnalysisPage.client.tsx` and `/dashboard` combine Taxonomy B (`phase1_summary.json`, MPNet) in charts with Taxonomy C (`projectDuckDB.duckdb`, TF-IDF) in drilldowns (`0/200` matching cluster IDs), while Phases 2 & 3 use Taxonomy A (`v1 legacy`). | `DR-03`, `FR-01`, `FR-02`, `CR-001` |
| **Critical** | **Confirmed Lifetime Forward-Citation Leakage in `early_quality_z`:** `Phase 2.ipynb` Cell 8 and `Phase 3.ipynb` Cell 4 aggregate **all lifetime citations through 2025** (`patent_citation_counts.parquet`) without restricting citing-patent dates to the observation window, leaking future (1979–2025) citation outcomes into early features (`Years 0–2`). | `BR-04`, `AR-02`, `AM-07`, `CR-012` |
| **Critical** | **Confirmed Full-Horizon Look-Ahead Clustering & Left-Truncation:** Clustering is fit simultaneously on all 50 years (`1976–2025`), pulling 1976–1978 patents into modern clusters and causing `195–200` of `200` clusters to share `birth_year = 1976` (incumbent domains rather than newly emerging technologies). | `AR-01`, `AM-05`, `CR-013` |
| **High** | **Severe Phase 3 Covariate Shift & Probability Collapse:** Because USPTO annual grants rose **5×** (`~70k/yr` in `1976–1978` → `~358k/yr` in `2021–2023`) and slope/acceleration/volatility use unnormalised raw counts, applying the 1976 `StandardScaler` to `2021–2023` produces a `+1.51 SD` scale shift and collapses `pred_survival_probability` to median `0.1341` (`90/200 < 0.10`, `33/200 < 0.01`). | `AR-05`, `AM-09`, `CR-014` |
| **High** | **Confirmed Research Objective & Hypothesis Misalignment:** Original framing (`H1 Citation Influence / H2 Early Signal`, `5-yr` window), `lib/phase2-service.ts` (`early_scale` / `early_growth_slope`), and implemented Phase 2 focal inference (`H1 Momentum / H2 Scale / H3 Quality`, `3-yr` window) contradict one another; furthermore, `H1 Momentum` is significant in only **`11/39` (`28.2%`)** rolling calendar anchors (`1994` fails with `Singular matrix`). | `BR-02`, `FR-04`, `AM-08`, `CR-006` |
| **High** | **Severe Recent-Year Citation Right-Censoring & Incomplete 2025:** Zero-citation rates jump from `4.8%` (`1976`) to `55.2%` (`2021`), `62.7%` (`2022`), `70.9%` (`2023`), `82.1%` (`2024`), and `96.0%` (`2025`), while 2025 patent volume drops `23.5%` (`373,852 → 286,024`). | `DR-01`, `AM-07`, `AM-09`, `CR-015` |
| **Medium** | **Confirmed `ddof=0` vs `ddof=1` Volatility Bug:** Shifts Phase 3 cluster ranks for **`143/200`** clusters (max shift `14` ranks; max GPS delta `0.065`; Top-10 overlap `10/10`). | `AR-05`, `AM-09`, `CR-012` |
| **Medium** | **Contradictory Quality $R^2$ (`-0.3794` vs `+0.5691`), Blank SNR Exports, Unimplemented Decision Tree & Inflated 8-Year Proxy Check:** Era 2 Quality Ridge $R^2 = -0.3794$ contradicts Era 1 `/dashboard` Diamond $R^2 = +0.5691$ and hardcoded `ScoringValidationModal.tsx` (`-0.319`); `phase2_hypothesis_summary.csv` has blank `snr` (`'Weak / Noise'`); 8-year proxy (`r = 0.9966`) correlates overlapping part-whole raw count levels. | `FR-04`, `FR-05`, `AM-08`, `CR-016`, `CR-017` |

---

## 1. Taxonomy Integrity Audit (`O01.1`)

### 1.1 Taxonomy Comparison Matrix

*(Note: No canonical taxonomy is selected in O01; selection requires explicit user decision in §8.)*

| Dimension | Taxonomy A (`v1 legacy`) | Taxonomy B (`v2 mpnet`) | Taxonomy C (`v2 tfidf`) |
|---|---|---|---|
| **Source Notebook** | `notebooks/phase1/Phase 1 TD-IDF.ipynb` (Colab `/Phase1/v1/`) | **Not in repo** (Colab `/Phase1/v2/outputs/mpnet/`) | **Not in repo** (Colab `/Phase1/v2/outputs/tfidf/`) |
| **Generation Date** | Pre-`2026-03-27` (Phase 2 ran `2026-03-24/25`; Phase 3 ran `2026-03-27`) | `2026-03-30T03:38–06:19Z` (`phase1_mpnet_manifest.json`) | `2026-03-30T07:39–07:51Z` (`phase1_tfidf_manifest.json`); loaded to DuckDB `2026-04-12` |
| **Input Dataset & Preprocessing** | `9,361,444` USPTO patents (`1976–2025`), `title + abstract + top 6 inventional CPC subclasses` (`text_with_cpc`, regex `[^a-z0-9\s]`, missing dates → `2000`) | `9,361,444` patents (94 × 100k chunks; exact text prep script absent from repo) | `9,361,444` patents (94 × 100k chunks; exact text prep script absent from repo) |
| **Text Representation Model** | `TfidfVectorizer(max_features=100000, min_df=100, ngram_range=(1,2))` | MPNet dense embeddings (exact HuggingFace model ID **not verified** — notebook absent) | TF-IDF (exact vectorizer params **not verified** — notebook absent) |
| **Dimensionality Reduction** | Cell 3: `TruncatedSVD(200)`, `PCA=0` *(Cell 49 conflicts: `SVD=120`, `PCA=50`)* | `IncrementalPCA` → **`50` dims** (verified: `mpnet_pca_model.joblib` + `mpnet_cluster_centers.npy` `(200, 50)`) | `TruncatedSVD` → **`120` dims** (verified: `tfidf_svd_model.joblib` `125.8 MB` + `tfidf_cluster_centers.npy` `(200, 120)`) |
| **Clustering Algorithm & Params** | `MiniBatchKMeans(n_clusters=200, batch_size=8192, n_init=10, random_state=42)` *(Cell 49 lists `K=120`)* | `MiniBatchKMeans`, `K=200` (`mpnet_kmeans_model.joblib`, `293 KB`) | `MiniBatchKMeans`, `K=200` (`tfidf_kmeans_model.joblib`, `349 KB`) |
| **Cluster Size Distribution (`n=200`)** | Full `v1` cluster counts absent locally (`growth_series` had `9,976` rows per `Phase 3.ipynb` Cell 4) | **Balanced:** min `17,452`, med `44,211`, mean `46,807`, max `151,480`, SD `16,915`, **max/min `8.68×`** | **Highly skewed:** min `9,482`, med `32,364`, mean `46,807`, max `584,180` (6.2% of corpus in 1 cluster!), SD `58,469`, **max/min `61.61×`** |
| **Growth Series & Birth Years** | `9,976` rows; birth years: `1976: 198`, `1979: 1`, `1980: 1` (`Phase 3.ipynb` Cell 14) | `10,000` rows (`0` zero rows); **all `200/200` born in `1976`** | `9,951` rows (`0` zero rows; 49 cells absent); birth years: `1976: 195`, `1977: 4`, `1982: 1` |
| **Cluster Assignment Artifacts Locally** | **Missing locally** (only downstream Phase 2/3 summaries remain) | `data/outputs/phase1/mpnet/mpnet_cluster_assignments.parquet` (`351 MB`) + 94 chunks | `data/outputs/phase1/tfidf/tfidf_cluster_assignments.parquet` (`351 MB`) + 94 chunks + `data/projectDuckDB.duckdb` |
| **Technology Labels & Top Terms** | Stored inside `phase3_scored_clusters.parquet` (`term (score)` array, e.g., `#195 Footwear Soles and Components`) | `mpnet_gemini_labels.csv` + `mpnet_top_terms.parquet` + `phase1_summary.json` (e.g., `#68 Sports and Recreational Equipment`) | `tfidf_gemini_labels.csv` + `tfidf_top_terms.parquet` (`\|`-delimited) + `projectDuckDB` (e.g., `#68 Modular Distributed Security Computing`) |
| **Validation Metrics Available** | Phase 1: none persisted (notebook plots only). Phase 2/3 downstream metrics exist | **None persisted** (no silhouette, Davies-Bouldin, Calinski-Harabasz, or coherence metrics on disk) | **None persisted** (no silhouette, Davies-Bouldin, Calinski-Harabasz, or coherence metrics on disk) |
| **Reproducibility Status** | **Broken locally:** raw `v1` assignments absent; Cell 3 vs Cell 49 parameter conflict | **Partial:** outputs & joblib models present locally, but **source Colab `v2` notebook missing from repo** | **Partial:** outputs, joblib models & DuckDB present locally, but **source Colab `v2` notebook missing from repo** |

### 1.2 Component-Level Taxonomy Consumption & Confirmed Collisions

Direct verification across all 200 clusters confirmed `phase1_summary.json` matches **Taxonomy B (`mpnet`) `200/200`** on both patent counts and cluster names, and **`0/200`** against Taxonomy C (`tfidf`).

| Component / Endpoint | Taxonomy Consumed | Incompatible ID Mixing? |
|---|---|---|
| `GET /api/phase1/summary` (default JSON) & `/api/phase1/year-totals` | **Taxonomy B (`mpnet`)** via `phase1_summary.json` | — |
| `GET /api/phase1/cluster/[id]/drilldown` & `/range-drilldown` | **Taxonomy C (`tfidf`)** via `data/projectDuckDB.duckdb` | — |
| `Phase1AnalysisPage.client.tsx` (`/` & `/dashboard`) | **Mixes B + C** (chart/selector = B; KPI/CPC/patents drilldown = C) | **YES — Confirmed Critical Collision (`CR-001`)** (e.g., Cluster 68 = *Sports Equipment* `151,480` in chart vs *Modular Distributed Security Computing* `51,384` in drilldown) |
| `ShadcnDashboardBlock.tsx` + `ClusterDrilldown.client.tsx` (`/dashboard`) | **Mixes B + C** (sidebar/chart = B; drilldown = C) | **YES — Confirmed Critical Collision (`CR-001`)** |
| `GET /api/phase2/{summary,findings,analysis}`, `Phase2Section`, `Phase2DriversSummary` | **Taxonomy A (`v1 legacy`)** | Cross-phase mismatch vs Phase 1 (`A ≠ B ≠ C`); also `cluster_name` is `null` in `/api/phase2/summary` |
| `GET /api/phase3/{summary,search,cluster/[id]}`, `Phase3Section`, `Phase3ScoringSummary` | **Taxonomy A (`v1 legacy`)** | Cross-phase mismatch vs Phase 1 (`A ≠ B ≠ C`). Joining Phase 3 against `projectDuckDB.duckdb` would silently corrupt cluster labels (`#195 Footwear Soles` vs `#195 Light Emitting Organic Compounds`) |

### 1.3 Baseline Reconstruction Feasibility
- **Taxonomy A:** Cannot be reconstructed end-to-end from local files alone because `v1` `cluster_assignments.parquet` and `growth_series.parquet` are not present locally.
- **Taxonomy B (`mpnet`) or Taxonomy C (`tfidf`):** **Sufficient local artifacts exist** (`mpnet/` or `tfidf/` assignments, growth series, top terms, labels + `app_lookups/*` + `data/outputs/phase2/patent_citation_counts.parquet`) to rebuild a 100% consistent Phase 1 → Phase 2 → Phase 3 pipeline once a canonical taxonomy is selected by the user (and once the Colab `v2` notebook is archived for Phase 1 provenance).

---

## 2. Research Objective and Hypothesis Alignment (`O01.2`)

| Layer | Research Question / Framing | Hypotheses Tested | Window / Targets | Presented Conclusions vs. Evidence |
|---|---|---|---|---|
| **Original Intent (`README.md`, `stories/01–08`, `constants/analysis.ts`)** | *"Can early-stage signals from technology data be used to estimate which technologies are more likely to experience sustained long-term growth?"* | **H1 (Citation Influence):** Higher forward citations/patent → sustained growth.<br>**H2 (Early Signal):** Early citation intensity (fixed post-pub window) → sustained growth. | `EARLY_WINDOW_YEARS = 5`; binary `LONG_TERM`/`SHORT_LIVED`; Decision Tree or Logistic Regression | Emphasises citations as the primary driver of sustained growth (`H1`/`H2`). |
| **Legacy Phase 2 Service (`lib/phase2-service.ts:641–646`, `/dashboard`)** | Technology Trilemma (Survival / Empire / Diamond) | `h1Supported` checks **`early_scale`** (`p = 0.028`, **negative** $\beta = -0.6718$!); `h2Supported` checks **`early_growth_slope`** (`p = 0.0021`, $\beta = +0.9213$). | `windowYears = 3` (`Years 0–2`); Survival Logistic (`AUC=0.845`), Empire Ridge (`R²=-0.0294`), Diamond Ridge (`R²=0.5691`) | **Contradiction:** Sets `h1Supported: true` even though `early_scale` has a **negative** coefficient on survival and is NOT a citation metric! |
| **Implemented Phase 2 Focal Inference (`Phase 2.ipynb` Cell 12, `FindingsBlock.tsx`)** | Three-target early-driver inference (`1976` anchor + `1976–2015` stability) | **H1 Momentum:** `early_growth_slope` → `sustained_growth` (Logit)<br>**H2 Scale:** `early_scale` → `Y_total_impact` (OLS)<br>**H3 Quality:** `early_quality_z` → `Y_avg_quality` (OLS) | `Years 0–2` → `Years 3–10`; Layer 1 Logit/OLS + Layer 2 L2 Logistic/Ridge (`Quality R² = -0.3794`!) | **Misalignment & Overstatement:** (1) Original H1/H2 (`early_quality_z → sustained_growth`) is **not significant** in `phase2_coefficients_raw.csv` ($p = 0.4005$!), directly contradicting the original H2 Early Signal hypothesis on `1976` baseline. (2) Headline H1 Momentum (`p = 7.2e-5` at 1976) holds in only **`11/39` (`28.2%`)** rolling anchors (`L2 SNR = +1.62`). (3) H3 Quality ($p < 10^{-6}$) is contaminated by lifetime citation leakage and has **negative** held-out $R^2 = -0.3794$. |

---

## 3. Temporal Integrity and Data Leakage Assessment (`O01.3`)

### 3.1 End-to-End Temporal Dependency Map

```mermaid
gantt
    title As-Is V1.0 Temporal Windows & Confirmed Leakage Vectors (1976–2025)
    dateFormat YYYY
    axisFormat %Y

    section Corpus & Clustering (Phase 1)
    Full Corpus Fit (TF-IDF/MPNet + SVD/PCA + KMeans) :crit, 1976, 2025
    2025 Incomplete Year (-23.5% drop, 96% zero-cit)   :crit, 2025, 2026

    section Phase 2 Baseline (Anchor 1976)
    Early Obs Window (t=0..2, 1976-1978)               :active, 1976, 1979
    Target Outcome Window (t=3..10, 1979-1986)         :1979, 1987
    LEAKAGE - Lifetime Citations Aggregated into Early :crit, 1976, 2025

    section Phase 2 Rolling Anchors
    40 Rolling 11-Yr Slices (Anchors 1976-2015)        :1976, 2025

    section Phase 3 Simulation Scoring
    1976 Anchor Model Fit (n=198)                      :1976, 1987
    2021-2023 Scoring Slice (55-71% Zero Citations)    :crit, 2021, 2024
```

### 3.2 Data Leakage & Temporal Distortion Assessment

| Risk Category | Classification | Empirical Evidence | Analytical Impact |
|---|---|---|---|
| **Lifetime Forward-Citation Leakage** | **CONFIRMED LEAKAGE** | `Phase 2.ipynb` Cell 8 (`patent_citation_counts.parquet`) counts all `citation_patent_id` occurrences across the entire `g_us_patent_citation.tsv` file through 2025 without filtering by citing-patent grant date. `Phase 3.ipynb` Cell 4 reuses the exact same cache. | A patent granted in `1976` receives credit in `early_quality_z` (`1976–1978`) for citations earned in `1979–2025` (during/after the `1979–1986` target window). Artificially inflates H3 Quality and `early_quality_z` stability. |
| **Future Information in Clustering (Look-Ahead)** | **CONFIRMED LEAKAGE** | `Phase 1 TD-IDF.ipynb` Cells 13 & 21 (and both `v2` tracks) fit vectorizer, SVD/PCA, and `MiniBatchKMeans` simultaneously across all `9,361,444` patents (`1976–2025`), plus Gemini naming uses full-period terms. | Future technological terminology defines cluster boundaries for 1976 patents; forces `195–200/200` clusters to start in `1976` rather than capturing true technological emergence. |
| **Left-Truncation & Survivorship Bias** | **CONFIRMED BIAS** | `birth_year` distributions: Taxonomy A `198/200` born in `1976`; Taxonomy B `200/200` in `1976`; Taxonomy C `195/200` in `1976`. | Clusters are mature incumbent patent domains truncated at the 1976 USPTO database start, not newly emerging technologies. Phase 2 tests "mature domain expansion" rather than "emerging technology survival". |
| **Citation Right-Censoring (`2020–2025`)** | **CONFIRMED DISTORTION** | Direct DuckDB join of `phase1_patent_lookup.parquet` × `patent_citation_counts.parquet`: zero-cited patents = `4.8%` (`1976`), `3.2%` (`1995`), `29.8%` (`2015`), `49.4%` (`2020`), **`55.2%` (`2021`)**, **`62.7%` (`2022`)**, **`70.9%` (`2023`)**, `82.1%` (`2024`), `96.0%` (`2025`). | `2021–2023` citation distributions are severely zero-inflated (`median = 0.0`) compared to `1976–1978` (`median = 8.0`). Within-year z-scoring does not eliminate distributional skewness mismatch between training and Phase 3 scoring. |
| **Incomplete Observation Period (`2025`)** | **CONFIRMED DISTORTION** | Annual grant totals: `2021: 363,829`, `2022: 360,417`, `2023: 350,093`, `2024: 373,852`, **`2025: 286,024` (`-23.5%`)**. | Phase 1 `2025` YoY and range metrics reflect partial-year data. (`2021–2023` Phase 3 slice avoids 2025 patent volume drop, though not citation right-censoring.) |
| **Training/Validation Contamination** | **PARTIAL RISK / CONFIRMED IN-SAMPLE REPORTING** | Phase 2 Cell 14 properly splits 80/20 *before* fitting `scaler_perf` (no scaler leakage in auxiliary split). However, Phase 3 `survival_auc_roc_training = 0.8275` (`phase3_training_summary.json`) is strictly **in-sample** (`n = 198`), and `Phase 2` rolling anchors (`1976–2015`) have **90% overlapping 11-year windows** (not independent samples!). | Overlapping rolling anchors inflate apparent anchor-count stability; in-sample Phase 3 AUC (`82.7%`) shown prominently on `/dashboard` risks being misread as out-of-sample predictive accuracy. |
| **Missing-Date Imputation Spike** | **POTENTIAL RISK** | `Phase 1 TD-IDF.ipynb` Cell 5: `pd.to_datetime(patent_date, errors='coerce').dt.year.fillna(2000)`. | Any corrupt dates silently pile into `year = 2000` (exact count unverified without raw `g_patent.tsv.zip`). |

---

## 4. Statistical and Predictive Logic Assessment (`O01.4`)

| Analytical Component | Implemented Formula / Method | Audit Finding & Empirical Evidence |
|---|---|---|
| **Sustained-Growth Classification** | `sustained_growth = I(mean(count[3..10]) > mean(count[0..2]))` (`Phase 2.ipynb` Cell 9) | **Confounded by aggregate USPTO patent inflation:** USPTO grants grew `5.3×` from 1976 to 2020. Almost any cluster tracking background USPTO growth beats its own 3-year mean (in `1994`, **`196/200` (`98%`)** clusters were `sustained_growth = 1`, causing `sm.Logit` `Singular matrix` failure — verified in `Phase 2.ipynb` Cell 32!). Should be benchmarked against **share of total USPTO patents** or corpus-normalised growth! |
| **Growth Rate & Acceleration** | Raw count OLS slope (`linregress` / `np.polyfit` on `[0,1,2]`) & second difference `(c2-c1)-(c1-c0)` | **Scale-dependent:** Computed on unnormalised raw patent counts over only 3 points (`df = 1`), creating high collinearity (`r(slope, accel) = -0.784` in `predictor_correlation.csv`) and severe cross-era shift when aggregate patent volume grows 5×. |
| **Volatility & `ddof` Bug** | Phase 2 / Phase 3 Cell 8: pandas `.std()` (`ddof=1`). Phase 3 Cell 13 scoring: `np.std(counts)` (`ddof=0`). | **Confirmed Bug (`CR-012`):** Multiplies scoring volatility by $\sqrt{2/3} \approx 0.8165$. Counterfactual check on `phase3_scored_clusters.parquet`: max prob diff `0.0266`, max GPS diff `0.065`, **`143/200` clusters change rank** (max shift `14` ranks; Top-10 overlap `10/10`). Also scale-dependent (raw count SD instead of CV or log-return volatility). |
| **Citation Normalisation** | Within-year z-score $(x_i - \mu_y)/\sigma_y$ and `rank(pct=True)` | Citation counts are heavily right-skewed power-law distributions; mean/SD z-scoring is outlier-sensitive (`early_quality_z` max `+2.80` vs min `-0.41`). Log-transform (`log1p`) or rank-normalisation is statistically better behaved, *after* fixing lifetime citation leakage. |
| **SNR Calculations** | `phase2_hypothesis_summary.csv` & `phase2_signal_summary.csv` | **Confirmed Export Bug (`CR-016`):** Both CSVs have **blank `snr`** and classify all 15 rows `'Weak / Noise'`. Direct recomputation from `phase2_anchor_results.csv` (`n=40`) yields `early_quality_z` SNR = `+2.13` (surv), `+8.37` (imp), `+6.08` (qual); `early_scale` = `-0.41`, `+2.94`, `-2.65`; `early_growth_slope` = `+1.62`, `+1.26`, `+0.07`. |
| **Statistical Significance Testing** | `sm.Logit` / `sm.OLS` two-sided tests at `1976` anchor + 40 rolling anchors | **Unadjusted for multiple testing or temporal autocorrelation:** 40 overlapping anchors are strongly autocorrelated; `1994` fails Logit convergence (`196` vs `4` separation). `H1 Momentum` is significant in only `11/39` anchors. |
| **Logistic Regression, Ridge & Decision Tree** | `LogisticRegression(l2, C=1.0)` + `Ridge(alpha=1.0)` | **Decision Tree never implemented** despite `README.md:75` and `stories/07`. Era 2 auxiliary Quality Ridge has **`R² = -0.3794`** (worse than constant mean predictor!), contradicting Era 1 `/dashboard` Diamond `R² = +0.5691` and hardcoded `ScoringValidationModal.tsx` (`-0.319`). |
| **8-Year Horizon Proxy Validation** | `Phase 2.ipynb` Cell 24: `corr(mean(3..10), mean(3..17))` = `0.9966` (cited as `0.998` in docs) | **Methodologically Flawed Validation (`CR-017`):** (1) `Years 3–10` is a 53% subset of `Years 3–17` (overlapping part-whole correlation). (2) Correlating raw cluster count *levels* (which vary 10× by cluster size) mechanically produces $r \approx 1$ regardless of growth divergence. Should correlate **non-overlapping** `Years 3–10` vs `Years 11–17` *growth rates* or *shares*. |
| **Probability Calibration & Covariate Shift** | `model_survival.joblib` trained on 1976 (`n=198`, 56.6% positive) applied to `2021–2023` | **Severe Covariate Shift & Probability Collapse (`CR-014`):** `early_scale` shifts `+1.51 SD`, `early_growth_slope` shifts `-0.71 SD`, `early_volatility` shifts `+0.76 SD`. Predicted probabilities collapse to median **`0.1341`** (`90/200 < 0.10`, `33/200 < 0.01`, `5/200 > 0.99`). No Platt/isotonic calibration or within-slice standardisation is applied. |
| **Relative Likelihood Score (`GPS`)** | Equal mean of 3 percentile ranks `(r_surv + r_imp + r_qual) / 3` | Percentile ranking masks the probability collapse (median GPS = `0.4933`), which protects ordinal ranking from monotone shifts **only within each dimension**, but equal 1/3 weighting gives full 33.3% weight to the Quality model whose held-out `R²` is **`-0.3794`**! |

### Overall Verdict: Does Existing Evidence Support Presented Conclusions?
- **Partially, with major caveats:** The **strongest evidenced finding** (`early_scale → Y_total_impact`, `40/40` anchors, `L2 SNR = +2.94`, held-out `R² = 0.7657`) reflects an expected scale-persistence relationship (larger clusters accumulate more total future citations).
- **Not robustly supported as currently presented:**
  1. `H1 Momentum` (`early_growth_slope → sustained_growth`) is **not** a stable universal driver (`11/39` anchors significant; `SNR = +1.62`; confounded by aggregate USPTO volume growth).
  2. `H3 Quality` (`early_quality_z → Y_avg_quality`) is **confounded by lifetime citation leakage** and fails out-of-sample (`R² = -0.3794` in Era 2).
  3. Phase 3's `#1` emerging technology rankings (`2021–2023`) reflect **incumbent 1976 clusters** scored under severe 5× covariate shift, `55–71%` citation right-censoring, and equal weight on a negative-$R^2$ Quality model — they should be framed strictly as exploratory prototypes until remediated.

---

## 5. Prioritised Analytical Improvement Backlog (`O01.5`)

*(Note: Simpler, statistically sound linear/normalised fixes are prioritised over complex black-box algorithms.)*

| Priority | Option ID | Existing Methodology | Proposed Methodology | Reason for Change | Expected Benefits | Statistical Limitations | Compute & CPU/GPU | Required Data | Downstream Impact | Validation Approach |
|---|---|---|---|---|---|---|---|---|---|---|
| **P0** | `OPT-01` | 3 incompatible taxonomies (`A`, `B`, `C`) mixed across UI & phases | Select **one** canonical Phase 1 taxonomy (evaluate `mpnet` vs `tfidf` with cluster quality metrics first), archive its notebook, align `projectDuckDB`, `phase1_summary.json`, and re-run Phase 2 & 3 on that single taxonomy | Eliminates active UI cluster-ID collisions (`0/200` match between Phase 1 summary & drilldown) | End-to-end cluster identity integrity (`DR-03`) | Re-running Phase 2/3 changes V1.0 numeric outputs (requires `V2.0` versioning) | **Colab MCP (CPU/High-RAM)** for Phase 2/3 (`~5–15 min`); local CPU for DuckDB rebuild | Existing local `mpnet/` or `tfidf/` Parquets + `app_lookups/` + citations | All Phase 1–3 APIs & UIs | 200/200 cluster ID/count/name parity checks across all endpoints + silhouette/balance report |
| **P0** | `OPT-02` | Lifetime forward citations aggregated through 2025 into `early_quality_z` (`AM-07`) | Compute **strictly windowed forward citations** (e.g., citations from patents granted within `[pub_year, pub_year + W_cit]`, $W_{\text{cit}} \in \{2, 3\}$) using citing-patent grant year | Eliminates confirmed future-citation leakage into early features (`BR-04`) | Leak-free causal validity for H2/H3; apples-to-apples citation exposure across 1976–2022 | Requires `g_us_patent_citation.tsv` joined with citing patent `patent_date`; excludes post-2022 if $W_{\text{cit}}=3$ | **Colab MCP (CPU/High-RAM)** or local DuckDB streaming (~5–10 min over 77M edges) | `g_us_patent_citation.tsv.zip` + `g_patent.tsv.zip` (`patent_id`, `patent_date`) | Phase 2 features, models, and Phase 3 scoring | Verify zero citations with `citing_year > pub_year + W_cit`; compare V1.0 vs V2.0 H3 coefficients & held-out $R^2$ |
| **P1** | `OPT-03` | Raw patent counts for `sustained_growth`, `slope`, `accel`, `volatility`; `1976` scaler applied directly to `2021–2023`; `ddof=0` bug | (1) Express annual cluster activity as **share of total USPTO patents** $s_{c,t} = c_{c,t}/\sum_k c_{k,t}$ (or log-share) so sustained growth beats background inflation.<br>(2) Compute `slope`, `accel`, `volatility` on log-counts/shares with consistent `ddof=1`.<br>(3) Apply **within-slice/cross-sectional standardisation** (or pooled multi-anchor training) before scoring. | Eliminates 5× USPTO inflation distortion, `1994` 98% separation failure, `+1.51 SD` Phase 3 covariate shift, and `ddof` bug | Calibrated probabilities, stable separation across all 40 anchors, scale-invariant growth metrics | Cross-sectional z-scoring produces strictly relative (not absolute) probabilities | **Local CPU** (< 10 sec on 200 clusters) | Existing `growth_series` + citation features | Phase 2 targets/features & Phase 3 predictions | Verify class balance across 1976–2015 anchors (no singular matrix in 1994); check Brier score, calibration curve, and `2021–2023` prob spread |
| **P1** | `OPT-04` | Equal 1/3 GPS weight across Survival, Impact, and negative-$R^2$ Quality model; in-sample AUC only | Use **out-of-time temporal validation** (train on earlier non-overlapping anchors, test on later non-overlapping anchors) + Brier/calibration checks; weight or gate GPS components by out-of-sample predictive validity (e.g., drop or down-weight components with out-of-sample $R^2 \le 0$) | Prevents a failing predictive model (`Quality R² = -0.3794`) from driving 33% of Phase 3 rankings | Honest out-of-sample performance reporting and defensible composite scoring | Temporal validation still bounded by non-overlapping 11-yr windows (~3–4 independent eras in 50 yrs) | **Local CPU** (< 10 sec) | Phase 2 multi-anchor feature panels | Phase 3 leaderboard, `ScoringValidationModal.tsx`, `phase3_methods_card.md` | Non-overlapping out-of-time AUC, $R^2$, MAE, Brier score; replace hardcoded modal metrics with live JSON |
| **P2** | `OPT-05` | Single global 1976–2025 clustering (look-ahead leakage, 198/200 clusters born in 1976) | Evaluate **rolling / historical-cutoff clustering** (fit clustering on `1976–2005`, project `2006–2025`, or evaluate CPC-subclass / dynamic topic cohorts with genuine post-1985 emergence) as a sensitivity experiment | Tests whether findings hold without look-ahead clustering and enables true emerging-tech cohort backtesting | Addresses left-truncation and look-ahead clustering bias | High complexity; topic drift across periods requires careful alignment; may reduce cluster stability | **Colab MCP (GPU for MPNet / High-RAM CPU for TF-IDF)** | Raw USPTO corpus (`9.36M` patents) | Full pipeline if adopted; recommend as **sensitivity study first** | Compare cluster emergence distribution, ARI stability, and out-of-time survival AUC vs static baseline |
| **P2** | `OPT-06` | Phase 3 `embedding_text` embeds raw list brackets + TF-IDF scores; unverified ONNX vs float32 fidelity | Construct clean `embedding_text = "{cluster_name}. {term1}, {term2}, ..."` (stripping list syntax & TF-IDF scores) and benchmark ONNX quantized vs float32 top-K rank overlap | Removes formatting noise from semantic search vectors | Higher semantic precision for natural-language queries | Minor shift in cosine similarities for existing queries | **Local CPU** (< 5 sec for 200 clusters!) | `phase3_scored_clusters.parquet` | `phase3_cluster_embeddings.parquet`, `/api/phase3/search` | Precision@5 on benchmark query set (`Battery`, `AI`, `Water treatment`, `Semiconductor`, + 16 domain queries) & Spearman rank correlation |
| **P3** | `OPT-07` | Non-overlapping 8-yr proxy check & optional interpretable Decision Tree benchmark | (1) Re-run 8-yr proxy check comparing **non-overlapping** `Years 3–10` vs `Years 11–17` growth rates/shares.<br>(2) Benchmark a shallow interpretable Decision Tree (`max_depth=3`) alongside Logit/OLS as originally envisioned in `README.md` / `stories/07` | Fixes inflated part-whole proxy check (`CR-017`) and validates non-linear/interaction signals without sacrificing interpretability | Rigorous horizon justification & confirmation whether linear Logit misses simple interactions | Small `n = 200` limits tree depth (high variance if `max_depth > 3`) | **Local CPU** (< 5 sec) | Phase 2 panel | `Phase 2.ipynb` appendix & methodology docs | Non-overlapping Pearson/Spearman $r$; 5-fold CV & out-of-time AUC comparison (Logit vs shallow Tree) |

---

## 6. Recommended Experiments & Validation Criteria

Before approving any `V2.0` methodology changes, execute the following **staged, low-cost experiments**:

1. **Experiment E1 — Phase 1 Taxonomy Quality Benchmark (Read-Only / Local CPU + Colab MCP):**
   - Compute cluster balance (Gini, max/min), sample silhouette score (50k stratified sample in reduced space), CPC purity (dominant CPC subclass share per cluster), and top-term coherence for **Taxonomy B (`mpnet`)** vs **Taxonomy C (`tfidf`)**.
   - *Pass criterion:* Objective comparative scorecard delivered to user to select the canonical taxonomy (`CR-001`).
2. **Experiment E2 — Windowed Citation Leakage Audit (Colab MCP CPU):**
   - Compute 3-year windowed forward citations (`citing_year <= pub_year + 3`) vs lifetime citations on the canonical taxonomy and re-run Phase 2 Layer 1 & Layer 2 regressions.
   - *Pass criterion:* Quantify exact change in H1/H2/H3 coefficients, p-values, and out-of-sample $R^2$/AUC when lifetime citation leakage is removed (`OPT-02`).
3. **Experiment E3 — Share-Normalised Targets & Out-of-Time Validation (Local CPU):**
   - Compare raw-count vs corpus-share growth targets and log-scale derivatives across non-overlapping temporal splits (e.g., train `1976–1986` & `1987–1997`, validate `1998–2008`, test `2009–2019`).
   - *Pass criterion:* Zero singular-matrix anchor failures (including `1994`), Brier score `< 0.22`, calibration slope in `[0.8, 1.2]`, and out-of-time AUC `> 0.70` (`OPT-03`, `OPT-04`).
4. **Experiment E4 — Clean Semantic Embedding Benchmark (Local CPU):**
   - Compare current vs cleaned `embedding_text` and ONNX quantized vs float32 cosine rankings over a 20-query domain evaluation set.
   - *Pass criterion:* Top-5 relevance improvement and ONNX vs float32 Spearman $\rho \ge 0.98$ (`OPT-06`).

---

## 7. Decisions Requiring User Approval

| Decision Point | Options | Impact |
|---|---|---|
| **D1 — Canonical Phase 1 Taxonomy (`CR-001`)** | (a) Run **Experiment E1** to compare `v2 mpnet` vs `v2 tfidf` first (recommended); (b) Adopt `v2 mpnet` (balanced `8.68×` ratio); (c) Adopt `v2 tfidf` (matches current `projectDuckDB.duckdb` but has `584k` giant cluster); (d) Restore `v1 legacy` from Colab Drive. | Determines whether `V1.1` aligns Phase 1 only or triggers a full `V2.0` Phase 2/3 rebuild. |
| **D2 — Immediate `V1.1` Bug Fixes vs `V2.0` Analytical Overhaul** | Approve low-risk `V1.1` code/UI/test fixes (`CR-002`, `CR-003`, `CR-004`, `CR-005`, `CR-007`, `CR-008`, `CR-011`) separately from `V2.0` analytical retraining (`CR-012`–`CR-017`). | Restores 100% healthy app/tests quickly while keeping V1.0 analytical numbers frozen until Experiments E1–E4 finish. |
| **D3 — Authoritative Hypothesis & Window Framing (`CR-006`)** | Confirm whether `H1 Momentum / H2 Scale / H3 Quality` + `3-year` window is the target framing or if `H1/H2` should be restored to strict citation-driven sustained-growth hypotheses (after `OPT-02` fixes lifetime citation leakage). | Aligns `constants/analysis.ts`, `README.md`, `Phase2Section`, and `/dashboard`. |
| **D4 — Scope of `V2.0` Analytical Fixes (`OPT-02`–`OPT-07`)** | Approve running Experiments E1–E4 (using local CPU + Colab MCP for E1/E2) before committing to `V2.0` methodology updates. | Ensures every methodology change is empirically validated prior to updating models or dashboards. |

---

## 8. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | O01 Analytical Integrity Audit | Completed read-only analytical, taxonomy, temporal, leakage, and statistical audit against V1.0 baseline. |
| V1.0.1 | 2026-12-13 | O02 Governance Cross-Reference | Recorded user dispositions: `D1` Partial (`E1` executed in [E1-taxonomy-comparison-report.md](../experiments/E1-taxonomy-comparison-report.md), no canonical taxonomy selected yet), `D2` Approved ([V1.1-technical-rectification-plan.md](../plans/V1.1-technical-rectification-plan.md)), `D3` Deferred, `D4` Approved in Principle ([experiment-register.md](../experiments/experiment-register.md)). |
