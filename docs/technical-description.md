# Technical Description: Patent Technology Evolution Analysis Capstone

**Version:** 3.3  
**Date:** February 26, 2026  
**Status:** Phase 1 Complete · Phase 2 / Phase 3 In Progress · Landing Page UI Complete  
**Target Audience:** Development team, researchers, stakeholders

---

## 1. Application Overview

**Purpose:**  
Analytical prototype for studying how technologies emerge and evolve over time, distinguishing sustained long-term growth from short-lived trends using early-stage patent signals.

**Research Question:**  
Can early-stage signals from technology data be used to estimate which technologies are more likely to experience sustained long-term growth?

**Architecture Pattern:**  
Next.js App Router with Server Components (prototype interface only; heavy computation runs on a Parquet-backed Python pipeline in Colab notebooks).

**Key Capabilities:**
- Dataset introduction (PatentView/USPTO source, time coverage, fields)
- Phase 1: Technology identification and growth tracking (NLP clustering  Parquet)
- Phase 2: Drivers of sustained growth (early-stage features + interpretable model)  WIP
- Phase 3: Assessment of emerging technologies (relative likelihood scoring)  WIP

---

## 2. Research Framework

### Central Hypotheses

**H1  Citation Influence Hypothesis**  
Technology clusters that accumulate higher forward citations per patent are more likely to exhibit sustained long-term growth.

**H2  Early Signal Hypothesis**  
Early-stage citation intensity, measured within a fixed post-publication window, is positively associated with the likelihood of sustained growth in a technology cluster.

Citations are treated as a proxy for technological influence, not economic success.

### Data Source & Provenance

| Attribute | Value |
|-----------|-------|
| **Source** | PatentView Platform (USPTO) |
| **Time Coverage** | 1976  present (~49 years) |
| **Record Type** | Patent publications |
| **Fields Used** | `title`, `abstract`, `publicationYear`, `forwardCitationCount` |
| **License/Access** | Public domain (USPTO); PatentView bulk export |

### Phase Architecture

The system is structured into three sequential phases. Each phase builds strictly on the outputs of the previous phase. No backward information flow is permitted.

| Phase | Objective | Key Output |
|-------|-----------|------------|
| **Phase 1** | Technology identification and growth tracking | `cluster_assignments.parquet`, `growth_series.parquet` |
| **Phase 2** | Drivers of sustained growth | `early_stage_features.parquet`, `growth_labels.parquet`, `model_outputs.parquet` |
| **Phase 3** | Assessment of emerging technologies | `likelihood_scores.parquet` |

### Analysis Window & Leakage Prevention

**Critical Principle:**  
Features are extracted using only the **first `EARLY_WINDOW_YEARS`** (default: 5) of each cluster's history. No future information is permitted.

- **Early Window:** Years 1N of cluster history (e.g., first 5 years)
- **Full History:** Used only for retrospective labelling in Phase 2  never fed back into Phase 1 or feature engineering
- **`EARLY_WINDOW_YEARS` constant:** Defined in `constants/analysis.ts`; referenced by all Phase 2/3 feature functions

---

## 3. Technology Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| Framework | Next.js 14 (App Router) | Server Components, built-in API routes |
| Language | TypeScript | Type safety, phase boundary clarity |
| Styling | Tailwind CSS + inline styles | Utility-first; inline styles used for dynamic/conditional values to avoid JIT purge issues |
| Global CSS | `app/globals.css` | `@tailwind` directives, CSS animation keyframes, `html { scroll-behavior: smooth }`, base body styles |
| Data Pipeline | Python (Colab / local) | NLP, clustering, feature engineering, model training |
| Data Storage | Parquet (pandas / pyarrow) | Reproducibility, efficient columnar storage |
| Runtime Data | Pre-computed JSON from `data/outputs/` | Read via `lib/db.ts` helpers; no DB or ORM required |
| State | React Server Components + `'use client'` where needed | Server-first; Client Components only for scroll interaction and animation |
| Visualisation | Recharts (minimal) | Trend lines, cluster summaries, driver importance bars |
| Testing | Jest + React Testing Library | Unit and integration tests |

> **Removed from stack:** MongoDB, Prisma, Redis, BullMQ, Sentry, shadcn/ui.  
> All data is read from pre-computed Parquet-backed JSON files. No external DB or cache layer.

---

## 4. Project Folder Structure

```
capstone/
 app/                                  # Next.js App Router
    page.tsx                          # Root landing page — imports NavBar + 4 page sections
    layout.tsx                        # Root layout — imports globals.css
    globals.css                       # @tailwind directives + animation keyframes + base styles + CSS section-sizing variables
    dashboard/
       page.tsx                      # Analysis dashboard
    api/                              # Internal API routes (pre-computed JSON only)
       data/
          metadata/
              route.ts              # GET /api/data/metadata
       phase1/
          summary/
              route.ts              # GET /api/phase1/summary
       phase2/
          summary/
              route.ts              # GET /api/phase2/summary   WIP
       phase3/
          summary/
              route.ts              # GET /api/phase3/summary   WIP
       health/
          route.ts
       metrics/
           route.ts
       ingest/
           patents/
               route.ts            # POST /api/ingest/patents — 501 stub
    components/
        blocks/                       # Dashboard panel components ('use client')
           ShadcnDashboardBlock.tsx  # Interactive Phase 1 dashboard — tabs, cluster select, year range
           ShadcnDashboardChart.client.tsx   # Multi-series line chart (Recharts) — 380px height
           Top5ClustersChart.client.tsx      # Top 5 clusters stacked bar chart (Recharts) — 380px height
           ChartPair.client.tsx             # Coordinates selectedYear state between ShadcnDashboardChart and Top5ClustersChart
           ClusterHistogram.client.tsx       # Patent count histogram
        ui/                           # Base UI elements
           DatasetIntro.tsx
           SectionNav.tsx            # 'use client' — retained; not rendered in current landing page sections
        layout/
           NavBar.tsx                # 'use client' — sticky top nav, scroll-aware active section
        pages/                        # Full landing page sections (one per nav item)
           IntroSection.tsx          # 'use client' — hero + hypotheses + objective
           Phase1Section.tsx         # Server — technology identification & growth tracking
           Phase2Section.tsx         # Server — drivers of sustained growth
           Phase3Section.tsx         # Server — assessment of emerging technologies
        phases/                       # Phase-specific display components (dashboard use)
            Phase1ClusteringSummary/
               index.tsx              # Server component; GrowthSeriesChart and TopClustersList removed from rendered output
            Phase2DriversSummary/     #  WIP
               Phase2DriversSummary.tsx
               LabelDistributionSummary.tsx
               ModelTypeBadge.tsx
               HypothesisResultsBlock.tsx
               DriverImportanceChart.tsx
               MethodologyCaption.tsx
            Phase3ScoringSummary/     #  WIP
                Phase3ScoringSummary.tsx
                ScoringHeader.tsx
                RankedClusterList.tsx
                ClusterScoreRow.tsx
                ScoringCaption.tsx
 hooks/                                # Custom React hooks
    useProcessingCursor.ts
 lib/                                  # Utilities and helpers
    db.ts
    errors.ts
    logger.ts
    metadata-service.ts
 services/                             # Phase service integrations
    phase1Service.ts
    phase2Service.ts
    phase3Service.ts
 types/                                # TypeScript domain types
    index.ts
 constants/                            # Application constants
    analysis.ts                       # EARLY_WINDOW_YEARS, MIN_CLUSTER_SIZE, etc.
 notebooks/                            # Python analytical pipeline
    phase1/
       phase1_clustering.ipynb       # Colab prototype: NLP + clustering   Complete
    phase2/
       phase2_growth_drivers.ipynb   #  WIP
    phase3/
        phase3_scoring.ipynb          #  WIP
 data/                                 # Data artefacts (gitignored if large)
    raw/                              # Source patent records
    outputs/
        phase1/                       # cluster_assignments.parquet, growth_series.parquet
        phase2/                       # early_stage_features.parquet, growth_labels.parquet, model_outputs.parquet   WIP
        phase3/                       # likelihood_scores.parquet   WIP
 tools/                                # Export scripts
    export_phase1_summary.py          # Reads Phase 1 Parquets  phase1_summary.json
    export_phase2_summary.py          #  WIP
    export_phase3_summary.py          #  WIP
 docs/                                 # Documentation
    stories/                          # User stories (0108)
    implementation-plans/             # Implementation plans (0108)
    technical-description.md         # This document
 __tests__/                            # Test suite
    unit/
    integration/
 .github/
     instructions/                     # Coding guidelines
     prompts/                          # Reusable prompt templates
     docs/transcript/                  # Presentation transcript (transcript_v2.txt)
```

---

## 5. Data Models

TypeScript interfaces defined in `types/index.ts`.

```typescript
/**
 * Standard API response wrapper.
 * All internal Next.js routes return this shape.
 * @interface ApiResponse
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Metadata describing the patent dataset sourced from PatentView/USPTO.
 * Returned by GET /api/data/metadata.
 * @interface DatasetMetadata
 */
interface DatasetMetadata {
  source: string;
  provenance?: string;
  timeCoverage: { start: number; end: number };
  fieldsUsed: string[];
  recordCount?: number;
}

//  Phase 1 (Confirmed  matches actual Parquet output) 

/**
 * A single patent record from the PatentView dataset (source data).
 * @interface PatentRecord
 */
interface PatentRecord {
  patent_id: number;          // Numeric USPTO patent ID
  title: string;
  abstract: string;
  publicationYear: number;
  forwardCitationCount: number;
}

/**
 * Maps a patent to its assigned technology cluster.
 * Matches actual cluster_assignments.parquet schema (Phase 1 output).
 * Shape: 9,361,444 rows  5 columns
 * @interface ClusterAssignment
 */
interface ClusterAssignment {
  patent_id: number;          // USPTO patent ID
  year: number;               // Publication year
  clusterId: number;          // Numeric cluster index (0-based)
  title: string;              // Patent title
  clusterName: string;        // Human-readable cluster label
}

/**
 * Annual patent count for a technology cluster.
 * Matches actual growth_series.parquet schema (Phase 1 output).
 * Shape: ~10,000 rows  3 columns (200 clusters  ~50 years, 19762025)
 *
 * Note: column is `count` (not `patentCount`)  matches actual Parquet schema.
 * @interface TechTimeSeriesPoint
 */
interface TechTimeSeriesPoint {
  clusterId: number;
  year: number;
  count: number;
}

/**
 * Summarised cluster metadata for UI display.
 * Derived from growth_series.parquet  does not contain raw patent records.
 * @interface ClusterSummary
 */
interface ClusterSummary {
  clusterId: number;
  clusterName: string;
  totalPatents: number;
  startYear: number;
  endYear: number;
  growthSeries: TechTimeSeriesPoint[];
}

/**
 * Shape of the GET /api/phase1/summary response.
 * @interface Phase1Summary
 */
interface Phase1Summary {
  totalClusters: number;
  totalPatents: number;
  yearRange: { start: number; end: number };
  clusters: ClusterSummary[];
}

//  Phase 2 ( Placeholder  update once phase2_growth_drivers.ipynb complete) 

/**
 * Early-stage features extracted from the first EARLY_WINDOW_YEARS of cluster history.
 * No future information is permitted in these fields.
 *
 *  Placeholder  verify all column names against actual early_stage_features.parquet.
 * @interface EarlyStageFeatures
 */
interface EarlyStageFeatures {
  clusterId: number;
  clusterName: string;
  earlyGrowthRate: number;
  growthVolatility: number;
  initialTechSize: number;
  earlyCitationIntensity: number;   // Tests H2
  citationWeightedImpact: number;   // Tests H1
  citationDispersion: number;
  /** Must equal EARLY_WINDOW_YEARS constant */
  windowYears: number;
}

/**
 * Growth label assigned to a cluster based on its full historical trajectory.
 * Labels are derived post hoc  must NOT be used in Phase 1 or feature engineering.
 *
 *  Placeholder  verify column names against actual growth_labels.parquet.
 * @interface GrowthLabel
 */
interface GrowthLabel {
  clusterId: number;
  clusterName: string;
  label: 'LONG_TERM' | 'SHORT_LIVED';
}

/**
 * Interpretable driver importance output from the Phase 2 model.
 *
 *  Placeholder  verify column names against actual model_outputs.parquet.
 * @interface DriverImportance
 */
interface DriverImportance {
  feature: string;
  importance: number;
  direction: 'positive' | 'negative';
}

/**
 * Shape of the GET /api/phase2/summary response.
 * @interface Phase2Summary
 */
interface Phase2Summary {
  windowYears: number;
  totalClusters: number;
  longTermCount: number;
  shortLivedCount: number;
  topDrivers: DriverImportance[];
  modelType: string;
  testAccuracy: number;
  h1Supported: boolean;
  h2Supported: boolean;
}

//  Phase 3 ( Placeholder  update once phase3_scoring.ipynb complete) 

/**
 * Relative growth likelihood score for an emerging technology cluster.
 * Scores are relative likelihood indicators  not absolute predictions.
 *
 *  Placeholder  verify column names against actual likelihood_scores.parquet.
 * @interface TechScore
 */
interface TechScore {
  clusterId: number;
  clusterName: string;
  likelihoodScore: number;
  dataYears: number;
  /** 1 = highest likelihood in cohort */
  rank: number;
}

/**
 * Shape of the GET /api/phase3/summary response.
 * @interface Phase3Summary
 */
interface Phase3Summary {
  windowYears: number;
  totalClusters: number;
  topClusters: TechScore[];
}
```

---

## 6. API Endpoint Specification

All routes return **pre-computed summarised outputs only**. No raw computation occurs at the API layer.

| Method | Endpoint | Description | Status |
|--------|----------|-------------|--------|
| `GET` | `/api/data/metadata` | Dataset introduction  source, coverage, fields used |  Active |
| `GET` | `/api/phase1/summary` | Phase 1 cluster summaries and growth series |  Active |
| `GET` | `/api/phase2/summary` | Phase 2 early-stage features and driver outputs |  WIP |
| `GET` | `/api/phase3/summary` | Phase 3 relative growth likelihood scores |  WIP |
| `GET` | `/api/health` | Service health check |  Active |
| `GET` | `/api/metrics` | Summary pipeline metrics |  Active |

**Standard response shape:**

```typescript
// Success
{ "success": true, "data": { ... } }

// Error
{ "success": false, "error": { "code": "PHASE1_NOT_READY", "message": "..." } }
```

---

## 7. Component Hierarchy

```
App (layout.tsx)                         # imports globals.css
└── page.tsx                             # single-page catalog layout
    ├── NavBar                           # 'use client' — fixed top nav
    └── <main>
        ├── IntroSection  #introduction  # 'use client' — hero + hypotheses + objective
        ├── Phase1Section  #phase1      # Server — technology identification
        ├── Phase2Section  #phase2      # Server — drivers of sustained growth
        ├── Phase3Section  #phase3      # Server — emerging technology assessment
        └── <footer>                    # static baseline credits

Note: SectionNav component ('use client') is retained in `app/components/ui/SectionNav.tsx`
but is not rendered in any landing page section in the current implementation.
```

### Landing Page Sections

| Section | Anchor | Background colour | Status badge colour |
|---------|--------|-------------------|---------------------|
| `IntroSection` | `#introduction` | `#000000` | — |
| `Phase1Section` | `#phase1` | `#000000` | `#30d158` (Complete) |
| `Phase2Section` | `#phase2` | `#000000` | `#ffd60a` (In Progress) |
| `Phase3Section` | `#phase3` | `#000000` | `#6e6e73` (Not Started) |

### Server vs Client Components

| Component | Type | Reason |
|-----------|------|--------|
| `NavBar` | **Client** (`'use client'`) | `useState` + `useEffect` for scroll-tracking active section |
| `SectionNav` | **Client** (`'use client'`) | `onClick` calling `document.getElementById` |
| `IntroSection` | **Client** (`'use client'`) | CTA `onClick` + `useEffect` entrance animation on mount |
| `Phase1Section` | Server | Static display only — no browser APIs |
| `Phase2Section` | Server | Static display only — no browser APIs |
| `Phase3Section` | Server | Static display only — no browser APIs |
| `ProgressBar` | **Client** | Interactive state (`useState`) |
| `ShadcnDashboardBlock` | **Client** (`'use client'`) | `useState`, `useEffect`, `localStorage`, Recharts — interactive Phase 1 dashboard |
| `ShadcnDashboardChart` | **Client** (`'use client'`) | Recharts requires browser APIs |
| `Top5ClustersChart` | **Client** (`'use client'`) | Recharts requires browser APIs |
| `ChartPair` | **Client** (`'use client'`) | `useState` for `selectedYear` — coordinates year-pin between both charts |
| `ClusterHistogram` | **Client** (`'use client'`) | Recharts requires browser APIs |
| `GrowthSeriesChart` | **Client** | Recharts — file retained but not rendered in current Phase 1 summary |
| `DriverImportanceChart` | **Client** | Recharts requires browser APIs |

> **Rule:** Event handlers (`onClick`, `onChange`, etc.) may **never** be passed as props
> to a Server Component. Any component needing browser interaction must declare `'use client'`
> at the top of the file. Violating this causes a Next.js runtime error:
> `Event handlers cannot be passed to Client Component props`.

---

## 8. Design System

The prototype follows the **Apple AirPods Max-inspired** analytical aesthetic defined in Architecture & Design Guidelines.

### Color Tokens

```css
--bg-primary:        #000000;   /* Hero / dark sections */
--bg-secondary:      #1D1D1F;   /* Card backgrounds */
--bg-card:           #2C2C2E;   /* Elevated card surface */
--text-primary:      #F5F5F7;   /* Primary text on dark */
--text-secondary:    #A1A1A6;   /* Supporting text */
--text-muted:        #6E6E73;   /* Captions, metadata */
--primary-blue:      #2997FF;   /* Interactive / CTAs */
--success:           #30D158;   /* Long-term growth */
--warning:           #FFD60A;   /* Caution / short-lived */
--error:             #FF453A;   /* Decline / alerts */
--secondary-divider: #3A3A3C;   /* Card borders */
```

### Typography

```css
--font-heading: 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
--font-body:    'SF Pro Text',    -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
--font-mono:    'SF Mono', 'JetBrains Mono', 'Fira Code', monospace;
```

### Layout Principles

- **Single-page catalog layout** — four anchor sections (`#introduction`, `#phase1`, `#phase2`, `#phase3`) stacked vertically, inspired by the Apple AirPods Max product page
- Maximum content width: `1200px` / `maxWidth: '1200px'` inline
- Generous whitespace — negative space is a primary design element
- **Sticky `NavBar`:** transparent at top of page; frosted-glass blur (`backdrop-filter: saturate(180%) blur(20px)`) when scrolled >20px; active section underlined in `#2997ff`
- **`SectionNav`:** up/down pill button component retained in `app/components/ui/SectionNav.tsx` but **not rendered** in the current landing page sections
- **Hero section:** full-viewport (`min-height: 100vh`), atmospheric radial glow, `clamp(3rem, 9vw, 6.5rem)` display headline, research question subhead, two pill CTAs
- **Per-section viewport sizing:** every phase sub-section (feature cards, methodology steps, chart results, etc.) uses `minHeight: calc(100vh - 52px)` and `padding: 48px 24px` so each sub-section fills exactly one viewport minus the nav. Standardised via CSS variables in `globals.css`:
  ```css
  :root {
    --nav-height: 52px;
    --phase-vertical-padding: 48px;
    --phase-horizontal-padding: 24px;
  }
  section[id^="phase"] {
    min-height: calc(100vh - var(--nav-height));
    padding: var(--phase-vertical-padding) var(--phase-horizontal-padding);
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  ```
- **Chart panel sizing:** `ChartPair.client.tsx` renders two side-by-side panels using `flex: '1 1 0', minHeight: 380`. Inner charts (`ShadcnDashboardChart`, `Top5ClustersChart`) have fixed height `380px` to match. Chart panels use `alignItems: 'stretch'` so both columns are equal height.
- Loading indicators reflect real processing only
- No decorative animations or misleading status signals
- `app/globals.css` defines: `@tailwind` directives, `html { scroll-behavior: smooth }`, body base styles, `fadeInUp` keyframe animation and delay variants, CSS variables for section sizing

### Score Colour Thresholds (Phase 3)

| Score Range | Token | Meaning |
|-------------|-------|---------|
| 0.70  1.00 | `--success` | High early-signal alignment |
| 0.40  0.69 | `--warning` | Moderate early-signal alignment |
| 0.00  0.39 | `--error` | Low early-signal alignment |

---

## 9. Constants

Defined in `constants/analysis.ts`:

| Constant | Default | Description |
|----------|---------|-------------|
| `EARLY_WINDOW_YEARS` | `5` | Number of early years used for Phase 2/3 feature extraction |
| `MIN_CLUSTER_SIZE` | `10` | Minimum patents for a cluster to be included in analysis |
| `MIN_CLUSTER_LIFESPAN_YEARS` | `8` | Minimum years of history required for labelling |
| `DATASET_START_YEAR` | `1976` | Earliest year in the PatentView dataset |

> **Note:** Changing `EARLY_WINDOW_YEARS` affects Phase 2 model training and Phase 3 scoring comparability. Document any changes.

---

## 10. Phase 1 Parquet Output Schemas (Confirmed)

Schemas verified from actual Parquet files produced by `notebooks/phase1/phase1_clustering.ipynb`.

### `cluster_assignments.parquet`

| Column | dtype | Description |
|--------|-------|-------------|
| `patent_id` | `int64` | USPTO patent identifier |
| `year` | `int64` | Publication year |
| `clusterId` | `int64` | Numeric cluster index (0-based) |
| `title` | `object` | Patent title |
| `clusterName` | `object` | Human-readable cluster label |

Shape: ~9,361,444 rows  5 columns

### `growth_series.parquet`

| Column | dtype | Description |
|--------|-------|-------------|
| `clusterId` | `int64` | Cluster identifier |
| `year` | `int64` | Publication year |
| `count` | `int64` | Annual patent count |

Shape: ~10,000 rows  3 columns (200 clusters  ~50 years, 19762025)

---

## 11. Phase 2 & Phase 3 Parquet Output Schemas ( Placeholder)

> These schemas are based on design intent from the user stories and transcript.  
> **Update this section  and `types/index.ts`, `data/outputs/phase2/README.md`, `data/outputs/phase3/README.md`  once the respective notebooks are complete and actual Parquet files have been inspected.**

### Phase 2 Expected Outputs

| File | Columns (placeholder) |
|------|-----------------------|
| `early_stage_features.parquet` | `clusterId`, `clusterName`, `earlyGrowthRate`, `growthVolatility`, `initialTechSize`, `earlyCitationIntensity`, `citationWeightedImpact`, `citationDispersion`, `windowYears` |
| `growth_labels.parquet` | `clusterId`, `clusterName`, `label` (`LONG_TERM` / `SHORT_LIVED`) |
| `model_outputs.parquet` | `feature`, `importance`, `direction` |

### Phase 3 Expected Outputs

| File | Columns (placeholder) |
|------|-----------------------|
| `likelihood_scores.parquet` | `clusterId`, `clusterName`, `likelihoodScore`, `dataYears`, `rank` |

---

## 12. Documentation Checklist

- [x] Dataset source (PatentView/USPTO), time coverage, and fields documented
- [x] Each phase has clear inputs, outputs, and assumptions stated
- [x] All data models have JSDoc comments
- [x] `EARLY_WINDOW_YEARS` constant defined and referenced in types
- [x] No future-data fields appear in `EarlyStageFeatures` or `TechScore`
- [x] API endpoints return summarised outputs only (no raw computation)
- [x] Component hierarchy reflects phase-based reading flow (NavBar + 4 sections)
- [x] Technology choices have clear rationale (MongoDB/Redis/Prisma removed; static JSON)
- [x] File naming follows conventions (PascalCase components, camelCase hooks)
- [x] Types are explicit — no `any` usage
- [x] Phase 1 Parquet schemas confirmed and documented
- [x] `globals.css` created and imported in `app/layout.tsx`; Tailwind directives present
- [x] Client Components properly declared with `'use client'` (NavBar, SectionNav, IntroSection)
- [x] No event handlers passed to Server Component props
- [x] Apple AirPods Max color palette applied consistently (`#000000`, `#f5f5f7`, `#2997ff`, `#1d1d1f`, `#2c2c2e`, `#3a3a3c`)
- [ ] Phase 2 schemas: update `types/index.ts`, `data/outputs/phase2/README.md`, and this file once `phase2_growth_drivers.ipynb` is complete
- [ ] Phase 3 schemas: update `types/index.ts`, `data/outputs/phase3/README.md`, and this file once `phase3_scoring.ipynb` is complete
- [ ] H1 and H2 hypothesis outcomes documented once Phase 2 model results are available
- [x] Prominent hero figure added to `IntroSection` hero viewport
- [x] Responsive typography and layout verified at 375px, 768px, 1200px
- [x] Per-section viewport sizing standardised: `minHeight: calc(100vh - 52px)`, `padding: 48px 24px` across all phase sub-sections
- [x] CSS variables `--nav-height`, `--phase-vertical-padding`, `--phase-horizontal-padding` defined in `globals.css`
- [x] `ChartPair.client.tsx` coordinates `selectedYear` between growth line chart and Top-5 bar chart
- [x] Chart canvases sized at 380px height (`ShadcnDashboardChart`, `Top5ClustersChart`); panels use `flex: '1 1 0'` and `alignItems: 'stretch'`
