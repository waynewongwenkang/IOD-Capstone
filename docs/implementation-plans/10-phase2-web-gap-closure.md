# 10 - Phase 2 Web Gap Closure

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS  
**Data Pipeline**: Python (Colab / local), pandas, scikit-learn, statsmodels  
**Data Storage**: Parquet format for all processed datasets; CSV for model output tables  
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

**As a** project reviewer,  
**I want** the Phase 2 landing-page section to reflect the completed notebook analysis — including the "In Progress" status being updated to "Complete," the three-model architecture explained, and live analytical results displayed,  
**so that** the web layer accurately represents what was discovered in the Python pipeline and is consistent with the project's phase-based narrative.

## Pre-conditions

- Story 09 complete: Phase 1 web layer is fully closed
- `data/outputs/phase2/phase2_summary.json` exists and is populated
- `data/outputs/phase2/phase2_model_coefficients.csv` — 4 features × 3 outcomes
- `data/outputs/phase2/phase2_model_performance.csv` — 6 rows (2 metrics × 3 models)
- `data/outputs/phase2/phase2_hypothesis_tests.csv` — 5 rows (const + 4 features)
- `data/outputs/phase2/phase2_features_complete.parquet` — 200 clusters × 12 cols
- `lib/phase2-service.ts` → `getPhase2Summary()` working, returns `ApiResponse<Phase2Summary>`
- `app/components/phases/Phase2DriversSummary/` is complete (used in dashboard; not landing page)
- Tests baseline: **209/210** (1 pre-existing `ProjectIntro` H1/H2 failure, unrelated)

## Gap Audit

### Confirmed Phase 2 Notebook Findings

**Pipeline architecture (from notebook):**
- Input: `growth_series.parquet` + PatentView citation data
- Birth year computed per cluster; relative years 0, 1, 2 = early window
- Eligible clusters must have ≥ 4 years of data
- Three prediction targets ("The Trilemma"):
  - **Survival (Logistic Regression)** — Did the cluster sustain growth over 8 years?
  - **Empire (Ridge Regression)** — Did it generate massive total citation impact?
  - **Diamond (Ridge Regression)** — Did it maintain high average citation quality?

**8-Year Horizon Validation:**
- Correlation between 8-year proxy and 15-year actual: **r = 0.998**
- Rolling proxy check across 1976/1986/1996 snapshots: r ≥ 0.988
- Justification: accepting 8-year proxy preserves modern-era clusters (post-2000); 15-year window would lose them

**Confirmed model performance:**
| Model | Accuracy | ROC-AUC | R² | MAE |
|-------|----------|---------|-----|-----|
| Survival (Logistic) | 0.7833 | 0.8450 | — | — |
| Empire (Ridge) | — | — | −0.0294 | 0.5449 |
| Diamond (Ridge) | — | — | 0.5691 | 0.0428 |

**Confirmed hypothesis test results:**
| Feature | Coefficient | P-Value | Significance | Evidence |
|---------|------------|---------|-------------|---------|
| `early_scale` | −0.672 | 0.028 | ** | Reject H0 |
| `early_growth_slope` | +0.921 | 0.002 | *** | Reject H0 |
| `early_acceleration` | −0.336 | 0.179 | ns | Weak/Fail |
| `early_volatility` | −0.274 | 0.438 | ns | Weak/Fail |

**Grand Conclusion (from notebook Section 10):**
- **To Survive:** Optimize for **Slope** (momentum). Start small, grow fast.
- **To Build an Empire:** Optimize for **Scale** (mass). Start big, accept tapering.
- **To Build a Diamond:** Optimize for **Early Quality** (citation z-score). Technical excellence is path-dependent — it cannot be bought later.

**Label distribution:**
- 113 LONG_TERM (56.5%) | 87 SHORT_LIVED (43.5%)
- 200 clusters total, early window = relative years 0–2

### Web Layer Gaps

| Gap | Location | Description |
|-----|----------|-------------|
| **G1** | `Phase2Section.tsx` hero badge | Hardcoded `"Phase 2 · In Progress"` — notebook is complete |
| **G2** | `ProjectTimeline.tsx` | Phase 2 milestone `status: 'in-progress'` — should be `'complete'` |
| **G3** | `Phase2Section.tsx` | Static component — does not load or display live Phase 2 results |
| **G4** | `Phase2Section.tsx` | No explanation of 3-model architecture (Survival / Empire / Diamond) |
| **G5** | `Phase2Section.tsx` | No 8-year horizon validation rationale (r = 0.998 proof) |
| **G6** | `Phase2Section.tsx` | No live label distribution panel (113 sustained / 87 short-lived) |
| **G7** | `Phase2Section.tsx` | No Grand Conclusion / Trilemma results shown on landing page |
| **G8** | `constants/analysis.ts` | `EARLY_WINDOW_YEARS = 5` used in service but early window in notebook is relative years 0–2 (3 years); document distinction |

> **Note on G8:** The notebook uses a **3-year early observation window** (relative years 0, 1, 2) for feature engineering, while `EARLY_WINDOW_YEARS = 5` is the Phase 3 scoring constant. These are distinct concepts. No code change to the constant is required — only documentation clarity in the section.

---

## Technical Specifications

### Phase2Section.tsx Transformation

**Current state:** Static `JSX.Element` — methodology only, no data, "In Progress" badge  
**Target state:** Async `Promise<JSX.Element>` server component — methodology + live results, "Complete" badge

```typescript
// Before (static):
export default function Phase2Section() {

// After (async server component with live data):
export default async function Phase2Section() {
  const phase2Result = await getPhase2Summary();
  const summary = phase2Result.success ? phase2Result.data : null;
```

### Sections to Add to Phase2Section.tsx

**Section A — Three-Model Architecture** (new viewport panel)
- Yellow accent (`#ffd60a`), positioned after the Feature Definitions section
- Three model cards: Survival (Logistic), Empire (Ridge), Diamond (Ridge)
- Each card: model name, target definition, metric used
- Framing note: "We cannot optimize for all three simultaneously — the Trilemma"

**Section B — 8-Year Horizon Validation** (methodology note, inline with existing content)
- Brief table or pill showing: `r = 0.998` (8yr proxy vs 15yr actual)
- Sentence: "Accepting the 8-year horizon preserves post-2000 (modern AI/Mobile era) clusters that would be lost under a 15-year requirement"

**Section C — Live Results: Label Distribution** (new viewport panel, loaded from `summary`)
- Stat cards: `totalClusters`, `sustainedCount`, `notSustainedCount`, survival rate
- Only shown when `phase2Result.success === true`
- Matches existing `Phase2DriversSummary` stat card pattern

**Section D — Grand Conclusion / Trilemma** (new viewport panel)
- The three strategic levers as distinct cards: Survival → Slope, Empire → Scale, Diamond → Quality
- Cite the key driver: `early_growth_slope` coefficient +0.921 (*** significance)
- Brief note on path dependence for Diamond: "if you don't start with quality, you don't develop it"

### Files Modified

```
app/
└── components/
    └── pages/
        └── Phase2Section.tsx           ← Convert to async; add 4 new panels; fix badge
app/
└── components/
    └── phases/
        └── ProjectIntro/
            └── ProjectTimeline.tsx     ← Phase 2 status: 'in-progress' → 'complete'
__tests__/
└── unit/
    └── Phase2Section.test.tsx          ← New or update (rendering tests for new sections)
```

### Data Flow

```
Phase2Section.tsx (async server component)
  └── getPhase2Summary()                ← lib/phase2-service.ts
        ├── live: reads phase2_features_complete.parquet (DuckDB)
        │        + phase2_model_coefficients.csv
        │        + phase2_model_performance.csv
        │        + phase2_hypothesis_tests.csv
        └── fallback: reads phase2_summary.json
```

No new API routes. No new service functions. Existing `getPhase2Summary()` is sufficient.

---

## Implementation Tasks

### Task 1 — Fix "In Progress" status in ProjectTimeline

**File:** `app/components/phases/ProjectIntro/ProjectTimeline.tsx`

Change Phase 2 milestone `status` from `'in-progress'` to `'complete'`.

```typescript
// Before:
{ phase: 'Phase 2', ..., status: 'in-progress' }

// After:
{ phase: 'Phase 2', ..., status: 'complete' }
```

**Acceptance:** Timeline pill shows green "Complete" for Phase 2, not yellow "In Progress".

---

### Task 2 — Fix "In Progress" badge in Phase2Section hero

**File:** `app/components/pages/Phase2Section.tsx`

Change the hardcoded badge text from `"Phase 2 · In Progress"` to `"Phase 2 · Complete"`.

```tsx
// Before:
Phase 2 · In Progress

// After:
Phase 2 · Complete
```

**Acceptance:** Landing page Phase 2 hero shows green/yellow "Complete" badge, not "In Progress".

---

### Task 3 — Convert Phase2Section to async server component + add data

**File:** `app/components/pages/Phase2Section.tsx`

1. Add `'async'` keyword and `getPhase2Summary()` import
2. Fetch `summary` at component level (null when not ready)
3. Destructure `totalClusters`, `sustainedCount`, `notSustainedCount` from summary  
4. Pass `summary` down to new sub-panels (Tasks 4–6)

```typescript
import { getPhase2Summary } from '@/lib/phase2-service';

export default async function Phase2Section() {
  const phase2Result = await getPhase2Summary();
  const summary = phase2Result.success ? phase2Result.data : null;
  // ...
}
```

**Acceptance:** Component loads without errors with or without live data present.

---

### Task 4 — Add Three-Model Architecture panel

**File:** `app/components/pages/Phase2Section.tsx`

Add a new full-viewport `<div>` section after the existing Modelling Principles section. Renders three model cards:

| Card | Model | Target | Key Metric |
|------|-------|--------|-----------|
| Survival | Logistic Regression | `sustained_growth` (0/1) | Accuracy + ROC-AUC |
| Empire | Ridge Regression | `Y_total_impact` (log citations) | R² |
| Diamond | Ridge Regression | `Y_avg_quality` (citation percentile) | R² |

Each card uses a distinct accent colour:
- Survival: `#30d158` (green)
- Empire: `#ff9f0a` (orange — closest Apple semantic for "impact")
- Diamond: `#2997ff` (blue)

Framing text: "Three distinct targets capture different dimensions of technological success. The Trilemma emerges because the optimal strategies for each outcome conflict."

---

### Task 5 — Add 8-Year Horizon Validation note

**File:** `app/components/pages/Phase2Section.tsx`

Add within the labelling logic section (or as a pill strip below the section title): a validation note with `r = 0.998`. Formatted as a compact highlighted row:

```
8-Year Proxy Validity  ·  r = 0.998 vs 15-year horizon  ·  Validated across 1976/1986/1996 snapshots
```

Style: `background: rgba(255,214,10,0.08)`, `border: 1px solid rgba(255,214,10,0.2)`, `borderRadius: 10px`, `padding: 12px 16px`.

---

### Task 6 — Add live Label Distribution panel

**File:** `app/components/pages/Phase2Section.tsx`

Add a full-viewport `<div>` between the methodology sections and the Grand Conclusion. Shows `summary` content when available, or a subtle "data loading…" placeholder when `summary === null`.

**Content when live:**
- Stat cards: `totalClusters`, `sustainedCount`, `notSustainedCount`, survival rate
- Accent: `sustainedCount` → `#30d158`, `notSustainedCount` → `#ff453a`, rate → `#ffd60a`
- Short description: "Labels derived from empirical distribution — late-window mean (years 3–10) vs early-window mean (years 0–2). No fixed thresholds."

---

### Task 7 — Add Grand Conclusion / Trilemma panel

**File:** `app/components/pages/Phase2Section.tsx`

Add the final full-viewport section above the HypothesesBlock. Three strategic conclusion cards matching the Trade-off Table from notebook Section 10:

| Card | Goal | Driver | Evidence |
|------|------|--------|---------|
| Survive | Early-stage survival | Slope (momentum) | `early_growth_slope` +0.921, p=0.002 (***) |
| Build an Empire | Total citation impact | Scale (mass) | `early_scale` positive Empire coefficient |
| Build a Diamond | Future quality | Early quality | `early_quality_z` only robust quality predictor |

Static content (not driven by live data — values are from confirmed notebook outputs).

Section title: "The Technology Trilemma" — subtitle: "Three objectives. Three strategies. They cannot all be won simultaneously."

---

### Task 8 — Update tests + verify

**Files:** `__tests__/unit/Phase2Section.test.tsx` (create or extend), then run full suite.

Tests to add or update:
- Phase 2 hero badge must NOT contain "In Progress"
- Hero badge must contain "Complete"
- Three-Model Architecture section renders three cards
- Grand Conclusion section renders three goal cards
- Live results panel renders when `summary` is mocked with data
- Live results panel renders a placeholder when `summary === null`

Verify:
```bash
npx tsc --noEmit  →  0 errors
npx jest --no-coverage  →  ≥ 209/210 passing (existing baseline)
```

---

## Acceptance Criteria

| # | Criterion | Verification |
|---|-----------|-------------|
| 1 | Phase 2 badge on landing page: "Complete" (not "In Progress") | Visual + test |
| 2 | `ProjectTimeline` Phase 2 status: `'complete'` | Code review + test |
| 3 | `Phase2Section` is async server component calling `getPhase2Summary()` | Code review |
| 4 | Three-model architecture (Survival/Empire/Diamond) explained | Visual |
| 5 | 8-year horizon validation note (r = 0.998) present | Visual |
| 6 | Live label distribution shown when data available (113/87 split) | Visual + test |
| 7 | Grand Conclusion / Trilemma section present | Visual + test |
| 8 | All sections use `maxWidth: 1200px` and full-viewport `minHeight: 'calc(100vh - 52px)'` | Code review |
| 9 | `npx tsc --noEmit` → 0 errors | Terminal |
| 10 | `npx jest --no-coverage` → ≥ 209/210 passing | Terminal |

---

## Non-Functional Requirements

- **Leakage prevention**: Live data from `getPhase2Summary()` exposes model outputs only; feature values and labels are display-only summaries — no raw training data surfaced
- **Interpretability**: All findings are framed as relative insights (e.g., "clusters with higher early slope were more likely to sustain growth"), not absolute predictions
- **Performance**: `Phase2Section` is a server component; client bundle unchanged
- **Fallback**: If `summary === null`, methodology and conclusion sections still render; only the live stats panel shows a placeholder

---

## Implementation Status

**OVERALL STATUS: [ ] Not Started**

- [ ] Task 1: Fix `ProjectTimeline` Phase 2 status
- [ ] Task 2: Fix Phase2Section hero badge
- [ ] Task 3: Convert to async server component
- [ ] Task 4: Three-Model Architecture panel
- [ ] Task 5: 8-Year Horizon Validation note
- [ ] Task 6: Live Label Distribution panel
- [ ] Task 7: Grand Conclusion / Trilemma panel
- [ ] Task 8: Tests + verification (0 TS errors, ≥ 209/210 tests)
