# O04B — Final Release Validation Report (`O04B.6`: Phase 1 Technology Cluster Explorer)

| Field | Value |
|---|---|
| **Document ID** | `DOC-AUD-O04B` |
| **Audit Scope** | `O04B.6` — Phase 1 Technology Cluster Explorer Detailed Functional & Data Consistency Validation (`/` and `/dashboard`) |
| **Candidate Release** | `V1.1` (post-`O04A` remediation; **not declared released**) |
| **Baseline Reference** | `V1.0` As-Is Baseline ([docs/README.md](../README.md)) + [O04-v1.1-release-validation.md](O04-v1.1-release-validation.md) |
| **Date** | 2026-12-13 |
| **Mode** | Read-only analytical, code, and live browser validation (zero code/data/taxonomy modifications) |
| **Authoritative Provenance Checked** | `data/outputs/phase1/phase1_summary.json` (Taxonomy B / `mpnet`, run `v2-mpnet-2026-03-30T06:19:58.691361`), `data/projectDuckDB.duckdb` (Taxonomy C / `tfidf`, run `v2-tfidf-2026-03-30T07:51:58.693275`), `data/outputs/phase3/phase3_scored_clusters.parquet` (Taxonomy A / `v1 legacy TF-IDF`) |

---

## Executive Summary

An independent, read-only code, data, and live interactive browser validation of the **Phase 1 Technology Cluster Explorer** on both `/` (`Phase1Section` → `Phase1ClusteringSummary` → `Phase1AnalysisPage.client.tsx`) and `/dashboard` (`ShadcnDashboardBlock` + `Phase1ClusteringSummary`) confirms:

1. **Interim Taxonomy Safeguards Work as Designed (`RB-01` & `RB-02` Holding):** Zero cross-taxonomy data substitution occurred across all tested interactions, rapid cluster switches, and tab transitions. `GET /api/phase1/cluster/{id}/range-drilldown` and `/drilldown` consistently returned `HTTP 409 TAXONOMY_MISMATCH` (`TRACK_MISMATCH`: `mpnet` vs `tfidf`), `"View Sample Patents"` remained disabled (`disabled=true`, `dialogCount=0`), and the four drilldown-sourced KPIs (`Range patents`, `Share`, `Peak year`, `All-time patents`) were intentionally suppressed to `—` rather than silently populated from Taxonomy C DuckDB.
2. **Displayed Local Calculations Are Mathematically Exact:** Every displayed `Early period avg`, `Later period avg`, `Change`, ranking bar order, and `/dashboard` `ShadcnDashboardBlock` `Patents (range)` value matched independent Python recomputation from `data/outputs/phase1/phase1_summary.json` (Taxonomy B / `mpnet`) to the exact displayed digit across 8 clusters and 3 windows (`2016–2025`, `2004–2013`, `1976–1985`).
3. **Confirmed Stale & Misleading Narratives (`O04B.6-B`):**
   - The **"Ranking pattern"** commentary (`Phase1AnalysisPage.client.tsx:1063–1068`) is **100% hardcoded JSX** citing **`Broad Technological Applications`** (Taxonomy A Cluster `63`) and **`Organic Composition Processing and Separation`** (Taxonomy A Cluster `45`). Neither cluster exists in Taxonomy B (`phase1_summary.json`) or Taxonomy C (`projectDuckDB.duckdb`).
   - Three additional Phase 1 text surfaces contradict the active Taxonomy B (`mpnet`) data: `Phase1ClusteringSummary/index.tsx:69` cites non-existent flat files (`cluster_assignments.parquet` and `growth_series.parquet`), while `Phase1Section.tsx:35` and `Phase1TechSettingsModal.client.tsx:6–16` describe TF-IDF/TruncatedSVD while rendering MPNet clusters below.
4. **Confirmed Functional & UX Defects (`O04B.6-C`):**
   - **DEF-O04B-01 (Stuck Brush Drag Outside Container):** `handleBrushCommit` is bound only to `onMouseUp` on the chart `<div>` (`Phase1AnalysisPage.client.tsx:1129`). Releasing a brush drag outside the chart container leaves `pendingRange` stuck uncommitted (`1976–1985` shown in chart, pill, and bar order) while `selectedRange` and the KPI strip remain frozen on the previous window (`2004–2013`).
   - **DEF-O04B-02 (Contradictory Right-Panel Titles & Subtitles):** In `Labels` + `Range` mode (the default), bars plot and sort by `rangeCount` (`2016–2025`), yet the title and subtitle stay hardcoded to `Top {topN} by total patents (1976–2025)` and `Ranked across full dataset coverage (1976–2025)` (`Phase1AnalysisPage.client.tsx:1254–1261`). Conversely, in `CPC` + `All-time` mode, the title stays `Top CPC subclasses · 2016–2025`.
   - **DEF-O04B-03 (All-Time Membership Lock in Range Mode Without Clear Disclosure):** `fixedTopN` (`Phase1AnalysisPage.client.tsx:522`) permanently locks Top 5 / Top 10 membership to All-Time (`1976–2025`) totals. In `2016–2025`, 3 of the true Top 5 clusters (`#3 Data-Driven Search Systems`, `#4 Flexible Display Technologies`, `#5 Cloud Service Management`) and 7 of the true Top 10 are excluded from `Range` mode.
   - **DEF-O04B-04 (Legend Order Desync in All-Time Mode on `/dashboard`):** Left-chart legend pills (`sortedTopN`, line `1205`) always sort by `windowTotal DESC` even when `All-time` mode is active, diverging from the right-panel bar order (`rankedBarData`, sorted by `allTime DESC`).
   - **DEF-O04B-05 (Misleading CPC Fallback Hint & Missing "Reset range"):** Under taxonomy mismatch, the CPC empty state renders `"Try widening the range"` as a non-interactive `<span>` (`line 1416`) even though the brush is locked to a fixed 10-year width (`fixedWindowSize = 10`) and mismatch cannot be fixed by widening the range. The JSDoc-documented `"Reset range"` button (`line 14`) does not exist.
   - **DEF-O04B-06 (Ignored `showTop5`/`showGrowth` Props on `/dashboard`):** `app/dashboard/page.tsx:248` passes `showTop5={false} showGrowth={false}` to suppress duplicate charts on `/dashboard`, but `Phase1ClusteringSummary/index.tsx:55–58` ignores both props, rendering two full Phase 1 chart suites on `/dashboard`.
   - **DEF-O04B-07 (Ungated `console.log` & Race-Prone `drilldownLoading` / Duplicate Modal `useEffect`):** `Phase1AnalysisPage.client.tsx:830–840` retains an ungated `console.log` inside `cpcChartData` (dormant only while `drilldown === null`); lines `559–574` duplicate the modal fetch `useEffect`; lines `701–717` do not guard `.then()`/`.finally()` against `controller.signal.aborted`.

---

## A. Selected Cluster Metrics — Independent Verification

### A.1 Metric Provenance & Calculation Audit

The 7-column KPI strip in `Phase1AnalysisPage.client.tsx:1020–1043` splits into **two distinct data sources**:

| # | Displayed KPI | Code Source (`Phase1AnalysisPage.client.tsx`) | Underlying Source | Taxonomy Track | Current Observed State (`2016–2025`) | Reason for Value / Suppression |
|---|---|---|---|---|---|---|
| 1 | **Range patents** | `kpi ? fmt(kpi.rangeCount) : '—'` (`L1021`) | `GET /api/phase1/cluster/:id/range-drilldown` → `projectDuckDB.duckdb` (`phase1_growth_series`) | Taxonomy C (`tfidf`) | `—` | **Intentionally suppressed** by `409 TAXONOMY_MISMATCH` (`mpnet` summary vs `tfidf` DuckDB). |
| 2 | **Share** (`of all clusters`) | `kpi && kpi.sharePct !== null ? ... : '—'` (`L1022`) | Same DuckDB endpoint (`SUM(count)` in range) | Taxonomy C (`tfidf`) | `—` | **Intentionally suppressed** by `409 TAXONOMY_MISMATCH`. |
| 3 | **Peak year** (`within range`) | `kpi && kpi.peakYear !== null ? ... : '—'` (`L1023`) | Same DuckDB endpoint (`argmax(count)` in range) | Taxonomy C (`tfidf`) | `—` | **Intentionally suppressed** by `409 TAXONOMY_MISMATCH`. |
| 4 | **All-time patents** (`total patents`) | `kpi ? fmt(kpi.allTimeCount) : '—'` (`L1024`) | Same DuckDB endpoint (`SUM(count)` all years) | Taxonomy C (`tfidf`) | `—` | **Intentionally suppressed** by `409 TAXONOMY_MISMATCH`. |
| 5 | **Early period avg** | `windowComparison` (`L908–966`, `L1025–1029`): `Math.round(mean(startYear..min(startYear+2, endYear)))` | Local `clusters[].growthSeries` from `phase1_summary.json` | Taxonomy B (`mpnet`) | Numeric (`4,533 /yr` for ID `68`) | **Computed locally** from compatible Taxonomy B summary (`3` years: `2016–2018`). |
| 6 | **Later period avg** | `windowComparison` (`L924–938`, `L1030–1035`): `Math.round(mean(startYear+3..endYear))` | Local `clusters[].growthSeries` from `phase1_summary.json` | Taxonomy B (`mpnet`) | Numeric (`6,355 /yr` for ID `68`) | **Computed locally** from compatible Taxonomy B summary (`7` years: `2019–2025`, includes partial year `2025`). |
| 7 | **Change** (`selected window`) | `windowComparison` (`L940–950`, `L1036–1042`): `((lateAvg - earlyAvg) / earlyAvg) * 100` (unrounded floats, formatted `±X.X%`) | Local `clusters[].growthSeries` from `phase1_summary.json` | Taxonomy B (`mpnet`) | Numeric (`+40.2%` for ID `68`) | **Computed locally** from compatible Taxonomy B summary. |

> [!NOTE]
> **Architectural Observation (Not a Safeguard Failure):** All four suppressed KPIs (`Range patents`, `Share`, `Peak year`, `All-time patents`) are mathematically derivable from `phase1_summary.json` (`clusters[].growthSeries` and `totalPatents`), which is already loaded in the client. They display `—` because `Phase1AnalysisPage.client.tsx` wires them exclusively to `drilldown?.kpi` (returned by DuckDB `/range-drilldown`), and `O04A` correctly blocks that cross-taxonomy DuckDB response (`409 TAXONOMY_MISMATCH`). The suppression is therefore **intentional interim taxonomy protection**, not a calculation bug or missing source data. Under `O05` (canonical TF-IDF restoration), aligning `phase1_summary.json` and `projectDuckDB.duckdb` to Taxonomy C restores all 7 KPIs consistently.

### A.2 Independent Python Recomputation vs Live Browser Observations

Recomputed directly from `data/outputs/phase1/phase1_summary.json` (`9,361,444` total patents, `200` clusters, `1976–2025`; corpus total `2016–2025 = 3,545,770`, `1976–1985 = 676,431`):

| Cluster ID & Name (Taxonomy B `mpnet`) | Window | Recomputed Range Patents | Recomputed Share % | Recomputed Peak Yr | Recomputed All-Time | Recomputed Early Avg (Exact / Displayed) | Recomputed Later Avg (Exact / Displayed) | Recomputed Change (Exact / Displayed) | Live Browser Observed (Early / Later / Change / First 4) | Match? |
|---|---|---|---|---|---|---|---|---|---|---|
| `68` Sports and Recreational Equipment | `2016–2025` | `58,086` | `1.64%` (`1.6382%`) | `2024` (`8,055`) | `151,480` | `4,533.00` / `4,533 /yr` | `6,355.29` / `6,355 /yr` | `+40.2004%` / `+40.2%` | `4,533 /yr` / `6,355 /yr` / `+40.2%` / `—` | **Exact** |
| `111` Food and Beverage Containers | `2016–2025` | `40,525` | `1.14%` (`1.1429%`) | `2024` (`4,981`) | `124,049` | `3,678.33` / `3,678 /yr` | `4,212.86` / `4,213 /yr` | `+14.5317%` / `+14.5%` | `3,678 /yr` / `4,213 /yr` / `+14.5%` / `—` | **Exact** |
| `97` Printing and Imaging Technologies | `2016–2025` | `24,905` | `0.70%` (`0.7024%`) | `2019` (`2,933`) | `105,709` | `2,745.67` / `2,746 /yr` | `2,381.14` / `2,381 /yr` | `-13.2763%` / `-13.3%` | `2,746 /yr` / `2,381 /yr` / `-13.3%` / `—` | **Exact** |
| `149` Medicinal Chemistry Inhibitors | `2016–2025` | `21,519` | `0.61%` (`0.6069%`) | `2017` (`2,844`) | `107,282` | `2,682.33` / `2,682 /yr` | `1,924.57` / `1,925 /yr` | `-28.2501%` / `-28.3%` | `2,682 /yr` / `1,925 /yr` / `-28.3%` / `—` | **Exact** |
| `185` Chemical Production Methods | `2016–2025` | `17,564` | `0.50%` (`0.4954%`) | `2016` (`2,228`) | `90,512` | `2,131.67` / `2,132 /yr` | `1,595.57` / `1,596 /yr` | `-25.1491%` / `-25.1%` | `2,132 /yr` / `1,596 /yr` / `-25.1%` / `—` | **Exact** |
| `108` Gaming and Entertainment Furniture | `2016–2025` | `23,128` | `0.65%` | — | `76,085` | `1,916.67` / `1,917 /yr` | `2,482.57` / `2,483 /yr` | `+29.5255%` / `+29.5%` | `1,917 /yr` / `2,483 /yr` / `+29.5%` / `—` | **Exact** |
| `118` Polymer and Resin Compositions | `2016–2025` | `23,014` | `0.65%` | — | `89,359` | `2,407.33` / `2,407 /yr` | `2,256.00` / `2,256 /yr` | `-6.2863%` / `-6.3%` | `2,407 /yr` / `2,256 /yr` / `-6.3%` / `—` | **Exact** |
| `41` Polymeric Compositions and Materials | `2016–2025` | `18,827` | `0.53%` | — | `83,878` | `2,115.67` / `2,116 /yr` | `1,782.86` / `1,783 /yr` | `-15.7307%` / `-15.7%` | `2,116 /yr` / `1,783 /yr` / `-15.7%` / `—` | **Exact** |
| `68` Sports and Recreational Equipment | `2004–2013` | `34,237` | — | — | `151,480` | `2,934.33` / `2,934 /yr` | `3,633.43` / `3,633 /yr` | `+23.8247%` / `+23.8%` | `2,934 /yr` / `3,633 /yr` / `+23.8%` / `—` | **Exact** |

> [!WARNING]
> **Partial-Year `2025` Sensitivity (Already Logged under `CR-015`):** Corpus totals drop `23.5%` in `2025` (`373,852` in `2024` → `286,024` in `2025`; Cluster `68`: `8,055` → `6,712`), which depresses `Later period avg (2019–2025)` and `Change` across all clusters in the default `2016–2025` window without a UI caveat.

---

## B. Ranking Pattern Narrative & Stale Commentary Audit

### B.1 Exact Target Narrative

Displayed identically on both `/` and `/dashboard` directly above the two charts (`app/components/blocks/Phase1AnalysisPage.client.tsx:1063–1068`):

> **"Ranking pattern**  
> Broad Technological Applications remains the dominant cluster across the observed period, while Organic Composition Processing and Separation starts as a leading cluster but loses relative rank over time."

### B.2 Provenance Determination

| Assessment Question | Confirmed Finding | Evidence |
|---|---|---|
| **Hardcoded?** | **YES — 100% static JSX string.** | `app/components/blocks/Phase1AnalysisPage.client.tsx:1063–1068` |
| **Derived from an older analytical taxonomy?** | **YES — Taxonomy A (`v1 legacy TF-IDF`).** | Exact matches found **only** in `data/outputs/phase3/phase3_scored_clusters.parquet`: `cluster_label = 63` (`Broad Technological Applications`) and `cluster_label = 45` (`Organic Composition Processing and Separation`). Zero matches in `phase1_summary.json` (Taxonomy B `mpnet`) and zero matches in `data/projectDuckDB.duckdb` (Taxonomy C `tfidf`). |
| **Dynamically generated from current dataset?** | **NO.** | Never changes when switching `Top 5` ↔ `Top 10`, `Range` ↔ `All-time`, or dragging the year-range brush (`2016–2025` → `2004–2013` → `1976–1985`). |
| **Consistent with selected observation period?** | **NO.** | In `2016–2025`, the chart directly underneath displays `Sports and Recreational Equipment` (`#1`), `Food and Beverage Containers` (`#2`), `Printing and Imaging Technologies` (`#3`), `Medicinal Chemistry Inhibitors` (`#4`), and `Chemical Production Methods` (`#5`). Even in `1976–1985`, the `#1` cluster in Taxonomy B is `Medicinal Chemistry Inhibitors` (`19,553`), not `Broad Technological Applications`. |
| **Supported by underlying analytical results?** | **NO (contradicts both Taxonomy B and Taxonomy C).** | Under Taxonomy B (`phase1_summary.json`), `#1` all-time is `Sports and Recreational Equipment` (`151,480`). Under Taxonomy C (`projectDuckDB.duckdb`), `#1` all-time is `Smart Actuator Holders` (`ID 192`, `584,180`). Neither named cluster exists in either Phase 1 v2 artifact. |

### B.3 Other Stale / Contradictory Analytical Commentary Identified in Phase 1

1. **`app/components/phases/Phase1ClusteringSummary/index.tsx:69`:** States *"Descriptive views derived from `cluster_assignments.parquet` and `growth_series.parquet`, showing the structure and trajectories identified in Phase 1."* Neither flat file exists in `data/outputs/phase1/`; the component actually renders `data/outputs/phase1/phase1_summary.json` (Taxonomy B / `mpnet`).
2. **`app/components/pages/Phase1Section.tsx:35` & `app/components/Phase1TechSettingsModal.client.tsx:6–16`:** Describe the active Phase 1 pipeline as `TF-IDF vectorization` + `truncated SVD` + `MiniBatchKMeans`, whereas the live Explorer rendered immediately below displays `mpnet` (Taxonomy B) clusters. *(Will realign once `O05` restores canonical TF-IDF Taxonomy C to `phase1_summary.json`.)*
3. **`app/components/blocks/Phase1AnalysisPage.client.tsx:1254–1261`:** Static right-panel heading (`Top {topN} by total patents (1976–2025)` / `Ranked across full dataset coverage (1976–2025)`) contradicts `Range` mode, which plots and sorts by `rangeCount` (`2016–2025`).

---

## C. Interactive Chart Validation (`/` and `/dashboard`)

Tested live against `http://localhost:3000/` and `http://localhost:3000/dashboard` (`1280×800` viewport; host-verified origin `http://localhost:3000`, `blocked_origins: none`, final screenshot [final_step_49.png](file:///C:/Users/Wayne/.gemini/antigravity/brain/a57cc120-eb55-448f-b0c9-00904f781549/browser_evidence/8485f09d-eb9c-4ac8-932f-51e873f58a12/final_step_49.png); `0` console errors, `0` uncaught page errors).

| Interaction Tested | Observed Behaviour | Validation Result |
|---|---|---|
| **1. Year range selection (Brush drag — inside release)** | Dragging `.recharts-brush-slide` left ~150px and releasing inside `.phase1-growth-chart` shifted window to `2004–2013`. Range pill, left subtitle, KPIs (`2,934 /yr`, `3,633 /yr`, `+23.8%`), and bar order (`[68, 97, 111, 149, 185]`) all updated to match Python recomputation exactly. | **PASS (inside release)** |
| **1b. Year range selection (Brush drag — outside release & Reset)** | Releasing mouse outside chart container (`x=15, y=400`) left `pendingRange` stuck at `1976–1985` (chart, pill, and bars updated to `1976–1985`), while `selectedRange` and KPI strip stayed frozen on `2004–2013` (`2,934 /yr`, `3,633 /yr`, `+23.8%`). No `"Reset range"` button exists despite JSDoc `L14`. Window width is locked to 10 years (`fixedWindowSize = 10`). | **FAIL (`DEF-O04B-01`, `DEF-O04B-05`)** |
| **2. Top 5 ↔ Top 10 selection** | Switching to `10` updated titles (`Top 10...`), rendered all 10 bars in exact recomputed `2016–2025` order (`[68, 111, 37, 97, 108, 118, 149, 41, 25, 185]`). Selecting positions 5/6/8 updated KPIs accurately; switching back to `5` cleanly reset selection to `#1` (`Sports and Recreational Equipment`) with zero stale state. | **PASS (mechanics)**; **CAVEAT (`DEF-O04B-03`: all-time membership lock omits 7/10 true `2016–2025` leaders)** |
| **3. Range ↔ All-Time ranking modes** | In Top 5, switching `Range` → `All-time` correctly reordered `#3`/`#4` (`Printing` ↔ `Medicinal`). **Defects:** (a) Right-panel title/subtitle remained `"Top 5 by total patents (1976–2025)"` / `"Ranked across full dataset coverage (1976–2025)"` in BOTH modes; (b) on `/dashboard`, legend pills stayed in `Range` order instead of matching `All-time` bar order. | **FAIL (`DEF-O04B-02`, `DEF-O04B-04`)** |
| **4. Labels ↔ CPC display modes** | Clicking `CPC` cleanly displayed the `TAXONOMY_MISMATCH` alert and `"CPC classification unavailable for current selection"` (no cross-taxonomy CPC leakage). **Defects:** (a) `"Try widening the range"` is a non-interactive `<span>` and misleading under taxonomy mismatch + fixed 10-yr brush; (b) clicking `All-time` in `CPC` mode left title/subtitle hardcoded to `2016–2025`. | **PASS (safeguard)** / **FAIL (UX copy: `DEF-O04B-02`, `DEF-O04B-05`)** |
| **5. Selecting cluster from Growth Chart (line & legend pill)** | Clicking the curve point on the line chart (blue `2024` peak) selected `Sports and Recreational Equipment` (`strokeWidth=3`, `strokeOpacity=1`; unselected `1.5` / `0.35`). On `/dashboard` (where `showLegend={true}`), clicking legend pills updated selected cluster and KPIs accurately with consistent colors (`#2997ff`, `#30d158`, `#ff7ab6`, `#ffd60a`, `#a78bfa`). On `/`, `showLegend={false}` hides legend pills. | **PASS** (note: hit-testing requires clicking directly on a curved stroke; bounding-box center misses) |
| **6. Selecting cluster from Ranking Chart (bar click)** | Clicking bars for `Food and Beverage Containers`, `Medicinal Chemistry Inhibitors`, and `Chemical Production Methods` updated Selected cluster, KPIs, and line highlight cleanly with matching colors and zero clipping (`bar 5 bottom 939.14 < card bottom 1045.00` on `/`; `969.06 < 1077.78` on `/dashboard`). | **PASS** |
| **7. Rapid cluster switching** | Clicking 4 bars within ~500ms ending on `Printing and Imaging Technologies` settled cleanly on `Printing and Imaging Technologies` (`2,746 /yr`, `2,381 /yr`, `-13.3%`, first 4 `—`, mismatch alert intact, aborted prior fetches cleanly cancelled, zero stale or TF-IDF data). *(Code-level caveat: `L717` `.finally()` lacks `controller.signal.aborted` guard — `DEF-O04B-07`.)* | **PASS (observed)** / **Minor code hardening (`DEF-O04B-07`)** |
| **8. View Sample Patents** | Button `disabled === true`, `title === "Disabled due to taxonomy mismatch"`; clicking opens `0` dialogs (`role="dialog"` count = 0). | **PASS (interim safeguard)** |
| **9. `/dashboard` `ShadcnDashboardBlock` + duplicate Explorer** | `ShadcnDashboardBlock` KPIs (`200` clusters, `9,361,444` patents `1976–2025`; `3,545,770` patents after filtering `2016–2025`, `10 yrs`), `Top 10 Clusters` tab, `Cluster histogram` tab, and `ClusterDrilldown` mismatch alert all worked with `0` console errors. **Defect:** `app/dashboard/page.tsx:248` passes `showTop5={false} showGrowth={false}`, which `Phase1ClusteringSummary` ignores (`DEF-O04B-06`), rendering a second full Explorer beneath `ShadcnDashboardBlock`. | **PASS (`ShadcnDashboardBlock`)** / **FAIL (`DEF-O04B-06` ignored props)** |

---

## D. Component-Level Data Lineage Matrix

| UI Component | API Endpoint or Local Calculation | Source Artifact / DB Table | Taxonomy Track | Analytical Run ID | Calculation Logic | Validation Result |
|---|---|---|---|---|---|---|
| `Phase1Section.tsx` (`/`) & `app/dashboard/page.tsx` (`/dashboard`) | Server call `getPhase1Summary()` (`lib/phase1-service.ts`) | `data/outputs/phase1/phase1_summary.json` (+ `mpnet/phase1_mpnet_manifest.json`) | **Taxonomy B (`mpnet`)** | `v2-mpnet-2026-03-30T06:19:58.691361` | Reads precomputed JSON (`200` clusters, `9,361,444` patents, `1976–2025`) and attaches `taxonomyTrack` + `analyticalRunId` via `enrichPhase1SummaryProvenance()`. | **Verified** (`200 OK`, consistent across `/` and `/dashboard`) |
| `Phase1AnalysisPage` — Selected Cluster KPIs 1–4 (`Range patents`, `Share`, `Peak year`, `All-time`) | `GET /api/phase1/cluster/[id]/range-drilldown` (`lib/project-duckdb.ts`) | `data/projectDuckDB.duckdb` (`phase1_growth_series`, `phase1_metadata`) | **Taxonomy C (`tfidf`)** | `v2-tfidf-2026-03-30T07:51:58.693275` | `checkTaxonomyCompatibility()` compares requested `expectedTrack=mpnet` against DB `tfidf` → returns `409 TAXONOMY_MISMATCH`; UI clears `drilldown` and renders `—`. | **Verified Interim Safeguard** (blocked intentionally; end-to-end feature pending `O05`) |
| `Phase1AnalysisPage` — Selected Cluster KPIs 5–7 (`Early period avg`, `Later period avg`, `Change`) | Local `useMemo` `windowComparison` (`L908–966`) | `clusters[].growthSeries` from `phase1_summary.json` | **Taxonomy B (`mpnet`)** | `v2-mpnet-2026-03-30T06:19:58.691361` | `early = mean(start..min(start+2, end))`; `later = mean(start+3..end)`; `change = (later - early) / early * 100`. | **Verified Exact** (9/9 recomputed cases exact; stuck if brush released outside chart — `DEF-O04B-01`) |
| `Phase1AnalysisPage` — Growth Line Chart & Legend | Local `useMemo` `fixedTopN`, `sortedTopN`, `chartData` (`L517–612`) | `clusters[].growthSeries` from `phase1_summary.json` | **Taxonomy B (`mpnet`)** | `v2-mpnet-2026-03-30T06:19:58.691361` | Locks Top `N` to all-time `totalPatents`, sorts by `selectedRange` sum DESC, plots annual counts per cluster; stable palette by all-time rank. | **Verified Math**; **Defects:** legend ignores `All-time` order (`DEF-O04B-04`), membership lock undocumented (`DEF-O04B-03`) |
| `Phase1AnalysisPage` — Line Chart Tooltip (`All clusters` & `% share`) | `GET /api/phase1/year-totals` (`app/api/phase1/year-totals/route.ts`) | Falls back to `data/outputs/phase1/phase1_summary.json` (flat `growth_series.parquet` absent) | **Taxonomy B (`mpnet`)** (corpus totals also match Taxonomy C with `0` diffs) | `v2-mpnet-2026-03-30T06:19:58.691361` | Sums `count` per year across all 200 clusters (`9,361,444` total); tooltip computes `cur / yt * 100` and YoY `cur - prev`. | **Verified** (`0` year-total diffs vs DuckDB; route lacks explicit provenance metadata) |
| `Phase1AnalysisPage` — Right Panel (`Labels` Ranked Bar Chart) | Local `useMemo` `rankedBarData` (`L856–903`) | `clusters[].growthSeries` & `totalPatents` from `phase1_summary.json` | **Taxonomy B (`mpnet`)** | `v2-mpnet-2026-03-30T06:19:58.691361` | `Range` sorts `fixedTopN` by `rangeCount DESC`; `All-time` sorts by `allTime DESC` with stacked `rangeCount` + `restCount`. | **Verified Math**; **Defect:** title/subtitle stay `"1976–2025"` in `Range` mode (`DEF-O04B-02`) |
| `Phase1AnalysisPage` — Right Panel (`CPC` Subclass Chart) & Sample Patents Modal | `GET /api/phase1/cluster/[id]/range-drilldown` | `data/projectDuckDB.duckdb` (`phase1_cluster_assignments`, `phase1_patent_cpc`, `cpc_lookup`, `phase1_patent_lookup`) | **Taxonomy C (`tfidf`)** | `v2-tfidf-2026-03-30T07:51:58.693275` | Blocked by `409 TAXONOMY_MISMATCH`; fallback `useEffect` short-circuited; modal button disabled. | **Verified Interim Safeguard** (`DEF-O04B-05` misleading `"Try widening the range"` hint; `DEF-O04B-07` ungated log) |
| `Phase1AnalysisPage` — `"Ranking pattern"` Narrative (`L1063–1068`) | **None (hardcoded JSX)** | **Orphaned Taxonomy A copy** (`phase3_scored_clusters.parquet` IDs `63` & `45`) | **Taxonomy A (`v1 legacy`)** | Legacy `v1` (undated) | Static string naming `Broad Technological Applications` and `Organic Composition Processing and Separation`. | **FAIL — Stale / Unsupported Commentary** |
| `Phase1ClusteringSummary/index.tsx` Subtitle (`L69`) & `Phase1Section.tsx` / `Phase1TechSettingsModal.client.tsx` | **None (hardcoded JSX)** | Static text referencing `cluster_assignments.parquet`, `growth_series.parquet`, and `TF-IDF` | **Legacy / Intended TF-IDF** | N/A | Static prose describing TF-IDF & flat parquet files while rendering Taxonomy B (`mpnet`). | **FAIL — Contradicts Active Taxonomy B Data** (realigns under `O05` TF-IDF restoration + text update) |
| `ShadcnDashboardBlock` (`/dashboard`) — KPIs, Overview/Top 10/Histogram | Local `useMemo` (`ShadcnDashboardBlock.tsx:93–160`) | `summary` prop (`phase1_summary.json`) | **Taxonomy B (`mpnet`)** | `v2-mpnet-2026-03-30T06:19:58.691361` | Filters clusters with `count > 0` in `[yearFrom, yearTo]`, sums counts (`3,545,770` for `2016–2025`, `9,361,444` for `1976–2025`). | **Verified Exact** |
| `ClusterDrilldown` (`/dashboard`) | `GET /api/phase1/cluster/[id]/drilldown` | `data/projectDuckDB.duckdb` | **Taxonomy C (`tfidf`)** | `v2-tfidf-2026-03-30T07:51:58.693275` | Propagates `expectedTrack=mpnet` + `expectedRunId` → `409 TAXONOMY_MISMATCH` → renders amber alert, clears stale data. | **Verified Interim Safeguard** |

---

## E. Acceptance Classification (`O04B.6`)

| Category | Item ID | Description & Evidence | Disposition |
|---|---|---|---|
| **1. Correct Interim Taxonomy Safeguard Behaviour** | `SAFE-01` | Suppression of `Range patents`, `Share`, `Peak year`, `All-time patents` (`—`), CPC chart empty state, disabled `"View Sample Patents"` button, and amber `TAXONOMY_MISMATCH` alerts on `/` and `/dashboard` (`HTTP 409`). | **Accepted as interim `V1.1` protection only** — *not* an end-to-end resolved drilldown feature (restoration requires `O05`). |
| **1. Correct Interim Taxonomy Safeguard Behaviour** | `SAFE-02` | `ClusterDrilldown.client.tsx` and `Phase1AnalysisPage.client.tsx` clear stale state on cluster switch, short-circuit fallback fetches, and prevent any Taxonomy C (`tfidf`) leakage into Taxonomy B (`mpnet`) UI. | **Accepted (`RB-01` & `RB-02` verified held).** |
| **2. Confirmed Functional Defects** | `DEF-O04B-01` | Brush drag released outside `.phase1-growth-chart` leaves `pendingRange` stuck uncommitted, desynchronising chart/bars (`1976–1985`) from KPI strip (`2004–2013`). (`Phase1AnalysisPage.client.tsx:788, 1129`) | **Confirmed Functional Defect** — logged in `CR-018`. |
| **2. Confirmed Functional Defects** | `DEF-O04B-02` | Right-panel title/subtitle stays hardcoded to `(1976–2025)` / `full dataset coverage` during `Range` mode, and stays hardcoded to `rangeLabel` during `CPC` + `All-time` mode. (`L1254–1261`) | **Confirmed Functional Defect** — logged in `CR-018`. |
| **2. Confirmed Functional Defects** | `DEF-O04B-04` | On `/dashboard`, left-chart legend pills (`sortedTopN`) stay in `Range` order when right-panel switches to `All-time` mode (`rankedBarData`). (`L1205`) | **Confirmed Functional Defect** — logged in `CR-018`. |
| **2. Confirmed Functional Defects** | `DEF-O04B-05` | `"Try widening the range"` pill (`L1416`) is a non-interactive `<span>` that misleads users during taxonomy mismatch (and brush width is locked to 10 yrs); JSDoc `"Reset range"` button (`L14`) is absent. | **Confirmed Functional Defect** — logged in `CR-018`. |
| **2. Confirmed Functional Defects** | `DEF-O04B-06` | `Phase1ClusteringSummary/index.tsx:55–58` ignores `showTop5={false}` and `showGrowth={false}` passed by `app/dashboard/page.tsx:248`, duplicating Phase 1 charts on `/dashboard`. | **Confirmed Functional Defect** — logged in `CR-018`. |
| **2. Confirmed Functional Defects** | `DEF-O04B-07` | Ungated `console.log` in `cpcChartData` (`L830–840`), duplicate `showSamplesModal` `useEffect` (`L559–574`), and missing `controller.signal.aborted` guard in `.then()`/`.finally()` (`L701–717`). | **Confirmed Functional Defect (Minor)** — logged in `CR-018`. |
| **3. Incorrect Analytical Calculations** | *(None confirmed in local math; 1 scope caveat)* | All recomputed local KPIs (`Early period avg`, `Later period avg`, `Change`), bar rankings, and `/dashboard` filtered patent totals match `phase1_summary.json` exactly. **Caveat (`DEF-O04B-03`):** `Range` mode locks membership to All-Time Top `N` (`fixedTopN`), omitting 3 of the true Top 5 and 7 of the true Top 10 clusters for `2016–2025` without disclosing that the chart shows *"all-time top N re-sorted by window"* rather than *"window top N"*. Also `2025` partial-year drop (`-23.5%`) affects `Later period avg` (`CR-015`). | **Local arithmetic PASS**; **`DEF-O04B-03` ranking-scope misrepresentation logged in `CR-018`**; partial `2025` tracked in `CR-015`. |
| **4. Stale or Misleading Analytical Narratives** | `NAR-O04B-01` | Hardcoded `"Ranking pattern"` paragraph (`Phase1AnalysisPage.client.tsx:1063–1068`) cites Taxonomy A clusters (`Broad Technological Applications` ID `63`, `Organic Composition Processing and Separation` ID `45`) that do not exist in Taxonomy B or C. | **Confirmed Stale / Misleading Narrative** — logged in `CR-018` (**recommend addressing before final `V1.1` release or explicitly gating**). |
| **4. Stale or Misleading Analytical Narratives** | `NAR-O04B-02` | `Phase1ClusteringSummary/index.tsx:69` claims views come from non-existent `cluster_assignments.parquet` and `growth_series.parquet`; `Phase1Section.tsx:35` & `Phase1TechSettingsModal.client.tsx` describe TF-IDF while rendering MPNet (`Taxonomy B`). | **Confirmed Stale / Misaligned Narrative** — tracked across `CR-018` (file reference) & `CR-001` / `O05` (TF-IDF alignment). |
| **5. Limitations Requiring Canonical TF-IDF Restoration under `O05`** | `LIM-O05-01` | End-to-end Phase 1 drilldown (Range KPIs 1–4, Top TF-IDF terms, CPC subclass distribution, Sample Patents modal, and `/dashboard` `ClusterDrilldown`) remains intentionally unavailable while `phase1_summary.json` serves Taxonomy B (`mpnet`) and `data/projectDuckDB.duckdb` serves Taxonomy C (`tfidf`). | **Deferred to `O05` (`CR-001` Track 2)** — requires approved regeneration/re-export of `phase1_summary.json` from canonical Taxonomy C (`tfidf`) per `DEC-020`. |

---

## Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | O04B.6 Independent Validation | Created detailed Phase 1 Technology Cluster Explorer functional, metric, narrative, interactive, and data-lineage audit report across `/` and `/dashboard`. |
