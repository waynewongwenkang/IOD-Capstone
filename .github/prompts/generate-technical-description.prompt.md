## Objective

Generate a comprehensive technical description for the capstone analytical system based on the provided User Stories and transcript. The output must align with the project's Architecture & Design Guidelines, using the Apple AirPods Max-inspired design system and the phase-based analytical pipeline structure.

---

## Context & Constraints

| Attribute | Specification |
|-----------|---------------|
| **Application Type** | Next.js App Router (Server-First Architecture) |
| **Target Users** | Researcher / analyst reviewing technology growth patterns |
| **Design System** | Apple AirPods Max-inspired analytical aesthetic |
| **Data Storage** | Parquet files for all processed datasets and intermediate outputs |
| **Key Constraint** | Interpretability over performance; no outcome leakage across phases |

---

## Source Materials

Provide the following inputs:

1. **User Stories** — Reference files from `docs/stories/` directory
2. **Transcript** — `transcript_v2.txt` from `.github/docs/transcript/`
3. **Phase 1 Notebook** — `notebooks/phase1/` (Colab prototype `.ipynb`)
4. **Phase 1 Outputs** — `data/outputs/phase1/` (Parquet files and derived artefacts)
5. **Phase 2 Notebook** — `notebooks/phase2/` (drop when available — schema is WIP)
6. **Phase 2 Outputs** — `data/outputs/phase2/` (drop when available — schema is WIP)
7. **Phase 3 Notebook** — `notebooks/phase3/` (drop when available — schema is WIP)
8. **Phase 3 Outputs** — `data/outputs/phase3/` (drop when available — schema is WIP)

> **Schema status**: Phase 1 schemas are confirmed from actual Parquet output.
> Phase 2 and Phase 3 schemas are **placeholders** based on the transcript and design intent.
> When Phase 2/3 notebooks are complete, drop the Parquet files and update the type definitions
> in `types/index.ts`, `data/outputs/phase2/README.md`, and `data/outputs/phase3/README.md`
> to match the actual column names and types.

---

## Technical Description Output Format

Structure the technical description in `docs/technical-description.md` with these sections:

### 1. Application Overview

```markdown
## Application Overview

**Purpose:** Analytical prototype for studying how technologies emerge and evolve over time,
distinguishing sustained long-term growth from short-lived trends using early-stage patent signals.

**Research Question:** Can early-stage signals from technology data be used to estimate which
technologies are more likely to experience sustained long-term growth?

**Architecture Pattern:** Next.js App Router with Server Components (prototype interface only;
heavy computation runs on Parquet-backed Python pipeline)

**Key Capabilities:**
- Dataset introduction (PatentView/USPTO source, time coverage, fields)
- Phase 1: Technology identification and growth tracking (NLP clustering)
- Phase 2: Drivers of sustained growth (early-stage features + interpretable model)
- Phase 3: Assessment of emerging technologies (relative likelihood scoring)
```

### 2. Technology Stack

| Layer | Technology | Rationale |
|-------|------------|-----------|
| Framework | Next.js (App Router) | Server components, built-in API routes |
| Language | TypeScript | Type safety, phase boundary clarity |
| Styling | Tailwind CSS | Utility-first, Apple design token support |
| Data Pipeline | Python (Colab / local) | NLP, clustering, feature engineering |
| Data Storage | Parquet (via pandas/pyarrow) | Reproducibility, efficient columnar storage |
| State | React Server Components + minimal Context | Server-first, minimal client interactivity |
| Visualisation | Recharts / D3 (minimal) | Trend lines, cluster summaries |

### 3. Project Folder Structure

```
capstone/
├── app/                              # Next.js App Router
│   ├── page.tsx                      # Landing page (single-page, Apple-inspired)
│   ├── layout.tsx                    # Root layout
│   ├── globals.css                   # Global styles + Apple CSS tokens
│   ├── dashboard/
│   │   └── page.tsx                  # Analysis dashboard
│   ├── api/                          # Internal API routes
│   │   ├── data/
│   │   │   └── metadata/
│   │   │       └── route.ts          # Dataset intro metadata
│   │   ├── phase1/
│   │   │   └── summary/
│   │   │       └── route.ts          # Phase 1 cluster summaries
│   │   ├── phase2/
│   │   │   └── summary/
│   │   │       └── route.ts          # Phase 2 driver summaries
│   │   ├── phase3/
│   │   │   └── summary/
│   │   │       └── route.ts          # Phase 3 likelihood scores
│   │   ├── health/
│   │   │   └── route.ts
│   │   └── metrics/
│   │       └── route.ts
│   └── components/
│       ├── ui/                       # Base UI elements
│       │   ├── Button.tsx
│       │   ├── Card.tsx
│       │   └── ProgressBar.tsx
│       ├── layout/                   # Layout components
│       │   ├── Header.tsx
│       │   └── Footer.tsx
│       └── phases/                   # Phase-specific display components
│           ├── DatasetIntro/
│           │   └── DatasetIntro.tsx
│           ├── Phase1ClusteringSummary/
│           │   └── Phase1ClusteringSummary.tsx
│           ├── Phase2DriversSummary/
│           │   └── Phase2DriversSummary.tsx
│           └── Phase3ScoringSummary/
│               └── Phase3ScoringSummary.tsx
├── hooks/                            # Custom React hooks
│   └── useProcessingCursor.ts
├── lib/                              # Utilities and helpers
│   ├── db.ts
│   ├── errors.ts
│   ├── logger.ts
│   └── metadata-service.ts
├── services/                         # Phase service integrations
│   ├── phase1Service.ts
│   ├── phase2Service.ts
│   └── phase3Service.ts
├── types/                            # TypeScript domain types
│   └── index.ts
├── constants/                        # Application constants
│   └── analysis.ts                   # EARLY_WINDOW_YEARS, MIN_CLUSTER_SIZE
├── notebooks/                        # Python analytical pipeline
│   ├── phase1/
│   │   └── phase1_clustering.ipynb   # Colab prototype: NLP + clustering
│   ├── phase2/
│   │   └── phase2_growth_drivers.ipynb
│   └── phase3/
│       └── phase3_scoring.ipynb
├── data/                             # Data artefacts (gitignored if large)
│   ├── raw/                          # Source patent records
│   └── outputs/
│       ├── phase1/                   # Cluster assignments, growth series (.parquet)
│       ├── phase2/                   # Features, labels, model outputs (.parquet)
│       └── phase3/                   # Likelihood scores (.parquet)
├── docs/                             # Documentation
│   ├── stories/                      # User stories
│   ├── implementation-plans/         # Implementation plans
│   └── technical-description.md     # This document
└── .github/
    ├── instructions/                 # AI coding guidelines
    ├── prompts/                      # Reusable prompts
    └── docs/transcript/              # Presentation transcript
```

### 4. Data Models

Define TypeScript interfaces following capstone domain naming:

```typescript
/**
 * Represents a single patent record from the PatentView dataset (source data).
 * @interface PatentRecord
 */
interface PatentRecord {
  patent_id: number;          // Numeric USPTO patent ID (as stored in PatentView)
  title: string;
  abstract: string;
  publicationYear: number;
  forwardCitationCount: number;
}

/**
 * Maps a patent to its assigned technology cluster.
 * Matches actual cluster_assignments.parquet schema (Phase 1 output).
 * Shape: (9,361,444 × 5)
 * @interface ClusterAssignment
 */
interface ClusterAssignment {
  patent_id: number;          // USPTO patent ID
  year: number;               // Publication year
  clusterId: number;          // Assigned cluster index
  title: string;              // Patent title
  clusterName: string;        // Human-readable cluster label
}

/**
 * Annual patent count for a technology cluster.
 * Matches actual growth_series.parquet schema (Phase 1 output).
 * Shape: (5,969 × 3)
 * @interface TechTimeSeriesPoint
 */
interface TechTimeSeriesPoint {
  clusterId: number;
  year: number;
  count: number;              // Annual patent count (column name is `count`, not `patentCount`)
}

/**
 * Early-stage features extracted using only the first windowYears of data (Phase 2).
 * No future information is permitted in these fields.
 *
 * ⚠️  PLACEHOLDER — column names and types are based on design intent.
 * Update to match actual early_stage_features.parquet schema once Phase 2 notebook is complete.
 *
 * @interface EarlyStageFeatures
 */
interface EarlyStageFeatures {
  clusterId: number;            // ⚠️ assumed numeric (consistent with Phase 1)
  clusterName: string;
  earlyGrowthRate: number;
  growthVolatility: number;
  initialTechSize: number;
  earlyCitationIntensity: number;
  citationWeightedImpact: number;
  citationDispersion: number;
  /** Must equal EARLY_WINDOW_YEARS constant — verify against actual Parquet output */
  windowYears: number;
}

/**
 * Growth label assigned to a cluster based on its full historical trajectory.
 *
 * ⚠️  PLACEHOLDER — verify column names against actual growth_labels.parquet once Phase 2 is complete.
 *
 * @interface GrowthLabel
 */
interface GrowthLabel {
  clusterId: number;            // ⚠️ assumed numeric
  clusterName: string;
  label: 'LONG_TERM' | 'SHORT_LIVED';
}

/**
 * Relative growth likelihood score for an emerging technology cluster (Phase 3).
 *
 * ⚠️  PLACEHOLDER — verify column names against actual likelihood_scores.parquet once Phase 3 is complete.
 *
 * @interface TechScore
 */
interface TechScore {
  clusterId: number;            // ⚠️ assumed numeric
  clusterName: string;
  likelihoodScore: number;
  rank: number;
  windowYears: number;
}

/**
 * Standard API response wrapper.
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
```

### 5. API Endpoint Specification

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/data/metadata` | Dataset introduction (source, coverage, fields) |
| `GET` | `/api/phase1/summary` | Phase 1 cluster summaries and growth series |
| `GET` | `/api/phase2/summary` | Phase 2 early-stage features and driver outputs |
| `GET` | `/api/phase3/summary` | Phase 3 relative growth likelihood scores |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/metrics` | Summary pipeline metrics |

All routes return only pre-computed summarised outputs. No raw computation occurs at the API layer.

### 6. Component Hierarchy

```
App (layout.tsx)
├── Header
│   └── Navigation
└── Main Content (page.tsx — single-page layout)
    ├── DatasetIntro
    │   ├── SourceMetadata
    │   └── TimeCoverageDisplay
    ├── Phase1ClusteringSummary
    │   ├── ClusterCountSummary
    │   └── GrowthSeriesChart
    ├── Phase2DriversSummary
    │   ├── FeatureDefinitions
    │   └── DriverImportanceDisplay
    └── Phase3ScoringSummary
        ├── ScoreRankingTable
        └── LikelihoodScoreCard (× n)
```

---

## Design Guidelines

Follow the Apple AirPods Max-inspired analytical aesthetic defined in Architecture & Design Guidelines:

**Colors (Apple token reference):**
- Hero background: `#000000` (`--bg-primary`)
- Card surface: `#2C2C2E` (`--bg-card`)
- Primary text: `#F5F5F7` (`--text-primary`)
- Interactive accent: `#2997FF` (`--primary-blue`)
- Positive growth: `#30D158` (`--success`)
- Short-lived / caution: `#FFD60A` (`--warning`)

**Typography (Apple-aligned):**
- Headings: `SF Pro Display`, `-apple-system`, `BlinkMacSystemFont`
- Body: `SF Pro Text`, `-apple-system`, `BlinkMacSystemFont`
- Mono: `SF Mono`, `JetBrains Mono`

**Principles:**
- Single-page layout — no multi-page navigation
- Generous whitespace; negative space is structural
- Minimal interactivity — phase summaries are read-only
- Loading indicators reflect real processing only
- No decorative animations or misleading status signals

---

## Documentation Checklist

Before finalizing, ensure:

- [ ] Dataset source (PatentView/USPTO), time coverage, and fields are documented
- [ ] Each phase has clear inputs, outputs, and assumptions stated
- [ ] All data models have JSDoc comments
- [ ] Early-stage window (`windowYears`) is defined and referenced in types
- [ ] No future-data fields appear in `EarlyStageFeatures` or `TechScore`
- [ ] API endpoints return summarised outputs only (no raw computation)
- [ ] Component hierarchy reflects phase-based reading flow
- [ ] Technology choices have clear rationale
- [ ] File naming follows conventions (PascalCase for components)
- [ ] Types are explicit — no `any` usage
- [ ] Phase 1 notebook path and Parquet output paths are referenced
- [ ] Phase 2 types marked as placeholder until actual `early_stage_features.parquet` schema is confirmed
- [ ] Phase 3 types marked as placeholder until actual `likelihood_scores.parquet` schema is confirmed
- [ ] When Phase 2/3 notebooks are complete: update `types/index.ts`, output READMEs, and this document to match actual column names and types

