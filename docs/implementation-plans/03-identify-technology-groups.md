# 03 - Identify Technology Groups via NLP Clustering

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS  
**Data Pipeline**: Python (Colab / local), pandas, pyarrow, scikit-learn  
**Data Storage**: Parquet format for all processed datasets and intermediate outputs  
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

**As a** data scientist,  
**I want** to process patent title and abstract text using NLP techniques and group patents into technology clusters using unsupervised methods,  
**so that** related patents are organised into coherent clusters, each representing a distinct technology domain.

## Pre-conditions

- Phase 1 Python notebook environment is available (Colab or local)
- PatentView patent records are accessible (titles, abstracts, publication years)
- `data/outputs/phase1/` directory exists
- `tools/export_phase1_summary.py` is available to convert Parquet → JSON for Next.js

## Business Requirements

- Patent text must be cleaned, normalised, and vectorised before clustering
- Each cluster must have a unique numeric `clusterId` and a human-readable `clusterName`
- Clustering parameters and random seeds must be logged for reproducibility
- Output Parquet schema must match `ClusterAssignment` interface in `types/index.ts`
- Phase 1 must not include any citation-based analysis

## Technical Specifications

### Integration Points
- **Notebook**: `notebooks/phase1/phase1_clustering.ipynb`
- **Output Parquet**: `data/outputs/phase1/cluster_assignments.parquet`
- **Export script**: `tools/export_phase1_summary.py` → `data/outputs/phase1/phase1_summary.json`
- **API Route**: `GET /api/phase1/summary` → reads `phase1_summary.json`, returns `ApiResponse<Phase1Summary>`

### Confirmed Phase 1 Output Schema

**`cluster_assignments.parquet`** — Shape: ~9.36M × 5

| Column | Type | Description |
|--------|------|-------------|
| `patent_id` | `int64` | USPTO patent identifier |
| `year` | `int64` | Publication year |
| `clusterId` | `int64` | Numeric cluster index (0-based) |
| `title` | `string` | Patent title |
| `clusterName` | `string` | Human-readable cluster label |

**`growth_series.parquet`** — Shape: 9,976 × 3

| Column | Type | Description |
|--------|------|-------------|
| `clusterId` | `int64` | Cluster index |
| `year` | `int64` | Publication year |
| `count` | `int64` | Annual patent count |

### TypeScript Interfaces (confirmed in `types/index.ts`)

```typescript
interface ClusterAssignment {
  patent_id: number;
  year: number;
  clusterId: number;
  title: string;
  clusterName: string;
}

interface TechTimeSeriesPoint {
  clusterId: number;
  year: number;
  count: number;   // column name is `count`, not `patentCount`
}
```

### Phase Boundary Rules
- No citation data enters this phase
- `cluster_assignments.parquet` and `growth_series.parquet` are immutable outputs
- Phase 2 must read these files; it must not modify them

## Design Specifications

### UI Component: Phase 1 Clustering Summary

The Phase 1 section on the landing page surfaces the following content across discrete full-viewport sub-sections:

1. **Hero panel** — phase badge, headline, descriptor, leakage-prevention badge (`min-height: 100vh`)
2. **Methodology steps** — 4-card grid showing workflow steps (`min-height: calc(100vh - 52px)`)
3. **Live clustering results** — `ChartPair` showing growth line chart + Top-5 stacked bar chart side-by-side (`min-height: calc(100vh - 52px)`)

Each sub-section uses `padding: 48px 24px` and `min-height: calc(100vh - 52px)` (hero uses `min-height: 100vh`) per the site-wide section sizing standard.

Confirmed data available for display:
- **200 technology clusters** across **1976–2025** (50 years)
- **9,361,444 patents** assigned

**Chart Pair (`ChartPair.client.tsx`)**
- Left panel: `ShadcnDashboardChart` — multi-series growth line chart, 380px height
- Right panel: `Top5ClustersChart` — stacked horizontal bar chart (active / inactive segments), 380px height
- `selectedYear` state threads between both charts: clicking a year on the growth chart pins a reference line and highlights the Top-5 bar segments for that year; clicking again unpins
- Both panels `flex: '1 1 0', minHeight: 380`, grid `alignItems: 'stretch'`

### Design System Compliance

```css
/* Section background */
background: var(--bg-primary);

/* Cluster count headline */
color: var(--text-primary);
font-size: var(--text-4xl);

/* Cluster name chips */
background: var(--bg-card);
color: var(--text-primary);
border: 1px solid var(--secondary-divider);
border-radius: 18px;

/* Chart trend line — sustained growth */
stroke: var(--success);    /* #30D158 */
```

### Component Hierarchy

#### Interactive Dashboard (`/dashboard`)

The primary Phase 1 visualisation surface is the analytics dashboard, not the landing page.

```
app/dashboard/page.tsx
└── <ShadcnDashboardBlock summary={phase1Summary} />   'use client'
    ├── Tab: Overview
    │   ├── 3 stat cards (clusters filtered, patents in range, historical coverage)
    │   ├── <ShadcnDashboardChart />     multi-select growth series line chart (up to 10 clusters)
    │   └── Aside: search, year range filter, cluster selector, Select top 5 / Clear
    ├── Tab: Top 10 Clusters
    │   └── <Top10ClustersChart />       ranked bar chart by total patent count
    └── Tab: Cluster Histogram
        └── <ClusterHistogram />         distribution + cumulative coverage
```

#### Landing Page — Phase 1 Section (`app/page.tsx`)

`Phase1ClusteringSummary/index.tsx` is a **Server Component** that receives `Phase1Summary` as a prop.  
Current state: sub-components (`ClusterCountSummary`, `TopClustersList`, `GrowthSeriesChart`) are **not rendered**.  
Content and layout for this section are **deferred — under manual review** to fit the page narrative.

> **Design decision:** No growth series trendline chart will be added to the landing page.  
> The interactive growth series chart lives exclusively in the `/dashboard` Overview tab.

## Implementation Requirements

### Python Pipeline Tasks

| Task | File | Notes |
|------|------|-------|
| NLP preprocessing | `notebooks/phase1/phase1_clustering.ipynb` | Clean, normalise, tokenise |
| Vectorisation | Same notebook | TF-IDF or embedding |
| Unsupervised clustering | Same notebook | Record random seed |
| Output `cluster_assignments.parquet` | `data/outputs/phase1/` | Matches confirmed schema |
| Export summary JSON | `tools/export_phase1_summary.py` | Already implemented |

### Next.js Tasks

**Dashboard components (all in `app/components/blocks/`):**

| Component | Path | Notes |
|-----------|------|-------|
| `ShadcnDashboardBlock` | `app/components/blocks/ShadcnDashboardBlock.tsx` | `'use client'` — 3-tab dashboard; cluster select, year range, localStorage |
| `ShadcnDashboardChart.client` | `app/components/blocks/ShadcnDashboardChart.client.tsx` | Multi-select growth series line chart (Recharts) — Overview tab |
| `Top10ClustersChart.client` | `app/components/blocks/Top10ClustersChart.client.tsx` | Ranked bar chart — Top 10 Clusters tab |
| `ClusterHistogram.client` | `app/components/blocks/ClusterHistogram.client.tsx` | Distribution + cumulative — Cluster Histogram tab |

**Landing page components (all in `app/components/phases/Phase1ClusteringSummary/`):**

| Component | Path | Notes |
|-----------|------|-------|
| `Phase1ClusteringSummary` | `app/components/phases/Phase1ClusteringSummary/index.tsx` | Server component — currently renders no sub-components; deferred |
| `ClusterCountSummary` | `…/ClusterCountSummary.tsx` | Built — not rendered on landing page |
| `TopClustersList` | `…/TopClustersList.tsx` | Built — imported but not rendered |
| `GrowthSeriesChart` | `…/GrowthSeriesChart.tsx` | Built — **not rendered; no plan to add trendline to landing page** |

| Route | File | Notes |
|-------|------|-------|
| `GET /api/phase1/summary` | `app/api/phase1/summary/route.ts` | Active — reads `phase1_summary.json` |

### Modified Files

```
app/
├── page.tsx                                                        ⬜  landing page Phase 1 section — deferred (manual review)
├── dashboard/
│   └── page.tsx                                                    ✅  Phase 1/2/3 analytics dashboard
├── api/
│   └── phase1/
│       └── summary/
│           └── route.ts                                            ✅  reads phase1_summary.json
└── components/
    ├── blocks/                                                      ✅  dashboard panel components
    │   ├── ShadcnDashboardBlock.tsx                                ✅  3-tab interactive dashboard
    │   ├── ShadcnDashboardChart.client.tsx                         ✅  growth series line chart (Overview)
    │   ├── Top10ClustersChart.client.tsx                           ✅  top 10 ranked bar chart
    │   └── ClusterHistogram.client.tsx                             ✅  histogram + cumulative
    └── phases/
        └── Phase1ClusteringSummary/
            ├── index.tsx                                           ✅  Server component — currently empty; deferred
            ├── ClusterCountSummary.tsx                             ✅  built; not rendered on landing page
            ├── TopClustersList.tsx                                 ✅  built; not rendered on landing page
            └── GrowthSeriesChart.tsx                               ✅  built; not rendered — no landing page trendline planned
```

## Acceptance Criteria Mapping

| Story Criterion | Implementation Verification |
|----------------|----------------------------|
| Text cleaned and normalised | Notebook preprocessing cell confirmed |
| Text vectorised | Notebook vectorisation cell confirmed |
| Unsupervised clustering applied | Notebook clustering cell confirmed |
| Each cluster has `clusterId` and `clusterName` | Confirmed in actual Parquet output |
| Output Parquet matches confirmed schema | `cluster_assignments.parquet` columns: `patent_id`, `year`, `clusterId`, `title`, `clusterName` |
| Clustering params and seeds recorded | Notebook markdown cell or config block |
| No citation analysis in Phase 1 | No citation columns in output schema |
| UI shows cluster count and top clusters | Overview stat cards + `Top10ClustersChart` (Top 10 Clusters tab) render |
| Growth series visualised | `ShadcnDashboardChart` renders multi-select trend lines in dashboard Overview tab — **no trendline on landing page** |

## Testing Strategy

### Unit Tests

```typescript
describe('Phase1ClusteringSummary', () => {
  it('renders total cluster count', () => { /* ... */ });
  it('renders total patent count', () => { /* ... */ });
  it('renders year range', () => { /* ... */ });
});

describe('GET /api/phase1/summary', () => {
  it('returns success:true with Phase1Summary shape', async () => { /* ... */ });
  it('returns PHASE1_NOT_READY when JSON file is absent', async () => { /* ... */ });
});

describe('TopClustersList', () => {
  it('renders cluster names from props', () => { /* ... */ });
  it('renders in descending patent count order', () => { /* ... */ });
});
```

### Pipeline Validation

```python
# Add to end of phase1_clustering.ipynb
assert set(ca.columns) == {"patent_id", "year", "clusterId", "title", "clusterName"}
assert set(gs.columns) == {"clusterId", "year", "count"}
assert ca["patent_id"].dtype in ["int64", "int32"]
assert ca.isnull().sum().sum() == 0, "Null values found in cluster_assignments"
print(f"Clusters: {ca['clusterId'].nunique()} | Patents: {len(ca):,}")
```

## Non-Functional Requirements

- **Performance**: Phase 1 summary JSON < 2MB; API response < 200ms
- **Reproducibility**: Random seed set and logged in notebook
- **Accessibility**: Chart has `aria-label`; list items have descriptive text

## Implementation Status

**OVERALL STATUS: ✅ Dashboard complete · ⬜ Landing page Phase 1 section deferred**

### Python Pipeline
- [x] Phase 1 notebook produces confirmed Parquet output
- [x] `tools/export_phase1_summary.py` implemented
- [x] `data/outputs/phase1/phase1_summary.json` — 200 clusters, 9,361,444 patents, 1976–2025
- [ ] Add schema validation assertions to notebook (pipeline task)
- [ ] Replace seed JSON with real Parquet-derived output once Parquet files are placed locally

### API & Service
- [x] `GET /api/phase1/summary` route — reads `phase1_summary.json`, returns `ApiResponse<Phase1Summary>`
- [x] `lib/phase1-service.ts` — Server Component-friendly service

### Dashboard (`/dashboard`) — ✅ Complete
- [x] `app/dashboard/page.tsx` — Phase 1/2/3 analytics hub
- [x] `ShadcnDashboardBlock.tsx` — 3-tab dashboard (`Overview` / `Top 10 Clusters` / `Cluster Histogram`)
  - [x] Overview tab: 3 stat cards, `ShadcnDashboardChart` (multi-select growth series, up to 10 clusters), sidebar with search + year range + cluster selector
  - [x] Cluster selector: max 10 selectable; default top 5 on load; `localStorage` persistence
  - [x] `ResizeObserver` for tab height stability
- [x] `ShadcnDashboardChart.client.tsx` — growth series line chart
- [x] `Top10ClustersChart.client.tsx` — ranked bar chart (Top 10 Clusters tab)
- [x] `ClusterHistogram.client.tsx` — distribution + cumulative (Cluster Histogram tab)

### Landing Page Phase 1 Section — ⬜ Deferred (under manual review)
- [x] `Phase1ClusteringSummary/index.tsx` — Server Component, prop-driven; currently renders no content
- [x] `ClusterCountSummary.tsx` — built; not rendered
- [x] `TopClustersList.tsx` — built; imported but not rendered
- [x] `GrowthSeriesChart.tsx` — built; not rendered; **no trendline planned for landing page**
- [x] `Phase1Section.tsx` — async Server Component; reads live data
- [ ] Landing page Phase 1 content: deferred — to be reviewed manually for narrative fit

### Tests
- [x] Unit tests: `Phase1ClusteringSummary.test.tsx` + `phase1-service.test.ts` — passing
- [x] TypeScript: clean (0 errors)

### Key Design Decisions

- `EARLY_WINDOW_YEARS` stat removed from Phase 1 — that concept belongs exclusively to Phase 2
- `growth_series.parquet` confirmed shape: 9,976 × 3 (200 clusters × ~50 years, 1976–2025)
- Growth series trendline is intentionally **dashboard-only** — not on the landing page
- `GrowthSeriesChart` uses inline SVG (no Recharts); `ShadcnDashboardChart` uses Recharts
- Dashboard at `/dashboard` is the single analytics hub for all three phases
