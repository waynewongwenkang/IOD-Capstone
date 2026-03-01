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
- `tools/init_phase1_duckdb.py` is available to register all Parquet files into `phase1.duckdb`

## Business Requirements

- Patent text must be cleaned, normalised, and vectorised before clustering
- Each cluster must have a unique numeric `clusterId` and a human-readable `clusterName`
- Clustering parameters and random seeds must be logged for reproducibility
- Output Parquet schema must match `ClusterAssignment` interface in `types/index.ts`
- Phase 1 must not include any citation-based analysis

## Technical Specifications

### Integration Points
- **Notebook**: `notebooks/phase1/Phase 1 TD-IDF.ipynb`
- **Output Parquet**: `data/outputs/phase1/` (see full schema table below)
- **Export script**: `tools/export_phase1_summary.py` → `data/outputs/phase1/phase1_summary.json`
- **DuckDB init**: `tools/init_phase1_duckdb.py` → `data/outputs/phase1/phase1.duckdb` (registers all Parquet files as views)
- **API Route**: `GET /api/phase1/summary` → three-tier reading strategy:
  1. **Default (JSON-first)**: reads `data/outputs/phase1/phase1_summary.json`
  2. **Live DB (`?live=1`, preferred)**: opens `phase1.duckdb` and queries `growth_series` + `cluster_assignments` views
  3. **Live raw (fallback)**: queries individual Parquet files via `read_parquet()` when `phase1.duckdb` is absent

### Confirmed Phase 1 Pipeline (Colab, completed)

#### Step 1 — Data Ingestion & Enrichment
- Source file: `g_patent.tsv` from PatentView/USPTO
- Enriched by merging **abstract text** and **CPC (Cooperative Patent Classification) titles**
- Result: a `text_with_cpc` column combining title + abstract + CPC classification context
- Total records: **9,361,444 patents**, 1976–2025
- Pre-loaded artefact: `sampled_preload_full.parquet` (5.6 GB)

#### Step 2 — Feature Extraction (Vectorization)

**TF-IDF Optimization Experiment** (validated before full run):
- *Baseline*: standard `english` stopwords → retains legal noise (`"apparatus"`, `"method"`).
- *Optimized*: custom `patent_auto_stopwords.txt` + `ngram_range=(1,2)` → removes legal noise, prioritises technical terms (e.g., `"quadrature"`, `"local oscillator"`).
- **Production run uses the Optimized config.**

| Parameter | Value |
|-----------|-------|
| Vectorizer | `TfidfVectorizer` |
| `max_features` | 100,000 |
| `ngram_range` | `(1, 2)` |
| Stopwords | `patent_auto_stopwords.txt` (custom) |
| Input column | `text_with_cpc` |

**SVD (Dimensionality Reduction)**:

| Parameter | Value | Purpose |
|-----------|-------|---------|
| Algorithm | `TruncatedSVD` | Sparse matrix → dense |
| `n_components` | 120 | Captures dominant semantic variance |
| Input | TF-IDF sparse matrix (~9.3M × 100,000) | |
| Output | Dense matrix 9.3M × 120 | Feature input to clustering |

#### Step 3 — Clustering

| Parameter | Value |
|-----------|-------|
| Algorithm | `MiniBatchKMeans` |
| `n_clusters` | 200 |
| Input features | SVD 120-component dense matrix |
| Scale | 9,361,444 patents → 200 clusters |
| Random seed | `random_state=42` |

#### Step 4 — Semantic Labeling (GenAI — Gemini 2.5 Flash)

- **Keyword extraction**: Top 10–15 distinctive terms per cluster via local TF-IDF
- **LLM naming**: Each cluster's keywords + sample patent titles + CPC descriptions are sent to **Gemini 2.5 Flash** with a prompt requesting a descriptive technical name (e.g., `"Semiconductor Device Fabrication"`)
- Output: `cluster_names_v2_tfidf.parquet` — one human-readable `cluster_name_v2` per cluster

#### Step 5 — Analysis & Visualization
- Temporal trends: yearly patent counts per cluster (`cluster_year_counts_tfidf.parquet`)
- Plots generated (not downloaded): cluster size distribution, top cluster time-series lines

#### Step 6 — Phase 2 Handover
- `cluster_assignments.parquet` — maps every patent_id → Cluster ID + Name
- `growth_series.parquet` — year-over-year counts per cluster

#### Comparative Analysis (Validation, completed)

A TF-IDF **Baseline vs Optimized** comparison was run on Patent 10000000 (`"Coherent LADAR using intra-pixel quadrature detection"`) and 25 random peers from Cluster 70.
- Confirmed: Optimized config removes legal noise and surfaces domain-specific terms.

**Semantic Similarity Experiment (BERT — planned, not yet run)**:
- Model: `sentence-transformers/all-MiniLM-L6-v2`
- Metric: Cosine Similarity
- Goal: compare top-5 TF-IDF neighbours vs top-5 BERT neighbours to validate lexical vs semantic similarity
- This is a **validation experiment** — results do not change Phase 2 outputs

### Confirmed Phase 1 Output Schema

> Files marked **Phase 2 Input = Yes** are the handover artefacts read by the API routes and Phase 2 notebooks.
> `.npy` (feature matrices) and `.joblib` (model artefacts) files are not in this table — they are consumed by scikit-learn pipelines, not by SQL analysis.

| Category | File | DuckDB View | Schema (columns) | Phase 2 Input |
|----------|------|-------------|------------------|--------------|
| Data | `sampled_preload_cpc_full.parquet` | `sampled_preload_cpc_full` | `patent_id`, `year`, `title`, `abstract`, `cpc_tokens`, `text_with_cpc` | No |
| Clustering | `clusters_tfidf.parquet` | `clusters_tfidf` | `patent_id`, `year`, `cluster_label` | No |
| Labels | `top_terms_by_cluster_tfidf.parquet` | `top_terms_by_cluster` | `cluster_id`, `n_docs`, `top_terms` | Yes |
| Labels | `cluster_names_v2_tfidf.parquet` | `cluster_names` | `cluster_label`, `cluster_name_v2` | Yes |
| Analysis | `cluster_year_counts_tfidf.parquet` | `cluster_year_counts` | `cluster_label`, `year`, `count` | No |
| **Handover** | **`cluster_assignments.parquet`** | `cluster_assignments` | `patent_id` (str), `year` (int), `clusterId` (int), `clusterName` (str), `title` (str) | **Yes** |
| **Handover** | **`growth_series.parquet`** | `growth_series` | `clusterId` (int), `year` (int), `count` (int) | **Yes** |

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
Renders `ChartPair` (growth line chart + Top-5 stacked bar) coordinated by a shared `selectedYear` state.
Sub-components `ClusterCountSummary`, `TopClustersList`, and `GrowthSeriesChart` (inline-SVG) are built but intentionally not rendered on the landing page.

> **Design decision:** No growth series trendline chart will be added to the landing page.  
> The interactive growth series chart lives exclusively in the `/dashboard` Overview tab.

### Implementation Requirements

### Python Pipeline Tasks

| Task | File | Status | Notes |
|------|------|--------|-------|
| Load `g_patent.tsv` + merge abstracts + CPC titles | `notebooks/phase1/Phase 1 TD-IDF.ipynb` | ✅ Done | Creates `text_with_cpc` column |
| TF-IDF Optimization Experiment (Baseline vs Optimized) | Same notebook | ✅ Done | Validates `patent_auto_stopwords.txt` + ngram_range=(1,2) |
| TF-IDF vectorization | Same notebook | ✅ Done | 100k features, optimized stopwords, ngrams |
| Truncated SVD (120 components) | Same notebook | ✅ Done | Dense 9.3M×120 feature matrix |
| MiniBatchKMeans K=200, seed=42 | Same notebook | ✅ Done | 200 clusters from SVD features |
| Keyword extraction per cluster (local TF-IDF, top 10–15 terms) | Same notebook | ✅ Done | Input to GenAI naming |
| Gemini 2.5 Flash cluster naming | Same notebook | ✅ Done | `cluster_names_v2_tfidf.parquet` |
| Temporal trends (year × cluster counts) | Same notebook | ✅ Done | `cluster_year_counts_tfidf.parquet` |
| Write `cluster_assignments.parquet` | `data/outputs/phase1/` | ✅ Done | Phase 2 handover |
| Write `growth_series.parquet` | `data/outputs/phase1/` | ✅ Done | Phase 2 handover |
| Schema validation assertions | Same notebook | ✅ Done | Validation cell added to `Phase 1 TD-IDF.ipynb` (cells 47–49) |
| BERT semantic similarity experiment | Same notebook | ⏸ Deferred | Validation only; does not affect pipeline outputs |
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
| `Phase1ClusteringSummary` | `app/components/phases/Phase1ClusteringSummary/index.tsx` | Server component — renders `ChartPair` (growth line + Top-5 bar, coordinated `selectedYear`) |
| `ClusterCountSummary` | `…/ClusterCountSummary.tsx` | Built — not rendered on landing page |
| `TopClustersList` | `…/TopClustersList.tsx` | Built — imported but not rendered |
| `GrowthSeriesChart` | `…/GrowthSeriesChart.tsx` | Built — **not rendered; no plan to add trendline to landing page** |

| Route | File | Notes |
|-------|------|-------|
| `GET /api/phase1/summary` | `app/api/phase1/summary/route.ts` | Active — reads `phase1_summary.json` |

### Modified Files

```
app/
├── page.tsx                                                        ✅  landing page Phase 1 section — hero, methodology, live charts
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
            ├── index.tsx                                           ✅  Server component — renders ChartPair (growth line + Top-5 bar)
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
  it('returns success:true with Phase1Summary shape (JSON mode)', async () => { /* ... */ });
  it('returns success:true with Phase1Summary shape via DuckDB (live mode)', async () => { /* ?live=1 */ });
  it('returns PHASE1_NOT_READY when JSON file is absent and DuckDB unavailable', async () => { /* ... */ });
  it('auto-falls back to DuckDB when JSON is missing', async () => { /* ... */ });
});

describe('TopClustersList', () => {
  it('renders cluster names from props', () => { /* ... */ });
  it('renders in descending patent count order', () => { /* ... */ });
});
```

### Pipeline Validation

```python
# Add to end of Phase 1 TD-IDF.ipynb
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

**OVERALL STATUS: ✅ Python Pipeline Complete · ✅ Dashboard Complete · ✅ Landing page Phase 1 section complete**

### Python Pipeline — ✅ Complete
- [x] `g_patent.tsv` loaded + CPC enrichment → `text_with_cpc` column
- [x] TF-IDF Optimization Experiment validated (Baseline vs Optimized)
- [x] TF-IDF vectorizer: 100k features, `patent_auto_stopwords.txt`, `ngram_range=(1,2)`
- [x] Truncated SVD: 120 components
- [x] MiniBatchKMeans: K=200, SVD features, `random_state=42`
- [x] Keyword extraction per cluster (local TF-IDF, top 10–15 terms)
- [x] Gemini 2.5 Flash cluster naming → `cluster_names_v2_tfidf.parquet`
- [x] Temporal trend analysis → `cluster_year_counts_tfidf.parquet`
- [x] `cluster_assignments.parquet` — 9,361,444 rows, Phase 2 handover
- [x] `growth_series.parquet` — 9,976 rows (200 clusters × ~50 years)
- [x] Add schema validation assertions to notebook — validation cell added to `Phase 1 TD-IDF.ipynb`
- [ ] BERT semantic similarity experiment (`all-MiniLM-L6-v2`) — deliberately deferred; validation only, no impact on pipeline outputs

### API & Service — ✅ Complete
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

### Landing Page Phase 1 Section — ✅ Complete
- [x] `Phase1ClusteringSummary/index.tsx` — Server Component; renders `ChartPair` (growth series line + Top-5 stacked bar)
- [x] `ClusterCountSummary.tsx` — built; not rendered on landing page (dashboard only)
- [x] `TopClustersList.tsx` — built; not rendered on landing page (dashboard only)
- [x] `GrowthSeriesChart.tsx` — built; not rendered; **no trendline planned for landing page**
- [x] `Phase1Section.tsx` — async Server Component: hero panel, methodology steps (4-card grid), live clustering results
- [x] Landing page Phase 1 content: complete — hero, methodology steps, `ChartPair` live data

### Tests
- [x] Unit tests: `Phase1ClusteringSummary.test.tsx` + `phase1-service.test.ts` — passing
- [x] TypeScript: clean (0 errors)

### Key Design & Pipeline Decisions
- **Text enrichment**: `text_with_cpc` combines title + abstract + CPC classifications for richer semantic context
- **Stopwords**: custom `patent_auto_stopwords.txt` removes legal boilerplate (`"apparatus"`, `"method"`) not captured by standard English stopwords
- **SVD over raw TF-IDF**: reduces 100k-dimensional sparse matrix to 120-dimensional dense matrix; enables MiniBatchKMeans to run on 9.3M records in Colab
- **MiniBatchKMeans over standard KMeans**: memory-efficient for 9.3M scale
- **Gemini 2.5 Flash for naming**: rule-based keyword extraction alone insufficient for human-readable cluster names at 200-cluster scale
- **BERT experiment**: planned as validation only — does not alter cluster assignments or Phase 2 inputs
- `EARLY_WINDOW_YEARS` stat removed from Phase 1 — that concept belongs exclusively to Phase 2
- Growth series trendline is intentionally **dashboard-only** — not on the landing page
- `GrowthSeriesChart` uses inline SVG (no Recharts); `ShadcnDashboardChart` uses Recharts
- Dashboard at `/dashboard` is the single analytics hub for all three phases
