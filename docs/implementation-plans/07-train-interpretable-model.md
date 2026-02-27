# 07 - Train an Interpretable Model to Identify Drivers of Sustained Growth

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS  
**Data Pipeline**: Python (Colab / local), pandas, pyarrow, scikit-learn  
**Data Storage**: Parquet format for all processed datasets and intermediate outputs  
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

**As a** data scientist,  
**I want** to train an interpretable statistical or machine learning model on the early-stage features and growth labels,  
**so that** I can test whether early citation signals and growth characteristics are associated with sustained long-term growth and identify which early signals matter most.

## Pre-conditions

- Story 05 complete: `data/outputs/phase2/growth_labels.parquet` exists
- Story 06 complete: `data/outputs/phase2/early_stage_features.parquet` exists
- Both files use numeric `clusterId` as the join key
- `EARLY_WINDOW_YEARS` constant defined; features confirmed as early-stage only

## Business Requirements

- Model must be interpretable — feature importances or coefficients must be extractable and explainable
- The model must explicitly test H1 (citation influence) and H2 (early citation intensity)
- Train/test split must use a fixed random seed for reproducibility
- Driver importance outputs must be stored in `data/outputs/phase2/model_outputs.parquet`
- The model summary feeds the `Phase2DriversSummary` UI component

## Technical Specifications

### Integration Points
- **Input Parquets**: `early_stage_features.parquet` + `growth_labels.parquet` (join on `clusterId`)
- **Output Parquet**: `data/outputs/phase2/model_outputs.parquet`
- **Summary JSON**: `data/outputs/phase2/phase2_summary.json` (for Next.js API route)
- **API Route**: `GET /api/phase2/summary` → returns `ApiResponse<Phase2Summary>`
- **Notebook**: `notebooks/phase2/phase2_growth_drivers.ipynb`

### Interpretable Model Types (preferred)

| Model | Explainability Method | Notes |
|-------|-----------------------|-------|
| Logistic Regression | Coefficients + odds ratios | Simplest; baseline |
| Decision Tree | Tree structure + feature importance | Highly visual |
| Random Forest | Feature importance (Gini / permutation) | More robust |
| Gradient Boosted Tree | SHAP values | Most expressive; still interpretable |

Choose the simplest model that adequately fits the data. Document the rationale.

### Expected Output Schema (⚠️ Placeholder — confirm after notebook)

**`model_outputs.parquet`**

| Column | Type | Description |
|--------|------|-------------|
| `feature` | `string` | Feature name (e.g., `"earlyCitationIntensity"`) |
| `importance` | `float64` | Normalised importance score (0–1) |
| `direction` | `string` | `"positive"` or `"negative"` |

**`phase2_summary.json`** (API-consumed)

```json
{
  "windowYears": 5,
  "totalClusters": 127,
  "longTermCount": 64,
  "shortLivedCount": 63,
  "topDrivers": [
    { "feature": "earlyCitationIntensity", "importance": 0.38, "direction": "positive" },
    { "feature": "earlyGrowthRate", "importance": 0.24, "direction": "positive" }
  ],
  "modelType": "logistic_regression",
  "testAccuracy": 0.74,
  "h1Supported": true,
  "h2Supported": true
}
```

### TypeScript Interfaces (placeholder in `types/index.ts`)

```typescript
// ⚠️ Placeholder — update once actual model outputs are confirmed
interface DriverImportance {
  feature: string;
  importance: number;
  direction: 'positive' | 'negative';
}

interface Phase2Summary {
  windowYears: number;
  totalClusters: number;
  longTermCount: number;
  shortLivedCount: number;
  topDrivers: DriverImportance[];
}
```

### Phase Boundary Rules
- Features are joined to labels **only at model training time** — never during feature engineering
- Labels from Story 05 are target variables only; they must not influence any feature value
- Model artefact (serialised) may be used in Phase 3 for scoring — but raw training data must not cross phases

## Design Specifications

### UI Component: Phase 2 Drivers Summary

Section on the landing page displaying Phase 2 results:

```
[Phase 2 Section]
├── Section heading: "Phase 2 — Drivers of Sustained Growth"
├── Label distribution: "64 Long-Term | 63 Short-Lived"
├── Model type badge: "Logistic Regression"
├── Hypothesis results: H1 ✓ | H2 ✓ (or ✗)
├── Top drivers bar chart (feature importance, horizontal bars)
│   ├── earlyCitationIntensity — 0.38 (positive)
│   ├── earlyGrowthRate       — 0.24 (positive)
│   └── growthVolatility      — 0.18 (negative)
└── Caption: "Features extracted from first 5 years only. Importance reflects association, not causation."
```

### Design System Compliance

```css
/* Positive driver bar */
background: var(--success);      /* #30D158 */

/* Negative driver bar */
background: var(--error);         /* #FF453A */

/* H-supported badge */
background: var(--success-light);
color: var(--success);
border-radius: 980px;

/* Caption */
color: var(--text-muted);        /* #6E6E73 */
font-size: var(--text-sm);
```

### Component Hierarchy

```
app/page.tsx
└── <Phase2DriversSummary data={phase2Summary} />
    ├── <LabelDistributionSummary />     — LONG_TERM / SHORT_LIVED counts
    ├── <ModelTypeBadge />               — model name + test accuracy
    ├── <HypothesisResultsBlock>
    │   ├── <HypothesisResult label="H1" supported={true} />
    │   └── <HypothesisResult label="H2" supported={true} />
    ├── <DriverImportanceChart />        — horizontal bar chart (Recharts)
    └── <MethodologyCaption />           — windowYears note + disclaimer
```

`Phase2DriversSummary` is a **Server Component** — data fetched from `/api/phase2/summary`.

## Implementation Requirements

### Python Pipeline Tasks

| Task | File | Notes |
|------|------|-------|
| Join features + labels on `clusterId` | `notebooks/phase2/phase2_growth_drivers.ipynb` | Left join |
| Train/test split (fixed seed) | Same notebook | `random_state=42` |
| Train interpretable model | Same notebook | Logistic regression or decision tree preferred |
| Extract feature importances / coefficients | Same notebook | Document H1, H2 finding |
| Write `model_outputs.parquet` | `data/outputs/phase2/` | Feature + importance + direction |
| Export `phase2_summary.json` | `tools/export_phase2_summary.py` | Similar pattern to Phase 1 export script |

### Next.js Tasks

| Component | Path | Notes |
|-----------|------|-------|
| `Phase2DriversSummary` | `app/components/phases/Phase2DriversSummary/Phase2DriversSummary.tsx` | Server component |
| `LabelDistributionSummary` | `app/components/phases/Phase2DriversSummary/LabelDistributionSummary.tsx` | Class counts |
| `ModelTypeBadge` | `app/components/phases/Phase2DriversSummary/ModelTypeBadge.tsx` | Model name + accuracy |
| `HypothesisResultsBlock` | `app/components/phases/Phase2DriversSummary/HypothesisResultsBlock.tsx` | H1 / H2 outcomes |
| `DriverImportanceChart` | `app/components/phases/Phase2DriversSummary/DriverImportanceChart.tsx` | Horizontal bars |
| `MethodologyCaption` | `app/components/phases/Phase2DriversSummary/MethodologyCaption.tsx` | Disclaimer text |

| Route | File | Notes |
|-------|------|-------|
| `GET /api/phase2/summary` | `app/api/phase2/summary/route.ts` | Reads `phase2_summary.json` |

### Modified Files

```
notebooks/
└── phase2/
    └── phase2_growth_drivers.ipynb              ⬜  (modelling section)
tools/
└── export_phase2_summary.py                     ⬜  (new — similar to Phase 1 export)
data/
└── outputs/
    └── phase2/
        ├── model_outputs.parquet                ⬜
        └── phase2_summary.json                  ⬜
app/
├── page.tsx                                     ⬜  (add <Phase2DriversSummary>)
├── api/
│   └── phase2/
│       └── summary/
│           └── route.ts                         ⬜
└── components/
    └── phases/
        └── Phase2DriversSummary/
            ├── Phase2DriversSummary.tsx          ⬜
            ├── LabelDistributionSummary.tsx      ⬜
            ├── ModelTypeBadge.tsx                ⬜
            ├── HypothesisResultsBlock.tsx        ⬜
            ├── DriverImportanceChart.tsx         ⬜
            └── MethodologyCaption.tsx            ⬜
```

## Acceptance Criteria Mapping

| Story Criterion | Implementation Verification |
|----------------|----------------------------|
| Trained on features (Story 06) + labels (Story 05) | Join on `clusterId` confirmed before training |
| Fixed random seed | `random_state=42` (or documented equivalent) |
| Interpretable model | Coefficients or importances extracted and printed |
| Feature contributions reported | `model_outputs.parquet` contains importance + direction per feature |
| H1 and H2 explicitly tested | Notebook section documents finding for each hypothesis |
| Outputs stored as Parquet | `model_outputs.parquet` written |
| No future-information leakage | Features are early-stage only; confirmed by Story 06 assertions |
| UI shows top drivers | `DriverImportanceChart` renders from `topDrivers` array |
| H1/H2 outcomes visible | `HypothesisResultsBlock` renders supported / not-supported states |

## Testing Strategy

### Pipeline Validation

```python
# After training
assert set(model_outputs.columns) >= {"feature", "importance", "direction"}
assert model_outputs["direction"].isin(["positive", "negative"]).all()
assert (model_outputs["importance"] >= 0).all() and (model_outputs["importance"] <= 1).all()
print(f"✓ Model: {model_type} | Test accuracy: {test_accuracy:.3f}")
print(f"  H1 (citation influence): {'SUPPORTED' if h1_supported else 'NOT SUPPORTED'}")
print(f"  H2 (early citation intensity): {'SUPPORTED' if h2_supported else 'NOT SUPPORTED'}")
```

### Unit Tests (TypeScript)

```typescript
describe('Phase2DriversSummary', () => {
  it('renders the top drivers list', () => { /* ... */ });
  it('renders H1 and H2 hypothesis results', () => { /* ... */ });
  it('renders label distribution counts', () => { /* ... */ });
  it('renders methodology caption with windowYears', () => { /* ... */ });
});

describe('GET /api/phase2/summary', () => {
  it('returns success:true with Phase2Summary shape', async () => { /* ... */ });
  it('returns PHASE2_NOT_READY when JSON is absent', async () => { /* ... */ });
});
```

## Non-Functional Requirements

- **Interpretability**: Model coefficients or importances must be human-readable in UI
- **Reproducibility**: Fixed `random_state`; log scikit-learn version
- **Honesty**: Caption explicitly states "association, not causation" and references `windowYears`

## Implementation Status

**OVERALL STATUS: ⬜ NOT STARTED**

- [ ] Implement model training section in notebook
- [ ] Extract and store feature importances
- [ ] Document H1 and H2 findings
- [ ] Write `model_outputs.parquet`
- [ ] Create `tools/export_phase2_summary.py`
- [ ] Create `GET /api/phase2/summary` route
- [ ] Create `Phase2DriversSummary` component tree
- [ ] Write unit tests
- [ ] Update `data/outputs/phase2/README.md` with confirmed schemas
- [ ] Remove WIP placeholders from `types/index.ts`
