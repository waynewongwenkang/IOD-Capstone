# Data Dictionary — V1.0 As-Is Baseline

| Field | Value |
|---|---|
| **Document ID** | `DOC-DD-001` |
| **Version** | `V1.0` (As-Is Baseline) |
| **Date** | 2026-12-13 |
| **Verification Method** | Direct read-only DuckDB `DESCRIBE`, `COUNT(*)`, file size, mtime, and SHA-256 inspection executed on 2026-12-13 |

> [!WARNING]
> **Critical Baseline Finding — Three Coexisting Cluster Taxonomies:**
> Cluster IDs `0..199` do **not** refer to the same technologies across all restored files:
> - **Taxonomy A (`v1 legacy`, pre-2026-03-27):** Used by Phase 2 (`2026-03-24/25`) and Phase 3 (`2026-03-27`). Example: Cluster `195` = *Footwear Soles and Components*, Cluster `68` = *General Holding Devices*.
> - **Taxonomy B (`v2 mpnet`, 2026-03-30):** Used by `data/outputs/phase1/mpnet/*` **and** `data/outputs/phase1/phase1_summary.json`. Example: Cluster `195` = *Medical Imaging Systems*, Cluster `68` = *Sports and Recreational Equipment* (`151,480` patents).
> - **Taxonomy C (`v2 tfidf`, 2026-03-30 → 2026-04-12):** Used by `data/outputs/phase1/tfidf/*` **and** `data/projectDuckDB.duckdb`. Example: Cluster `195` = *Light Emitting Organic Compounds*, Cluster `68` = *Modular Distributed Security Computing* (`51,384` patents).

---

## 1. Persistent DuckDB Databases

### 1.1 `data/projectDuckDB.duckdb`
- **Size:** `1,059,074,048` bytes (~1.06 GB) | **Modified:** `2026-04-11T16:33:48Z` | **Schema:** `main` | **Track:** `tfidf` (Taxonomy C, refreshed `2026-04-12T00:33:47Z`)

| Table (`BASE TABLE`) | Rows | Columns & DuckDB Types |
|---|---:|---|
| `cpc_lookup` | 681 | `cpc_code: VARCHAR`, `cpc_title: VARCHAR` |
| `phase1_cluster_assignments` | 9,361,444 | `patent_id: VARCHAR`, `year: BIGINT`, `clusterId: BIGINT`, `title: VARCHAR`, `chunk_id: BIGINT`, `clusterName: VARCHAR` |
| `phase1_cluster_summary` | 200 | `clusterId: BIGINT`, `n_docs: BIGINT` |
| `phase1_growth_series` | 9,951 | `clusterId: BIGINT`, `year: BIGINT`, `count: BIGINT` (`1976–2025`, sum = `9,361,444`) |
| `phase1_metadata` | 1 | `track: VARCHAR`, `source_assignments: VARCHAR`, `source_growth: VARCHAR`, `source_summary: VARCHAR`, `source_top_terms: VARCHAR`, `source_lookup_dir: VARCHAR`, `rows_assignments: BIGINT`, `rows_growth: BIGINT`, `rows_summary: BIGINT`, `rows_top_terms: BIGINT`, `rows_patent_lookup: BIGINT`, `rows_patent_cpc: BIGINT`, `rows_cpc_lookup: BIGINT`, `refreshed_at: TIMESTAMP` |
| `phase1_patent_cpc` | 17,670,286 | `patent_id: VARCHAR`, `cpc_code: VARCHAR` |
| `phase1_patent_lookup` | 9,361,444 | `patent_id: VARCHAR`, `year: INTEGER`, `title: VARCHAR` *(Note: `abstract` column omitted compared to source Parquet)* |
| `phase1_top_terms` | 200 | `clusterId: BIGINT`, `top_terms: VARCHAR` *(pipe-delimited `\|`, 10 terms per cluster)* |

*(Also present: `data/test_lock.duckdb`, `274,432` bytes — temporary lock-testing database, unused by app.)*

### 1.2 `data/outputs/phase2/phase2.duckdb`
- **Size:** `274,432` bytes | **SHA-256:** `1755ff30a8e7e390...` | **Modified:** `2026-03-25T23:21:57Z`
- **Views (`main`):**
  - `features_complete` (`200` rows): `cluster_label: BIGINT`, `early_scale: DOUBLE`, `early_growth_slope: DOUBLE`, `early_acceleration: DOUBLE`, `early_volatility: DOUBLE`, `sustained_growth: BIGINT`, `early_quality_z: DOUBLE`, `early_quality_percentile: DOUBLE`, `total_cluster_citations: DOUBLE`, `avg_citations_per_patent: DOUBLE`, `Y_total_impact: DOUBLE`, `Y_avg_quality: DOUBLE`
  - `hypothesis_tests` (`5` rows): `Feature: VARCHAR`, `Coefficient: DOUBLE`, `P-Value: DOUBLE`, `Significance: VARCHAR`, `Evidence: VARCHAR`
  - `model_coefficients` (`4` rows): `column0: VARCHAR`, `Survival (Sustained Growth): DOUBLE`, `Empire (Total Impact): DOUBLE`, `Diamond (Future Quality): DOUBLE`
  - `model_performance` (`6` rows): `Model: VARCHAR`, `Metric: VARCHAR`, `Value: DOUBLE`, `Description: VARCHAR`
  - **Broken 5th view (defect `CR-004`):** Raises `Binder Error: table "unnamed_subquery" has 5 columns available but 7 columns specified` when queried.

### 1.3 `data/outputs/phase3/phase3.duckdb`
- **Size:** `274,432` bytes | **SHA-256:** `ce134a2ef9c133c6...` | **Modified:** `2026-03-01T08:13:27Z`
- **Status (defect `CR-004`):** Broken stale view (`Binder Error: Contents of view were altered: types don't match!`). Unused by `lib/phase3-service.ts`, which queries Parquet/CSV via `:memory:`.

---

## 2. Phase 1 Analytical Artifacts (`data/outputs/phase1/`)

| Artifact | Taxonomy | Rows | Size / Fingerprint | Schema / Contents |
|---|---|---:|---|---|
| `phase1_summary.json` | **B (`mpnet`)** | 200 clusters | `1,098,202 B` | `{ totalClusters: 200, totalPatents: 9361444, yearRange: {start: 1976, end: 2025}, clusters[] }` |
| `app_lookups/cpc_lookup.parquet` | Shared | 681 | `39,175 B` (`c5927f39cbc311ed...`) | `cpc_code: VARCHAR`, `cpc_title: VARCHAR` |
| `app_lookups/phase1_patent_cpc.parquet` | Shared | 17,670,286 | `92,196,330 B` (`2026-04-11`) | `patent_id: VARCHAR`, `cpc_code: VARCHAR` |
| `app_lookups/phase1_patent_lookup.parquet` | Shared | 9,361,444 | `3,106,776,943 B` (~3.11 GB, `2026-04-12`) | `patent_id: VARCHAR`, `year: INTEGER`, `title: VARCHAR`, `abstract: VARCHAR` |
| `mpnet/mpnet_cluster_assignments.parquet` (+ 94 chunks) | **B (`mpnet`)** | 9,361,444 | `351,340,322 B` (`2026-03-30`) | `patent_id: VARCHAR`, `year: BIGINT`, `clusterId: BIGINT`, `title: VARCHAR`, `chunk_id: BIGINT`, `clusterName: VARCHAR` |
| `mpnet/mpnet_cluster_summary.parquet` | **B (`mpnet`)** | 200 | `3,856 B` (`53d6ca6485e22f17...`) | `clusterId: BIGINT`, `n_docs: BIGINT` |
| `mpnet/mpnet_growth_series.parquet` | **B (`mpnet`)** | 10,000 | `29,207 B` (`59758df42a165f4e...`) | `clusterId: BIGINT`, `year: BIGINT`, `count: BIGINT` |
| `mpnet/mpnet_top_terms.parquet` | **B (`mpnet`)** | 200 | `12,193 B` (`8cd0ae3e0371328a...`) | `clusterId: BIGINT`, `top_terms: VARCHAR` |
| `mpnet/phase1_mpnet_manifest.json` | **B (`mpnet`)** | — | `727 B` (`a2cec77cdc4627da...`) | Track metadata (`n_rows: 9361444`, `n_clusters: 200`, `2026-03-30T06:19:58`) |
| `mpnet/{mpnet_cluster_centers.npy, mpnet_kmeans_model.joblib, mpnet_pca_model.joblib, mpnet_gemini_labels.csv}` | **B (`mpnet`)** | — | `40 KB / 293 KB / 322 KB / 7 KB` | Model weights, centroids, Gemini labels |
| `tfidf/tfidf_cluster_assignments.parquet` (+ 94 chunks) | **C (`tfidf`)** | 9,361,444 | `351,381,078 B` (`2026-03-30`) | `patent_id: VARCHAR`, `year: BIGINT`, `clusterId: BIGINT`, `title: VARCHAR`, `chunk_id: BIGINT`, `clusterName: VARCHAR` |
| `tfidf/tfidf_cluster_summary.parquet` | **C (`tfidf`)** | 200 | `3,882 B` (`5c13f5fdea97d16d...`) | `clusterId: BIGINT`, `n_docs: BIGINT` |
| `tfidf/tfidf_growth_series.parquet` | **C (`tfidf`)** | 9,951 | `30,031 B` (`ac072d37638c42f1...`) | `clusterId: BIGINT`, `year: BIGINT`, `count: BIGINT` |
| `tfidf/tfidf_top_terms.parquet` | **C (`tfidf`)** | 200 | `12,830 B` (`9261f75743cd3876...`) | `clusterId: BIGINT`, `top_terms: VARCHAR` |
| `tfidf/phase1_tfidf_manifest.json` | **C (`tfidf`)** | — | `727 B` (`85dfe80cdf77fb9b...`) | Track metadata (`n_rows: 9361444`, `n_clusters: 200`, `2026-03-30T07:51:58`) |
| `tfidf/{tfidf_cluster_centers.npy, tfidf_kmeans_model.joblib, tfidf_svd_model.joblib, tfidf_gemini_labels.csv}` | **C (`tfidf`)** | — | `96 KB / 349 KB / 125.8 MB / 7 KB` | Model weights, centroids, SVD, Gemini labels |

---

## 3. Phase 2 Analytical Artifacts (`data/outputs/phase2/`, Taxonomy A `v1`)

| Artifact | Era | Rows | Size / Fingerprint | Schema / Purpose |
|---|---|---:|---|---|
| `patent_citation_counts.parquet` | Shared | 9,054,326 | `73,683,367 B` (`2026-03-19`) | `patent_id: VARCHAR`, `citation_count: BIGINT` |
| `phase2_features.parquet` | Era 2 | 200 | `17,445 B` (`81c8736d463401d5...`) | `cluster_label: BIGINT`, 5 early features (`DOUBLE`), `sustained_growth: BIGINT`, `Y_total_impact: DOUBLE`, `Y_avg_quality: DOUBLE` |
| `phase2_features_complete.parquet` | Era 1 | 200 | `24,379 B` (`a9a5d71202a62e2e...`) | 12 cols (adds `early_quality_percentile`, `total_cluster_citations`, `avg_citations_per_patent`) |
| `phase2_features_with_citations.parquet` | Era 1 | 200 | `12,318 B` (`9689a06199fb6767...`) | 7 cols (intermediate citation merge) |
| `phase2_focal_inference.csv` | Era 2 | 3 | `572 B` (`2026-03-25`) | Formal L1 two-sided tests for `H1` (Momentum), `H2` (Scale), `H3` (Quality) with SE, stat, p-value, 95%/99% CIs |
| `phase2_anchor_inference.csv` | Era 2 | ~119 | `15,763 B` | Per-anchor (1976–2015) L1 raw inference results with CIs |
| `phase2_coefficients_raw.csv` | Era 2 | 5 | `838 B` (`b3a55a2266b6a5f4...`) | `statsmodels` raw Logit/OLS coefficients & p-values (`1976` anchor) |
| `phase2_coefficients_standardized.csv` & `phase2_coefficients.csv` | Era 2 | 5 | `469 B` (`22e381e9b8a27843...`) | `sklearn` L2 Logistic & Ridge standardised coefficients (`1976` anchor) |
| `phase2_coefficients_metadata.csv` | Era 2 | 3 | `578 B` (`75154593babf0c3f...`) | Export semantics mapping (`raw` vs `standardized` vs `alias`) |
| `phase2_performance.csv` | Era 2 | 3 | `161 B` (`3a0700bb1123d6dd...`) | 80/20 auxiliary metrics (`Survival ROC-AUC=0.8645`, `Impact R2=0.7657`, `Quality R2=-0.3794`) |
| `phase2_model_performance.csv` | Era 1 | 6 | `495 B` (`0da7374ac76cf544...`) | Legacy Survival/Empire/Diamond metrics (still shown on `/dashboard`) |
| `phase2_hypothesis_tests.csv` | Era 1 | 5 | `391 B` (`2d7368073eb05cd5...`) | Legacy survival logit p-values (`const`, `early_scale`, `early_growth_slope`, `early_acceleration`, `early_volatility`) |
| `phase2_anchor_results.csv` & `phase2_anchor_summary.csv` | Era 2 | 200 / 5 | `16,505 B` / `801 B` | Rolling 1976–2015 L2 standardised coefficients & mean/std summary |
| `phase2_hypothesis_summary.csv` & `phase2_signal_summary.csv` | Era 2 | 3 / 15 | `225 B` / `913 B` | Support-layer summaries (note: empty `snr`, `'Weak / Noise'` classification) |
| `predictor_correlation.csv` & `predictor_vif.csv` | Era 2 | 5×5 / 5 | `593 B` / `190 B` | Multicollinearity diagnostics (all VIF `1.10–2.71`) |
| `phase2_summary.json` | Era 1 | — | `107,044 B` | Precomputed JSON fallback (`windowYears: 3`, `113` sustained / `87` not sustained) |

---

## 4. Phase 3 Analytical Artifacts (`data/outputs/phase3/`, Taxonomy A `v1`)

| Artifact | Era | Rows | Size / Fingerprint | Schema / Purpose |
|---|---|---:|---|---|
| `phase3_scored_clusters.parquet` | Era 2 | 200 | `92,413 B` (`6739ce05d798e87d...`) | 25 cols: `cluster_label`, 5 early features, `cluster_name`, `sample_title`, `top_terms: VARCHAR[]`, `birth_year`, 3 predictions, 3 dense ranks, 3 pct ranks, `growth_potential_score`, `growth_potential_rank`, 4 band columns |
| `phase3_cluster_embeddings.parquet` | Era 2 | 200 | `725,764 B` (`c47eeb738dccd392...`) | `cluster_label: BIGINT`, `cluster_name: VARCHAR`, `top_terms: VARCHAR[]`, `embedding_text: VARCHAR`, `embedding: DOUBLE[]` (384-d) |
| `phase3_search_base.parquet` | Era 2 | 200 | `161,391 B` (`06edb33ab41c45b3...`) | `cluster_label`, `cluster_name`, `top_terms: VARCHAR[]`, `sample_title`, `summary_band`, `search_text`, `search_text_lower` |
| `phase3_sim_scoring_base.parquet` | Era 2 | 200 | `67,862 B` (`165d26d07e061e61...`) | `2021–2023` simulation slice features + cluster metadata (`9` cols) |
| `phase3_base_df.parquet` | Era 2 | 200 | `72,335 B` (`28b10606bbd64091...`) | Phase 2 features joined with cluster metadata (`12` cols) |
| `phase3_leaderboard.csv` | Era 2 | 200 | `109,840 B` | Ranked export of all 200 scored clusters (code comments inaccurately say top-50) |
| `phase3_model_coefficients.csv` | Era 2 | 15 | `713 B` (`147ed03b72b4c751...`) | `feature`, `model_name` (`survival`/`impact`/`quality`), `coefficient` |
| `phase3_survival_roc_points.csv` | Era 2 | — | `3,652 B` | Training survival ROC curve coordinates |
| `phase3_training_summary.json` | Era 2 | — | `357 B` (`58320a76678efb81...`) | `{ training_rows: 198, feature_columns[5], survival_auc_roc_training: 0.82745, birth_year_note, scoring_note }` |
| `phase3_scored_candidates.parquet` & `phase3_summary.json` | **Era 1 (Legacy Synthetic)** | 200 / 50 | `19,462 B` / `22,638 B` | Legacy startup-placeholder schema (`feature_funding_y0_2`, `feature_team_size`, `pred_empire_value`, `pred_diamond_rating`, `confidence_flag`) — retained only for `/api/health` & fallback |
| `feature_scaler.joblib`, `model_{survival,impact,quality}.joblib` | Era 2 | — | `1055 B / 911 B / 593 B / 593 B` | Serialised scikit-learn `StandardScaler`, `LogisticRegression`, `Ridge` models |
| `model_{empire,diamond}.joblib` | Era 1 | — | `921 B / 921 B` | Legacy Era 1 Ridge models |

---

## 5. Raw Data, Lookup Files & Unused Legacy Schema

- **`data/raw/g_cpc_title.tsv`:** `110,653,644` bytes (~110.7 MB) — USPTO CPC title lookup table (now gitignored).
- **`data/cpc_titles.json`:** `72,394` bytes (locally modified vs Git `15,481` bytes) — static CPC subclass title map imported by `constants/cpcLabels.ts`.
- **`prisma/schema.prisma` (Legacy Unused):** Defines 4 MongoDB collections (`PatentsRaw`, `IngestMetrics`, `ValidationErrorLog`, `DatasetMetadata`); unused at runtime (`lib/db.ts` replaces Prisma with filesystem JSON reads).

---

## 6. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
### O04A.6 Newly Established SHA-256 Fingerprints (2026-12-13)

> [!NOTE]
> These 11 SHA-256 hashes were newly computed in `O04A.6` (`hashlib.file_digest`) for previously unhashed major artifacts and databases. They establish a cryptographic baseline going forward; they do **not** prove historical files were unchanged prior to `O04A.6` (except where size and `mtime` match `V1.0` records). `data/outputs/phase1/app_lookups/phase1_patent_lookup.parquet` (`3.11 GB`) remains metadata-only.

| Artifact | Size (bytes) | Mtime (UTC) | SHA-256 (O04A.6 Baseline) |
|---|---|---|---|
| `data/projectDuckDB.duckdb` | `1059074048` | `2026-04-11T16:33:48Z` | `7748e6fac52d0aa7bd64074166c20c512f0a371aec716352a4d82b040e3e29f6` |
| `data/outputs/phase1/phase1_summary.json` | `1098202` | `2026-04-11T10:05:34Z` | `6470b040c81b577c1cc8d0c773fbe9f6f172fd0b03159d6ad0309d1e8515244c` |
| `data/outputs/phase1/app_lookups/phase1_patent_cpc.parquet` | `92196330` | `2026-04-11T12:08:19Z` | `db6a6db392acd7d5e3725fe66e421bad62eb8f9260b748a931a5ce38ed4b6a5a` |
| `data/outputs/phase1/mpnet/mpnet_cluster_assignments.parquet` | `351340322` | `2026-03-30T06:20:28Z` | `b59b3566016d48f9c2e97f6ee113cac6c8a9fb2353fcbae6dccd26c7c282ac9f` |
| `data/outputs/phase1/tfidf/tfidf_cluster_assignments.parquet` | `351381078` | `2026-03-30T07:52:32Z` | `81844482f9145e1db3b1f0d9e8428a268d674affa58a041da32be71e1d1feff9` |
| `data/outputs/phase2/patent_citation_counts.parquet` | `73683367` | `2026-03-19T15:27:46Z` | `25d2dca428caaadf968bcd6f90f3f37503c351496697d121290c382895e1cfea` |
| `data/outputs/phase2/phase2_summary.json` | `107044` | `2026-03-01T10:12:15Z` | `4ebc6420b2e2854c7b0ac19958089e377c54f28eb8680d8a79d9a6ed792efe61` |
| `data/outputs/phase3/feature_scaler.joblib` | `1055` | `2026-03-27T18:13:58Z` | `9ac96a0d23ac8ffdcfd2417082f4f0ed0d2f80d58d10590bad13a9eb1d6f4685` |
| `data/outputs/phase3/model_survival.joblib` | `911` | `2026-03-27T18:13:58Z` | `524aa281c31cc8b884b7edca75d6de7d9bcf442eb9ec79cf5aad5518be1ac5ad` |
| `data/outputs/phase3/model_impact.joblib` | `593` | `2026-03-27T18:13:58Z` | `03a5148403fbd67e9569f2fad351374064cb7a9eb5feb7c5b5aac24b3d41a7ba` |
| `data/outputs/phase3/model_quality.joblib` | `593` | `2026-03-27T18:13:58Z` | `90b34f19232bc545fbf342ee280cbf8b0ebe1e12734f98c987d6407f1a50d838` |

---

| V1.0 | 2026-12-13 | D00 Baseline Assessment | Captured full schemas, row counts, file sizes, timestamps, SHA-256 fingerprints, and taxonomy drift across all DuckDB, Parquet, CSV, JSON, and Joblib artifacts. |
| V1.1-cand (O04A) | 2026-12-13 | O04A Blocker Remediation | Recorded 11 newly established SHA-256 fingerprints for previously unhashed major artifacts and `data/projectDuckDB.duckdb` (`O04A.6`); `phase1_patent_lookup.parquet` remains metadata-only. |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Preserved historical MPNet summary at `data/outputs/phase1/mpnet/phase1_summary.mpnet.json` (`1,098,202 B`, `sha256=6470b040c81b577c1cc8d0c773fbe9f6f172fd0b03159d6ad0309d1e8515244c`) and generated canonical TF-IDF `data/outputs/phase1/phase1_summary.json` (`535,330 B`, `sha256=aa16ec818c7cbac0020e91935092b60b814e2246e570162c2a120e61e9d1b5f2`, `v2-tfidf-2026-03-30T07:51:58.693275`, `200` clusters, `9,361,444` patents). |
| V1.2-cand (O06B) | 2026-12-13 | O06B Phase 2 Path A | Added versioned Taxonomy C Path A Phase 2 run under `data/outputs/phase2/runs/v2-tfidf-pathA-20261213/` (`21` artifacts including `phase2_cluster_year_citation_metrics.parquet`, `phase2_features.parquet`, inference/anchor CSVs, `CR-016` populated SNR CSVs, 4 `.joblib` models, `phase2_summary.json`, `phase2_model_metadata.json`, `phase2_manifest.json`). Historical Taxonomy A `data/outputs/phase2/*` untouched. |
| V1.2-cand (O06C) | 2026-12-13 | O06C Phase 2 Integration | Added manifest pointer `data/outputs/phase2/active_run.json` selecting `v2-tfidf-pathA-20261213` (`expectedTrack: tfidf`, `expectedPhase1RunId: v2-tfidf-2026-03-30T07:51:58.693275`); historical Taxonomy A files preserved untouched. |
| V1.2-cand (O07A) | 2026-12-13 | O07A Phase 3 Path A | Added versioned canonical Taxonomy C Phase 3 run under `data/outputs/phase3/runs/v2-tfidf-pathA-20261213/` (`12` artifacts including `phase3_scored_clusters.parquet`, `phase3_cluster_embeddings.parquet`, `phase3_leaderboard.csv`, `phase3_summary.json`, `phase3_model_metadata.json`, `phase3_manifest.json` with SHA-256 hashes). Historical Taxonomy A `data/outputs/phase3/*` untouched. |
| V1.2-cand (O07B) | 2026-12-13 | O07B Phase 3 Integration | Added manifest pointer `data/outputs/phase3/active_run.json` selecting `v2-tfidf-pathA-20261213` (`expectedTrack: tfidf`, `expectedPhase1RunId: v2-tfidf-2026-03-30T07:51:58.693275`, `expectedPhase2RunId: v2-tfidf-pathA-20261213`, `expectedEmbeddingModel: Xenova/all-MiniLM-L6-v2`); historical Taxonomy A files preserved untouched; `Phase3Summary` and `Phase3ClusterDetail` extended with `provenance` and `titlesSource: 'projectDuckDB_phase1_cluster_assignments'`. |
| V1.2-cand (O08A) | 2026-12-13 | O08A Release Remediation | Verified `D1004782` (`2023`, Cluster `143`, `'Instrument handle'`) in `phase1_cluster_assignments`; documented full `9,361,444`-patent corpus composition: `8,451,584` utility (`90.28%`), `852,407` design (`9.11%`), `32,949` plant (`0.35%`), `21,736` reissue (`0.23%`), `2,768` other (`0.03%`). |
