---
applyTo: '**'
---

# Architecture & Design Guidelines

## Purpose
Define system design principles and architectural guidelines for a capstone project that studies how technologies emerge and evolve over time.

The system is designed to support **analysis, interpretation, and explanation**, rather than prediction, optimisation, or production deployment.

---

## Design Inspiration: Interpretable Analytical Systems

The system design is inspired by **research-oriented analytical workflows** rather than consumer or product-focused applications.

Design priorities are derived directly from the project methodology:
- Sequential, phase-based reasoning
- Conservative and explainable outputs
- Interpretability over predictive performance
- Minimal interfaces focused on insight delivery

Visual styling (colors and typography) is adopted from the selected design inspiration website to provide a **neutral, professional baseline**, not to express a unique brand identity.

---

## Visual Design & Typography

### Design Reference
The system adopts its **color palette and typography directly from the Apple AirPods Max product page** (https://www.apple.com/airpods-max/).

This approach is used to:
- Ensure visual consistency and readability
- Reduce cognitive load
- Avoid unnecessary custom branding
- Keep attention focused on analytical content

No additional brand identity is introduced beyond what is required for clarity.

### Landing Page Layout
- The landing page is a **single, one-page layout** inspired by the Apple AirPods Max page.
- The page must not extend beyond core content per viewport and must avoid multi-page navigation.
- Large, atmospheric background imagery of prominent technology leaders is allowed **only as subtle, low-contrast backdrops** behind primary content.
- Imagery must remain secondary to analytical content and must not introduce any brand identity beyond the design reference.

#### Introduction Section — Five Sequential Full-Viewport Regions
The landing page introduction (`IntroSection`) is structured as five sequential full-viewport sections:
1. **Hero** — eyebrow, display headline, research question subhead, CTA pills, dataset badge, scroll indicator.
2. **Problem Statement** (`bg: #000000`) — single dark card with 3-bullet contextual framing of the challenge.
3. **Objective** (`bg: #1d1d1f`) — "Interpretable. Not predictive." card with relative likelihood framing and a **Model Principles** subsection (four pill-styled items).
4. **Dataset** (`bg: #000000`) — `PatentView (USPTO)` card with five-column summary (icons, labels, row counts) for Patent Metadata, Patent Abstracts, US Citations, CPC Classifications, CPC Titles. Also available as a standalone route at `/dataset`.
5. **Timeline** (`bg: #0b0b0d`) — phase cards from `PHASES` constant; slightly darker than `#000000` to signal the end of the intro flow.

> **Note:** The **Hypotheses** section (H1 and H2 cards, `bg: #000000`) was moved out of the landing page `IntroSection` and is now rendered as the first sub-section of the **Phase 2** page, immediately after the Phase 2 hero panel.

All section content wrappers use `maxWidth: 1200px` for consistent page-width alignment across the landing page and all other routes (e.g. `/cv`).

### Color Palette

Adopted from the Apple AirPods Max product page. Colors are used sparingly to indicate structure, emphasis, or system state. Visual contrast prioritises legibility over decoration. Semantic meaning (growth, decline, neutral state, processing activity) takes precedence over aesthetic variation.

**Primary Colors (Apple AirPods Max Reference)**
```css
--primary-bg: #000000;             /* Pure black - Apple page hero background */
--primary-surface: #1D1D1F;        /* Near-black surface - Apple dark card */
--primary-accent: #F5F5F7;         /* Apple off-white - primary text on dark */
--primary-blue: #2997FF;           /* Apple blue - interactive elements, CTAs */
```

**Secondary Colors**
```css
--secondary-mid: #6E6E73;          /* Apple mid-gray - secondary text */
--secondary-light: #A1A1A6;        /* Apple light-gray - captions, metadata */
--secondary-divider: #3A3A3C;      /* Subtle dark divider */
--secondary-highlight: #E8E8ED;    /* Light highlight on white sections */
```

**Background & Surface**
```css
--bg-primary: #000000;             /* Hero / primary dark sections */
--bg-secondary: #1D1D1F;           /* Card and section backgrounds */
--bg-timeline: #0B0B0D;            /* Timeline section — slightly darker than hero to signal flow end */
--bg-light: #F5F5F7;               /* Light sections (white Apple pages) */
--bg-card: #2C2C2E;                /* Elevated card surface */
--bg-overlay: rgba(0, 0, 0, 0.72); /* Modal overlays */
--bg-translucent: rgba(17,17,19,0.6); /* Semitranslucent page overlay (e.g. /cv background) */
```

**Text Colors**
```css
--text-primary: #F5F5F7;           /* Primary text on dark backgrounds */
--text-secondary: #A1A1A6;         /* Secondary / supporting text */
--text-on-light: #1D1D1F;          /* Text on light section backgrounds */
--text-accent: #2997FF;            /* Apple blue - links and emphasis */
--text-muted: #6E6E73;             /* Muted hints and captions */
```

**Semantic Colors**
```css
--success: #30D158;                /* Apple green - positive growth / sustained */
--success-light: rgba(48, 209, 88, 0.12);
--warning: #FFD60A;                /* Apple yellow - caution / short-lived */
--warning-light: rgba(255, 214, 10, 0.12);
--error: #FF453A;                  /* Apple red - alerts / decline */
--error-light: rgba(255, 69, 58, 0.12);
--info: #2997FF;                   /* Apple blue - informational / processing */
```

### Typography

Typography is selected for clarity in analytical contexts. Font hierarchy supports clear distinction between titles, section headers, body text, and quantitative labels. Decorative or expressive fonts are intentionally avoided.

**Font Stack (Apple-aligned)**
```css
--font-heading: 'SF Pro Display', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
--font-body: 'SF Pro Text', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif;
--font-mono: 'SF Mono', 'JetBrains Mono', 'Fira Code', monospace;
```

**Type Scale (Apple-aligned)**
```css
--text-xs: 0.6875rem;  /* 11px - metadata, captions */
--text-sm: 0.8125rem;  /* 13px - small labels */
--text-base: 1rem;     /* 16px - body copy */
--text-lg: 1.125rem;   /* 18px - lead text */
--text-xl: 1.25rem;    /* 20px - subheadings */
--text-2xl: 1.5rem;    /* 24px - section titles */
--text-3xl: 2rem;      /* 32px - page titles */
--text-4xl: 2.5rem;    /* 40px - hero text */
--text-5xl: 3.5rem;    /* 56px - display / landing hero */
```

**Font Weights**
```css
--font-light: 300;
--font-regular: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;
```

### Spacing System

```css
--space-1: 0.25rem;   /* 4px */
--space-2: 0.5rem;    /* 8px */
--space-3: 0.75rem;   /* 12px */
--space-4: 1rem;      /* 16px */
--space-5: 1.5rem;    /* 24px */
--space-6: 2rem;      /* 32px */
--space-8: 3rem;      /* 48px */
--space-10: 4rem;     /* 64px */
--space-12: 6rem;     /* 96px */
```

### UI Component Styling

**Cards**
```css
.card-analytical {
  background: var(--bg-card);
  border-radius: 18px;               /* Apple-style rounded corners */
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.3);
  border: 1px solid var(--secondary-divider);
  transition: all 0.3s ease;
}

.card-analytical:hover {
  box-shadow: 0 8px 40px rgba(0, 0, 0, 0.5);
  transform: translateY(-2px);
}
```

**Buttons**
```css
/* Primary - Apple blue pill */
.btn-primary {
  background: var(--primary-blue);
  color: #FFFFFF;
  font-weight: 400;
  padding: 12px 28px;
  border-radius: 980px;              /* Apple pill shape */
  transition: all 0.24s ease;
  font-size: var(--text-base);
}

/* Secondary - outlined pill */
.btn-secondary {
  background: transparent;
  border: 1px solid var(--primary-blue);
  color: var(--primary-blue);
  padding: 12px 28px;
  border-radius: 980px;
}

/* Ghost - Minimal */
.btn-ghost {
  background: transparent;
  color: var(--text-accent);
  padding: 12px 24px;
}
```

**Form Inputs**
```css
.input-base {
  background: var(--bg-secondary);
  border: 1px solid var(--secondary-divider);
  border-radius: 10px;
  padding: 14px 16px;
  font-size: var(--text-base);
  color: var(--text-primary);
  transition: all 0.2s ease;
}

.input-base:focus {
  border-color: var(--primary-blue);
  box-shadow: 0 0 0 4px rgba(41, 151, 255, 0.15);
  outline: none;
}
```

### Layout Principles

**Grid System**
- Use 12-column grid for flexibility
- Maximum content width: 1200px (Apple content width reference)
- Generous whitespace — negative space is a primary design element
- Consistent gutters: 24px (desktop), 16px (mobile)

**Per-Section Viewport Sizing**

Every phase sub-section (hero, methodology, feature cards, chart results, etc.) must occupy one full viewport. Use the following standard:

```css
:root {
  --nav-height: 52px;
  --phase-vertical-padding: 48px;
  --phase-horizontal-padding: 24px;
}

/* Applied globally in globals.css for all phase sections */
section[id^="phase"] {
  min-height: calc(100vh - var(--nav-height));
  padding: var(--phase-vertical-padding) var(--phase-horizontal-padding);
  display: flex;
  flex-direction: column;
  justify-content: center;
}
```

Inner content sub-sections (e.g. feature card blocks, chart panels) within a phase `<section>` are `<div>` elements and must also follow this standard:
```tsx
// Correct — one sub-section = one viewport
<div style={{ background: '#1d1d1f', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
```

Hero panels (first sub-section of a phase) use `minHeight: '100vh'` since they sit at the top of the page without the nav offset.

**Section Spacing**
```css
.section {
  padding: var(--space-12) 0; /* 96px vertical */
}

.section-tight {
  padding: var(--space-8) 0;  /* 48px vertical */
}
```

**Visual Hierarchy**
- Clear distinction between primary and secondary content
- Apple blue accent used sparingly for interactive elements and emphasis
- Ample negative space around key analytical elements
- Progressive disclosure for multi-phase content

### Animation & Transitions

```css
/* Subtle, purposeful animations — Apple-style restraint */
--transition-fast: 150ms ease;
--transition-base: 300ms ease;
--transition-slow: 500ms ease;

/* Entrance animations */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Use sparingly — analytical interfaces favor stillness */
.animate-fade-in {
  animation: fadeInUp 0.6s ease forwards;
}
```

### Design Principles for Analytical Interfaces

1. **Clarity**
   - Clean, uncluttered layouts
   - Clear information hierarchy
   - Easy-to-read data visualisations (trend lines, cluster summaries)
   - Accessible contrast ratios (WCAG AA minimum)

2. **Interpretability**
   - Visualisations are simple and insight-focused
   - No decorative or non-informative chart elements
   - Labels and captions explain what is shown and what is not claimed
   - Interaction is intentionally minimal

3. **Honesty**
   - Loading and progress indicators reflect real processing only
   - Cursor state may change to indicate active computation
   - No fake animations or misleading status signals

4. **Focus**
   - Attention directed to analytical content, not branding
   - Background imagery (if any) is subtle and low-contrast
   - Typography hierarchy supports phase-based reading flow

---

## Research Framing & System Intent

The central objective of the project is to distinguish:
- Technologies that exhibit sustained long-term growth
- Technologies that show short-lived or transient trends

The system addresses the research question:

**Can early-stage signals from technology data be used to estimate which technologies are more likely to experience long-term growth?**

The objective is **not** to predict absolute success, but to produce **relative likelihood scores** based on early observable patterns.

The system does not provide forecasts, guarantees, or prescriptive recommendations.

### Central Hypotheses

**H1 — Citation Influence Hypothesis**
Technology clusters that accumulate higher forward citations per patent are more likely to exhibit sustained long-term growth.

**H2 — Early Signal Hypothesis**
Early-stage citation intensity, measured within a fixed post-publication window, is positively associated with the likelihood of sustained growth in a technology cluster.

Citations are treated as a proxy for technological influence rather than economic success.

---

## Dataset & Data Introduction

### Data Source
The dataset is sourced from the **PatentView platform**, which provides structured access to patent data maintained by the United States Patent and Trademark Office.

At the start of the workflow, the system introduces the dataset to provide context, including:
- Data source provenance
- Time coverage
- Fields used in the analysis

### Patent Record Structure
Each patent record includes:
- Title
- Abstract
- Publication year
- Forward citation data

Patents are used as proxies for technological ideas because they are formal, time-stamped records of innovation activity across industries.

### Intermediate Data Storage
All processed datasets and intermediate outputs are stored in **Parquet format** to ensure reproducibility, efficient storage, and compatibility with analytical tools.

### API Data-Reading Pattern
Next.js API routes read phase outputs using a two-mode strategy:
- **Default (JSON-first):** Read a precomputed JSON summary (e.g. `phase1_summary.json`) from `data/outputs/phaseN/` for fast, zero-dependency responses.
- **Live Parquet mode (`?live=1`):** Query the raw Parquet files directly using **DuckDB** (Node.js module). Activated by appending `?live=1` to the request URL, or automatically as a fallback when the JSON summary is absent.

```typescript
// GET /api/phase1/summary?live=1  → DuckDB queries growth_series.parquet
//                                    + cluster_assignments.parquet
// GET /api/phase1/summary         → reads phase1_summary.json (default)
```

`duckdb` is installed as a production Node dependency (`npm install duckdb`). The route uses a safe `tryRequireDuckDB()` helper to handle environments where the native module is unavailable.

---

## System Overview

The system is structured into **three sequential phases**:

1. Technology identification and grouping
2. Analysis of drivers of long-term growth
3. Assessment of recent or emerging technologies

Each phase builds strictly on the outputs of the previous phase. No backward information flow or outcome leakage is permitted.

Heavy computation operates on structured Parquet datasets. The prototype interface consumes summarised outputs only.

---

## Phase-Based Architecture

### Phase 1: Technology Identification and Growth Tracking

**Objective**
Identify coherent technology groups from patent text using unsupervised methods and construct growth trajectories.

**Processing Steps**
- Clean and normalise patent titles and abstracts
- Tokenise text
- Convert text into numerical vector representations
- Group patents using unsupervised clustering based on textual similarity

**Outputs**
- `cluster_assignments.parquet` — columns: `patent_id`, `year`, `clusterId`, `title`, `clusterName`
- `growth_series.parquet` — columns: `clusterId`, `year`, `count`
- Stored as structured Parquet datasets

**Notes**
- Phase 1 focuses purely on structural grouping and growth tracking
- Citation-based analysis is introduced in Phase 2 only

---

### Phase 2: Drivers of Sustained Growth

**Objective**
Identify early-stage characteristics associated with sustained technological growth.

**Labelling Logic**
- Sustained growth is operationalised relative to the empirical distribution of cluster growth trajectories
- No arbitrary thresholds — labels are data-driven

**Early-Stage Features**
- Early patent growth rate
- Growth volatility
- Initial cluster size
- Early citation intensity (forward citations per patent within a fixed window)
- Citation-weighted impact per year
- Citation dispersion metrics

**Modeling Principles**
- Interpretability is prioritised over performance optimisation
- Models must support examination of drivers
- Simpler statistical or machine learning models are preferred

**Outputs**
- Growth labels, features, and model outputs stored in Parquet format

---

### Phase 3: Assessment of Emerging Technologies

**Objective**
Apply learned relationships to recent or emerging technology groups.

**Constraints**
- Only early-stage data is used
- No future or outcome information is permitted

**Outputs**
- Relative growth likelihood scores
- Comparative ranking across technology groups

---

## System Architecture Principles

### Separation of Concerns
- Keep UI, business logic, and data access layers separate
- Each module/component should have a single, well-defined responsibility
- Avoid mixing concerns within the same file or function

### Phase Boundary Integrity
- Phase outputs are immutable inputs to subsequent phases
- Never use future information when computing early-stage features
- Historical labels must not leak into Phase 1 or feature engineering

### Modularity
- Design components to be self-contained and reusable
- Use clear interfaces between modules
- Minimize dependencies between unrelated modules

### Analytical Reproducibility
- Use deterministic preprocessing and modeling where possible
- Set and document random seeds for clustering, train/test splits, and model training
- Log versions for key dependencies

---

## Design Patterns

### Component Architecture (Next.js/React)
```
app/
├── components/           # Reusable UI components
│   ├── ui/              # Base UI elements (Button, ProgressBar, Card, HeroFigure)
│   │                    # Note: SectionNav.tsx retained but unused — candidate for removal
│   ├── layout/          # Layout components (NavBar — includes CV pill link)
│   └── phases/          # Phase-specific display components
│       ├── DatasetIntro/
│       ├── Phase1ClusteringSummary/
│       ├── Phase2DriversSummary/
│       └── Phase3ScoringSummary/
├── cv/                  # CV profile page (/cv route) — semitranslucent background, photo placeholder
├── hooks/               # Custom React hooks (useProcessingCursor, etc.)
├── lib/                 # Utility functions and helpers
├── services/            # Data and phase service integrations
├── types/               # TypeScript type definitions (domain types)
└── constants/           # Application constants (EARLY_WINDOW_YEARS, PHASES, etc.)
```

### Server vs Client Components
- **Default to Server Components** for better performance
- Use Client Components (`'use client'`) only when:
  - Using React hooks (useState, useEffect, etc.)
  - Handling user interactions (onClick, onChange)
  - Accessing browser-only APIs
  - Using third-party client libraries

### Data Flow Patterns
- **Unidirectional data flow**: Props down, events up
- Use React Context sparingly for truly global state
- Prefer composition over prop drilling
- Colocate state as close to where it's used as possible

### API Design
- Follow RESTful conventions for API routes
- Use consistent response structures:
  ```typescript
  interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: {
      code: string;
      message: string;
    };
  }
  ```
- Implement proper error handling and status codes
- Version APIs when breaking changes are necessary

---

## Security Protocols

### Authentication & Authorization
- Never expose sensitive credentials in client-side code
- Use environment variables for secrets (`.env.local`)
- Implement proper session management
- Validate user permissions on both client and server

### Data Protection
- Sanitize all user inputs
- Use parameterized queries to prevent SQL injection
- Implement CSRF protection for forms
- Validate and sanitize data on the server, never trust client input

### API Security
- Implement rate limiting on API routes
- Use HTTPS for all communications
- Validate request origins with CORS policies
- Never expose internal error details to clients

### Environment Variables
```bash
# Public (exposed to browser) - prefix with NEXT_PUBLIC_
NEXT_PUBLIC_API_URL=https://api.example.com

# Private (server-only) - no prefix
DATABASE_URL=postgresql://...
API_SECRET_KEY=...
```

---

## Code Organization Standards

### File Naming
| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `UserProfile.tsx` |
| Hooks | camelCase with `use` prefix | `useAuth.ts` |
| Utilities | camelCase | `formatDate.ts` |
| Types/Interfaces | PascalCase | `User.types.ts` |
| Constants | UPPER_SNAKE_CASE | `API_ENDPOINTS.ts` |
| Routes/Pages | lowercase-kebab | `user-settings/page.tsx` |

### Import Organization
```typescript
// 1. External libraries
import { useState, useEffect } from 'react';
import Image from 'next/image';

// 2. Internal modules (absolute imports)
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';

// 3. Types
import type { User } from '@/types/User';

// 4. Relative imports (styles, local files)
import styles from './Component.module.css';
```

### Absolute Imports
Configure and use absolute imports for cleaner paths:
```typescript
// ✅ Good
import { Button } from '@/components/ui/Button';

// ❌ Avoid
import { Button } from '../../../components/ui/Button';
```

---

## Error Handling Architecture

### Error Boundaries
- Implement error boundaries for graceful failure handling
- Provide user-friendly error messages
- Log errors for debugging (server-side)

### Try-Catch Patterns
```typescript
async function fetchData(): Promise<Result<Data, Error>> {
  try {
    const response = await fetch('/api/data');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    console.error('Failed to fetch data:', error);
    return { success: false, error };
  }
}
```

### Error Logging
- Use structured logging format
- Include context (user ID, request ID, timestamp)
- Never log sensitive information (passwords, tokens)

---

## Performance Guidelines

### Rendering Optimization
- Use React.memo() for expensive pure components
- Implement proper key props for lists
- Avoid inline function definitions in JSX
- Use useMemo/useCallback appropriately (not everywhere)

### Data Fetching
- Leverage Next.js caching strategies
- Implement loading and error states
- Use optimistic updates for better UX
- Deduplicate requests where possible

### Bundle Optimization
- Use dynamic imports for code splitting
- Analyze bundle size regularly
- Tree-shake unused code
- Lazy load below-the-fold content

---

## Testing Architecture

### Test Structure
```
__tests__/
├── unit/           # Unit tests for functions/hooks
├── components/     # Component tests
├── integration/    # Integration tests
└── e2e/           # End-to-end tests
```

### Testing Priorities
1. **Feature correctness**: Growth rate, volatility, initial size, citation intensity calculations
2. **Leakage prevention**: Early-stage window discipline enforced in all feature functions
3. **Determinism**: Seeded outputs stable across runs
4. **Data validation**: Schema checks on patent records and phase outputs
5. **Edge cases**: Missing years, empty clusters, series shorter than `windowYears`

---

## Documentation Requirements

### Code Documentation
- Document complex business logic with comments
- Use JSDoc for public APIs and utilities
- Keep README files updated
- Document architectural decisions (ADRs)

### Component Documentation
```typescript
/**
 * Phase2DriversSummary - Displays early-stage drivers associated with long-term growth.
 *
 * @param drivers - Interpretable driver outputs from Phase 2 model
 * @param windowYears - Early-stage window size used for feature extraction
 *
 * @example
 * <Phase2DriversSummary drivers={driverResults} windowYears={5} />
 */
```

---

## Compliance Checklist

Before submission, ensure:
- [ ] Dataset source (PatentView/USPTO), time coverage, and fields are documented
- [ ] Each phase runs independently and sequentially
- [ ] No data leakage across phases
- [ ] All features use early-stage data only
- [ ] Early-stage window (`windowYears`) is explicitly defined and enforced
- [ ] Models are interpretable and drivers are traceable
- [ ] Visualisations support analytical insight
- [ ] Claims align with the stated research question and hypotheses (H1, H2)
- [ ] Follows separation of concerns
- [ ] Uses appropriate design patterns
- [ ] Implements proper error handling
- [ ] Follows security protocols
- [ ] Has necessary documentation
- [ ] Passes all tests
- [ ] No sensitive data exposed
- [ ] Follows naming conventions
- [ ] Apple AirPods Max color palette applied consistently
- [ ] `--bg-timeline: #0b0b0d` used for timeline section to visually differentiate from hero black
- [ ] `IntroSection` renders five viewport regions (Hypotheses moved to Phase 2 section)
- [ ] `HypothesesBlock` (H1/H2) renders as first sub-section of Phase 2, after the Phase 2 hero panel
- [ ] `maxWidth: 1200px` applied consistently across all section wrappers and page routes
- [ ] NavBar CV pill link (outlined `#2997ff`) included and linking to `/cv`
- [ ] CV page uses `rgba(17,17,19,0.6)` semitranslucent background and solid photo placeholder
- [ ] API routes follow JSON-first / DuckDB live-query pattern (`?live=1` supported; auto-fallback when JSON absent)
- [ ] `duckdb` listed as production Node dependency in `package.json`
- [ ] Loading/progress indicators reflect real processing only
- [ ] Cursor/pointer state indicates active computation only
