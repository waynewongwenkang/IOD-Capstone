# O06A — Phase 2 Analytical Logic & Canonical Data Alignment Plan

| Field | Value |
|---|---|
| **Document ID** | `DOC-PLN-O06A` |
| **Project** | IOD Capstone — Patent Technology Evolution (USPTO PatentsView) |
| **Upstream Canonical Baseline** | Phase 1 Taxonomy C (`v2 TF-IDF`, run `v2-tfidf-2026-03-30T07:51:58.693275`, `9,361,444` patents, `200` clusters, `1976–2025`) |
| **Current Phase 2/3 Status** | Historical Taxonomy A (`v1 legacy TF-IDF`) — **not** aligned to Taxonomy C |
| **Reference Baselines** | [O01-analytical-integrity-audit.md](../audits/O01-analytical-integrity-audit.md), [experiment-register.md](../experiments/experiment-register.md), [03-analytical-methodology.md](../03-analytical-methodology.md) (`AM-07`, `AM-08`), `DEC-020`, `DEC-024` |
| **Date** | 2026-12-13 |
| **Status** | **Proposed Plan — Awaiting User Approval (`O06A.5` / `O06A.8`)** |

---

## 1. Research Intent (`O06A.1`)

- **Phase 1:** Identifies `200` technology subject clusters across USPTO PatentsView (`1976–2025`). Technology subjects are domain clusters, **not** newly emerging inventions; having `195/200` clusters begin in `1976` (`4` in `1977`, `1` in `1982` in Taxonomy C) is a corpus-start boundary rather than a clustering defect.
- **Phase 2:** Investigates early-stage factors associated with sustained growth, total impact, and average quality within those technology subjects.
- **Phase 3:** Assesses contemporary growth potential using relationships established in Phase 2.

---

## 2. Phase 2 Canonical Input Mapping (`O06A.2`)

**Can Phase 2 be reconstructed without repeating Phase 1 clustering?** **Yes.** All `9,361,444` patent-to-cluster assignments and `200` cluster growth series already exist in `data/projectDuckDB.duckdb` (`Taxonomy C`).

| Required Input | Taxonomy C Canonical Source | Verified Availability & Schema | Gap / Compatibility Note |
|---|---|---|---|
| **Patent cluster assignments** | `data/projectDuckDB.duckdb` → `phase1_cluster_assignments` (from `tfidf/tfidf_cluster_assignments.parquet`) | **Available (`9,361,444` rows):** `patent_id (VARCHAR)`, `year (INT)`, `clusterId (INT)`, `title`, `chunk_id`, `clusterName` | `clusterId` replaces `v1` `cluster_label` (`0..199`). |
| **Annual patent counts** | `data/projectDuckDB.duckdb` → `phase1_growth_series` & `data/outputs/phase1/phase1_summary.json` | **Available:** `9,951` non-zero rows in DuckDB (`1976–2025`); `10,000` zero-filled rows in `phase1_summary.json` | Zero-fill missing `49` cluster-year pairs before rolling-window calculations (`DR-04`). |
| **Patent publication dates** | `phase1_cluster_assignments.year` | **Partial (Year-level only):** `1976–2025` integer year | Exact `YYYY-MM-DD` grant dates (`g_patent.tsv`) are **not** present locally; sufficient for annual windows (`citing_year - cited_year <= K`). |
| **Patent citation records & event dates** | `data/outputs/phase2/patent_citation_counts.parquet` (`73.7 MB`, `9,054,326` rows: `patent_id VARCHAR`, `citation_count BIGINT`) | **Lifetime totals only (Available locally); edge/date records MISSING locally** | `g_us_patent_citation.tsv(.zip)` is **not** in `data/raw/` (resides on Colab/Drive per `Phase 2.ipynb` Cell 8). Sufficient for **Path A**, **insufficient for Path B** fixed-window citations. |
| **Cluster labels & IDs** | `phase1_cluster_summary` (`200`), `tfidf_gemini_labels.csv` (`200`) | **Available (`200` clusters, `0` mismatches)** | Birth years in Taxonomy C: `195` in `1976`, `4` in `1977`, `1` in `1982`. |
| **Corpus-level annual patent volumes** | `SELECT year, SUM(count) FROM phase1_growth_series GROUP BY year` | **Available (`50` years, `9,361,444` total)** | `2025` drops `23.5%` (`373,852 → 286,024`) due to partial-year coverage. |
| **Phase 2 intermediate datasets** | `data/outputs/phase2/*` | **Legacy Taxonomy A only** | Must be regenerated for Taxonomy C (into a versioned run directory, never overwriting V1.0). |

---

## 3. Existing Analytical Logic Summary (`O06A.3`)

Implemented logic is authoritatively specified in [03-analytical-methodology.md](../03-analytical-methodology.md) (`AM-07`, `AM-08`) and `notebooks/phase2/Phase 2.ipynb` (Cells 3, 5, 7–14, 17, 26, 28). Key implementation elements:

- **Observation & Target Windows (`AM-07`):** Cohort path (Cell 3, `phase2_features.parquet`) uses cluster `birth_year` (`rel_year` `0..2` vs `3..10`). Inference & Anchor path (`compute_calendar_metrics(anchor_year)` in Cell 5, `BASELINE_ANCHOR = 1976`, rolling anchors `1976..2015`) uses fixed 11-year calendar slices `[anchor, anchor+10]` (`W_obs = [0,1,2]`, `W_tgt = [3..10]`).
- **Predictors (`AM-07`):** `early_scale = ln(1 + sum(c_t))`; `early_growth_slope` = OLS slope of `count` on `[0,1,2]`; `early_acceleration = (c_2 - c_1) - (c_1 - c_0)`; `early_volatility` = sample std (`ddof=1`); `early_quality_z` = mean cohort-normalised `citation_z` in `W_obs` (using **lifetime** `citation_count`).
- **Targets (`AM-07`):** `sustained_growth = I(mean(W_tgt) > mean(W_obs))`; `Y_total_impact = ln(1 + sum(lifetime citations in W_tgt))`; `Y_avg_quality = mean(citation_percentile in W_tgt)`.
- **Inference, Modelling & Validation (`AM-08`):** Layer 1 `statsmodels` (`Logit` for `H1 Momentum` = `early_growth_slope`, `OLS` for `H2 Scale` = `early_scale`, `OLS` for `H3 Quality` = `early_quality_z`) at `anchor = 1976`; Layer 2 `StandardScaler` + `LogisticRegression(l2, C=1.0)` + `Ridge(alpha=1.0)` with 80/20 stratified random split (`phase2_performance.csv`), 40-anchor sensitivity (`1976–2015`), VIF (`< 2.72`), and 1,000-iteration bootstrap.

---

## 4. Prioritised Correction Matrix (`O06A.4`)

| Priority | Finding (`O01` / `O02`) | Classification | Diagnosis & Minimal Practical Correction |
|---|---|---|---|
| **P0** | **Three-way taxonomy drift** (`CR-001`) | **Implementation Defect** | Recompute Phase 2 directly from canonical Taxonomy C (`projectDuckDB.duckdb`) tagged with `taxonomyTrack='tfidf'` & `analyticalRunId`. |
| **P0** | **Lifetime citation leakage** (`CR-012` / `E3`) | **Analytical Validity Issue** | `citation_count` in `early_quality_z` and `Y_total_impact` uses lifetime citations (`1976–2025`). Fix via fixed-window citations (`citing_year - cited_year <= K`, e.g., `K=3` for `W_obs`, `K=5` or `W_tgt`-bounded for targets) once raw citation edges are joined (`E3`). |
| **P0** | **Historical patent volume growth & `sustained_growth` triviality** (`CR-014` / `E4`) | **Analytical Validity Issue** | Raw counts grow ~5× (`1976 → 2020`), making `late_mean > early_mean` true for `196/200` clusters at `1994` (`Logit` singular matrix) and conflating cluster growth with USPTO expansion. Normalise counts to **annual corpus share** (`share_{c,y} = count_{c,y} / corpus_total_y`) (`E4`). |
| **P1** | **Covariate shift in raw derivatives** (`CR-014` / `E5`) | **Analytical Validity Issue** | `early_growth_slope`, `early_acceleration`, and `early_volatility` scale linearly with raw patent volume (`+1.51 SD` shift by `2021–2023`, collapsing Phase 3 survival probs to median `0.134`). Compute derivatives on **log-counts** `ln(1 + count)` or **corpus shares** (`E5`). |
| **P1** | **Incomplete recent-year data (`2025`) & right-censoring (`2021–2025`)** (`CR-015` / `E7`) | **Analytical Validity Issue** | Exclude partial `2025` from training/target anchors; cap citation-dependent anchors at `max_year - K` so all patents have full `K`-year citation maturity (`E7`). |
| **P1** | **Weak out-of-sample Quality $R^2$ (`-0.3794`) & random 80/20 validation** (`CR-017` / `E8`) | **Analytical Validity Issue** | Replace random 80/20 split with **out-of-time anchor validation** (train on anchor $t_0$, evaluate on future anchors $t_0 + \Delta$) and gate Phase 3 GPS weights if Quality remains non-predictive (`E8`). |
| **P2** | **Inconsistent `ddof=1` vs `ddof=0` volatility** (`CR-012`) | **Implementation Defect** | Standardise `ddof=1` across Phase 2 and Phase 3 (`ddof=0` shifted `143/200` Phase 3 ranks in `O01`). |
| **P2** | **Missing SNR calculations** (`CR-016`: blank `snr`, `'Weak / Noise'` in exports) | **Implementation Defect** | Compute `SNR = mean / std` directly from `phase2_anchor_results.csv` in the export script (already proven in `Phase 2.ipynb` Cell 17). |
| **P2** | **Contradictory hypothesis & window definitions** (`CR-006` / `E6`) | **Implementation Defect + Validity** | Reconcile `constants/analysis.ts` (`5` yrs, H1/H2) vs `Phase 2.ipynb` (`3` yrs, H1/H2/H3) after `E6` sensitivity check (`3` vs `5` yr window). |
| **P3** | **Left truncation (`1976` birth concentration)** (`CR-013` / `E2`) | **Optional Methodology Enhancement** | Calendar-anchor slicing (`1976–2015`) already avoids birth-year bias; document `1976` left-truncation scope (`O06A.1`) rather than reclustering Phase 1. |
| **P3** | **Interpretable Decision Tree benchmark** (`CR-016` / `E8`) | **Optional Methodology Enhancement** | Optional shallow tree (`max_depth=3`) only after Path B linear/logit baselines are validated; no extra complex algorithms. |

---

## 5. Phase 2 Reconstruction Plans (`O06A.5` — Not Executed)

### Path A — Historical Methodology Reproduction (Taxonomy C Comparison Baseline)
- **Purpose:** Reproduce `Phase 2.ipynb` (`AM-07` & `AM-08`) verbatim on canonical **Taxonomy C** (`projectDuckDB.duckdb` + `patent_citation_counts.parquet`) to isolate the exact effect of switching from Taxonomy A → Taxonomy C before changing any formulas.
- **Steps:**
  1. Load zero-filled `phase1_growth_series` (`10,000` rows) and `phase1_cluster_assignments` (`9,361,444` rows) from `projectDuckDB.duckdb`, left-joined with `patent_citation_counts.parquet`.
  2. Run `compute_calendar_metrics(1976)` and rolling anchors `1976..2014` (excluding partial `2025` or noting `2015` sensitivity), Layer 1 `Logit`/`OLS`, Layer 2 `StandardScaler` + `LogisticRegression`/`Ridge`, VIF, 80/20 split, and fix the `SNR` CSV export bug (`CR-016`).
  3. Export under a tagged comparison run (`v2-tfidf-pathA-<timestamp>`).
- **Mandatory Limitations Disclosure:** Inherits lifetime citation leakage, raw-count `sustained_growth` inflation, scale-dependent derivatives, and Quality $R^2$ weakness. **Must NOT be presented as a validated predictive model** or deployed as final `V2.0` methodology.

### Path B — Corrected Analytical Methodology (Minimal Necessary Corrections)
- **Purpose:** Resolve confirmed temporal leakage, volume confounding, covariate shift, and validation flaws using the simplest statistically sound formulations:
  1. **Zero-Filled Series & Partial-Year Cutoff:** Use zero-filled `1976–2024` series (exclude incomplete `2025` from anchor training/targets).
  2. **Fixed-Window Citations (`E3`):** Join `g_us_patent_citation.tsv.zip` to `phase1_cluster_assignments(patent_id, year)` to compute `cit_win_K` = forward citations where `0 <= citing_year - cited_year <= K` (e.g., `K = 3`), eliminating post-window leakage and standardising cohorts to `cited_year <= 2024 - K`.
  3. **Corpus-Share Normalisation & Scale-Invariant Features (`E4`, `E5`):** Normalise cluster counts by annual corpus volume (`share_{c,y} = count_{c,y} / total_y`), compute derivatives (`slope`, `accel`, `volatility` with `ddof=1`) on `ln(1 + count)` or `share_{c,y}`, and define `sustained_growth` on corpus-share retention/growth (`mean_share(W_tgt) >= threshold * mean_share(W_obs)`).
  4. **Out-of-Time Validation & Hypothesis Alignment (`E6`, `E8`):** Train on historical anchors (e.g. `1976–2000`), validate out-of-time on held-out later anchors (e.g. `2001–2011`), report ROC-AUC / Brier / calibration slope / $R^2$, and align UI hypothesis copy (`CR-006`) + `ddof=1`.

---

## 6. Computational Execution Plan (`O06A.6`)

| Execution Path | Data Volume | Est. Peak RAM | Compute & Tooling | Caching & Pilot Strategy |
|---|---|---|---|---|
| **Path A (Local DuckDB + Python)** | `9.36M` assignments + `73.7 MB` citation parquet + `10K` growth rows | **< 1.5 GB** (DuckDB streaming aggregation) | **Local CPU only** (no GPU, **no Colab MCP needed**); runtime ~`10–30 s`. | Aggregate patent-level citations per `(clusterId, year)` directly in DuckDB (`READ_ONLY`) via `JOIN` before loading a tiny `10,000`-row cluster-year table into pandas. |
| **Path B Step 1 (Fixed-Window Citation Precompute)** | `~77M+` raw citation edges (`g_us_patent_citation.tsv.zip`) × `9.36M` patent years | **~6–12 GB** (or < 3 GB via DuckDB out-of-core hash join) | **Colab MCP (CPU High-RAM)** recommended because `g_us_patent_citation.tsv.zip` is already on Google Drive and not local. | **Pilot first:** test DuckDB join on a `1M`-edge sample or single anchor (`1976`, ~`67K` patents). Persist reusable `patent_fixed_window_citations.parquet` (~`75 MB`) locally. |
| **Path B Step 2 (Feature Engineering, L1/L2, Anchors)** | `10,000` cluster-year rows + `200`-cluster feature frames | **< 500 MB** | **Local CPU only** (`statsmodels` + `scikit-learn`); runtime `< 15 s`. | Cache `phase2_cluster_year_metrics.parquet` (`< 1 MB`) so `E4`/`E5`/`E6`/`E8` sensitivity runs execute in seconds locally. |

---

## 7. Downstream Phase 3 Compatibility Specification (`O06A.7`)

To guarantee Phase 3 consumes the matching Phase 2 analytical run without cross-taxonomy mixing:

- **Mandatory Run Provenance (`phase2_manifest.json` & JSON metadata):**
  - `taxonomyTrack`: `"tfidf"`
  - `phase1RunId`: `"v2-tfidf-2026-03-30T07:51:58.693275"`
  - `phase2RunId`: `"v2-tfidf-p2-{pathA|pathB}-<ISO_TIMESTAMP>"`
  - `methodologyPath`: `"pathA_reproduction"` | `"pathB_corrected"`
  - `windowConfig`: `{ obsWindowYears, targetWindowYears, citationWindowK, normalization, ddof: 1 }`
- **Required Phase 2 Outputs for Phase 3:**
  1. `phase2_features.parquet`: `clusterId (INT)`, `taxonomyTrack`, `phase2RunId`, `early_scale`, `early_growth_slope`, `early_acceleration`, `early_volatility` (`ddof=1`), `early_quality_z`, `sustained_growth`, `Y_total_impact`, `Y_avg_quality`.
  2. `phase2_cluster_year_citation_metrics.parquet` (or `patent_fixed_window_citations.parquet`): enables Phase 3 to compute scoring-slice `early_quality_z` using the **exact same citation-window definition** as Phase 2 training.
  3. `phase2_focal_inference.csv`, `phase2_coefficients_standardized.csv`, `phase2_anchor_inference.csv`, `phase2_anchor_results.csv`, `phase2_anchor_summary.csv` (with populated `snr`), `phase2_performance.csv` (including out-of-time metrics for Path B).
  4. **Model Artifacts + Metadata (`phase2_model_metadata.json`):** `feature_scaler.joblib`, `model_survival.joblib`, `model_impact.joblib`, `model_quality.joblib` (fitted with identical `FEATURE_COLS` order and `ddof=1`), plus validation gate flags (e.g. `quality_model_valid: bool` so Phase 3 can gate negative-$R^2$ GPS components).

---

## 8. Decisions Requiring User Approval Before Execution (`O06A.5` / `O06A.8`)

| Decision ID | Decision Point | Options | Impact |
|---|---|---|---|
| **D-O06A-1** | **Execution Sequence (Path A vs Path B)** | (A) Run **Path A** locally first as a clean Taxonomy C baseline, then **Path B**; or (B) Proceed directly to **Path B**. | Path A takes <30s locally and cleanly separates taxonomy change from methodology change (`E1`–`E8`). |
| **D-O06A-2** | **Observation Window (`W_obs`)** | `3` years (`[0, 1, 2]`, matching `Phase 2.ipynb`) vs `5` years (`[0..4]`, matching `constants/analysis.ts` / Story 06). | Determines `E6` feature horizon, minimum maturity cutoff, and UI copy (`CR-006`). |
| **D-O06A-3** | **Fixed-Window Citation Horizon (`K`)** | `K = 3` years (`citing_year - cited_year <= 3`, symmetric with 3-yr `W_obs`) vs `K = 5` years (requires raw `g_us_patent_citation.tsv.zip` via Colab MCP). | Eliminates lifetime citation leakage (`E3`) and sets latest mature scoring slice (`2024 - K`, e.g., `2021` for `K=3` or `2019` for `K=5`). |
| **D-O06A-4** | **Patent Volume Normalisation & Sustained Growth Definition** | Corpus-share ratio (`count / total_year`) + log-scale derivatives vs raw counts (`E4`, `E5`). | Resolves `1994` singular-matrix collapse and Phase 3 survival probability collapse (`0.134`). |
| **D-O06A-5** | **Training vs Validation Split** | Out-of-time rolling/split anchors (e.g. `1976–2000` train, `2001–2011` test) vs single `1976` anchor + 80/20 random split (`E8`). | Establishes valid temporal generalisation metrics before Phase 3 scoring. |
