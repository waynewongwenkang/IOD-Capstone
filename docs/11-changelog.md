# Version Changelog & V1.0 As-Is Baseline Snapshot

| Field | Value |
|---|---|
| **Document ID** | `DOC-CHG-001` |
| **Current Baseline Version** | `V1.0` — As-Is Baseline |
| **Baseline Capture Date** | 2026-12-13 |
| **Versioning Convention** | `V1.0` (As-Is Baseline) → `V1.x` (Approved defect fixes, UX/API/data-alignment updates preserving methodology) → `V2.0` (Approved analytical methodology or dataset/model retraining changes) |

---

## `V1.1` — Technical Rectification & Canonical TF-IDF Restoration Candidate (**`O05` Complete — Pending Final Sign-off**, 2026-12-13)

- **O05 Scope (`CR-001` Phase 1 + `CR-018`):** Restored Phase 1 to canonical Taxonomy C (`v2 TF-IDF`, `v2-tfidf-2026-03-30T07:51:58.693275`) across `data/outputs/phase1/phase1_summary.json` (`535,330 B`, `sha256=aa16ec818c7cbac0020e91935092b60b814e2246e570162c2a120e61e9d1b5f2`) and `data/projectDuckDB.duckdb`, while preserving the historical MPNet summary at `data/outputs/phase1/mpnet/phase1_summary.mpnet.json` (`1,098,202 B`, `sha256=6470b040c81b577c1cc8d0c773fbe9f6f172fd0b03159d6ad0309d1e8515244c`).
- **Key Changes:**
  - `O05.1`: Enforced both `expectedTrack` AND `expectedRunId` on contextual Phase 1 cluster endpoints (`lib/project-duckdb.ts`); track-only requests now return `400 MISSING_TAXONOMY_CONTEXT`.
  - `O05.2`–`O05.4`: Resolved `CR-018` (`DEF-O04B-01`–`07`) in `Phase1AnalysisPage.client.tsx` and `Phase1ClusteringSummary/index.tsx`: window-level brush release commit, dynamic titles/subtitles, true-range Top `N` ranking, unified legend ordering, real `"Reset range"` button, `showTop5`/`showGrowth` respect on `/dashboard`, gated `cpcChartData` logs, abort-guarded fetch completion, and deterministic data-driven `"Ranking pattern"` summary with `2025` incomplete caveat.
  - `O05.5`: Phase 2 and Phase 3 remain untouched on historical Taxonomy A (`v1 legacy`).
- **Verification:** `npm run type-check` = `0` errors; `npm test` = `20/20` suites (`252/252` tests passing); live API checks (`200` on `192`, `400` track-only, `409` mpnet, `404` `9999`, `200` Phase 3 `195` & offline search) passing.

---

## `V1.1` — Technical Rectification Candidate (**O04A Blocker Remediation Complete — Awaiting `O04B` Validation**, 2026-12-13)

- **O04A Scope:** Remediated all `3` release blockers (`RB-01`, `RB-02`, `RB-03`) and `5` non-blocking defects (`NBD-01`, `NBD-02`, `NBD-03` debug logging only, `NBD-04`, `NBD-05`) from [O04-v1.1-release-validation.md](audits/O04-v1.1-release-validation.md). `V1.1` is **not** declared released pending independent `O04B` validation.
- **Key Fixes:**
  - `RB-02` (`O04A.1`): Added `getProjectDuckDBProvenance()` & fail-closed `checkTaxonomyCompatibility()` in `lib/project-duckdb.ts`; added `enrichPhase1SummaryProvenance()` in `lib/phase1-service.ts`; updated `/api/phase1/summary` and all 4 `/api/phase1/cluster/[id]/*` routes to require `expectedTrack`/`expectedRunId` (or `standalone=1`), reject whitespace (`400 INVALID_TAXONOMY_PARAM`), return `404 CLUSTER_NOT_FOUND`, `409 TAXONOMY_MISMATCH`, and `503 PROVENANCE_UNAVAILABLE`.
  - `RB-01` (`O04A.2`): Propagated `taxonomyTrack` and `analyticalRunId` across `Phase1ClusteringSummary/index.tsx`, `Phase1AnalysisPage.client.tsx`, `ShadcnDashboardBlock.tsx`, and `ClusterDrilldown.client.tsx`; short-circuited fallback `useEffect`, cleared stale state on selection change, and disabled `"View Sample Patents"` on mismatch.
  - `RB-03` (`O04A.3`): Removed fabricated `patent_id: 'representative'` & `year: 2023` from `/api/phase3/cluster/[id]` and `ClusterProfileDrawer.tsx`; returns `patent_id: null`, `year: null`, `titlesSource: 'phase3_scored_clusters_sample_title'`.
  - `NBD-01`–`NBD-05` (`O04A.4`): Fixed `/dashboard` legend flex layout (`ShadcnDashboardChart.client.tsx`) and CPC card `overflow: 'hidden'`; removed double type casts in `phase2-model-outputs.test.ts`; gated debug logs in `FindingsBlock.tsx`, `phase2-findings-service.ts`, and `Phase1AnalysisPage.client.tsx`; added 11 adversarial tests in `taxonomy-compatibility.test.ts`; added `*.tsbuildinfo` to `.gitignore` and ran `git rm --cached tsconfig.tsbuildinfo`.
- **Verification:** `npm run type-check` = `0` errors; `npm test` = `20/20` suites (`252/252` tests passing); live API checks (`400`/`404`/`409`/`200` + offline `/api/phase3/search?q=Battery`) passing.
- **O04B.6 Explorer Audit ([O04B-final-release-validation.md](audits/O04B-final-release-validation.md)):** Independently verified interim taxonomy safeguards (`RB-01`/`RB-02` hold with zero cross-taxonomy substitution) and exact local metric/ranking math; logged `CR-018` for hardcoded Taxonomy A `"Ranking pattern"` narrative (`NAR-O04B-01`), stale parquet/TF-IDF prose (`NAR-O04B-02`), and 7 Explorer functional/UX defects (`DEF-O04B-01`–`DEF-O04B-07`). End-to-end Phase 1 drilldown restoration remains deferred to `O05`.

---

## `V1.1` — Technical Rectification Candidate (**HOLD — O04 Independent Validation Failed Release Gate**, 2026-12-13)

- **O04 Independent Validation Status ([docs/audits/O04-v1.1-release-validation.md](audits/O04-v1.1-release-validation.md)):** **HOLD** — Do not release until `3` confirmed release blockers are remediated:
  - `RB-01`: `Phase1AnalysisPage.client.tsx:714` fallback `useEffect` bypasses `TAXONOMY_MISMATCH` and shows TF-IDF security patents inside MPNet *Sports and Recreational Equipment* modal.
  - `RB-02`: API-level `checkTaxonomyCompatibility()` bypassable via omitted/whitespace params or non-existent cluster ID (`9999`), `/api/phase1/summary` omits `taxonomyTrack`, and name-only match is insufficient.
  - `RB-03`: `/api/phase3/cluster/[id]` fabricates `year: 2023` & `patent_id: 'representative'` and mislabels `titlesSource: 'phase1_cluster_assignments'`.
- **O04 Artifact Integrity:** `21/21` D00 cryptographic SHA-256 matches (`0` mismatches); `2` O03-only SHA-256 matches; `10` large/model files verified by size + mtime only.
- **Scope (`O03` / `D2`):** Track 1 technical, API, TypeScript, test, and taxonomy-safeguard fixes only. Zero analytical methodology, model, or dataset changes.
- **Implemented & Validated:**
  - `CR-001` (Guardrail): Added `checkTaxonomyCompatibility()` in `lib/project-duckdb.ts` and `409 TAXONOMY_MISMATCH` handling in `/api/phase1/cluster/[id]/*`, `Phase1AnalysisPage.client.tsx`, and `ClusterDrilldown.client.tsx` (`DEC-021`).
  - `CR-002`: Updated `/api/phase3/cluster/[id]` and `ClusterProfileDrawer.tsx` to read compatible Taxonomy A `top_terms` and `sample_title` directly from `phase3_scored_clusters.parquet`.
  - `CR-003`: Migrated `/api/phase1/summary?live=1`, `/api/phase1/cluster/[id]`, and `/api/phase1/cluster/[id]/details` to `lib/project-duckdb.ts`.
  - `CR-005`: Resolved all 28 TypeScript errors (`npm run type-check` = 0 errors) and fixed 3 failing Jest suites + added `__tests__/unit/taxonomy-compatibility.test.ts` (`npm test` = 20/20 suites, 245/245 tests passing).
  - `CR-007` / `CR-008` / `CR-009` / `CR-010` / `CR-011`: Fixed `/images/hero-poster.jpg` → `/images/hero-steve-jobs.jpg`, removed duplicate CSS `border`, updated `metadata-service.ts` `end: 2025`, removed 10× redundant HTTP loop in `Phase1AnalysisPage.client.tsx`, standardised `ApiResponse` error envelopes in `/api/notebooks/[name]` and `/api/phase2/analysis`, gated debug logs, and added `.tmp/` to `.gitignore`.
  - `O03.4`: Verified all 11 analytical artifact SHA-256 hashes and DB timestamps are 100% unchanged from `V1.0`.

---

## `V1.0` — As-Is Baseline (2026-12-13)

### 1. Git Repository Baseline
- **Branch:** `main`
- **Remote (`origin`):** `https://github.com/waynewongwenkang/IOD-Capstone.git`
- **Last Committed HEAD:** `38c6456a2a4f1103f2dcc9cdf3754e86ca85a2a9` (`2026-03-29 20:11:24 +0800` — `docs: rewrite README.md — clarify research intent and usage`)
- **Uncommitted Local Changes Present at V1.0 Baseline (Pre-D00 + D00):**
  - Modified (`M`):
    - `.gitignore` (excludes `*.duckdb*`, `data/raw/*.{tsv,csv,parquet}`, `.cache/`)
    - `app/api/phase1/cluster/[id]/drilldown/route.ts` (migrated to `lib/project-duckdb.ts` — `CR-000A`)
    - `app/api/phase1/cluster/[id]/range-drilldown/route.ts` (migrated to `lib/project-duckdb.ts` — `CR-000A`)
    - `data/cpc_titles.json` (restored local CPC title map, `72,394 B`)
    - `lib/embedder.ts` (configured persistent `.cache/transformers` & `TRANSFORMERS_OFFLINE` — `CR-000B`)
  - Untracked (`??`):
    - `lib/project-duckdb.ts` (cached read-only DuckDB singleton — `CR-000A`)
    - `scripts/dev-server.ps1` (detached Windows dev-server manager — `CR-000B`)
    - `.tmp/dev-server.pid` (runtime PID file; `.tmp/` exclusion logged in `CR-011`)
    - `docs/README.md`, `docs/01-business-requirements.md` through `docs/11-changelog.md` (D00 V1.0 documentation suite)

### 2. Dataset & Artifact Fingerprints (Key Anchors)
- **Corpus:** USPTO PatentsView `9,361,444` patents, `1976–2025` (50 years), `200` clusters.
- **`data/projectDuckDB.duckdb`:** `1,059,074,048 B` (`2026-04-11`, `track: tfidf`, 8 base tables).
- **Phase 1 `mpnet` manifest:** `sha256=a2cec77cdc4627da...` (`2026-03-30T06:19:58`, `10,000` growth rows).
- **Phase 1 `tfidf` manifest:** `sha256=85dfe80cdf77fb9b...` (`2026-03-30T07:51:58`, `9,951` growth rows).
- **Phase 2 `phase2_features.parquet`:** `17,445 B`, `sha256=81c8736d463401d5...` (`2026-03-25`, `200` rows).
- **Phase 2 `phase2_coefficients_standardized.csv`:** `469 B`, `sha256=22e381e9b8a27843...` (`2026-03-25`).
- **Phase 3 `phase3_scored_clusters.parquet`:** `92,413 B`, `sha256=6739ce05d798e87d...` (`2026-03-27`, `200` rows).
- **Phase 3 `phase3_cluster_embeddings.parquet`:** `725,764 B`, `sha256=c47eeb738dccd392...` (`2026-03-27`, `200 × 384`).
- **Local Embedding Model Cache:** `.cache/transformers/Xenova/all-MiniLM-L6-v2/` (`config.json`, `tokenizer.json`, `tokenizer_config.json`, `onnx/model_quantized.onnx`, total ~`23.7 MB`).

### 3. Model Versions & Parameters Snapshot
- **Phase 1 (Notebook v1):** `TfidfVectorizer(max_features=100000, min_df=100, ngram_range=(1,2))` → `TruncatedSVD(200, random_state=42)` → `MiniBatchKMeans(n_clusters=200, batch_size=8192, n_init=10, random_state=42)` → `gemini-2.5-flash` cluster naming. *(v2 `mpnet` & `tfidf` models on disk: `mpnet_pca_model.joblib`, `mpnet_kmeans_model.joblib`, `tfidf_svd_model.joblib`, `tfidf_kmeans_model.joblib`.)*
- **Phase 2 (1976 Anchor):** Layer 1 `statsmodels.Logit` / `statsmodels.OLS`; Layer 2 `StandardScaler` + `LogisticRegression(penalty='l2', C=1.0, solver='lbfgs', max_iter=1000, random_state=42)` + `Ridge(alpha=1.0, random_state=42)`.
- **Phase 3 (`2021–2023` Scoring):** Fixed 1976-anchor `feature_scaler.joblib`, `model_survival.joblib`, `model_impact.joblib`, `model_quality.joblib` (`n = 198` training rows); `all-MiniLM-L6-v2` / `Xenova/all-MiniLM-L6-v2` (384-d, mean pooling, L2 normalised).

### 4. Separation of Baseline Claims (D00.6 Governance Table)

| Category | Verified V1.0 Statements |
|---|---|
| **Intended Requirements** | Research framing (`BR-01`–`BR-05`), standalone `/dataset` & `/hypotheses` pages (`FR-11`), `EARLY_WINDOW_YEARS = 5` (`stories/06`), zero-filled growth series (`stories/04`), cross-phase cluster consistency (`DR-03`), original H1/H2 citation hypotheses (`stories/01`). |
| **Actual Implemented Behaviour** | Single-page `/` narrative + `/dashboard` (unlinked) + `/notebooks` + placeholder `/cv`; `windowYears = 3` (`Years 0–2`); Phase 2 focal inference `H1 Momentum / H2 Scale / H3 Quality`; 17 API routes (zero auth); `POST /api/ingest/patents` returns `501`; dual Phase 1 `v2` tracks + `v1` Phase 2/3 artifacts. |
| **Confirmed & Tested Behaviour** | - **DuckDB Node bindings:** `SELECT 1` passes; `projectDuckDB.duckdb` (`READ_ONLY`) opens cleanly with 0 locks.<br>- **APIs (`200 OK`):** `/api/health`, `/api/phase1/summary`, `/api/phase2/summary`, `/api/phase3/summary`, `/api/phase1/cluster/{68,0,1,10,50,195}/range-drilldown` (`846–2452ms`), `/api/phase1/cluster/68/drilldown` (`1057ms`), `/api/phase3/search` offline (`Battery`, `Artificial intelligence`, `Water treatment`, `Semiconductor`, `131–619ms`).<br>- **Jest Baseline (`npm test`):** `16 passed, 3 failed` suites (`234 passed, 7 failed` of `241` tests). Failing suites: `__tests__/unit/api-metadata.test.ts`, `__tests__/unit/ProjectIntro.test.tsx`, `__tests__/unit/Phase1ClusteringSummary.test.tsx`. |
| **Reported Analytical Results** | - **Phase 2 L1 (`phase2_focal_inference.csv`, `1976` anchor):** H1 Momentum $\beta=0.0409$ ($p=7.2\times 10^{-5}$), H2 Scale $\beta=0.8334$ ($p<10^{-6}$), H3 Quality $\beta=0.1917$ ($p<10^{-6}$).<br>- **Phase 2 L2 80/20 (`phase2_performance.csv`):** Survival ROC-AUC `0.8645`, Impact $R^2$ `0.7657`, Quality $R^2$ `-0.3794`. (Era 1 legacy `phase2_model_performance.csv`: Survival Acc `78.33%` / AUC `0.845`, Empire $R^2$ `-0.0294`, Diamond $R^2$ `0.5691`.)<br>- **Phase 2 VIF (`predictor_vif.csv`):** `1.10`–`2.71`.<br>- **Phase 2 Labels:** `113` sustained (`56.5%`), `87` tapered (`43.5%`).<br>- **Phase 3 (`phase3_training_summary.json`):** In-sample 1976 survival AUC-ROC `0.8275` (`n=198`); `#1` scored cluster `195` (*Footwear Soles and Components*, GPS `0.985`). |
| **Unverified Assumptions** | - 8-year vs 15-year proxy correlation (`r = 0.998`) is cited in docs/notebook appendix but not independently re-executed in this baseline.<br>- `K = 200` optimality has no persisted elbow/silhouette evidence.<br>- Quantised ONNX (`model_quantized.onnx`) vs PyTorch `float32` cosine rank equivalence is assumed, not formally benchmarked.<br>- Axe-core accessibility CI workflow was not executed in this session. |
| **Confirmed Defects (Unresolved in V1.0)** | `CR-001` (3-way cluster taxonomy drift), `CR-002` (Phase 3 drawer empty terms/titles), `CR-003` (broken legacy Phase 1 routes), `CR-004` (stale `phase2.duckdb` & `phase3.duckdb` views), `CR-005` (`FindingCardClient.tsx` broken TS import & 3 failing Jest suites), `CR-006` (3-way hypothesis & `3` vs `5` yr window divergence), `CR-007` (`/images/hero-poster.jpg` 404, `2024` vs `2025` metadata, `/dashboard` overlap & nav link, placeholder `/cv`), `CR-008` (10× redundant Phase 1 sample fetch loop), `CR-009` (non-standard error strings), `CR-010` (debug logs & missing findings JS fallback), `CR-011` (`.tmp/` gitignore & Era 0 Prisma/CI remnants), `CR-012` (Phase 3 `ddof=0` vs `ddof=1`, lifetime citations, raw list syntax in `embedding_text`, hardcoded validation modal). |
| **Proposed Future Improvements** | All logged as `Proposed` in [10-change-register.md](10-change-register.md) (`CR-001`–`CR-012`); none implemented without explicit user approval. |

---

## Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Captured full V1.0 As-Is Baseline snapshot (Git state, artifacts, models, metrics, Jest baseline, confirmed defects, and claim classification). |
| V1.1-cand (O04A) | 2026-12-13 | O04A Blocker Remediation | Recorded O04A remediation of `RB-01`–`RB-03` and `NBD-01`–`NBD-05`; `V1.1` remains pending `O04B` independent validation. |
| V1.1-o04b6 | 2026-12-13 | O04B.6 Independent Validation | Recorded `O04B.6` Phase 1 Explorer validation findings and `CR-018`; `V1.1` remains unreleased. |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Restored canonical TF-IDF Phase 1 summary, preserved MPNet copy, enforced `expectedTrack && expectedRunId`, and resolved `CR-018`. |
| V1.2-cand (O06B) | 2026-12-13 | O06B Phase 2 Path A | Executed Path A Phase 2 historical reproduction on canonical Taxonomy C (`data/outputs/phase2/runs/v2-tfidf-pathA-20261213/`) with separate `CR-016` SNR export fix; live Phase 2/3 UI remains on historical Taxonomy A pending Path B & cutover approval. |
| V1.2-cand (O06C) | 2026-12-13 | O06C Phase 2 Integration | Integrated `v2-tfidf-pathA-20261213` into live Phase 2 application via manifest-driven `active_run.json` & fail-closed `lib/phase2-run.ts`; updated UI with `"Historical Methodology Reproduction — Path A"` provenance, limitations, `CR-016` SNR display, and `anchor_year = 2007` omission notice; Phase 3 remains isolated on Taxonomy A. |
| V1.2-cand (O07A) | 2026-12-13 | O07A Phase 3 Path A | Reconstructed Phase 3 Path A (`data/outputs/phase3/runs/v2-tfidf-pathA-20261213/`) on canonical Taxonomy C (`#1 Surgical Instruments and Devices`, offline `Xenova/all-MiniLM-L6-v2` embeddings verified); live Phase 3 cutover deferred to `O07B`. |
| V1.2-cand (O07B) | 2026-12-13 | O07B Phase 3 Integration | Integrated `v2-tfidf-pathA-20261213` into live Phase 3 via manifest-driven `active_run.json` & fail-closed `lib/phase3-run.ts`; updated `/api/phase3/*`, `/api/{health,metrics}`, `Phase3Section.tsx`, `Phase3ScoringSummary/*`, and `ClusterProfileDrawer.tsx` (`projectDuckDB_phase1_cluster_assignments`); removed obsolete Taxonomy A boundary warning from Phase 2; `npm run type-check` = 0 errors, `npm test` = 22/22 (`261/261`), live API & browser QA passed on `/` and `/dashboard`. |
| V1.2-cand (O08A) | 2026-12-13 | O08A Release Remediation | Remediated `F-O08-01`–`F-O08-04` (`ScoringValidationModal.tsx` live Path A metrics, `force-dynamic` on manifest-backed routes, pinned `requirements.txt` + `README.md` recovery guide, qualified `Phase3Section.tsx` disclosure) and clarified `D1004782` design patent corpus coverage (`90.28%` utility / `9.11%` design / `0.61%` plant-reissue-other); `npm run type-check` = 0 errors, `npm test` = 22/22 (`263/263`), `npm run build` passed. |
