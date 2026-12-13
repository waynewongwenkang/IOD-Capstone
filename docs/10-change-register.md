# Change Register & Incremental Change Management Framework — V1.0

| Field | Value |
|---|---|
| **Document ID** | `DOC-CR-001` |
| **Version** | `V1.0` (As-Is Baseline) |
| **Date** | 2026-12-13 |
| **Status** | Active Governance Framework |

---

## 1. Incremental Change Management Rules (`D00.7`)

Every future technical, functional, data, or analytical change to this repository MUST follow this lifecycle:

1. **Log a Change Request (`CR-NNN`)** in this register using the mandatory 12-field template below before editing application code, notebooks, schemas, or artifacts.
2. **Trace Impact:** Link all affected Requirement IDs (`BR-*`, `FR-*`, `NFR-*`, `DR-*`, `AR-*`), Analytical Methodology IDs (`AM-*`), and Decision IDs (`DEC-*`).
3. **Obtain Explicit Approval:** Status moves from `Proposed` → `Approved` only upon user sign-off.
4. **Implement & Validate:** Execute against defined Validation Criteria; update affected specs, RTM (`docs/08-requirements-traceability-matrix.md`), and Decision Register (`docs/09-decision-register.md`).
5. **Release & Changelog:** Record validated release in `docs/11-changelog.md` with semantic increment (`V1.1`, `V1.2`, etc.). **Never overwrite historical baseline sections without preserving revision history.**

### Mandatory Change Request Template
Each CR must record:
1. **Existing Behaviour**
2. **Proposed Behaviour**
3. **Reason for Change**
4. **Impacted Requirements**
5. **Impacted Analytical Methodology**
6. **Impacted Source Code & Data**
7. **Expected Benefits**
8. **Risks**
9. **Validation Criteria**
10. **Approval Status** (`Proposed` | `Approved` | `Rejected` | `Deferred`)
11. **Implementation Status** (`Not Started` | `In Progress` | `Implemented — Uncommitted` | `Validated & Released`)
12. **Target & Actual Release Version**

---

## 2. Baseline Change Register Summary (`V1.0`)

| CR ID | Title | Priority | Approval Status | Implementation Status | Target Release |
|---|---|---|---|---|---|
| `CR-000A` | Phase 1 Drilldown Integration with `data/projectDuckDB.duckdb` | High | Approved (Pre-D00) | Implemented — Uncommitted (Verified) | `V1.0` (Baseline Local) |
| `CR-000B` | Local Persistent Model Cache, System-CA TLS & `scripts/dev-server.ps1` | High | Approved (Pre-D00) | Implemented — Uncommitted (Verified) | `V1.0` (Baseline Local) |
| `CR-001` | Resolve Three-Way Cluster Taxonomy Drift (`v1` vs `v2 mpnet` vs `v2 tfidf`) & Restore Default TF-IDF Flow | **Critical** | Approved (`O05` Phase 1 + `O06C` Phase 2 Path A) | **Phase 1 & Phase 2 Restored (`O05` + `O06C`: `tfidf` / `v2-tfidf-pathA-20261213`)**; Phase 3 Alignment Planned (`V2.0`) | `V1.1`–`V1.2` / `V2.0` |
| `CR-002` | Fix Phase 3 Cluster Profile Drawer Missing `topTerms` & `sample_title` | **High** | Approved (`O03`) | **O04 Hold (`RB-03` fabricated `year: 2023` & wrong `titlesSource`)** | `V1.1` |
| `CR-003` | Repair/Consolidate Broken Legacy Phase 1 API Routes onto `lib/project-duckdb.ts` | High | Approved (`O03`) | **Implemented — Partial (`RB-02` check fix needed)** | `V1.1` |
| `CR-004` | Repair Stale Views in `phase2.duckdb` and `phase3.duckdb` | Medium | Deferred (`V1.2` Track 2 — DB write) | Not Started | `V1.2` |
| `CR-005` | Fix 28 TypeScript Errors (`FindingCardClient.tsx` etc.) & 3 Failing Jest Suites | High | Approved (`O03`) | **Implemented — Minor Remediation (`NBD-02` casts, `NBD-04` edge tests)** | `V1.1` |
| `CR-006` | Reconcile Hypothesis Definitions (`H1`/`H2`/`H3`) & Early Window (`3` vs `5` yrs) | High | **Deferred (`D3`)** — pending `E6` | Not Started | `V2.0` |
| `CR-007` | Fix UI/Asset/Metadata Bugs (`hero-poster.jpg`, `2024` vs `2025`, `/dashboard` Overlap & Nav Link) | Medium | Approved (`O03`) | **Partial (`NBD-01` `/dashboard` legend overlap unfixed)** | `V1.1` |
| `CR-008` | Eliminate Redundant 10× HTTP Loop in `Phase1AnalysisPage.client.tsx` | Medium | Approved (`O03`) | **Implemented & Independently Validated (`O04`)** | `V1.1` |
| `CR-009` | Standardise `ApiResponse<T>` Error Envelopes Across All 17 API Routes | Low | Approved (`O03`) | **Implemented & Independently Validated (`O04`)** | `V1.1` |
| `CR-010` | Gate Production Debug `console.log`/`console.trace` & Add JS CSV Fallback for Phase 2 Findings | Low | Approved (`O03`) | **Partial (`NBD-03`: 20+ client/service logs & CSV fallback unfixed)** | `V1.1` |
| `CR-011` | Add `.tmp/` to `.gitignore` (`V1.1`) & Clean Legacy Era 0 Prisma/Supabase/CI Drift (`V1.2`) | Medium | Approved (`V1.1` `.tmp/`) / Proposed (`V1.2`) | **`.tmp/` Validated (`O04`)**; `tsconfig.tsbuildinfo` dirty (`NBD-05`); Era 0 deferred | `V1.1` / `V1.2` |
| `CR-012` | Analytical Methodology Harmonisation (`ddof=0/1`, Lifetime vs Windowed Citations, Clean `embedding_text`, Live Validation Modal) | Medium | Proposed (`D4` — planned in `E3`, `E5`, `E8`) | Not Started | `V2.0` |
| `CR-013` | Full-Horizon Look-Ahead Clustering & 1976 Left-Truncation Sensitivity (`O01`) | High | Proposed (`D4` — planned in `E2`) | Not Started | `V2.0` |
| `CR-014` | Phase 3 Covariate Shift, Scale-Dependent Derivatives & Survival Probability Calibration (`O01`) | High | Proposed (`D4` — planned in `E4`, `E5`) | Not Started | `V2.0` |
| `CR-015` | Recent-Year Citation Right-Censoring (`2021–2025`) & Incomplete `2025` Handling (`O01`) | High | Proposed (`D4` — planned in `E7`) | Not Started | `V2.0` |
| `CR-016` | Phase 2 Blank SNR Exports (`Weak / Noise`), Contradictory Quality $R^2$ & Unimplemented Decision Tree (`O01`) | Medium | Proposed (`D4` — planned in `E8`) | Not Started | `V1.2` / `V2.0` |
| `CR-017` | Replace Part-Whole 8-Year Proxy Correlation (`r=0.9966`) & Gate Negative-$R^2$ GPS Component (`O01`) | Medium | Proposed (`D4` — planned in `E6`, `E8`) | Not Started | `V2.0` |
| `CR-018` | Phase 1 Technology Cluster Explorer Stale Narrative (`Taxonomy A`), Misleading Titles/CPC Hint & Brush/Legend UX Defects (`O04B.6`) | High | Approved (`O05.3`–`O05.4`) | **Implemented & Verified (`O05`)** | `V1.1` / `V1.2` |

---

## 3. Detailed Change Requests

### `CR-001` — Resolve Three-Way Cluster Taxonomy Drift
1. **Existing Behaviour:** `phase1_summary.json` uses Taxonomy B (`v2 mpnet`), `data/projectDuckDB.duckdb` uses Taxonomy C (`v2 tfidf`), and Phase 2/3 artifacts use Taxonomy A (`v1 legacy`). Clicking Cluster `68` in Phase 1 mixes MPNet (*Sports and Recreational Equipment*, 151,480 patents) with TF-IDF (*Modular Distributed Security Computing*, 51,384 patents).
2. **Proposed Behaviour:** Select a single authoritative Phase 1 clustering taxonomy (user decision required: `v1 legacy`, `v2 tfidf`, or `v2 mpnet`), commit its generating notebook, align `phase1_summary.json` and `projectDuckDB.duckdb` to that taxonomy, and document/align downstream Phase 2 & Phase 3 artifacts accordingly.
3. **Reason for Change:** Eliminates silent cross-cluster misattribution across charts, drilldowns, and phases.
4. **Impacted Requirements:** `DR-03`, `FR-01`, `FR-02`, `AR-01`.
5. **Impacted Analytical Methodology:** `AM-03`, `AM-04`, `AM-05`, `AM-06`, `AM-07`, `AM-09`, `AM-10`.
6. **Impacted Source Code & Data:** `data/outputs/phase1/phase1_summary.json`, `data/projectDuckDB.duckdb`, `lib/phase1-service.ts`, potentially Phase 2/3 artifacts if re-run on `v2`.
7. **Expected Benefits:** 100% consistent cluster IDs, names, patent counts, and top terms across the entire app.
8. **Risks:** Re-running Phase 2/3 on a `v2` track would alter reported coefficients and rankings (requires explicit user approval and Colab MCP run).
9. **Validation Criteria:** Cluster `0`, `68`, `195` (and all 200 clusters) return identical `clusterName` and `allTimeCount` across `/api/phase1/summary`, `/api/phase1/cluster/:id/range-drilldown`, and downstream phases.
10. **Approval Status:** `Proposed` (Awaiting user decision on authoritative track).
11. **Implementation Status:** `Not Started`.
12. **Target / Actual Release:** `V1.1` / —.

### `CR-002` — Fix Phase 3 Cluster Profile Drawer Missing `topTerms` & `representativePatents`
1. **Existing Behaviour:** `app/api/phase3/cluster/[id]/route.ts` checks non-existent `data/outputs/phase1/{top_terms_by_cluster_tfidf,cluster_assignments}.parquet`, returning `topTerms: []` and `representativePatents: []`; `ClusterProfileDrawer.tsx:157` overwrites preview `topTerms` with `[]`.
2. **Proposed Behaviour:** Read `top_terms` and `sample_title` directly from `data/outputs/phase3/phase3_scored_clusters.parquet` (which already stores Taxonomy A terms and sample title for all 200 clusters!), and fix `ClusterProfileDrawer.tsx` fallback guard (`detail?.topTerms?.length ? ...`).
3. **Reason for Change:** Restores working Phase 3 drawer content without introducing cross-taxonomy join errors against `projectDuckDB.duckdb`.
4. **Impacted Requirements:** `FR-06`, `DR-03`.
5. **Impacted Analytical Methodology:** None.
6. **Impacted Source Code & Data:** `app/api/phase3/cluster/[id]/route.ts`, `app/components/phases/Phase3ScoringSummary/ClusterProfileDrawer.tsx`.
7. **Expected Benefits:** Immediate fix for empty Cluster Profile Drawer with zero analytical drift.
8. **Risks:** `phase3_scored_clusters.parquet` contains 1 `sample_title` per cluster (not 5); multi-patent samples require Taxonomy A assignments if desired.
9. **Validation Criteria:** Opening Cluster `195` (*Footwear Soles and Components*) displays cleaned top terms (`sole`, `shoe sole`, ...) and representative title (`Shoe fastening assembly and methods`).
10. **Approval Status:** `Proposed`.
11. **Implementation Status:** `Not Started`.
12. **Target / Actual Release:** `V1.1` / —.

### `CR-003` — Repair Legacy Phase 1 API Routes & Consolidate DuckDB Access
1. **Existing Behaviour:** `/api/phase1/summary?live=1`, `/api/phase1/cluster/[id]`, `/api/phase1/cluster/[id]/details`, and `lib/phase1-service.ts` live query fail with HTTP 500 due to missing flat root Phase 1 Parquets and `phase1.duckdb`.
2. **Proposed Behaviour:** Route all Phase 1 DuckDB queries through `lib/project-duckdb.ts` (once `CR-001` track is confirmed) and fix parameter binding in `/api/phase1/cluster/[id]/route.ts`.
3. **Reason for Change:** Eliminates HTTP 500 endpoints and unifies Windows lock-safe read-only DuckDB access.
4. **Impacted Requirements:** `FR-01`, `FR-02`, `NFR-01`, `NFR-02`.
5. **Impacted Analytical Methodology:** None.
6. **Impacted Source Code & Data:** `lib/phase1-service.ts`, `app/api/phase1/{summary,year-totals,cluster/[id],cluster/[id]/details}/route.ts`.
7. **Expected Benefits:** Zero failing Phase 1 endpoints; consistent DuckDB connection management.
8. **Risks:** Must align with `CR-001` taxonomy decision.
9. **Validation Criteria:** All Phase 1 endpoints return `HTTP 200` with consistent counts under concurrent load.
10. **Approval Status:** `Proposed`.
11. **Implementation Status:** `Not Started`.
12. **Target / Actual Release:** `V1.1` / —.

### `CR-004` through `CR-012` (Compact Baseline Entries — Expand Upon Selection)

- **`CR-004` (Stale DuckDB Views):** Existing: `phase2.duckdb` 5th view and `phase3.duckdb` view raise Binder Errors. Proposed: Rebuild views cleanly against current Phase 2/3 CSV/Parquet files (after approval). Impacted: `DR-02`, `FS-2.2`, `tools/init_phase{2,3}_duckdb.py`. Risk: Low. Validation: `SELECT COUNT(*)` passes on all views in both DBs. Status: `Proposed` / `Not Started` / `V1.1`.
- **`CR-005` (Broken TS Import & Failing Jest Suites):** Existing: `FindingCardClient.tsx` imports non-existent `HypothesisEvidence`; 3 Jest suites fail (`api-metadata.test.ts`, `ProjectIntro.test.tsx`, `Phase1ClusteringSummary.test.tsx`) and `phase2-model-outputs.test.ts` has TS type drift vs `types/index.ts`. Proposed: Remove/fix orphaned `FindingCardClient.tsx`, align `lib/metadata-service.ts` & test fixtures/types. Impacted: `BR-01`, `FR-04`, `FR-10`. Risk: Low. Validation: `npm run type-check` and `npm test` pass 100%. Status: `Proposed` / `Not Started` / `V1.1`.
- **`CR-006` (Reconcile Hypotheses & Early Window Constants):** Existing: `constants/analysis.ts` (`EARLY_WINDOW_YEARS = 5`, H1 Citation / H2 Early Signal), `lib/phase2-service.ts` (`early_scale`/`early_growth_slope`), and `lib/phase2-findings-service.ts` (H1 Momentum / H2 Scale / H3 Quality, 3-yr window) diverge. Proposed: Standardise constants, UI copy, and service mapping to one authoritative specification. Impacted: `BR-01`, `FR-03`, `FR-04`, `AR-02`. Risk: Low (display/logic alignment). Validation: Consistent hypothesis labels and `windowYears` across all pages/APIs. Status: `Proposed` / `Not Started` / `V1.2`.
- **`CR-007` (UI/Asset/Metadata Bugs):** Existing: Missing `/images/hero-poster.jpg` (404), duplicate CSS `border` in `IntroSection.tsx`, `metadata-service.ts` returns `2024` instead of `2025`, `/dashboard` drilldown panel overlaps chart legend and is unlinked from `NavBar`, `app/cv/page.tsx` has placeholder text. Proposed: Fix poster path (`hero-steve-jobs.jpg`), clean CSS overlap, update metadata year, decide `/dashboard` & `/cv` nav visibility. Impacted: `BR-01`, `FR-08`, `FR-10`. Validation: Zero 404s and visual QA pass on `/` and `/dashboard`. Status: `Proposed` / `Not Started` / `V1.1`.
- **`CR-008` (Redundant 10× HTTP Loop in Phase 1 Explorer):** Existing: `Phase1AnalysisPage.client.tsx:464–513` sends up to 10 sequential `range-drilldown` requests expecting random samples, while SQL returns deterministic `LIMIT 10`. Proposed: Fetch once per selection (or support explicit `limit`/`offset` or deterministic seeded sampling). Impacted: `FR-02`, `NFR-02`. Validation: Single HTTP request per cluster/range change. Status: `Proposed` / `Not Started` / `V1.1`.
- **`CR-009` (Standardise `ApiResponse<T>` Error Envelopes):** Existing: `/api/phase2/analysis` and `/api/notebooks/[name]` return plain-string `error`; `/api/health` omits envelope. Proposed: Align error format to `{ success: false, error: { code, message } }`. Impacted: `NFR-06`, `FS-2.2`, `FS-6.1`. Validation: Integration tests pass for 400/404/500 responses. Status: `Proposed` / `Not Started` / `V1.2`.
- **`CR-010` (Debug Logs & Phase 2 Findings Fallback):** Existing: Unconditional `console.log`/`console.trace` in Phase 1/2 components/routes; `getFindingsData()` lacks JS CSV fallback when DuckDB fails; naive `split(',')` in `getSupportingInsightsData()`. Proposed: Gate logs behind `LOG_LEVEL`/`NODE_ENV`, use RFC-4180 CSV parsing, and add fallback. Impacted: `FS-2.2`, `NFR-06`. Validation: Clean server/browser console; findings still render if DuckDB disabled. Status: `Proposed` / `Not Started` / `V1.2`.
- **`CR-011` (Repository & CI Hygiene):** Existing: `.tmp/` not in `.gitignore`; unused Prisma/MongoDB/Supabase deps and Postgres 15 CI workflow remain from Era 0. Proposed: Add `.tmp/` to `.gitignore`; evaluate removing unused Era 0 deps and updating `.github/workflows/ci-cd.yml` for DuckDB/Node reality. Impacted: `NFR-05`, `DOC-ENV-001`. Validation: Clean `git status`; CI runs without broken Prisma migrations. Status: `Proposed` / `Not Started` / `V1.2`.
- **`CR-012` (Analytical Methodology Harmonisation — Future V2.0):** Existing: Phase 3 Cell 13 uses `np.std(..., ddof=0)` vs training `ddof=1` (shifts `143/200` cluster ranks per O01); Phase 2 uses lifetime citations rather than fixed post-publication windowed citations (confirmed leakage per O01); `Phase 3.ipynb` Cell 20 embeds raw Python list syntax + scores in `embedding_text`; `ScoringValidationModal.tsx` hardcodes static metrics. Proposed: Evaluate each analytical refinement via Colab MCP (`OPT-02`, `OPT-06`) only after explicit user approval, versioning outputs as `V2.0`. Impacted: `AR-02`, `AR-05`, `AM-07`, `AM-09`, `AM-10`. Validation: Full comparative sensitivity report (`V1.0` vs `V2.0`). Status: `Proposed` / `Not Started` / `V2.0`.
- **`CR-013` (Full-Horizon Look-Ahead Clustering & 1976 Left-Truncation — `O01`):** Existing: Phase 1 clustering fits all 50 years (`1976–2025`) simultaneously, leaking future vocabulary into 1976 boundaries and forcing `195–200/200` clusters to start in `1976`. Proposed: Run sensitivity experiment (`OPT-05`) with historical-cutoff clustering (`1976–2005` fit, `2006–2025` projection) and document left-truncation scope clearly. Impacted: `AR-01`, `AM-05`, `BR-04`. Risks: High compute (Colab MCP GPU/High-RAM) & topic drift. Validation: Emergence distribution & out-of-time survival AUC comparison. Status: `Proposed` / `Not Started` / `V2.0`.
- **`CR-014` (Phase 3 Covariate Shift, Raw-Count Derivatives & Probability Collapse — `O01`):** Existing: Raw-count `sustained_growth` (`1994`: `196/200` positive → Logit `Singular matrix`), raw-count `slope`/`accel`/`volatility`, and applying the `1976` scaler to `2021–2023` (5× larger USPTO volume, `+1.51 SD` scale shift) collapse `pred_survival_probability` to median `0.1341` (`90/200 < 0.10`). Proposed: Corpus-share growth targets, log-scale derivatives (`ddof=1`), and cross-sectional or multi-anchor normalisation + calibration checks (`OPT-03`). Impacted: `AR-02`, `AR-03`, `AR-05`, `AM-07`, `AM-09`. Risks: Alters historical baseline metrics (`V2.0`). Validation: Zero singular-matrix anchors, Brier `< 0.22`, calibration slope `[0.8, 1.2]`. Status: `Proposed` / `Not Started` / `V2.0`.
- **`CR-015` (Recent-Year Citation Right-Censoring & Incomplete 2025 — `O01`):** Existing: Zero-citation share spikes to `55.2%–70.9%` in `2021–2023` and `96.0%` in `2025`, while `2025` patent counts drop `23.5%` (`373,852 → 286,024`). Proposed: Flag/exclude partial-year `2025` in trend YoY calculations and align Phase 3 scoring slice to the latest fully observed fixed-citation window (`OPT-02`). Impacted: `DR-01`, `FR-01`, `AM-07`, `AM-09`. Validation: Consistent citation maturity across training and scoring slices. Status: `Proposed` / `Not Started` / `V2.0`.
- **`CR-016` (Blank SNR Exports, Contradictory Quality $R^2$ & Unimplemented Decision Tree — `O01`):** Existing: `phase2_hypothesis_summary.csv` and `phase2_signal_summary.csv` have blank `snr` and label all rows `'Weak / Noise'`; Era 2 Quality Ridge $R^2 = -0.3794$ contradicts Era 1 `/dashboard` Diamond $R^2 = +0.5691$; Decision Tree cited in `README.md`/`stories/07` is unimplemented. Proposed: Fix SNR export script, reconcile `/dashboard` to Era 2 metrics, and benchmark a shallow interpretable Decision Tree (`max_depth=3`, `OPT-07`). Impacted: `FR-04`, `BR-02`, `AM-08`. Validation: Exported SNRs match `mean/std` of `phase2_anchor_results.csv`; consistent $R^2$ across `/` and `/dashboard`. Status: `Proposed` / `Not Started` / `V1.2` / `V2.0`.
- **`CR-017` (Part-Whole 8-Year Proxy Check & Negative-$R^2$ GPS Weighting — `O01`):** Existing: `Phase 2.ipynb` Cell 24 correlates overlapping raw-count levels (`Years 3–10` vs `Years 3–17`, `r = 0.9966`), and Phase 3 GPS gives equal 33.3% weight to Quality despite held-out $R^2 = -0.3794$. Proposed: Re-validate horizon proxy using non-overlapping `Years 3–10` vs `Years 11–17` growth rates/shares (`OPT-07`), and adopt out-of-time validation with validity-gated GPS weights (`OPT-04`). Impacted: `FR-05`, `AR-04`, `AR-05`, `AM-08`, `AM-09`. Validation: Non-overlapping proxy correlation report & out-of-time validation scorecard. Status: `Proposed` / `Not Started` / `V2.0`.
- **`CR-018` (Phase 1 Technology Cluster Explorer Stale Narrative, Dynamic Titles & Brush/Legend UX Defects — `O04B.6`):** Existing: (1) Hardcoded `"Ranking pattern"` paragraph (`Phase1AnalysisPage.client.tsx:1063–1068`) cites Taxonomy A clusters (`Broad Technological Applications` ID `63`, `Organic Composition Processing and Separation` ID `45`) absent from Taxonomy B/C (`NAR-O04B-01`); (2) `Phase1ClusteringSummary/index.tsx:69` cites non-existent flat parquet filenames (`NAR-O04B-02`); (3) Brush drag released outside chart container leaves `pendingRange` stuck uncommitted (`DEF-O04B-01`); (4) Right-panel title/subtitle stays hardcoded to `(1976–2025)` in `Range` mode and to `rangeLabel` in `CPC` + `All-time` mode (`DEF-O04B-02`); (5) `fixedTopN` all-time membership lock in `Range` mode omits 3/5 true `2016–2025` leaders without disclosure (`DEF-O04B-03`); (6) `/dashboard` legend pills stay in `Range` order during `All-time` mode (`DEF-O04B-04`); (7) Non-interactive `"Try widening the range"` pill misleads under taxonomy mismatch & missing `"Reset range"` button (`DEF-O04B-05`); (8) `Phase1ClusteringSummary` ignores `showTop5`/`showGrowth` props from `/dashboard` (`DEF-O04B-06`); (9) Ungated `console.log` in `cpcChartData` (`L830–840`), duplicate modal `useEffect` (`L559–574`), and missing `signal.aborted` guard (`L701–717`) (`DEF-O04B-07`). Proposed: Dynamically generate or remove stale ranking narrative; align titles/subtitles/legend ordering to active `rankingBasis`; bind window-level `mouseup` for brush commit; clarify `fixedTopN` scope & mismatch empty state; honour `showTop5`/`showGrowth`; gate `cpcChartData` logs & deduplicate effects. Impacted: `FR-01`, `FR-02`, `FR-08`, `FS-1.1`, `FS-5.2`. Analytical Methodology: None. Validation: Browser & unit tests across `/` and `/dashboard` confirming zero stale narrative, synchronized titles/legend/KPIs on outside brush release, and zero console logs. Status: `Proposed` / `Not Started` / `V1.1` (narrative/copy) or `V1.2` (with `O05`).

---

## 4. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Established D00.7 change management framework and logged initial baseline Change Requests (`CR-000A/B`, `CR-001`–`CR-012`). |
| V1.0.1 | 2026-12-13 | O01 Analytical Integrity Audit | Added O01 analytical findings (`CR-013`–`CR-017`) and enriched `CR-012` with quantified `ddof` sensitivity without duplicating existing CRs. |
| V1.0.2 | 2026-12-13 | O02 Rectification & Experiment Planning | Mapped all CRs to Decisions `D1`–`D4`, `V1.1` Track 1/2 plan (`docs/plans/V1.1-technical-rectification-plan.md`), completed `E1`, and planned `E2`–`E8`. |
| V1.1-hold | 2026-12-13 | O04 Independent Validation | Updated CR statuses per [O04-v1.1-release-validation.md](audits/O04-v1.1-release-validation.md): `CR-001`, `CR-002` placed on Hold (`RB-01`–`RB-03`); `CR-007`, `CR-010` downgraded to Partial (`NBD-01`, `NBD-03`); `CR-008`, `CR-009`, `CR-011` (`.tmp/`) independently validated. |
| V1.1-cand | 2026-12-13 | O04A Blocker Remediation | Remediated `RB-01` (`Phase1AnalysisPage.client.tsx`, `ClusterDrilldown.client.tsx`, `ShadcnDashboardBlock.tsx`), `RB-02` (`lib/project-duckdb.ts`, `lib/phase1-service.ts`, `/api/phase1/summary`, `/api/phase1/cluster/[id]/*`), `RB-03` (`/api/phase3/cluster/[id]`, `ClusterProfileDrawer.tsx`), `NBD-01` (`ShadcnDashboardChart.client.tsx`), `NBD-02` (`phase2-model-outputs.test.ts`), `NBD-03` (debug log gating), `NBD-04` (`taxonomy-compatibility.test.ts` 11/11), and `NBD-05` (`*.tsbuildinfo` gitignore & untracked). Status: Implemented — Awaiting `O04B` independent validation. |
| V1.1-o04b6 | 2026-12-13 | O04B.6 Independent Validation | Logged `CR-018` per [O04B-final-release-validation.md](audits/O04B-final-release-validation.md): confirmed `O04A` interim taxonomy safeguards (`RB-01`/`RB-02`) hold and local Explorer calculations are exact, while identifying hardcoded Taxonomy A `"Ranking pattern"` narrative (`NAR-O04B-01`), stale parquet/TF-IDF prose (`NAR-O04B-02`), and 7 Explorer UX/title/brush/legend defects (`DEF-O04B-01`–`DEF-O04B-07`). |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Completed `CR-001` Phase 1 restoration (`phase1_summary.json` → canonical `tfidf`, preserved `mpnet/phase1_summary.mpnet.json`, enforced `expectedTrack && expectedRunId`) and resolved `CR-018` (`DEF-O04B-01`–`07`, `O05.4` deterministic narrative + `2025` caveat). Phase 2/3 remain on Taxonomy A. |
| V1.2-plan (O06A) | 2026-12-13 | O06A Phase 2 Alignment Planning | Created [O06A-phase2-canonical-alignment-plan.md](plans/O06A-phase2-canonical-alignment-plan.md) mapping Taxonomy C inputs for `CR-001` (Phase 2/3), `CR-006`, `CR-012`–`CR-017` into Path A (local DuckDB baseline) and Path B (corrected methodology awaiting user approval of `D-O06A-1`–`D-O06A-5`). Proposed CR statuses unchanged (`Not Started`). |
| V1.2-cand (O06B) | 2026-12-13 | O06B Phase 2 Path A | Executed Path A historical reproduction on canonical Taxonomy C (`data/outputs/phase2/runs/v2-tfidf-pathA-20261213/`) via `tools/reconstruct_phase2_pathA.py` (`CR-001` Phase 2 comparison baseline) and implemented `CR-016` SNR export fix in the new run (`SNR = mean / std`); historical Taxonomy A artifacts & live dashboard untouched. |
| V1.2-cand (O06C) | 2026-12-13 | O06C Phase 2 Integration | Integrated `v2-tfidf-pathA-20261213` into live Phase 2 (`/api/phase2/*`, `lib/phase2-run.ts`, `phase2-service.ts`, `phase2-findings-service.ts`, `Phase2DriversSummary/*`, `FindingsBlock.tsx`), surfacing Path A limitations, `CR-016` SNR values, and `anchor_year = 2007` omission. `npm test` = 21/21 (`255/255`). Phase 3 remains on Taxonomy A. |
| V1.2-cand (O07A) | 2026-12-13 | O07A Phase 3 Path A | Reconstructed Phase 3 Path A (`data/outputs/phase3/runs/v2-tfidf-pathA-20261213/`) via `tools/reconstruct_phase3_pathA.py` & `tools/build_phase3_embeddings.mjs` (`CR-001` Phase 3 baseline); quantified `ddof=0` vs `ddof=1` (`170/200` rank shifts) under `CR-012`. Live Phase 3 UI remains on Taxonomy A pending `O07B`. |
| V1.2-cand (O07B) | 2026-12-13 | O07B Phase 3 Integration | Completed `CR-001` end-to-end Taxonomy C (`tfidf`) alignment by integrating `v2-tfidf-pathA-20261213` into live Phase 3 (`lib/phase3-run.ts`, `lib/phase3-service.ts`, `/api/phase3/{summary,cluster/[id],search}`, `/api/{health,metrics}`, `Phase3Section.tsx`, `Phase3ScoringSummary/*`, `ClusterProfileDrawer.tsx`), removing obsolete Phase 2→3 Taxonomy A boundary warnings (`FindingsBlock.tsx`, `Phase2DriversSummary/index.tsx`), and adding `__tests__/unit/phase3-run-resolution.test.ts`; `npm run type-check` = 0 errors, `npm test` = 22/22 (`261/261`), live API & browser QA passed on `/` and `/dashboard`. `CR-012`–`CR-017` methodological items remain deferred to Path B / `V2.0`. |
| V1.2-cand (O08A) | 2026-12-13 | O08A Release Remediation | Closed `F-O08-01` (P1 `ScoringValidationModal.tsx` metrics), `F-O08-02` (P2 `force-dynamic` on manifest-backed routes), `F-O08-03` (P2 `requirements.txt` + `README.md`), `F-O08-04` (P2 `Phase3Section.tsx` disclosure), and `O08A.5` (`D1004782` design patent & corpus clarification); deferred `F-O08-05` (P3 unused constants/JSDoc cleanup). `npm run type-check` = 0 errors, `npm test` = 22/22 (`263/263`), `npm run build` passed. |
