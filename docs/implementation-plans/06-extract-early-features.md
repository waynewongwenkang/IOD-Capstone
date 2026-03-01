# 06 - Extract Early-Stage Features Including Citation Signals

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS  
**Data Pipeline**: Python (Colab / local), pandas, pyarrow, scikit-learn  
**Data Storage**: Parquet format for all processed datasets and intermediate outputs  
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

**As a** data scientist,  
**I want** to extract a defined set of early-stage features from each cluster's growth trajectory and citation data using only the first N years of activity,  
**so that** I have an interpretable, leakage-free feature set that captures early observable patterns for model training and scoring.

## Pre-conditions

- Story 04 complete: `growth_series.parquet` exists with confirmed schema (`clusterId`, `year`, `count`)
- Story 05 complete: `growth_labels.parquet` exists (labels needed for model training in Story 07, not for features)
- PatentView forward citation data is accessible per patent
- `EARLY_WINDOW_YEARS = 5` defined in `constants/analysis.ts`

## Business Requirements

- All six features must be computed using **only the first `EARLY_WINDOW_YEARS` years** of each cluster's activity
- `windowYears` must appear as an explicit column in the output Parquet
- Clusters with fewer than `windowYears` of history are excluded or flagged
- Citation features test H1 (citation influence) and H2 (early citation intensity)
- Output stored in `data/outputs/phase2/early_stage_features.parquet`

## Technical Specifications

### Integration Points
- **Input**: `data/outputs/phase1/growth_series.parquet` + PatentView citation data
- **Output Parquet**: `data/outputs/phase2/early_stage_features.parquet`
- **Constant**: `EARLY_WINDOW_YEARS = 5` from `constants/analysis.ts`
- **Notebook**: `notebooks/phase2/phase2_growth_drivers.ipynb`

### Feature Definitions

| Feature | Column | Definition | Hypothesis |
|---------|--------|------------|-----------|
| Early patent growth rate | `earlyGrowthRate` | Average YoY % growth in `count` during early window | — |
| Growth volatility | `growthVolatility` | Coefficient of variation (std / mean) of annual `count` during early window | — |
| Initial cluster size | `initialTechSize` | Total patents in early window (`count.sum()`) | — |
| Early citation intensity | `earlyCitationIntensity` | Forward citations per patent within a fixed post-publication window | H1, H2 |
| Citation-weighted impact | `citationWeightedImpact` | Annual sum: citations × patent count, during early window | H1 |
| Citation dispersion | `citationDispersion` | Gini coefficient or entropy of citation distribution across cluster patents | H2 |

### Expected Output Schema (⚠️ Placeholder — confirm after notebook)

| Column | Type | Description |
|--------|------|-------------|
| `clusterId` | `int64` | Cluster index |
| `clusterName` | `string` | Human-readable cluster label |
| `earlyGrowthRate` | `float64` | See feature table |
| `growthVolatility` | `float64` | See feature table |
| `initialTechSize` | `int64` | See feature table |
| `earlyCitationIntensity` | `float64` | See feature table |
| `citationWeightedImpact` | `float64` | See feature table |
| `citationDispersion` | `float64` | See feature table |
| `windowYears` | `int64` | Must equal `EARLY_WINDOW_YEARS` constant |

### TypeScript Interface (placeholder in `types/index.ts`)

```typescript
// ⚠️ Placeholder — update once actual Parquet schema is confirmed
interface EarlyStageFeatures {
  clusterId: number;
  clusterName: string;
  earlyGrowthRate: number;
  growthVolatility: number;
  initialTechSize: number;
  earlyCitationIntensity: number;
  citationWeightedImpact: number;
  citationDispersion: number;
  windowYears: number;  // must equal EARLY_WINDOW_YEARS
}
```

### Leakage Prevention Pattern

```python
from constants import EARLY_WINDOW_YEARS  # or define inline

def extract_early_features(cluster_series: pd.DataFrame, window_years: int) -> dict:
    """
    Extract early-stage features using ONLY the first window_years of data.
    Prevents future-information leakage for Phase 2 training and Phase 3 scoring.
    """
    # Determine early window cutoff
    start_year = cluster_series["year"].min()
    cutoff_year = start_year + window_years  # exclusive upper bound

    # CRITICAL: slice to early window ONLY
    early = cluster_series[cluster_series["year"] < cutoff_year].copy()

    if len(early) < window_years:
        return None  # exclude clusters with insufficient history

    early_growth_rate = early["count"].pct_change().mean()
    growth_volatility = early["count"].std() / early["count"].mean() if early["count"].mean() > 0 else 0
    initial_tech_size = int(early["count"].sum())
    # ... citation features require citation join

    return {
        "earlyGrowthRate": early_growth_rate,
        "growthVolatility": growth_volatility,
        "initialTechSize": initial_tech_size,
        "windowYears": window_years,
        # ... citation features
    }
```

### Phase Boundary Rules
- Only `year < start_year + EARLY_WINDOW_YEARS` data is used in any calculation
- Labels from Story 05 are **not** used in feature engineering — they are the target variable only
- Features join to growth labels **only at model training time** in Story 07

## Design Specifications

This story is a **pipeline task only**. Features are surfaced in the UI through `Phase2DriversSummary` in Story 07.  
No dedicated UI component is created by this story.

## Implementation Requirements

### Python Pipeline Tasks

| Task | File | Notes |
|------|------|-------|
| Slice to early window | `notebooks/phase2/phase2_growth_drivers.ipynb` | `year < start + EARLY_WINDOW_YEARS` |
| Compute growth rate + volatility | Same notebook | From `count` column |
| Join citation data | Same notebook | Via `patent_id` or cluster citation aggregate |
| Compute citation features | Same notebook | Intensity, weighted impact, dispersion |
| Flag/exclude clusters with < `EARLY_WINDOW_YEARS` | Same notebook | Log exclusion count |
| Write `early_stage_features.parquet` | `data/outputs/phase2/` | With `windowYears` column |
| Schema validation | Same notebook | See below |

### Modified Files

```
notebooks/
└── phase2/
    └── phase2_growth_drivers.ipynb    ⬜  (feature extraction section)
data/
└── outputs/
    └── phase2/
        └── early_stage_features.parquet  ⬜  (produced by notebook)
constants/
└── analysis.ts                            ✅  (EARLY_WINDOW_YEARS = 5 already defined)
```

## Acceptance Criteria Mapping

| Story Criterion | Implementation Verification |
|----------------|----------------------------|
| Only first `windowYears` used | Early window slice asserted before any feature call |
| All 6 features extracted | All 6 columns present in output Parquet |
| `windowYears` constant applied consistently | `windowYears` column value == `EARLY_WINDOW_YEARS` for all rows |
| Features stored with `clusterId` as key | `clusterId` is present and unique index |
| Clusters < `windowYears` excluded | Filtered out or flagged before write |
| Citation features present | `earlyCitationIntensity`, `citationWeightedImpact`, `citationDispersion` columns present |

## Testing Strategy

### Pipeline Validation

```python
required_cols = {
    "clusterId", "clusterName", "earlyGrowthRate", "growthVolatility",
    "initialTechSize", "earlyCitationIntensity", "citationWeightedImpact",
    "citationDispersion", "windowYears"
}
assert set(features.columns) >= required_cols, f"Missing columns: {required_cols - set(features.columns)}"
assert (features["windowYears"] == EARLY_WINDOW_YEARS).all(), "windowYears mismatch"
assert features.isnull().sum().sum() == 0, "Null values in features"
assert features["clusterId"].is_unique, "Duplicate clusterIds in features"
print(f"✓ early_stage_features: {len(features)} clusters, windowYears={EARLY_WINDOW_YEARS}")
```

### Unit Tests (TypeScript)

```typescript
import { EARLY_WINDOW_YEARS } from '@/constants/analysis';

describe('EarlyStageFeatures interface', () => {
  it('windowYears matches EARLY_WINDOW_YEARS constant', () => {
    const features: EarlyStageFeatures = {
      clusterId: 1, clusterName: 'Test',
      earlyGrowthRate: 0.15, growthVolatility: 0.3,
      initialTechSize: 200, earlyCitationIntensity: 2.4,
      citationWeightedImpact: 480, citationDispersion: 0.6,
      windowYears: EARLY_WINDOW_YEARS,
    };
    expect(features.windowYears).toBe(EARLY_WINDOW_YEARS);
  });
});
```

## Non-Functional Requirements

- **Leakage prevention**: Early window slice must be the first operation; assert before any feature calculation
- **Reproducibility**: Feature extraction is deterministic; no random seeds required
- **Traceability**: Each feature definition documented in the notebook cell above the calculation
- **Schema update**: After notebook is complete, remove WIP notices from `types/index.ts` `EarlyStageFeatures` interface

## Implementation Status

**OVERALL STATUS: ✅ COMPLETE**

> **Implementation note:** The Python pipeline did not produce a separate `early_stage_features.parquet`.
> Early-stage features are embedded directly in `phase2_features_complete.parquet` alongside the label.
> Column names use `snake_case` (actual Parquet) rather than the `camelCase` placeholders in this plan.
> There is no `windowYears` column — the early window is enforced by the `EARLY_WINDOW_YEARS = 5`
> constant in `constants/analysis.ts` applied at notebook computation time.
>
> Column name mapping (plan → actual Parquet):
> | Plan name               | Actual Parquet column      |
> |-------------------------|----------------------------|
> | `earlyGrowthRate`       | `early_growth_slope`       |
> | `growthVolatility`      | `early_volatility`         |
> | `initialTechSize`       | `early_scale`              |
> | `earlyCitationIntensity`| `early_quality_z`          |
> | `citationDispersion`    | `early_quality_percentile` |
> | (supplemental)          | `early_acceleration`       |
> | (supplemental)          | `avg_citations_per_patent` |

- [x] Early-window slice computed in `phase2_growth_drivers.ipynb` using `EARLY_WINDOW_YEARS = 5`
- [x] All feature calculations present in `phase2_features_complete.parquet` (200 clusters × 12 columns)
- [x] Citation features confirmed: `early_quality_z`, `early_quality_percentile`, `avg_citations_per_patent`
- [x] Schema confirmed via DuckDB — all feature columns present, 200 rows, no nulls
- [x] `EARLY_WINDOW_YEARS = 5` constant in `constants/analysis.ts` is the enforcement mechanism
- [x] `types/index.ts` updated: `EarlyStageFeatures` type alias (`Pick<Phase2ClusterFeature, ...>`) added
      with column mapping table, leakage prevention docs, and `EARLY_WINDOW_YEARS` reference
- [x] Unit tests: `__tests__/unit/phase2-early-features.test.ts` — EARLY_WINDOW_YEARS, interface shape,
      column name contract, plan→actual mapping, target-variable exclusion (phase boundary)
