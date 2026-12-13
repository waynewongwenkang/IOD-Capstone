# System Architecture — V1.0 As-Is Baseline

| Field | Value |
|---|---|
| **Document ID** | `DOC-ARCH-001` |
| **Version** | `V1.0` (As-Is Baseline) |
| **Date** | 2026-12-13 |
| **Status** | Baseline Captured (Consolidates & supersedes `docs/API.md` and `docs/technical-description.md` §§3–6) |

---

## 1. High-Level Runtime Architecture

The application is a **local-first, read-only analytical web platform** built on Next.js 14 (App Router) and TypeScript 5.3. All heavyweight NLP/ML computation runs offline in Python/Colab notebooks (`notebooks/`), which export columnar Parquet, CSV, JSON, Joblib, and DuckDB artifacts into `data/`. The Next.js runtime serves those artifacts via Server Components and Route Handlers backed by native Node.js **DuckDB** (`duckdb@1.4.4`) and local ONNX query embedding (**`@xenova/transformers`**).

```mermaid
flowchart LR
    subgraph Offline["Offline Analytical Pipeline (Colab / Python)"]
        PV["USPTO PatentsView Raw Archives"]
        NB1["Phase 1 Notebooks\n(v1 TF-IDF + v2 TF-IDF/MPNet)"]
        NB2["Phase 2 Notebook\n(Phase 2.ipynb)"]
        NB3["Phase 3 Notebook\n(Phase 3.ipynb)"]
        PV --> NB1 --> NB2 --> NB3
    end

    subgraph Storage["Local Analytical Data Layer (data/ & .cache/)"]
        PDB["data/projectDuckDB.duckdb\n(1.06 GB, Phase 1 v2 TF-IDF)"]
        P1J["data/outputs/phase1/phase1_summary.json\n(Phase 1 v2 MPNet)"]
        P2D["data/outputs/phase2/\n(phase2.duckdb, Parquets, CSVs, JSON)"]
        P3D["data/outputs/phase3/\n(Parquets, CSVs, JSON, Joblibs)"]
        MC[".cache/transformers/\n(Xenova/all-MiniLM-L6-v2 ONNX)"]
    end

    subgraph Runtime["Next.js 14 App Router Runtime (localhost:3000)"]
        SVC["lib/ Services\n(phase1/2/3-service, findings,\nproject-duckdb, embedder)"]
        API["17 API Route Handlers\n(app/api/**)"]
        SSR["Server Pages\n(/, /dashboard, /notebooks, /cv)"]
        CLI["Client Components\n(Recharts, Framer Motion, Search)"]
        SVC --> API
        SVC --> SSR
        API --> CLI
        SSR --> CLI
    end

    NB1 --> PDB
    NB1 --> P1J
    NB2 --> P2D
    NB3 --> P3D
    PDB --> SVC
    P1J --> SVC
    P2D --> SVC
    P3D --> SVC
    MC --> SVC
```

---

## 2. Technology Stack & Active vs. Legacy Dependencies

| Layer | Active Runtime Stack (`package.json`) | Legacy / Unused Dependencies Retained in Repo |
|---|---|---|
| **Web Framework** | `next@^14.1.0` (`14.2.35` installed), `react@^18.2.0`, `typescript@^5.3.0` | — |
| **Analytical Query Engine** | `duckdb@^1.4.4` (native C++ N-API binding + `vss` extension) | `@prisma/client@^5.7.0`, `prisma@^5.7.0`, `prisma/schema.prisma` (MongoDB — **zero runtime imports**) |
| **Embeddings / NLP** | `@xenova/transformers@^2.17.2` (ONNX Runtime, local cache) | `@supabase/supabase-js@^2.38.0` (**zero runtime imports**) |
| **Visualisation & UI** | `recharts@^2.15.4`, `framer-motion@^12.34.4`, `tailwindcss@^3.4.0` | — |
| **Validation & Logging** | `zod@^3.22.0`, `pino@^8.17.0`, `pino-pretty@^13.1.3`, `dotenv@^17.2.4` | `lib/auth.ts`, `lib/errors.ts` (**unused by active routes**) |
| **Testing & A11y** | `jest@^29.7.0`, `@testing-library/react`, `ts-jest`, `axe-core`, `puppeteer` | — |

`next.config.js` configures `experimental.serverComponentsExternalPackages: ['pino', 'duckdb', '@xenova/transformers']` so Next.js leaves native/ESM modules external during server bundling.

---

## 3. DuckDB Access & Windows File-Lock Architecture

Currently, DuckDB access follows **two inconsistent patterns** across the codebase:

1. **Singleton Cached Read-Only Handle (`lib/project-duckdb.ts`) — Recommended Pattern:**
   - Opens `data/projectDuckDB.duckdb` once per Node process in `{ access_mode: 'READ_ONLY' }` mode, caches the `Database` handle at module scope, creates a short-lived connection (`db.connect()`) per parameterized query, and closes the connection in `finally`.
   - Prevents Windows file-lock contention during concurrent API requests.
   - Currently used by `app/api/phase1/cluster/[id]/drilldown/route.ts` and `range-drilldown/route.ts`.
2. **Per-Request Open/Close Pattern (`lib/phase1-service.ts`, `lib/phase2-service.ts`, `lib/phase2-findings-service.ts`, `lib/phase3-service.ts`, `app/api/phase3/{search,cluster/[id]}/route.ts`, etc.):**
   - Opens a new `new duckdb.Database(':memory:')` or `new duckdb.Database(filePath, { access_mode: 'READ_ONLY' })` per request and closes it after querying.
   - In `lib/phase2-findings-service.ts`, a separate `probeConn` probes `phase2.duckdb` views first to detect stale views before falling back to `read_csv_auto()`.

---

## 4. API Route Inventory (17 Routes — Supersedes `docs/API.md`)

**Authentication Posture:** Zero routes currently enforce authentication (`lib/auth.ts` is unused). All analytical routes are local, read-only `GET` endpoints; `POST /api/ingest/patents` is a permanent `501` stub.

| Route | Method | Active Data Source | Status in V1.0 |
|---|---|---|---|
| `/api/health` | `GET` | `phase{1,2,3}_summary.json` existence checks | Working (`200`, non-envelope JSON) |
| `/api/metrics` | `GET` | `phase{1,2,3}_summary.json` | Working (`200`) |
| `/api/data/metadata` | `GET` | Static constant (`lib/metadata-service.ts`) | Working (`200`, reports `end: 2024` vs `2025`) |
| `/api/ingest/patents` | `POST` | None (intentional stub) | Intentional `501 NOT_IMPLEMENTED` |
| `/api/notebooks/[name]` | `GET` | `notebooks/**/*.ipynb` (`lib/notebook-service.ts`) | Working (plain-string error violation) |
| `/api/phase1/summary` | `GET` | `phase1_summary.json` (MPNet v2); `?live=1` broken | Default `200`; `?live=1` **broken (`500`)** |
| `/api/phase1/year-totals` | `GET` | Fallback to `phase1_summary.json` | Working (`200`, always misses Parquet) |
| `/api/phase1/cluster/[id]` | `GET` | Missing root `cluster_assignments.parquet` | **Broken (`500`)** |
| `/api/phase1/cluster/[id]/details` | `GET` | Missing root Phase 1 Parquets | **Broken (`500`)** |
| `/api/phase1/cluster/[id]/drilldown` | `GET` | `data/projectDuckDB.duckdb` (TF-IDF v2) | Working (`200`, taxonomy mismatch vs summary) |
| `/api/phase1/cluster/[id]/range-drilldown` | `GET` | `data/projectDuckDB.duckdb` (TF-IDF v2) | Working (`200`, taxonomy mismatch vs summary) |
| `/api/phase2/summary` | `GET` | `phase2_features.parquet` + CSVs (live) | Working (`200`, `cluster_name: null`) |
| `/api/phase2/findings` | `GET` | `phase2.duckdb` / `read_csv_auto` | Working (`200`) |
| `/api/phase2/analysis` | `GET` | `getFindingsArtifacts()` (`?model=H1\|H2\|H3`) | Working (plain-string error + debug logs) |
| `/api/phase3/summary` | `GET` | `phase3_scored_clusters.parquet` + CSVs + JSON | Working (`200`) |
| `/api/phase3/cluster/[id]` | `GET` | `phase3_scored_clusters.parquet` + missing Phase 1 Parquets | **Partial Defect** (`topTerms: []`, `representativePatents: []`) |
| `/api/phase3/search` | `GET` | `lib/embedder.ts` + DuckDB VSS on `phase3_cluster_embeddings.parquet` | Working (`200`, online & offline cached) |

---

## 5. Frontend Page & Component Architecture

| Route | Component Entry | Server Data Loaders | Status |
|---|---|---|---|
| `/` | `app/page.tsx` → `NavBar`, `SectionNav`, `IntroSection`, `Phase1Section`, `Phase2Section`, `Phase3Section` | `getPhase1Summary()`, `getPhase2Summary()`, `getFindingsData()`, `getSupportingInsightsData()`, `getPhase3Summary()` | Active primary UI |
| `/dashboard` | `app/dashboard/page.tsx` → `ShadcnDashboardBlock`, `Phase1ClusteringSummary`, `Phase2DriversSummary`, `Phase3ScoringSummary` | `getPhase1Summary()`, `getPhase2Summary()`, `getPhase3Summary()` | Active (unlinked from `NavBar`; drilldown CSS overlap) |
| `/notebooks` | `app/notebooks/page.tsx` | `listNotebooks()` | Active (no `NavBar`) |
| `/notebooks/[name]` | `app/notebooks/[name]/page.tsx` | `readNotebook()` | Active (no `NavBar`) |
| `/cv` | `app/cv/page.tsx` | Static | Placeholder template text (linked from `NavBar`) |

**Orphaned / Unused Components (retained in `app/components/`):**
- `ProjectIntro/*` (7 files), `ui/DatasetIntro.tsx`, `ui/HeroFigure.tsx` (tested in Jest, unused in `app/page.tsx`)
- `blocks/ChartPair.client.tsx`, `blocks/Phase1GrowthChart.client.tsx`, `blocks/Top5ClustersChart.client.tsx`
- `phases/Phase1ClusteringSummary/{ClusterCountSummary,ClusterTermsTags,GrowthSeriesChart,TopClustersList}.tsx` (tested only; `index.tsx` renders `Phase1AnalysisPage.client.tsx`)
- `phases/Phase2/FindingCardClient.tsx` (**contains broken TypeScript import** `HypothesisEvidence` from `lib/phase2-findings-service`), `phases/Phase2/SupportingInsightsBlock.tsx` (commented out)

---

## 6. Confirmed Architectural Defects (V1.0 Baseline)

1. **Three-Way Cluster Taxonomy Drift (`CR-001`):** Phase 1 summary JSON (`v2 mpnet`), `projectDuckDB.duckdb` (`v2 tfidf`), and Phase 2/3 artifacts (`v1 legacy`) use three incompatible `0..199` cluster ID mappings.
2. **Phase 3 Drawer Wiping `topTerms` (`CR-002`):** `/api/phase3/cluster/[id]` checks missing root Phase 1 Parquet files instead of reading `top_terms`/`sample_title` already present in `phase3_scored_clusters.parquet`.
3. **Broken Legacy Phase 1 Endpoints (`CR-003`):** `/api/phase1/summary?live=1`, `/api/phase1/cluster/[id]`, and `/api/phase1/cluster/[id]/details` fail with HTTP 500 due to missing flat root Phase 1 Parquet files and `phase1.duckdb`.
4. **Stale DuckDB Views (`CR-004`):** `data/outputs/phase2/phase2.duckdb` has a broken 5th view (Binder Error: 5 vs 7 columns) and `data/outputs/phase3/phase3.duckdb` has a broken view (Binder Error: column types altered).
5. **Broken TypeScript Import & Failing Baseline Tests (`CR-005`, `CR-007`):** `FindingCardClient.tsx` imports non-existent `HypothesisEvidence`; 3 of 19 Jest suites fail on V1.0 baseline due to `2024` vs `2025` metadata/fixture drift and `types/index.ts` drift.
6. **UI & Asset Defects (`CR-007`, `CR-008`):** Missing `/images/hero-poster.jpg` (404), `/dashboard` drilldown panel overlaps chart legend, and `Phase1AnalysisPage.client.tsx` performs a redundant 10× HTTP loop against deterministic `range-drilldown`.

---

## 7. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Documented V1.0 runtime architecture, DuckDB patterns, 17-route API inventory, component status, and confirmed defects. |
| V1.1-cand | 2026-12-13 | O03 V1.1 Rectification | All Phase 1 routes (`/summary?live=1`, `/cluster/[id]`, `/details`, `/drilldown`, `/range-drilldown`) now use `lib/project-duckdb.ts` with `409 TAXONOMY_MISMATCH` guardrails; `/api/phase3/cluster/[id]` reads compatible Taxonomy A fields; `tsc --noEmit` = 0 errors; Jest = 20/20 suites passing. |
| V1.1-cand (O04A) | 2026-12-13 | O04A Blocker Remediation | Hardened `lib/project-duckdb.ts` (`getProjectDuckDBProvenance()`, `checkTaxonomyCompatibility()`), `lib/phase1-service.ts` (`enrichPhase1SummaryProvenance()`), frontend context propagation (`Phase1AnalysisPage.client.tsx`, `ClusterDrilldown.client.tsx`, `ShadcnDashboardBlock.tsx`), `/dashboard` legend flex layout (`ShadcnDashboardChart.client.tsx`), and Phase 3 truthful provenance (`ClusterProfileDrawer.tsx`). `npm test` = 20/20 suites (252/252 tests). |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Aligned `phase1_summary.json` and `projectDuckDB.duckdb` on canonical Taxonomy C (`tfidf`); enforced `expectedTrack && expectedRunId` in `lib/project-duckdb.ts`; resolved `CR-018` (`Phase1AnalysisPage.client.tsx` true-range Top N, window brush commit, dynamic titles, Reset range, `Phase1ClusteringSummary` `showTop5`/`showGrowth` respect). Phase 2 & 3 remain on historical Taxonomy A. |
| V1.2-cand (O06C) | 2026-12-13 | O06C Phase 2 Integration | Added manifest-driven `lib/phase2-run.ts` + `data/outputs/phase2/active_run.json` (`v2-tfidf-pathA-20261213`) validating Phase 1/2 identities and failing closed on mismatch (`503`/`409`); migrated `lib/phase2-service.ts`, `lib/phase2-findings-service.ts`, `/api/phase2/*`, `Phase2DriversSummary/*`, and `FindingsBlock.tsx` away from legacy Taxonomy A `phase2.duckdb` & root CSVs. Phase 3 remains on historical Taxonomy A. |
| V1.2-cand (O07B) | 2026-12-13 | O07B Phase 3 Integration | Added manifest-driven `lib/phase3-run.ts` + `data/outputs/phase3/active_run.json` (`v2-tfidf-pathA-20261213`) cross-verifying Phase 1 (`v2-tfidf-2026-03-30T07:51:58.693275`), Phase 2 (`v2-tfidf-pathA-20261213`), and `Xenova/all-MiniLM-L6-v2` (384d, mean, normalized) with fail-closed `503`/`409`; migrated `lib/phase3-service.ts`, `/api/phase3/{summary,cluster/[id],search}`, `/api/{health,metrics}`, and `Phase3Section.tsx`/`Phase3ScoringSummary/*`; `/api/phase3/cluster/[id]` now queries canonical `projectDuckDB.duckdb` (`READ_ONLY`) `phase1_cluster_assignments` for 2021–2023 patents; `npm run type-check` = 0 errors; `npm test` = 22/22 suites (`261/261` tests). |
| V1.2-cand (O08A) | 2026-12-13 | O08A Release Remediation | Added `export const dynamic = 'force-dynamic'` to manifest-backed routes (`/`, `/dashboard`, `/api/{health,metrics,phase2/summary,phase3/summary}`) (`F-O08-02`) while keeping static routes (`/cv`, `/notebooks`, `/api/data/metadata`, `/api/phase1/year-totals`) cached; wired `Phase3Section.tsx` -> `LeaderboardTable.tsx` -> `ScoringValidationModal.tsx` to active Phase 2/3 run metrics (`F-O08-01`); `npm run type-check` = 0 errors, `npm test` = 22/22 suites (`263/263` tests), `npm run build` succeeded. |
