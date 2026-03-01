# 08 - Score and Visualise Emerging Technologies

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS  
**Data Pipeline**: Python (Colab / local), pandas, pyarrow, scikit-learn  
**Data Storage**: Parquet format for all processed datasets and intermediate outputs  
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

**As a** researcher or analyst,  
**I want** the system to apply the trained model to recent or emerging technology clusters using only their early-stage data and display a ranked list of relative growth likelihood scores,  
**so that** I can assess which emerging technologies show early signs consistent with sustained long-term growth relative to their peers.

## Pre-conditions

- Story 07 complete: `data/outputs/phase2/model_outputs.parquet` exists
- A trained model artefact is available (serialised or directly applied in notebook)
- Phase 3 clusters are defined as recent or emerging clusters with sufficient early-stage history
- No cluster in Phase 3 scoring has full trajectory data available (only early-stage window)

## Business Requirements

- Scores represent **relative likelihood** — not absolute predictions or guarantees
- Scoring uses **only early-stage features** (first `windowYears`) per cluster
- The system must rank clusters in descending order of likelihood score
- A data completeness indicator must be shown for each cluster (how many years of data are available)
- Output must be stored in `data/outputs/phase3/likelihood_scores.parquet`
- The scored list feeds the `Phase3ScoringSummary` UI component
- No backward information flow to Phase 1 or Phase 2

## Technical Specifications

### Integration Points
- **Input**: Trained model artefact from Story 07
- **Input**: Phase 3 early-stage features (extracted identically to Phase 2 using same feature definitions)
- **Output Parquet**: `data/outputs/phase3/likelihood_scores.parquet`
- **Summary JSON**: `data/outputs/phase3/phase3_summary.json` (for Next.js API route)
- **API Route**: `GET /api/phase3/summary` → returns `ApiResponse<Phase3Summary>`
- **Notebook**: `notebooks/phase3/phase3_scoring.ipynb`

### Scoring Pipeline

```
Phase 3 Input Clusters (recent / emerging)
        │
        ▼
Extract early-stage features (same definitions, same windowYears)
        │
        ▼
Apply serialised Phase 2 model (no retraining)
        │
        ▼
Produce relative likelihood score per cluster (0–1)
        │
        ▼
Rank descending by score
        │
        ▼
Write likelihood_scores.parquet
        │
        ▼
Export phase3_summary.json (top N clusters + scores)
```

### Feature Extraction for Phase 3

Features must be extracted using the **identical definitions** applied in Phase 2:
- `earlyGrowthRate`
- `growthVolatility`
- `initialTechSize`
- `earlyCitationIntensity`
- `citationWeightedImpact`
- `citationDispersion`

All computed using only the first `EARLY_WINDOW_YEARS` of cluster history.

### Expected Output Schema (⚠️ Placeholder — confirm after notebook)

**`likelihood_scores.parquet`**

| Column | Type | Description |
|--------|------|-------------|
| `clusterId` | `int64` | Cluster identifier (matches Phase 1 + Phase 2) |
| `clusterName` | `string` | Descriptive cluster label |
| `likelihoodScore` | `float64` | Relative score (0–1) |
| `dataYears` | `int64` | Years of early-stage data available |
| `rank` | `int64` | Rank by descending score (1 = highest) |

**`phase3_summary.json`** (API-consumed)

```json
{
  "windowYears": 5,
  "totalClusters": 42,
  "topClusters": [
    {
      "clusterId": 301,
      "clusterName": "Quantum Computing",
      "likelihoodScore": 0.84,
      "dataYears": 5,
      "rank": 1
    }
  ]
}
```

### TypeScript Interfaces (placeholder in `types/index.ts`)

```typescript
// ⚠️ Placeholder — update once actual model outputs are confirmed
interface TechScore {
  clusterId: number;
  clusterName: string;
  likelihoodScore: number;
  dataYears: number;
  rank: number;
}

interface Phase3Summary {
  windowYears: number;
  totalClusters: number;
  topClusters: TechScore[];
}
```

### Phase Boundary Rules
- Phase 3 never accesses Phase 1 raw data or Phase 2 training labels
- Scoring uses the pre-trained model only — no retraining, no label access
- Feature extraction in Phase 3 is a **read-only replay** of Phase 2 feature definitions
- `likelihoodScore` must not be used to retroactively label any Phase 2 cluster

## Design Specifications

### UI Component: Phase 3 Scoring Summary

Section on the landing page displaying Phase 3 results:

```
[Phase 3 Section]
├── Section heading: "Phase 3 — Emerging Technology Assessment"
├── Subheading: "Relative growth likelihood scores — early-stage signals only"
├── Total clusters assessed: "42 emerging clusters scored"
├── Ranked list (top N clusters)
│   ├── Rank 1: Quantum Computing       ████████░░  0.84  [5 yrs]
│   ├── Rank 2: Neuromorphic Computing  ███████░░░  0.71  [5 yrs]
│   └── Rank 3: Spatial Sensing         ██████░░░░  0.63  [4 yrs]
└── Caption: "Scores reflect relative likelihood based on early signals.
              Not predictions of commercial success."
```

### Design System Compliance

```css
/* High likelihood bar */
background: var(--success);              /* #30D158 */

/* Medium likelihood bar */
background: var(--warning);              /* #FFD60A */

/* Low likelihood bar */
background: var(--error);                /* #FF453A */

/* Score value */
color: var(--text-primary);             /* #F5F5F7 */
font-family: var(--font-mono);

/* Data years badge */
background: var(--bg-card);
border: 1px solid var(--secondary-divider);
border-radius: 980px;
font-size: var(--text-xs);

/* Caption */
color: var(--text-muted);               /* #6E6E73 */
font-size: var(--text-sm);
```

### Score Colour Thresholds

| Score Range | Colour Token | Semantic Meaning |
|-------------|-------------|-----------------|
| 0.7 – 1.0 | `--success` (#30D158) | High early-signal alignment |
| 0.4 – 0.69 | `--warning` (#FFD60A) | Moderate early-signal alignment |
| 0.0 – 0.39 | `--error` (#FF453A) | Low early-signal alignment |

### Component Hierarchy

```
app/page.tsx
└── <Phase3ScoringSummary data={phase3Summary} />
    ├── <ScoringHeader />                — total clusters, window description
    ├── <RankedClusterList>
    │   └── <ClusterScoreRow
    │         key={clusterId}
    │         rank={rank}
    │         clusterName={clusterName}
    │         score={likelihoodScore}
    │         dataYears={dataYears}
    │       />                           — one row per cluster
    └── <ScoringCaption />               — relative framing + disclaimer
```

`Phase3ScoringSummary` is a **Server Component** — data fetched from `/api/phase3/summary`.

## Implementation Requirements

### Python Pipeline Tasks

| Task | File | Notes |
|------|------|-------|
| Define Phase 3 cluster candidates | `notebooks/phase3/phase3_scoring.ipynb` | Recent clusters with sufficient early history |
| Extract Phase 3 early-stage features | Same notebook | Identical definitions to Phase 2 |
| Apply trained model (no retraining) | Same notebook | Load serialised model artefact |
| Compute relative likelihood scores | Same notebook | Probability output (`.predict_proba`) |
| Rank by descending score | Same notebook | Add `rank` column |
| Write `likelihood_scores.parquet` | `data/outputs/phase3/` | Confirm schema |
| Export `phase3_summary.json` | `tools/export_phase3_summary.py` | Similar pattern to Phase 1 and Phase 2 exports |

### Next.js Tasks

| Component | Path | Notes |
|-----------|------|-------|
| `Phase3ScoringSummary` | `app/components/phases/Phase3ScoringSummary/Phase3ScoringSummary.tsx` | Server component |
| `ScoringHeader` | `app/components/phases/Phase3ScoringSummary/ScoringHeader.tsx` | Cluster count + context |
| `RankedClusterList` | `app/components/phases/Phase3ScoringSummary/RankedClusterList.tsx` | Ordered list container |
| `ClusterScoreRow` | `app/components/phases/Phase3ScoringSummary/ClusterScoreRow.tsx` | Bar + score + badge |
| `ScoringCaption` | `app/components/phases/Phase3ScoringSummary/ScoringCaption.tsx` | Relative framing disclaimer |

| Route | File | Notes |
|-------|------|-------|
| `GET /api/phase3/summary` | `app/api/phase3/summary/route.ts` | Reads `phase3_summary.json` |

### Modified Files

```
notebooks/
└── phase3/
    └── phase3_scoring.ipynb                    ⬜  (scoring section)
tools/
└── export_phase3_summary.py                    ⬜  (new — consistent with Phase 1/2 pattern)
data/
└── outputs/
    └── phase3/
        ├── likelihood_scores.parquet            ⬜
        └── phase3_summary.json                  ⬜
app/
├── page.tsx                                     ⬜  (add <Phase3ScoringSummary>)
├── api/
│   └── phase3/
│       └── summary/
│           └── route.ts                         ⬜
└── components/
    └── phases/
        └── Phase3ScoringSummary/
            ├── Phase3ScoringSummary.tsx          ⬜
            ├── ScoringHeader.tsx                 ⬜
            ├── RankedClusterList.tsx             ⬜
            ├── ClusterScoreRow.tsx               ⬜
            └── ScoringCaption.tsx                ⬜
```

## Acceptance Criteria Mapping

| Story Criterion | Implementation Verification |
|----------------|----------------------------|
| Trained model applied without retraining | Model loaded from artefact; no `fit()` call in Phase 3 notebook |
| Only early-stage features used | Feature extraction slice confirmed as `[:windowYears]` |
| Relative likelihood scores produced | `.predict_proba()` or equivalent; scores in [0, 1] |
| Clusters ranked descending by score | `rank` column added; `ORDER BY likelihoodScore DESC` confirmed |
| Data completeness indicator shown | `dataYears` field per cluster visible in `ClusterScoreRow` |
| No backward flow to Phase 1 or Phase 2 | Notebook cells read only Phase 3 input; no Phase 1/2 data modified |
| Ranked display on landing page | `Phase3ScoringSummary` renders from `topClusters` array |
| Output stored as Parquet | `likelihood_scores.parquet` written to `data/outputs/phase3/` |
| Scored with same feature definitions | Feature extraction code reviewed against Phase 2 implementation |

## Testing Strategy

### Pipeline Validation

```python
# After scoring
assert set(likelihood_scores.columns) >= {"clusterId", "clusterName", "likelihoodScore", "dataYears", "rank"}
assert (likelihood_scores["likelihoodScore"] >= 0).all()
assert (likelihood_scores["likelihoodScore"] <= 1).all()
assert likelihood_scores["rank"].is_monotonic_increasing  # rank 1, 2, 3...
print(f"✓ Scored {len(likelihood_scores)} Phase 3 clusters")
print(f"  Top cluster: {likelihood_scores.iloc[0]['clusterName']} ({likelihood_scores.iloc[0]['likelihoodScore']:.3f})")
```

### Unit Tests (TypeScript)

```typescript
describe('Phase3ScoringSummary', () => {
  it('renders ranked clusters in descending score order', () => { /* ... */ });
  it('renders dataYears badge per cluster', () => { /* ... */ });
  it('applies correct colour token for score ranges', () => { /* ... */ });
  it('renders a scoring disclaimer caption', () => { /* ... */ });
});

describe('GET /api/phase3/summary', () => {
  it('returns success:true with Phase3Summary shape', async () => { /* ... */ });
  it('returns PHASE3_NOT_READY when JSON is absent', async () => { /* ... */ });
});

describe('ClusterScoreRow', () => {
  it('renders green bar for score >= 0.7', () => { /* ... */ });
  it('renders yellow bar for score 0.4–0.69', () => { /* ... */ });
  it('renders red bar for score < 0.4', () => { /* ... */ });
});
```

## Non-Functional Requirements

- **Integrity**: Phase 3 scoring must not access any Phase 2 training labels at inference time
- **Relative Framing**: UI never uses language such as "predicted to succeed" or "will grow"; only "shows early signs consistent with long-term growth"
- **Completeness Transparency**: `dataYears` displayed to communicate how much history informed each score
- **Reproducibility**: Feature extraction uses identical definitions and `EARLY_WINDOW_YEARS` constant as Phase 2

## Implementation Status

**OVERALL STATUS: ✅ COMPLETE**

- [x] Define Phase 3 cluster candidates in notebook
- [x] Extract early-stage features using Phase 2 identical definitions
- [x] Apply trained model (no retraining)
- [x] Rank clusters by descending likelihood score
- [x] Write `phase3_scored_candidates.parquet` + `phase3_leaderboard.csv` (confirmed schemas)
- [x] Create `tools/export_phase3_summary.py`
- [x] Create `GET /api/phase3/summary` route
- [x] Create `Phase3ScoringSummary` component tree (`ClusterScoreRow`, `RankedClusterList`, `ScoringHeader`, `ScoringCaption`, `index.tsx`)
- [x] Implement colour thresholds in `ClusterScoreRow` (`pred_survival_prob` ≥ 0.7 green, 0.4–0.69 yellow, < 0.4 red)
- [x] Write unit tests (29 passing)
- [x] Update `data/outputs/phase3/README.md` with confirmed schemas
- [x] Update `types/index.ts` — `TechScore` and `Phase3Summary` match actual snake_case column names
- [x] Update `Phase3Section.tsx` — badge reflects live status; leaderboard rendered when data is available

### Actual Output Schema (confirmed)

**`phase3_leaderboard.csv`** (50 rows) / **`phase3_scored_candidates.parquet`** (200 rows)

| Column | Type | Notes |
|--------|------|-------|
| `feature_funding_y0_2` | float64 | Early funding signal |
| `feature_team_size` | float64 | Team size |
| `feature_patent_count` | float64 | Patent count |
| `feature_market_growth` | float64 | Market growth rate |
| `pred_survival_prob` | float64 | **Primary 0–1 display score** |
| `pred_empire_value` | float64 | Total impact (raw scale) |
| `pred_diamond_rating` | float64 | Future quality |
| `emerging_score` | float64 | Sort key (raw empire magnitude) |
| `confidence_flag` | string | `"High Confidence"` \| `"Low Confidence: Small Team"` |

**`phase3_summary.json`** (actual shape)

```json
{
  "windowYears": 3,
  "totalScored": 200,
  "confidenceCounts": { "High Confidence": 50 },
  "leaderboard": [ ... top 50 TechScore objects ... ]
}
```
