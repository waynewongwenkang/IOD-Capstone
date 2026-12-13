# Functional Specifications — V1.0 As-Is Baseline

| Field | Value |
|---|---|
| **Document ID** | `DOC-FS-001` |
| **Version** | `V1.0` (As-Is Baseline) |
| **Date** | 2026-12-13 |
| **Status** | Baseline Captured |
| **Scope** | Implemented functionality across Phases 1–3, Dashboard/Visualisation, Semantic Search, Data Retrieval/Drilldown, and Application Services |

---

## 1. Phase 1 — Technology Identification

### `FS-1.1` Phase 1 Summary Retrieval (`GET /api/phase1/summary` & `getPhase1Summary()`)
- **Requirement ID:** `FR-01`, `DR-01`, `DR-02`
- **Purpose:** Serve corpus-level totals, year coverage, cluster metadata, top terms, and annual growth series for all 200 clusters.
- **Inputs:** Optional query param `?live=1|true` (on API route).
- **Processing Logic:**
  - `lib/phase1-service.ts` (`getPhase1Summary`) attempts live DuckDB query against `data/outputs/phase1/phase1.duckdb` or root Parquet files (`growth_series.parquet`, `cluster_assignments.parquet`, `top_terms_by_cluster_tfidf.parquet`); on error, falls back to reading `data/outputs/phase1/phase1_summary.json`.
  - `app/api/phase1/summary/route.ts` reads `phase1_summary.json` directly by default, or attempts live DuckDB when `?live=1|true`.
- **Decision Rules:** If `phase1.duckdb` is absent, try root Parquet files; if DuckDB fails in `getPhase1Summary()`, log warning and fall back to JSON.
- **Outputs:** `ApiResponse<Phase1Summary>` (`totalClusters: 200`, `totalPatents: 9361444`, `yearRange: { start: 1976, end: 2025 }`, `clusters[]`).
- **Dependencies:** `data/outputs/phase1/phase1_summary.json` (actual active source — exported from **MPNet v2** track), `duckdb` Node package.
- **Exceptions & Error Handling:** `PHASE1_NOT_READY` (ENOENT), `PHASE1_READ_ERROR`, `DUCKDB_NOT_INSTALLED` (500), `PHASE1_LIVE_QUERY_FAILED` (500).
- **Implementation References:** `lib/phase1-service.ts`, `app/api/phase1/summary/route.ts`, `app/components/pages/Phase1Section.tsx`.
- **Validation Status:**
  - Default JSON path: **Confirmed & Tested** (`HTTP 200`, `469,982` bytes; 14/14 unit tests in `__tests__/unit/phase1-service.test.ts`).
  - `?live=1` mode: **Confirmed Defect (`CR-003`)** — fails with `HTTP 500` because flat root `data/outputs/phase1/*.parquet` and `phase1.duckdb` do not exist.

### `FS-1.2` Phase 1 Year Totals (`GET /api/phase1/year-totals`)
- **Requirement ID:** `FR-01`
- **Purpose:** Return total patent counts across all clusters per year (`1976–2025`) to compute range share percentages in the Phase 1 explorer.
- **Inputs:** None.
- **Processing Logic:** Attempts DuckDB `read_parquet('data/outputs/phase1/growth_series.parquet')`; on failure, aggregates `growthSeries` across all clusters in `data/outputs/phase1/phase1_summary.json`.
- **Decision Rules:** Fallback to JSON whenever Parquet read fails.
- **Outputs:** `ApiResponse<{ year: number; total_all: number }[]>`.
- **Dependencies:** `data/outputs/phase1/phase1_summary.json`.
- **Exceptions & Error Handling:** `UNAVAILABLE` (500) if both Parquet and JSON fail.
- **Implementation References:** `app/api/phase1/year-totals/route.ts`, `app/components/blocks/Phase1AnalysisPage.client.tsx`.
- **Validation Status:** **Implemented (Fallback Active)** — always falls back to `phase1_summary.json` due to absent root `growth_series.parquet`.

### `FS-1.3` Phase 1 Cluster Drilldown (`GET /api/phase1/cluster/[id]/drilldown`)
- **Requirement ID:** `FR-02`, `NFR-01`, `NFR-02`
- **Purpose:** Return cluster name, top terms, top-10 CPC tokens with frequency, and up to 10 sample patents for a selected cluster (optionally filtered to a single year).
- **Inputs:** Path param `id` (integer cluster ID); optional query param `year` (integer).
- **Processing Logic:** Executes 4 parameterized SQL queries via `queryProjectDuckDB()` against `data/projectDuckDB.duckdb` (`READ_ONLY`): `phase1_cluster_assignments` (name), `phase1_top_terms` (pipe-delimited terms parsed by `parseTopTerms`), `phase1_cluster_assignments LEFT JOIN phase1_patent_lookup LEFT JOIN phase1_patent_cpc` (10 sample patents), and `phase1_cluster_assignments INNER JOIN phase1_patent_cpc` (top-10 CPC frequencies).
- **Decision Rules:** Reject non-numeric `id` (`400 INVALID_ID`) or non-integer `year` (`400 INVALID_YEAR`). Cast all DuckDB `BIGINT` values via `Number(...)`. Strip trailing score suffixes and split pipe-delimited terms (`|`).
- **Outputs:** `{ success: true, data: { clusterId, clusterName, topTerms, topCpcTokens: [{ token, freq }], samplePatents: [{ patent_id, year, title, abstract: '', cpc_tokens }] } }`.
- **Dependencies:** `lib/project-duckdb.ts`, `data/projectDuckDB.duckdb` (`track: 'tfidf'`).
- **Exceptions & Error Handling:** `INVALID_ID` (400), `INVALID_YEAR` (400), `QUERY_FAILED` (500).
- **Implementation References:** `app/api/phase1/cluster/[id]/drilldown/route.ts`, `app/components/blocks/ClusterDrilldown.client.tsx`.
- **Validation Status:** **Confirmed & Tested** (Cluster 68 `year=2020`: `HTTP 200`, `1057ms`, `10` terms, `10` CPC tokens, `10` sample patents). **Known Caveat (`CR-001`):** `projectDuckDB.duckdb` uses the **v2 TF-IDF** taxonomy, whereas `phase1_summary.json` uses the **v2 MPNet** taxonomy.

### `FS-1.4` Phase 1 Range-Aware Cluster Drilldown (`GET /api/phase1/cluster/[id]/range-drilldown`)
- **Requirement ID:** `FR-02`, `NFR-01`, `NFR-02`
- **Purpose:** Return range-scoped KPIs, top terms, top-10 CPC 4-char subclasses (with `cpc_lookup` titles and all-time totals), and up to 10 sample patents for the Phase 1 Technology Cluster Explorer.
- **Inputs:** Path param `id`; optional query params `startYear`, `endYear` (integers; default to cluster min/max years).
- **Processing Logic:** Queries `data/projectDuckDB.duckdb` via `queryProjectDuckDB()`:
  1. `phase1_cluster_assignments` for `clusterName`.
  2. `phase1_growth_series` for cluster year series → computes `allTimeCount`, `rangeCount`, `peakYear`, `yoy`, `yoyPct`.
  3. `phase1_growth_series` sum across all clusters in `[effStart, effEnd]` → `rangeTotalAll` and `sharePct`.
  4. `phase1_top_terms` → `topTerms`.
  5. `phase1_cluster_assignments INNER JOIN phase1_patent_cpc LEFT JOIN cpc_lookup` → top-10 4-char CPC subclasses in range + second query for all-time totals of those subclasses.
  6. `phase1_cluster_assignments LEFT JOIN phase1_patent_lookup LEFT JOIN phase1_patent_cpc` → up to 10 sample patents.
- **Decision Rules:** `sharePct = round((rangeCount / rangeTotalAll) * 10000) / 100`; `yoyPct` requires `prevRow.count > 0`; CPC subclass normalized via `UPPER(SUBSTR(cpc_code, 1, 4))` with `LENGTH >= 4`.
- **Outputs:** `{ success: true, data: { clusterId, clusterName, kpi: { rangeCount, rangeTotalAll, sharePct, yoy, yoyPct, peakYear, allTimeCount, startYear, endYear }, topTerms, topCpcCodes, samplePatents } }`.
- **Dependencies:** `lib/project-duckdb.ts`, `data/projectDuckDB.duckdb`.
- **Exceptions & Error Handling:** `INVALID_ID` (400), `INVALID_RANGE` (400), `QUERY_FAILED` (500).
- **Implementation References:** `app/api/phase1/cluster/[id]/range-drilldown/route.ts`, `app/components/blocks/Phase1AnalysisPage.client.tsx`.
- **Validation Status:** **Confirmed & Tested** across 6 clusters (`68`, `0`, `1`, `10`, `50`, `195`) and 6 date ranges (`846ms–2452ms`, all returning non-zero counts, 10 terms, 10 CPC codes, 10 sample patents). **Known Caveats:** Taxonomy mismatch vs `phase1_summary.json` (`CR-001`), `abstract` is always `''` (omitted from `phase1_patent_lookup` table in DuckDB), and `Phase1AnalysisPage.client.tsx:464–513` loops 10× expecting random samples though query is deterministic (`CR-008`).

### `FS-1.5` Legacy Phase 1 Cluster Sample & Details Routes (`GET /api/phase1/cluster/[id]` & `/details`)
- **Requirement ID:** `FR-02`
- **Purpose:** Return a single sample patent (`/cluster/[id]`) or cluster summary + sample (`/cluster/[id]/details`).
- **Inputs:** Path param `id`.
- **Processing Logic:** Queries non-existent `data/outputs/phase1/phase1.duckdb` or root Parquet files (`cluster_assignments.parquet`, `top_terms_by_cluster_tfidf.parquet`, `growth_series.parquet`).
- **Implementation References:** `app/api/phase1/cluster/[id]/route.ts`, `app/api/phase1/cluster/[id]/details/route.ts`.
- **Validation Status:** **Confirmed Defect (`CR-003`)** — both fail with `HTTP 500 QUERY_FAILED` when `duckdb` is installed; `/cluster/[id]` also uses array parameter binding `[clusterId]` incompatible with Node `duckdb` spread args.

---

## 2. Phase 2 — Drivers of Sustained Growth

### `FS-2.1` Phase 2 Summary Retrieval (`GET /api/phase2/summary` & `getPhase2Summary()`)
- **Requirement ID:** `FR-03`, `FR-04`, `AR-02`, `AR-03`, `AR-04`
- **Purpose:** Serve cluster-level early features, outcome labels, model coefficients, performance metrics, hypothesis tests, and rolling anchor results.
- **Inputs:** None.
- **Processing Logic:** `lib/phase2-service.ts` resolves contract-first files in `data/outputs/phase2/`:
  - Reads `phase2_features.parquet` (or fallback `phase2_features_complete.parquet`) via DuckDB (`phase2.duckdb` `READ_ONLY` or `:memory:`), attempting optional LEFT JOIN with missing `data/outputs/phase1/cluster_names_v2_tfidf.parquet` (so `cluster_name` is always `null`).
  - Parses CSVs in JS (`phase2_coefficients.csv` / `phase2_model_coefficients.csv`, `phase2_performance.csv` / `phase2_model_performance.csv`, `phase2_hypothesis_tests.csv`, `phase2_hypothesis_summary.csv`, `phase2_anchor_results.csv`).
  - Falls back to `data/outputs/phase2/phase2_summary.json` if live reads fail.
- **Decision Rules:** Hardcodes `windowYears: 3`. Computes `sustainedCount`/`notSustainedCount` from feature rows. Derives `h1Supported` from `early_scale` and `h2Supported` from `early_growth_slope` (`pValue < 0.05` & `Reject H0`).
- **Outputs:** `ApiResponse<Phase2Summary>` augmented with `source: 'live' | 'json_fallback'`.
- **Dependencies:** `data/outputs/phase2/*`, `duckdb`.
- **Exceptions & Error Handling:** `PHASE2_NOT_READY` (503), `PHASE2_READ_ERROR` (500).
- **Implementation References:** `lib/phase2-service.ts`, `app/api/phase2/summary/route.ts`, `app/components/pages/Phase2Section.tsx`, `app/components/phases/Phase2DriversSummary/*`.
- **Validation Status:** **Confirmed & Tested** (`HTTP 200`, `81,270` bytes; UI verified on `/` and `/dashboard`). **Known Defects:** `cluster_name` always `null`; `h1Supported`/`h2Supported` logic contradicts `constants/analysis.ts` and `phase2-findings-service.ts` (`CR-006`).

### `FS-2.2` Phase 2 Formal Findings & Anchor Stability (`GET /api/phase2/findings`, `GET /api/phase2/analysis`, `lib/phase2-findings-service.ts`)
- **Requirement ID:** `FR-04`, `AR-04`
- **Purpose:** Serve structured two-layer focal inference (`H1 Momentum`, `H2 Scale`, `H3 Quality`), L1/L2 modal breakdowns, and rolling calendar-anchor stability (1976–2015).
- **Inputs:** None for `/findings`; query `?model=H1|H2|H3` for `/analysis`.
- **Processing Logic:**
  - `loadArtifactsViaDuckDB()` opens `data/outputs/phase2/phase2.duckdb` (`READ_ONLY`), probes views (`p2_focal_inference`, `p2_coefficients_raw`, `p2_coefficients_std`, `p2_performance`), and falls back to `read_csv_auto()` on the corresponding CSVs in `data/outputs/phase2/`.
  - `getSupportingInsightsData()` reads `phase2_coefficients.csv`, `phase2_anchor_results.csv`, `phase2_anchor_inference.csv`, and `phase2_signal_summary.csv` directly via `fs.readFile` + line-split CSV parsing.
- **Decision Rules:** Two-sided significance at `α = 0.05` (`significant_95_two_sided`) and `α = 0.01` (`significant_99_two_sided`); anchor stability aggregates across `1976–2015` (39 valid L1 Logit anchors for Growth; 40 for Scale and Quality).
- **Outputs:** `ApiResponse<FindingsData>` (`/findings`); `{ success: true, data: { coefTable, perf, predictor, target, coefDebug } }` (`/analysis`).
- **Dependencies:** `data/outputs/phase2/phase2.duckdb`, `phase2_focal_inference.csv`, `phase2_anchor_inference.csv`, `phase2_coefficients_raw.csv`, `phase2_coefficients_standardized.csv`, `phase2_performance.csv`, `phase2_anchor_results.csv`.
- **Exceptions & Error Handling:** `/findings` returns `FINDINGS_LOAD_FAILED` (500); `/analysis` returns plain-string errors `'invalid-model'` (400) / `'failed-loading-artifacts'` (500) — **violates `ApiResponse` object error schema (`CR-009`)**.
- **Implementation References:** `lib/phase2-findings-service.ts`, `app/api/phase2/findings/route.ts`, `app/api/phase2/analysis/route.ts`, `app/components/phases/Phase2/FindingsBlock.tsx`.
- **Validation Status:** **Confirmed & Tested (UI)** on `/` (H1 `β=0.041`, H2 `β=0.833`, H3 `β=0.192`, View Analysis modal, Anchor Stability `11/39`, `40/40`, `40/40`). **Known Issues:** No unit tests; `phase2.duckdb` has a stale 5th view throwing Binder Error when enumerated; unconditional debug `console.log` calls (`CR-010`).

---

## 3. Phase 3 — Assessment of Emerging Technologies

### `FS-3.1` Phase 3 Summary & Leaderboard (`GET /api/phase3/summary` & `getPhase3Summary()`)
- **Requirement ID:** `FR-05`, `AR-05`, `BR-03`
- **Purpose:** Serve all 200 scored technology clusters (2021–2023 simulation slice), ranked leaderboard, model coefficients, survival ROC curve points, and training diagnostics.
- **Inputs:** None.
- **Processing Logic:** `lib/phase3-service.ts` queries `data/outputs/phase3/phase3_scored_clusters.parquet`, `phase3_model_coefficients.csv`, and `phase3_survival_roc_points.csv` via in-memory DuckDB (`:memory:`), merges `phase3_training_summary.json`, and sorts descending by `growth_potential_score`. Fallback 1: `phase3_leaderboard.csv`. Fallback 2: `phase3_summary.json`.
- **Decision Rules:** Hardcodes `windowYears: 3`. Computes `bandCounts` (`High`/`Medium`/`Low`) from `survival_band`.
- **Outputs:** `ApiResponse<Phase3Summary>` (`totalScored: 200`, `windowYears: 3`, `trainingSummary`, `bandCounts`, `leaderboard[200]`, `modelCoefficients[15]`, `rocPoints[]`).
- **Dependencies:** `data/outputs/phase3/phase3_scored_clusters.parquet`, `phase3_model_coefficients.csv`, `phase3_survival_roc_points.csv`, `phase3_training_summary.json`.
- **Exceptions & Error Handling:** `PHASE3_NOT_READY` (503), `PHASE3_READ_ERROR` (500).
- **Implementation References:** `lib/phase3-service.ts`, `app/api/phase3/summary/route.ts`, `app/components/pages/Phase3Section.tsx`, `app/components/phases/Phase3ScoringSummary/*`.
- **Validation Status:** **Confirmed & Tested** (`HTTP 200`, `153,672` bytes; UI verified on `/` and `/dashboard`: `#1 Footwear Soles and Components` GPS `99`, `82.7%` Survival AUC-ROC). **Known Caveat:** `ScoringValidationModal.tsx` displays hardcoded static metrics (`0.826`/`0.842`/`-0.319`) separate from `phase3_training_summary.json` (`0.8275`).

### `FS-3.2` Phase 3 Cluster Profile Detail (`GET /api/phase3/cluster/[id]`)
- **Requirement ID:** `FR-06`
- **Purpose:** Return detailed scoring breakdown, early features, top terms, and up to 5 representative patent titles for a clicked cluster in the Phase 3 leaderboard.
- **Inputs:** Path param `id` (non-negative finite integer).
- **Processing Logic:** Opens in-memory DuckDB and queries `data/outputs/phase3/phase3_scored_clusters.parquet` for scores/features; then checks `fileExists` on non-existent `data/outputs/phase1/top_terms_by_cluster_tfidf.parquet` and `data/outputs/phase1/cluster_assignments.parquet` to populate `topTerms` and `representativePatents`.
- **Decision Rules:** Reject invalid `id` (`400 INVALID_ID`), return `404 NOT_FOUND` if cluster absent from `phase3_scored_clusters.parquet`.
- **Outputs:** `ApiResponse<Phase3ClusterDetail>`.
- **Dependencies:** `data/outputs/phase3/phase3_scored_clusters.parquet` (exists; **already contains `top_terms` and `sample_title` columns!**), legacy root Phase 1 Parquets (absent).
- **Exceptions & Error Handling:** `INVALID_ID` (400), `NOT_FOUND` (404), `DUCKDB_NOT_AVAILABLE` (503), `DATA_NOT_READY` (503), `QUERY_FAILED` (500).
- **Implementation References:** `app/api/phase3/cluster/[id]/route.ts`, `app/components/phases/Phase3ScoringSummary/ClusterProfileDrawer.tsx`.
- **Validation Status:** **Confirmed Defect (`CR-002`)** — always returns `topTerms: []` and `representativePatents: []` because it checks missing Phase 1 paths instead of reading `top_terms`/`sample_title` already stored in `phase3_scored_clusters.parquet`; `ClusterProfileDrawer.tsx:157` then overwrites preview terms with `[]`.

---

## 4. Semantic Search

### `FS-4.1` Phase 3 Semantic Similarity Search (`GET /api/phase3/search` & `lib/embedder.ts`)
- **Requirement ID:** `FR-07`, `AR-05`, `NFR-03`
- **Purpose:** Embed a free-text query locally into a 384-dimensional L2-normalised vector and retrieve top-`K` semantically closest technology clusters via cosine distance.
- **Inputs:** Query params `q` (string, max 200 chars; empty returns `results: []`), `limit` (int `1–20`, default `8`).
- **Processing Logic:**
  1. `embedText(rawQ)` loads singleton `@xenova/transformers` pipeline (`Xenova/all-MiniLM-L6-v2`, cached in `.cache/transformers`, `pooling: 'mean'`, `normalize: true`).
  2. Formats vector via `vecToSqlLiteral(vec)` (`[...]::FLOAT[384]`).
  3. Opens in-memory DuckDB, runs `INSTALL vss; LOAD vss;`, computes `array_cosine_distance(e.embedding::FLOAT[384], <vec>)` against `data/outputs/phase3/phase3_cluster_embeddings.parquet`, LEFT JOINs `phase3_leaderboard.csv` and `phase3_search_base.parquet`, orders ascending by distance (`similarity = 1 - distance`), and returns top `limit` rows.
- **Decision Rules:** Whitespace-only query short-circuits with `results: []`. `TRANSFORMERS_OFFLINE=1` disables remote Hugging Face fetches and enforces local cache loading.
- **Outputs:** `ApiResponse<{ results: Phase3SemanticResult[]; query: string }>`.
- **Dependencies:** `@xenova/transformers`, `.cache/transformers/Xenova/all-MiniLM-L6-v2/*`, DuckDB `vss` extension, `phase3_cluster_embeddings.parquet`, `phase3_leaderboard.csv`, `phase3_search_base.parquet`.
- **Exceptions & Error Handling:** `EMBED_ERROR` (503), `DUCKDB_NOT_AVAILABLE` (503), `DATA_NOT_READY` (503), `SEARCH_ERROR` (500).
- **Implementation References:** `app/api/phase3/search/route.ts`, `lib/embedder.ts`, `app/components/phases/Phase3ScoringSummary/PseudoSemanticSection.tsx`.
- **Validation Status:** **Confirmed & Tested (Online & Offline)** after local cache setup via `scripts/dev-server.ps1`: `Battery` (`619ms`), `Artificial intelligence` (`135ms`), `Water treatment` (`131ms`), `Semiconductor` (`149ms`) all return `HTTP 200` with 5 results in offline mode (`TRANSFORMERS_OFFLINE=1`).

---

## 5. Dashboard & Visualisation

### `FS-5.1` Main Research Narrative Page (`/`)
- **Requirement ID:** `BR-01`, `FR-01`–`FR-07`, `NFR-04`
- **Purpose:** Present the linear research story (`IntroSection` → `Phase1Section` → `Phase2Section` → `Phase3Section`) with fixed right-hand `SectionNav` (22 section anchors, keyboard navigation, zoom controls).
- **Implementation References:** `app/page.tsx`, `app/components/layout/NavBar.tsx`, `app/components/ui/SectionNav.tsx`, `app/components/pages/*`.
- **Validation Status:** **Confirmed & Tested (Browser)** — renders all 4 sections cleanly with zero console errors. **Known Minor Defects:** `/images/hero-poster.jpg` 404 (`CR-007`); duplicate CSS `border` key in `IntroSection.tsx:221,226`.

### `FS-5.2` Multi-Phase Analytical Dashboard (`/dashboard`)
- **Requirement ID:** `FR-08`, `NFR-04`
- **Purpose:** Server-rendered dashboard invoking `getPhase1Summary()`, `getPhase2Summary()`, and `getPhase3Summary()` in parallel, combining `ShadcnDashboardBlock` (multi-select cluster sidebar persisted to `localStorage`, Overview/Top-10/Histogram tabs, `ClusterDrilldown`), `Phase1ClusteringSummary`, `Phase2DriversSummary`, and `Phase3ScoringSummary`.
- **Implementation References:** `app/dashboard/page.tsx`, `app/components/blocks/ShadcnDashboardBlock.tsx`, `app/components/phases/Phase2DriversSummary/*`, `app/components/phases/Phase3ScoringSummary/*`.
- **Validation Status:** **Confirmed & Tested (Browser & Jest)** — `HTTP 200` with real Phase 1–3 data; keyboard integration test passes. **Known Defects:** Unlinked from `NavBar`; visual overlap between `ClusterDrilldownPanel` and line chart legend (`CR-007`); `Phase1ClusteringSummary` ignores `showTop5`/`showGrowth` props.

---

## 6. Application & Platform Services

### `FS-6.1` Notebook Viewer & Download (`/notebooks`, `/notebooks/[name]`, `GET /api/notebooks/[name]`)
- **Requirement ID:** `FR-09`
- **Purpose:** Discover `.ipynb` files under `notebooks/` (depth ≤ 1), encode relative paths as base64url IDs, render markdown (via zero-dependency `lib/markdown.ts` with HTML/XSS escaping), code, and outputs server-side, and support `?raw=1` binary downloads.
- **Exceptions & Error Handling:** `safeAbsPath` prevents directory traversal; returns `400` / `404` with plain-string `error` (**violates `ApiResponse` object error schema, `CR-009`**).
- **Implementation References:** `lib/notebook-service.ts`, `lib/markdown.ts`, `app/notebooks/page.tsx`, `app/notebooks/[name]/page.tsx`, `app/api/notebooks/[name]/route.ts`.
- **Validation Status:** `lib/markdown.ts` unit-tested (`__tests__/unit/markdown.test.ts`); routes implemented, untested by Jest.

### `FS-6.2` Health, Metrics, Metadata & Legacy Ingest Stub
- **Requirement ID:** `FR-10`, `EX-04`, `NFR-06`
- **Endpoints:**
  - `GET /api/health`: Checks `outputExists` for `phase1/phase1_summary.json`, `phase2/phase2_summary.json`, `phase3/phase3_summary.json`; returns `200` (`healthy`) or `206` (`degraded`) with `version: '3.0.0'`. (Confirmed `200`, `141` bytes.)
  - `GET /api/metrics`: Returns per-phase readiness and Phase 1 totals from `phase1_summary.json`.
  - `GET /api/data/metadata`: Returns hardcoded static `DatasetMetadata` (`lib/metadata-service.ts` — returns `timeCoverage.end: 2024`, contradicting `2025` elsewhere; `CR-007`).
  - `POST /api/ingest/patents`: Intentionally returns `501 NOT_IMPLEMENTED` (verified by `__tests__/integration/ingest-api.test.ts`).
- **Implementation References:** `app/api/{health,metrics,data/metadata,ingest/patents}/route.ts`, `lib/{db,metadata-service,ingest-service,schemas,logger,auth,errors}.ts`.

---

## 7. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Documented implemented functional specifications across all 17 API routes, 15 `lib/` services, and active pages/components. |
| V1.1-cand | 2026-12-13 | O03 V1.1 Rectification | Updated `FS-1.1` (`?live=1` via `projectDuckDB`), `FS-1.3`/`FS-1.4`/`FS-1.5` (`409 TAXONOMY_MISMATCH` safeguard & `projectDuckDB` routing), `FS-3.2` (Phase 3 self-contained `top_terms` & `sample_title` from `phase3_scored_clusters.parquet`), `FS-6.1`/`FS-2.2` (`ApiResponse` error envelopes), and `FS-6.2` (`metadata-service` `end: 2025`). |
| V1.1-cand (O04A) | 2026-12-13 | O04A Blocker Remediation | Updated `FS-1.1` (added `taxonomyTrack` & `analyticalRunId` provenance), `FS-1.3`–`FS-1.5` (strict fail-closed `checkTaxonomyCompatibility`: `400 MISSING_TAXONOMY_CONTEXT` / `INVALID_TAXONOMY_PARAM`, `404 CLUSTER_NOT_FOUND`, `409 TAXONOMY_MISMATCH` for track/runId/name, `503 PROVENANCE_UNAVAILABLE`, `standalone=1` opt-in), and `FS-3.2` (`patent_id: null`, `year: null`, `titlesSource: 'phase3_scored_clusters_sample_title'`). |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Restored `data/outputs/phase1/phase1_summary.json` to canonical Taxonomy C (`tfidf`, `v2-tfidf-2026-03-30T07:51:58.693275`), preserved MPNet copy (`mpnet/phase1_summary.mpnet.json`), enforced `expectedTrack` AND `expectedRunId` on contextual cluster endpoints, and resolved `CR-018` (`DEF-O04B-01`–`07`, `O05.4` deterministic narrative + `2025` caveat). |
| V1.2-cand (O06C) | 2026-12-13 | O06C Phase 2 Integration | Integrated canonical Phase 2 Path A run (`v2-tfidf-pathA-20261213`) via manifest-driven `data/outputs/phase2/active_run.json` & `lib/phase2-run.ts` across `FS-2.1` & `FS-2.2` (`lib/phase2-service.ts`, `lib/phase2-findings-service.ts`, `/api/phase2/*`, `Phase2DriversSummary/*`, `FindingsBlock.tsx`); fail-closed `503 PHASE2_RUN_UNAVAILABLE` / `409 TAXONOMY_MISMATCH`; surfaced Path A limitations & `anchor_year = 2007` omission. |
| V1.2-cand (O07B) | 2026-12-13 | O07B Phase 3 Integration | Integrated canonical Phase 3 Path A run (`v2-tfidf-pathA-20261213`) via manifest-driven `data/outputs/phase3/active_run.json` & `lib/phase3-run.ts` across `FS-3.1`, `FS-3.2`, `FS-4.1`, and `FS-6.2` (`lib/phase3-service.ts`, `/api/phase3/{summary,cluster/[id],search}`, `/api/{health,metrics}`, `Phase3Section.tsx`, `Phase3ScoringSummary/*`, `ClusterProfileDrawer.tsx`); removed obsolete Phase 3 Taxonomy A boundary warnings in Phase 2 (`FindingsBlock.tsx`, `Phase2DriversSummary/index.tsx`); surfaced `"Historical Methodology Reproduction — Path A"` provenance and limitations; aligned all three active phases on Taxonomy C (`tfidf`). |
| V1.2-cand (O08A) | 2026-12-13 | O08A Release Remediation | Remediated `F-O08-01` (`ScoringValidationModal.tsx` now consumes live active Phase 2/3 metrics with `'Unavailable'` fallback), `F-O08-02` (`dynamic = 'force-dynamic'` on `/`, `/dashboard`, `/api/{health,metrics,phase2/summary,phase3/summary}`), `F-O08-03` (`requirements.txt` + `README.md` recovery guide), `F-O08-04` (removed absolute no-future-data claim in `Phase3Section.tsx`), and `O08A.5` (`D1004782` design patent & corpus composition clarification). |
