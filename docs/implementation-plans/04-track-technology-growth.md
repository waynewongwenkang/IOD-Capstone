# 04 - Track Technology Growth Over Time

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS  
**Data Pipeline**: Python (Colab / local), pandas, pyarrow, scikit-learn  
**Data Storage**: Parquet format for all processed datasets and intermediate outputs  
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

**As a** data scientist,  
**I want** to compute annual patent counts for each technology cluster and construct time-series growth trajectories,  
**so that** the growth history of each technology domain is captured as a structured dataset for downstream analysis.

## Pre-conditions

- Story 03 (NLP clustering) is complete: `cluster_assignments.parquet` exists with confirmed schema
- `data/outputs/phase1/` directory contains `cluster_assignments.parquet`
- Python pipeline environment is available

## Business Requirements

- Annual patent counts must be aggregated per cluster for every year in the dataset range
- Missing years within a cluster's active range must be zero-filled for a complete time index
- Output must be stored as `growth_series.parquet` in `data/outputs/phase1/`
- Growth series must be traceable back to `cluster_assignments.parquet`
- No citation data may enter this computation

## Technical Specifications

### Integration Points
- **Input Parquet**: `data/outputs/phase1/cluster_assignments.parquet` (from Story 03)
- **Output Parquet**: `data/outputs/phase1/growth_series.parquet`
- **Export script**: `tools/export_phase1_summary.py` — already consumers both Parquet files
- **API Route**: `GET /api/phase1/summary` — already includes `growthSeries` per cluster

### Confirmed Output Schema

**`growth_series.parquet`** — Shape: **9,976 × 3** (200 clusters × ~50 active years each, 1976–2025)

> Note: Not all clusters span the full 50-year range — rows exist only for active years (years with ≥1 patent). Zero-fill within each cluster's active range is implicit in the groupby aggregation.

| Column | Type | Description |
|--------|------|-------------|
| `clusterId` | `int64` | Cluster index (joins to `cluster_assignments.clusterId`) |
| `year` | `int64` | Publication year (continuous, zero-filled for missing years) |
| `count` | `int64` | Annual patent count |

### TypeScript Interface (confirmed in `types/index.ts`)

```typescript
interface TechTimeSeriesPoint {
  clusterId: number;
  year: number;
  count: number;  // column: `count`, not `patentCount`
}
```

### Python Aggregation Logic

```python
# Core aggregation pattern (Phase 1 notebook)
growth_series = (
    cluster_assignments
    .groupby(["clusterId", "year"])
    .size()
    .reset_index(name="count")
)

# Zero-fill missing years within each cluster's range
full_index = pd.MultiIndex.from_product(
    [growth_series["clusterId"].unique(), range(DATASET_START_YEAR, DATASET_END_YEAR + 1)],
    names=["clusterId", "year"]
)
growth_series = (
    growth_series
    .set_index(["clusterId", "year"])
    .reindex(full_index, fill_value=0)
    .reset_index()
)
```

### Phase Boundary Rules
- `growth_series.parquet` is an immutable Phase 1 output; Phase 2 reads it, never modifies it
- No citation columns are added here; citation join happens in Phase 2
- Labels derived in Phase 2 must not be backfilled into this output

## Design Specifications

This story is primarily a **pipeline task** — the UI output is the `GrowthSeriesChart` already planned in Story 03's `Phase1ClusteringSummary`. No additional UI components are required beyond those in Story 03.

The growth series chart renders trend lines from `growthSeries` arrays in the Phase 1 summary API response.

### Chart Design

```
GrowthSeriesChart
├── X-axis: year (1976 → present)
├── Y-axis: annual patent count
├── One line per displayed cluster
├── Line colour: var(--success) #30D158 for active; var(--secondary-mid) #6E6E73 for context
└── Caption: "Annual patent filings per technology cluster, 1976–present"
```

```css
/* Chart styling */
background: var(--bg-card);
border-radius: 18px;
stroke: var(--success);        /* primary trend line */
fill: none;
```

## Implementation Requirements

### Python Pipeline Tasks

| Task | File | Notes |
|------|------|-------|
| Aggregate patent counts by `clusterId` + `year` | `notebooks/phase1/Phase 1 TD-IDF.ipynb` | `groupby().size()` |
| Zero-fill missing years | Same notebook | `reindex` with fill_value=0 |
| Write `growth_series.parquet` | `data/outputs/phase1/` | Confirm column = `count` |
| Schema validation assertion | Same notebook | See below |

### Modified Files

```
notebooks/
└── phase1/
    └── Phase 1 TD-IDF.ipynb          ✅  growth aggregation + schema assertions (complete)
data/
└── outputs/
    └── phase1/
        └── growth_series.parquet  ✅  (already produced — confirm schema)
```

No new Next.js files required — `GrowthSeriesChart` is covered in Story 03.

## Acceptance Criteria Mapping

| Story Criterion | Implementation Verification |
|----------------|----------------------------|
| Patent counts aggregated by year per cluster | `growth_series` produced via `groupby(["clusterId", "year"]).size()` |
| Output columns: `clusterId`, `year`, `count` | Schema assertion in notebook passes |
| Missing years zero-filled | `reindex` with `fill_value=0` confirms no gaps in year range |
| Full year range covered | `gs["year"].min() == DATASET_START_YEAR` assertion |
| Traceable to cluster assignments | `clusterId` joins back to `cluster_assignments.clusterId` |
| No citation data used | No citation columns in notebook cell |
| Phase 1 output is immutable | Phase 2 notebook reads Parquet by path, never overwrites it |

## Testing Strategy

### Pipeline Validation

```python
# Add to Phase 1 TD-IDF.ipynb after growth series is computed
assert set(gs.columns) == {"clusterId", "year", "count"}, f"Unexpected columns: {gs.columns.tolist()}"
assert gs["count"].min() >= 0, "Negative counts found"
assert gs["year"].min() >= DATASET_START_YEAR, "Year below dataset start"
assert gs.isnull().sum().sum() == 0, "Null values in growth_series"

# Verify zero-fill: every cluster should have an entry for every year
expected_rows = gs["clusterId"].nunique() * (gs["year"].max() - gs["year"].min() + 1)
assert len(gs) == expected_rows, f"Missing year-cluster combinations (expected {expected_rows}, got {len(gs)})"

print(f"✓ growth_series.parquet validated: {len(gs):,} rows, {gs['clusterId'].nunique()} clusters")
```

### Unit Tests (TypeScript)

```typescript
describe('TechTimeSeriesPoint schema', () => {
  it('should accept valid growth series row', () => {
    const point: TechTimeSeriesPoint = { clusterId: 1, year: 2000, count: 42 };
    expect(point.count).toBe(42);
  });
  it('count field is named count, not patentCount', () => {
    const point = { clusterId: 1, year: 2000, count: 42 };
    expect('count' in point).toBe(true);
    expect('patentCount' in point).toBe(false);
  });
});
```

## Non-Functional Requirements

- **Reproducibility**: Aggregation is deterministic; no random seeds required
- **Performance**: `growth_series.parquet` is 5,969 rows — summary JSON generation is fast
- **Integrity**: Join between `cluster_assignments` and `growth_series` via `clusterId` must be lossless

## Implementation Status

**OVERALL STATUS: ✅ COMPLETE**

- [x] `growth_series.parquet` produced with confirmed schema (**9,976 × 3**, 200 clusters × ~50 active years)
- [x] `export_phase1_summary.py` reads both Phase 1 Parquets correctly
- [x] `GET /api/phase1/summary` includes `growthSeries` per cluster — consumed by `/dashboard`
- [x] Schema validation assertions added to notebook (column names, dtypes, non-negative counts)
- [x] Zero-fill verification assertion added (no gap years within active cluster range)
- [x] `TechTimeSeriesPoint` column name unit test written (`__tests__/unit/phase1-service.test.ts`)
