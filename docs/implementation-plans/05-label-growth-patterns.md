# 05 - Label Technology Clusters by Growth Pattern

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS  
**Data Pipeline**: Python (Colab / local), pandas, pyarrow, scikit-learn  
**Data Storage**: Parquet format for all processed datasets and intermediate outputs  
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

**As a** data scientist,  
**I want** to analyse historical growth trajectories and assign each cluster a growth pattern label based on the empirical distribution of observed trajectories,  
**so that** I can distinguish clusters that exhibited sustained long-term growth from those that showed only short-lived activity.

## Pre-conditions

- Story 04 (growth tracking) complete: `data/outputs/phase1/growth_series.parquet` exists
- Full historical time series is available for all clusters
- `EARLY_WINDOW_YEARS` constant defined in `constants/analysis.ts`

## Business Requirements

- Labels must be derived from the **empirical distribution** of growth trajectories — no fixed arbitrary thresholds
- Two label classes only: `LONG_TERM` and `SHORT_LIVED`
- Label distribution (counts per class) must be reported
- Labels must be computed from the full historical record, never from the early-stage window
- `growth_labels.parquet` must be stored in `data/outputs/phase2/`

## Technical Specifications

### Integration Points
- **Input Parquet**: `data/outputs/phase1/growth_series.parquet` (read-only)
- **Output Parquet**: `data/outputs/phase2/growth_labels.parquet`
- **Notebook**: `notebooks/phase2/phase2_growth_drivers.ipynb`

### Expected Output Schema (⚠️ Placeholder — confirm after notebook is complete)

| Column | Type | Description |
|--------|------|-------------|
| `clusterId` | `int64` | Cluster index (matches Phase 1) |
| `clusterName` | `string` | Human-readable cluster label |
| `label` | `string` | `'LONG_TERM'` or `'SHORT_LIVED'` |

### TypeScript Interface (placeholder in `types/index.ts`)

```typescript
// ⚠️ Placeholder — update once actual Parquet schema is confirmed
interface GrowthLabel {
  clusterId: number;
  clusterName: string;
  label: 'LONG_TERM' | 'SHORT_LIVED';
}
```

### Labelling Approach

Labels are derived from the empirical distribution using one or more of:
- **Growth persistence**: proportion of years in the top N% of counts
- **Late-stage trajectory**: slope or trend in the final years of the series
- **Relative thresholds**: median splits on computed growth metrics across all clusters

The exact method is determined during notebook development. Document the chosen approach in the notebook and in `data/outputs/phase2/README.md`.

### Leakage Prevention

```python
# CRITICAL: Labels use the FULL historical series, not only the early window.
# The early window is used ONLY in feature extraction (Story 06).
# Labels must NEVER be computed from early-window data.

# Correct:
labels = compute_labels_from_full_series(growth_series)

# Wrong — do not do this:
# labels = compute_labels_from_full_series(growth_series[growth_series["year"] < start + EARLY_WINDOW_YEARS])
```

### Phase Boundary Rules
- This story begins Phase 2 — first use of full historical trajectories for retrospective labelling
- `growth_labels.parquet` is immutable once produced
- Labels must not flow back into Phase 1 outputs or influence feature engineering window

## Design Specifications

This story is a **pipeline task only**. There is no dedicated UI component for label output.  
Label distribution statistics (LONG_TERM count / SHORT_LIVED count) are surfaced through `Phase2DriversSummary` in Story 07.

## Implementation Requirements

### Python Pipeline Tasks

| Task | File | Notes |
|------|------|-------|
| Load `growth_series.parquet` | `notebooks/phase2/phase2_growth_drivers.ipynb` | Read-only |
| Implement labelling function | Same notebook | Empirical distribution; document method |
| Report label distribution | Same notebook | Print counts + % per class |
| Write `growth_labels.parquet` | `data/outputs/phase2/` | Confirm column names |
| Schema validation assertion | Same notebook | See below |

### Modified Files

```
notebooks/
└── phase2/
    └── phase2_growth_drivers.ipynb    ⬜  (labelling section)
data/
└── outputs/
    └── phase2/
        └── growth_labels.parquet      ⬜  (produced by notebook)
```

## Acceptance Criteria Mapping

| Story Criterion | Implementation Verification |
|----------------|----------------------------|
| Labels: `LONG_TERM` or `SHORT_LIVED` | `gs["label"].unique()` == `{'LONG_TERM', 'SHORT_LIVED'}` |
| Derived from empirical distribution | Labelling function uses relative thresholds across all clusters |
| Logic documented and traceable | Notebook markdown cell explains method; references `growth_series.parquet` |
| Labels stored as Parquet | `growth_labels.parquet` written in `data/outputs/phase2/` |
| Full historical record used | No early-window slice applied before computing labels |
| Label distribution reported | Class counts printed in notebook |

## Testing Strategy

### Pipeline Validation

```python
# Add after label computation in notebook
assert set(growth_labels.columns) >= {"clusterId", "label"}, f"Missing columns: {growth_labels.columns.tolist()}"
assert set(growth_labels["label"].unique()) == {"LONG_TERM", "SHORT_LIVED"}, "Unexpected label values"
assert growth_labels.isnull().sum().sum() == 0, "Null values in growth_labels"
assert len(growth_labels) == growth_series["clusterId"].nunique(), "Label count != cluster count"

lt = (growth_labels["label"] == "LONG_TERM").sum()
sl = (growth_labels["label"] == "SHORT_LIVED").sum()
print(f"✓ Labels: LONG_TERM={lt} ({lt/len(growth_labels):.1%}) | SHORT_LIVED={sl} ({sl/len(growth_labels):.1%})")
```

### Leakage Test

```python
# Confirm labels were not derived using early-window slice
# This is a manual review check — confirm in code review that labelling function
# receives the full series, not a sliced version.
```

### Unit Tests (TypeScript)

```typescript
describe('GrowthLabel interface', () => {
  it('accepts LONG_TERM label', () => {
    const label: GrowthLabel = { clusterId: 1, clusterName: 'Test', label: 'LONG_TERM' };
    expect(label.label).toBe('LONG_TERM');
  });
  it('accepts SHORT_LIVED label', () => {
    const label: GrowthLabel = { clusterId: 2, clusterName: 'Test', label: 'SHORT_LIVED' };
    expect(label.label).toBe('SHORT_LIVED');
  });
});
```

## Non-Functional Requirements

- **Reproducibility**: Labelling function is deterministic; no random process
- **Traceability**: Labelling logic documented in notebook; method referenced in `data/outputs/phase2/README.md`
- **Schema update**: After notebook is complete, remove WIP notices from `types/index.ts` and `data/outputs/phase2/README.md`

## Implementation Status

**OVERALL STATUS: ✅ COMPLETE**

> **Implementation note:** The Python pipeline did not produce a standalone `growth_labels.parquet`.
> Labels are embedded directly in `phase2_features_complete.parquet` as `sustained_growth` (BIGINT, 0|1).
> Confirmed via DuckDB: 113 LONG_TERM (56.5%), 87 SHORT_LIVED (43.5%), 200 clusters total.
>
> The placeholder `GrowthLabel` interface (string label form) was implemented as `GrowthLabel` +
> `GrowthPatternLabel` + `GROWTH_LABEL_MAP` in `types/index.ts` to provide the semantic mapping layer.

- [x] Labelling embedded in `phase2_growth_drivers.ipynb` as `sustained_growth` column (binary int)
- [x] Labelling method documented: empirical median split on full historical series, no fixed threshold
- [x] Labels embedded in `phase2_features_complete.parquet` (no separate `growth_labels.parquet`)
- [x] Schema confirmed via DuckDB — column, dtype, and distribution verified
- [x] `data/outputs/phase2/README.md` updated with confirmed column schemas for all Phase 2 files
- [x] `types/index.ts` updated: `Phase2ClusterFeature` completed (3 missing columns added),
      `GrowthPatternLabel` type alias added, `GROWTH_LABEL_MAP` const added, `GrowthLabel` interface added
- [x] Unit tests written: `__tests__/unit/phase2-growth-labels.test.ts` (GROWTH_LABEL_MAP, GrowthLabel, distribution)
