---
applyTo: '**'
---

# Code Quality Standards

## Purpose
Establish consistent coding practices and quality standards to ensure maintainable, readable, reproducible, and reliable code across the capstone project.

This project is a research-oriented analytical pipeline (patent text → clustering → time-series features → interpretable modeling → relative scoring). Code quality standards prioritise:
- Reproducibility
- Interpretability
- Traceability from outputs back to raw data
- Prevention of data leakage across phases
- Minimal, honest UI feedback (progress + processing states)

## Project-Wide Principles

### Reproducibility by Default
- Use deterministic preprocessing and modeling where possible.
- Set and document random seeds for vectorisation/embedding (if applicable), clustering, train/test splits, and model training.
- Log versions for key dependencies.

### Phase Integrity and Leakage Prevention
- Phase outputs are immutable inputs to subsequent phases.
- Never use future information when computing early-stage features.
- Historical labels are derived post hoc and must not leak into Phase 1 or feature engineering.

### Traceability and Explainability
- Every feature used in Phase 2/3 must be traceable to a defined early-stage time window, a clear definition, and tested code.

### Minimal UI and Honest Loading States
- Loading/progress indicators communicate real processing only.
- Cursor/pointer states may indicate active computation.
- Avoid fake loading animations.

## TypeScript Standards

### Type Safety

Explicit Typing

    // Good - Explicit return types for phase functions
    export async function loadPatentDataset(): Promise<PatentRecord[]> {
      const response = await fetch('/api/patents');
      const data = (await response.json()) as unknown;
      return parsePatentRecords(data);
    }

    // Good - Domain types are explicit and phase-aligned
    export interface PatentRecord {
      patentId: string;
      title: string;
      abstract: string;
      publicationYear: number;
    }

    export interface ClusterAssignment {
      patentId: string;
      clusterId: string;
    }

    export interface TechTimeSeriesPoint {
      year: number;
      patentCount: number;
    }

    export interface EarlyStageFeatures {
      clusterId: string;
      earlyGrowthRate: number;
      growthVolatility: number;
      initialTechSize: number;
      windowYears: number;
    }

    // Avoid - any
    function processData(data: any) { /* ... */ }

    // Good - unknown + validation
    function parsePatentRecords(data: unknown): PatentRecord[] {
      if (!Array.isArray(data)) throw new Error('Invalid dataset shape');
      return data.map(toPatentRecord);
    }

Type Inference

    // Let TypeScript infer when obvious
    const windowYears = 5;          // number
    const threshold = 0.7;          // number

    // Explicit for empty arrays
    const records: PatentRecord[] = [];
    const assignments: ClusterAssignment[] = [];

Utility Types

    type PartialPatent = Partial<PatentRecord>;
    type PatentIdentity = Pick<PatentRecord, 'patentId' | 'publicationYear'>;
    type PatentWithoutAbstract = Omit<PatentRecord, 'abstract'>;
    type ReadonlyFeatures = Readonly<EarlyStageFeatures>;

### Null Handling

    // Optional chaining
    const year = record?.publicationYear;

    // Nullish coalescing
    const abstractText = record.abstract ?? '';

    // Type guards
    export function isPatentRecord(obj: unknown): obj is PatentRecord {
      return (
        typeof obj === 'object' &&
        obj !== null &&
        'patentId' in obj &&
        'title' in obj &&
        'abstract' in obj &&
        'publicationYear' in obj
      );
    }

## React and Next.js Standards

### Component Philosophy (Capstone UI)
- UI is minimal and insight-focused.
- Components reflect phases: DatasetIntro, Phase1ClusteringSummary, Phase2DriversSummary, Phase3ScoringSummary.
- Prefer Server Components; use Client Components only for progress indicators, simple parameters, or local UI state.

### Component Structure

    interface DatasetIntroProps {
      sourceName: string;
      timeCoverage: { start: number; end: number };
      fieldsUsed: Array<'title' | 'abstract' | 'publicationYear'>;
    }

    export default function DatasetIntro({
      sourceName,
      timeCoverage,
      fieldsUsed,
    }: DatasetIntroProps) {
      return (
        <section>
          <h2>Dataset</h2>
          <p>Source: {sourceName}</p>
          <p>Coverage: {timeCoverage.start}–{timeCoverage.end}</p>
          <p>Fields: {fieldsUsed.join(', ')}</p>
        </section>
      );
    }

### Server vs Client Components

    // Server Component (default)
    export default async function Phase1Page() {
      const summary = await fetchPhase1Summary();
      return <Phase1ClusteringSummary summary={summary} />;
    }

    // Client Component - only when interactivity is required
    'use client';

    import { useState } from 'react';

    export default function ProgressBar({ percent }: { percent: number }) {
      return (
        <div aria-label="loading-progress">
          <div style={{ width: `${percent}%` }} />
          <span>{percent}%</span>
        </div>
      );
    }

### Hooks Best Practices

useState

    const [loadingPercent, setLoadingPercent] = useState<number>(0);
    const [isProcessing, setIsProcessing] = useState<boolean>(false);

useEffect

    useEffect(() => {
      let cancelled = false;

      async function runPhase1() {
        setIsProcessing(true);
        try {
          const result = await startPhase1Job({
            onProgress: (p) => !cancelled && setLoadingPercent(p),
          });
          // handle result
        } finally {
          !cancelled && setIsProcessing(false);
        }
      }

      runPhase1();
      return () => {
        cancelled = true;
      };
    }, []);

Custom Hooks

    function useProcessingCursor(isProcessing: boolean) {
      useEffect(() => {
        document.body.style.cursor = isProcessing ? 'progress' : 'default';
        return () => {
          document.body.style.cursor = 'default';
        };
      }, [isProcessing]);
    }

## Data and Modeling Code Standards (Capstone-Specific)

### Phase Boundaries as Code Boundaries
- Each phase must be a separate module with explicit input/output types.
- Phase functions must not reach into other phases’ internals.

    // Phase 2 accepts time series and produces early-stage features only
    export function extractEarlyStageFeatures(
      seriesByCluster: Record<string, TechTimeSeriesPoint[]>,
      windowYears: number
    ): EarlyStageFeatures[] {
      return [];
    }

### Feature Window Discipline
- Early-stage must be parameterised and explicit (e.g. first N years).
- Never hide windows in code.

    export const EARLY_WINDOW_YEARS = 5;

### Interpretability Over Cleverness
- Prefer readable implementations over clever one-liners.
- Avoid magic numbers; define constants and state intent.

## Code Style Guidelines

### Naming Conventions (Domain-Aligned)
- Phases: PascalCase (Phase1Clustering, Phase2Drivers, Phase3Scoring)
- Domain types: PascalCase (PatentRecord, EarlyStageFeatures)
- Functions: camelCase (clusterPatents, labelGrowthPattern, scoreEmergingTechnologies)
- Constants: UPPER_SNAKE_CASE (EARLY_WINDOW_YEARS, MIN_CLUSTER_SIZE)

### Boolean Naming

    const isProcessing = true;
    const hasEnoughHistory = series.length >= EARLY_WINDOW_YEARS;
    const canScore = features.length > 0;

### Function Naming

    function introduceDataset() {}
    function cleanAndNormalizeText() {}
    function computeTimeSeries() {}
    function extractEarlyStageFeatures() {}
    function trainInterpretableModel() {}
    function scoreEmergingTechnologies() {}

## Error Handling

### Structured Results for UI
- Phase functions return structured results for UI.
- UI should not display stack traces.

    export interface Result<T> {
      success: boolean;
      data?: T;
      error?: { code: string; message: string };
    }

    export async function runPhase2(): Promise<Result<{ features: EarlyStageFeatures[] }>> {
      try {
        return { success: true, data: { features: [] } };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        return { success: false, error: { code: 'PHASE2_FAILED', message } };
      }
    }

## Code Organization

### Import Order
1) React and Next.js
2) Third-party
3) Internal absolute imports
4) Types (import type)
5) Relative imports

    import { useEffect, useMemo, useState } from 'react';
    import { z } from 'zod';
    import { EARLY_WINDOW_YEARS } from '@/constants/analysis';
    import type { PatentRecord, EarlyStageFeatures } from '@/types/domain';

### File Structure (Phase-Oriented)

    src/
    ├── data/
    │   ├── datasetIntro/
    │   ├── loaders/
    │   └── validators/
    ├── phase1_clustering/
    │   ├── preprocessing/
    │   ├── vectorization/
    │   ├── clustering/
    │   └── outputs/
    ├── phase2_growth_drivers/
    │   ├── labeling/
    │   ├── feature_engineering/
    │   ├── modeling/
    │   └── interpretability/
    ├── phase3_assessment/
    │   ├── scoring/
    │   └── ranking/
    ├── ui/
    │   ├── components/
    │   └── states/
    └── tests/

## Comments and Documentation

### When to Comment
- Comment the why behind feature choices (e.g. early-window definition).
- Document assumptions (time coverage, missing years).
- State leakage protections explicitly.

    // Using first N years only to avoid future-information leakage
    const earlyWindow = series.slice(0, windowYears);

### JSDoc for Key Public Functions

    /**
     * Extracts early-stage features using the first N years only.
     * Prevents future-information leakage for Phase 2 training and Phase 3 scoring.
     */
    export function extractEarlyStageFeatures(/* ... */) { /* ... */ }

## Testing Standards

### Priorities (Capstone-Specific)
1) Feature correctness (growth rate, volatility, initial size)
2) Leakage prevention (early window discipline)
3) Determinism (seeded outputs stable)
4) Data validation (schema checks)

    it('should compute early-stage features using only first N years', () => {
      // Arrange a series with 10 years
      // Assert only first N affects output
    });

## Git Commit Standards

### Commit Message Format
    <type>(<scope>): <subject>

### Types
feat, fix, docs, style, refactor, perf, test, chore

### Scopes (Recommended)
data, phase1, phase2, phase3, ui, tests, docs

Examples

    feat(phase1): add clustering output schema
    fix(phase2): enforce early window slice to prevent leakage
    test(features): add volatility unit tests
    docs(data): describe PatentView source and coverage

## Code Review Checklist (Capstone-Specific)
- [ ] Code compiles without errors or warnings
- [ ] All tests pass
- [ ] No any types (use unknown + validation)
- [ ] Phase boundaries respected (no cross-phase coupling)
- [ ] Early-stage window explicit and enforced
- [ ] No future-data leakage in features or scoring
- [ ] Deterministic seeds set where applicable
- [ ] Structured error handling implemented
- [ ] Loading/progress indicators reflect real processing
- [ ] Cursor/pointer state indicates active computation only
- [ ] Feature logic documented and traceable
- [ ] No sensitive data exposed
