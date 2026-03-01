# Implementation Plan 09 — Phase 1 Web Layer Gap Closure

## Status: Ready to Implement

## Objective

Close the gap between Phase 1 notebook outputs and what the web layer currently surfaces.
The notebook produces three outputs that are not yet displayed:

1. **`top_terms_by_cluster_tfidf.parquet`** — top 15 descriptive TF-IDF terms per cluster (highest analytical value)
2. **`yearly_cluster_share_stacked_area_v1.png`** — stacked area chart of temporal cluster share (1976–2025)
3. **`svd_3d_scatter_clusters_v1.png`** — SVD scatter plot of cluster separation

This plan addresses all three gaps and adds a pipeline configuration strip.

---

## Confirmed Gap Analysis

### What the notebook produces (all confirmed in `data/outputs/phase1/`)

| File | Schema | Currently Surfaced? |
|------|--------|:---:|
| `cluster_assignments.parquet` | `patent_id`, `year`, `clusterId`, `clusterName`, `title` | ✅ |
| `growth_series.parquet` | `clusterId`, `year`, `count` | ✅ |
| `cluster_names_v2_tfidf.parquet` | `cluster_label`, `cluster_name_v2` | ✅ (via assignments) |
| `top_terms_by_cluster_tfidf.parquet` | `cluster_id` (int32), `n_docs` (int64), `top_terms` (list\[str\]) | ❌ Never read |
| `yearly_cluster_share_stacked_area_v1.png` | PNG static chart | ❌ Not served |
| `svd_3d_scatter_clusters_v1.png` | PNG scatter | ❌ Not served |

### `top_terms` column format (confirmed by inspection)

Each `top_terms` value is a Python list of strings with embedded scores:

```
["signal (1895.21)", "amplifier (1800.76)", "circuit (1611.69)", ...]
```

The score suffix `(score)` must be stripped when surfacing terms in the UI.

---

## Task List

### Task 1 — Update `ClusterSummary` type

**File:** `types/index.ts`

Add `topTerms` field to `ClusterSummary`:

```typescript
export interface ClusterSummary {
  clusterId: number;
  clusterName: string;
  totalPatents: number;
  startYear: number;
  endYear: number;
  growthSeries: TechTimeSeriesPoint[];
  /**
   * Top 15 descriptive TF-IDF terms for this cluster, derived from
   * top_terms_by_cluster_tfidf.parquet. Scores stripped — terms only.
   */
  topTerms: string[];
}
```

---

### Task 2 — Update `export_phase1_summary.py`

**File:** `tools/export_phase1_summary.py`

Add a `--top-terms` CLI arg (default: `data/outputs/phase1/top_terms_by_cluster_tfidf.parquet`)
and merge top terms into each cluster object.

Key logic:

```python
import ast, re

DEFAULT_TOP_TERMS = REPO_ROOT / "data/outputs/phase1/top_terms_by_cluster_tfidf.parquet"

# In export_summary():
tt = pd.read_parquet(top_terms_path, columns=["cluster_id", "top_terms"])

def parse_top_terms(raw) -> list[str]:
    """Parse list of 'term (score)' strings → clean term strings only."""
    if isinstance(raw, list):
        terms = raw
    elif isinstance(raw, str):
        try:
            terms = ast.literal_eval(raw)
        except Exception:
            return []
    else:
        return []
    # Strip trailing " (score)" from each term
    return [re.sub(r'\s*\(\d+\.?\d*\)\s*$', '', t).strip() for t in terms if t]

top_terms_lookup: dict[int, list[str]] = {
    int(row["cluster_id"]): parse_top_terms(row["top_terms"])
    for _, row in tt.iterrows()
}

# In cluster loop — add topTerms to each cluster dict:
clusters.append({
    ...existing fields...,
    "topTerms": top_terms_lookup.get(int(cluster_id), []),
})
```

---

### Task 3 — Update `lib/phase1-service.ts`

**File:** `lib/phase1-service.ts`

Add a DuckDB query for `top_terms_by_cluster_tfidf.parquet` and join into `ClusterSummary`.

> **Note:** The `top_terms` column is stored as a Python list literal (string). DuckDB reads it as a `VARCHAR`. Must parse in TypeScript after retrieval (same `re.sub` logic as the Python script, adapted to TS).

Addition to the live DuckDB path (alongside the existing `growth_series` + `cluster_assignments` queries):

```typescript
// Query top terms - one row per cluster
const topTermsRows = await db.all(`
  SELECT cluster_id, top_terms
  FROM read_parquet('${topTermsPath}')
`);

// Build lookup: clusterId → string[]
const topTermsMap = new Map<number, string[]>();
for (const row of topTermsRows) {
  const parsed = parseTopTerms(String(row.top_terms ?? ''));
  topTermsMap.set(Number(row.cluster_id), parsed);
}

// Helper (add to top of file or lib/utils.ts)
function parseTopTerms(raw: string): string[] {
  // raw looks like: ['signal (1895.21)', 'amplifier (1800.76)', ...]
  try {
    // Strip Python list literal delimiters and parse
    const cleaned = raw.replace(/^\[|\]$/g, '').split(',');
    return cleaned
      .map(s => s.trim().replace(/^['"]|['"]$/g, '').replace(/\s*\(\d+\.?\d*\)\s*$/, '').trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}
```

For the **JSON-first path**, `topTerms` is already in the JSON after Task 2:

```typescript
const summary: Phase1Summary = JSON.parse(raw);
// topTerms is already populated in each cluster object
```

---

### Task 4 — Regenerate `phase1_summary.json`

**Command:**

```bash
python tools/export_phase1_summary.py
```

Verify:
- Each cluster object includes `"topTerms": ["signal", "amplifier", ...]`
- File size increases (expected: from ~2 MB to ~3 MB)
- `totalClusters` still 200

---

### Task 5 — Create `ClusterTermsTags.tsx` component

**File:** `app/components/phases/Phase1ClusteringSummary/ClusterTermsTags.tsx`

Renders the top terms for a cluster as pills.

```tsx
'use client';

interface ClusterTermsTagsProps {
  terms: string[];
  maxVisible?: number;
}

export default function ClusterTermsTags({ terms, maxVisible = 8 }: ClusterTermsTagsProps) {
  if (!terms || terms.length === 0) return null;
  const visible = terms.slice(0, maxVisible);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
      {visible.map((term) => (
        <span
          key={term}
          style={{
            background: 'rgba(41,151,255,0.1)',
            border: '1px solid rgba(41,151,255,0.25)',
            color: '#2997ff',
            borderRadius: '980px',
            padding: '3px 10px',
            fontSize: '0.6875rem',
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
          }}
        >
          {term}
        </span>
      ))}
    </div>
  );
}
```

---

### Task 6 — Wire `ClusterTermsTags` into Phase 1 cluster display

**File:** `app/components/phases/Phase1ClusteringSummary/index.tsx`

The current component passes `clusters` to `ChartPair`. The top-terms display should appear in a cluster summary list below the charts.

Option A (minimal): Render a scrollable list of the top 10 clusters by patent count with their term tags below the ChartPair.

Option B (within existing ChartPair): Pass `showTerms` prop to `ChartPair` and render term pills under each cluster bar.

**Recommended approach: Option A** — new `ClusterTermsList` sub-section within `index.tsx`, below the chart.

Add after `<ChartPair>`:

```tsx
import ClusterTermsTags from './ClusterTermsTags';

// Below ChartPair block — top 10 clusters × terms
<section style={{ marginTop: '48px' }}>
  <p style={{ color: '#a1a1a6', fontSize: '0.8125rem', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
    Top Cluster Descriptors
  </p>
  <div style={{ display: 'grid', gap: '12px' }}>
    {summary.clusters.slice(0, 10).map((c) => (
      <div key={c.clusterId} style={{ background: '#2c2c2e', borderRadius: '12px', padding: '14px 16px', border: '1px solid #3a3a3c' }}>
        <p style={{ color: '#f5f5f7', fontWeight: 500, fontSize: '0.9375rem', margin: 0 }}>
          {c.clusterName}
        </p>
        <p style={{ color: '#6e6e73', fontSize: '0.75rem', margin: '4px 0 0' }}>
          {c.totalPatents.toLocaleString()} patents · {c.startYear}–{c.endYear}
        </p>
        <ClusterTermsTags terms={c.topTerms ?? []} maxVisible={8} />
      </div>
    ))}
  </div>
</section>
```

---

### Task 7 — Serve static PNG charts

**Step 7a — Copy PNGs to `public/`**

```bash
# Run once, or add to export script
mkdir -p public/phase1
cp data/outputs/phase1/yearly_cluster_share_stacked_area_v1.png public/phase1/
cp data/outputs/phase1/svd_3d_scatter_clusters_v1.png public/phase1/
```

**Step 7b — Add a chart panel in `Phase1Section.tsx`**

Add a new viewport-height section after the live clustering results panel:

```tsx
{/* Temporal Cluster Evolution Chart */}
<div style={{
  background: '#1d1d1f',
  padding: '48px 24px',
  minHeight: 'calc(100vh - 52px)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}}>
  <div style={{ maxWidth: '1200px', width: '100%' }}>
    <p style={{ color: '#a1a1a6', fontSize: '0.8125rem', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px' }}>
      Phase 1 · Growth Visualisation
    </p>
    <h2 style={{ color: '#f5f5f7', fontSize: '2rem', fontWeight: 600, marginBottom: '8px' }}>
      Technology Cluster Share Over Time
    </h2>
    <p style={{ color: '#6e6e73', fontSize: '1rem', marginBottom: '32px', maxWidth: '640px' }}>
      Yearly patent share of the top 10 technology clusters, 1976–2025.
      Each band represents one cluster's relative contribution to annual filings.
    </p>
    <Image
      src="/phase1/yearly_cluster_share_stacked_area_v1.png"
      alt="Stacked area chart of top 10 technology clusters by yearly patent share 1976–2025"
      width={1100}
      height={550}
      style={{ borderRadius: '12px', width: '100%', height: 'auto', border: '1px solid #3a3a3c' }}
      priority={false}
    />
  </div>
</div>
```

---

### Task 8 — Add pipeline configuration strip to methodology panel

**File:** `app/components/pages/Phase1Section.tsx`

Add a config strip to the existing methodology section. This is static data — no new file required.

```tsx
{/* Pipeline Configuration — static strip */}
<div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '24px' }}>
  {[
    { label: 'K', value: '200 clusters' },
    { label: 'Algorithm', value: 'MiniBatchKMeans' },
    { label: 'Features', value: 'TF-IDF 100k' },
    { label: 'SVD dims', value: '200' },
    { label: 'Seed', value: '42' },
    { label: 'Labels', value: 'Gemini 2.5 Flash' },
  ].map(({ label, value }) => (
    <span key={label} style={{
      background: 'rgba(41,151,255,0.08)',
      border: '1px solid rgba(41,151,255,0.2)',
      color: '#a1a1a6',
      borderRadius: '8px',
      padding: '6px 12px',
      fontSize: '0.8125rem',
    }}>
      <span style={{ color: '#f5f5f7', fontWeight: 500 }}>{label}</span>
      <span style={{ margin: '0 4px', color: '#3a3a3c' }}>·</span>
      {value}
    </span>
  ))}
</div>
```

---

### Task 9 — Unit tests

**File:** `__tests__/unit/Phase1ClusteringSummary.test.tsx`

Add tests for:
- `ClusterTermsTags` renders pills for all terms up to `maxVisible`
- `ClusterTermsTags` renders nothing when `terms` is empty
- `ClusterTermsTags` respects `maxVisible` — does not overflow
- `Phase1ClusteringSummary` renders cluster term pills when `topTerms` is populated

**File:** `__tests__/unit/phase1-service.test.ts`

Add test for `parseTopTerms` helper:
- Strips score suffix correctly: `"signal (1895.21)"` → `"signal"`
- Handles empty list gracefully
- Handles malformed string without throwing

---

## File Change Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `types/index.ts` | Edit | Add `topTerms: string[]` to `ClusterSummary` |
| `tools/export_phase1_summary.py` | Edit | Read top_terms parquet, strip scores, merge into cluster JSON |
| `data/outputs/phase1/phase1_summary.json` | Regenerated | Includes `topTerms` in each cluster |
| `lib/phase1-service.ts` | Edit | Add top_terms DuckDB query; add `parseTopTerms` helper |
| `app/components/phases/Phase1ClusteringSummary/ClusterTermsTags.tsx` | Create | New tag-pill component for cluster terms |
| `app/components/phases/Phase1ClusteringSummary/index.tsx` | Edit | Add `ClusterTermsList` section below ChartPair |
| `public/phase1/yearly_cluster_share_stacked_area_v1.png` | Copy | Serve static chart |
| `public/phase1/svd_3d_scatter_clusters_v1.png` | Copy | Serve scatter chart |
| `app/components/pages/Phase1Section.tsx` | Edit | Add chart panel + pipeline config strip |
| `__tests__/unit/Phase1ClusteringSummary.test.tsx` | Edit | Add top-terms rendering tests |
| `__tests__/unit/phase1-service.test.ts` | Edit | Add `parseTopTerms` unit tests |

---

## Implementation Order

1. Task 1 — `types/index.ts` (unblocks everything else)
2. Task 2 — `export_phase1_summary.py`
3. Task 4 — Regenerate JSON (validates Task 2)
4. Task 3 — `lib/phase1-service.ts`
5. Task 5 — `ClusterTermsTags.tsx`
6. Task 6 — Wire into `Phase1ClusteringSummary/index.tsx`
7. Task 7 — Copy PNGs + add chart panel in `Phase1Section.tsx`
8. Task 8 — Pipeline config strip in `Phase1Section.tsx`
9. Task 9 — Tests
10. Run `npm test` and `npx tsc --noEmit` to verify zero errors

---

## Acceptance Criteria

- [ ] `ClusterSummary` type includes `topTerms: string[]`
- [ ] `phase1_summary.json` clusters each include a non-empty `topTerms` array
- [ ] Phase 1 web page displays keyword pill tags for each cluster in the top-10 list
- [ ] Stacked area chart image is visible in a dedicated Phase 1 section panel
- [ ] Pipeline configuration strip (K, Algorithm, Features, SVD dims, Seed, Labels) is displayed in the methodology panel
- [ ] All existing tests continue to pass
- [ ] New tests for `ClusterTermsTags` and `parseTopTerms` pass
- [ ] `npx tsc --noEmit` reports zero errors
- [ ] No `topTerms: undefined` errors at runtime (service + JSON both populate the field)
