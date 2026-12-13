/**
 * @file lib/phase2-run.ts
 * @description Manifest-driven active Phase 2 analytical run resolver.
 *
 * Reads data/outputs/phase2/active_run.json, validates the active run's
 * phase2_manifest.json and phase2_model_metadata.json against the canonical
 * Phase 1 TF-IDF manifest, and fails closed if canonical artifacts are missing
 * or mismatched (never silently falling back to historical Taxonomy A data).
 */

import { existsSync, readFileSync } from 'fs';
import path from 'path';

const PHASE2_ROOT = path.join(process.cwd(), 'data', 'outputs', 'phase2');
const ACTIVE_RUN_CONFIG = path.join(PHASE2_ROOT, 'active_run.json');
const PHASE1_TFIDF_MANIFEST = path.join(
  process.cwd(),
  'data',
  'outputs',
  'phase1',
  'tfidf',
  'phase1_tfidf_manifest.json'
);

export interface Phase2AnchorFailure {
  anchor_year: number;
  test_id: string;
  error: string;
}

export interface ActivePhase2Run {
  phase2RunId: string;
  phase1RunId: string;
  taxonomyTrack: string;
  methodologyPath: string;
  methodologyLabel: string;
  runDir: string;
  inSampleSurvivalAucRoc?: number;
  anchorFailures: Phase2AnchorFailure[];
  files: {
    featuresParquet: string;
    clusterYearMetricsParquet: string;
    focalInferenceCsv: string;
    coefficientsRawCsv: string;
    coefficientsStdCsv: string;
    coefficientsCsv: string;
    performanceCsv: string;
    hypothesisSummaryCsv: string;
    signalSummaryCsv: string;
    anchorInferenceCsv: string;
    anchorResultsCsv: string;
    anchorSummaryCsv: string;
    summaryJson: string;
    manifestJson: string;
    modelMetadataJson: string;
  };
}

export class Phase2RunUnavailableError extends Error {
  readonly code: 'PHASE2_RUN_UNAVAILABLE' | 'TAXONOMY_MISMATCH';
  constructor(code: 'PHASE2_RUN_UNAVAILABLE' | 'TAXONOMY_MISMATCH', message: string) {
    super(message);
    this.name = 'Phase2RunUnavailableError';
    this.code = code;
  }
}

export function resolveActivePhase2Run(): ActivePhase2Run {
  if (!existsSync(ACTIVE_RUN_CONFIG)) {
    throw new Phase2RunUnavailableError(
      'PHASE2_RUN_UNAVAILABLE',
      'Missing data/outputs/phase2/active_run.json; refusing silent fallback to historical Taxonomy A artifacts.'
    );
  }

  let activeCfg: {
    activeRunId?: string;
    runDir?: string;
    expectedTrack?: string;
    expectedPhase1RunId?: string;
    methodologyLabel?: string;
  };
  try {
    activeCfg = JSON.parse(readFileSync(ACTIVE_RUN_CONFIG, 'utf-8'));
  } catch (err) {
    throw new Phase2RunUnavailableError(
      'PHASE2_RUN_UNAVAILABLE',
      `Malformed active_run.json: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const expectedRunId = String(activeCfg.activeRunId ?? '').trim();
  const relDir = String(activeCfg.runDir ?? '').trim();
  const expectedTrack = String(activeCfg.expectedTrack ?? 'tfidf').trim();
  const expectedP1RunId = String(activeCfg.expectedPhase1RunId ?? '').trim();
  const methodologyLabel = String(
    activeCfg.methodologyLabel ?? 'Historical Methodology Reproduction — Path A'
  ).trim();

  if (!expectedRunId || !relDir) {
    throw new Phase2RunUnavailableError(
      'PHASE2_RUN_UNAVAILABLE',
      'active_run.json must specify activeRunId and runDir.'
    );
  }

  const runDir = path.resolve(PHASE2_ROOT, relDir);
  if (!runDir.startsWith(PHASE2_ROOT + path.sep)) {
    throw new Phase2RunUnavailableError(
      'PHASE2_RUN_UNAVAILABLE',
      'Invalid runDir outside data/outputs/phase2.'
    );
  }

  const manifestPath = path.join(runDir, 'phase2_manifest.json');
  const metadataPath = path.join(runDir, 'phase2_model_metadata.json');
  if (!existsSync(manifestPath) || !existsSync(metadataPath)) {
    throw new Phase2RunUnavailableError(
      'PHASE2_RUN_UNAVAILABLE',
      `Canonical Phase 2 run '${expectedRunId}' manifest/metadata missing in ${relDir}.`
    );
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  const metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'));

  if (manifest.phase2RunId !== expectedRunId) {
    throw new Phase2RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 2 run ID mismatch: active_run expects '${expectedRunId}', manifest has '${manifest.phase2RunId}'.`
    );
  }

  if (manifest.taxonomyTrack !== expectedTrack) {
    throw new Phase2RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 2 taxonomy mismatch: expected '${expectedTrack}', manifest has '${manifest.taxonomyTrack}'.`
    );
  }

  if (expectedP1RunId && manifest.phase1RunId !== expectedP1RunId) {
    throw new Phase2RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 1/Phase 2 run ID mismatch: expected '${expectedP1RunId}', Phase 2 manifest links '${manifest.phase1RunId}'.`
    );
  }

  // Cross-verify against canonical Phase 1 TF-IDF manifest when present
  if (existsSync(PHASE1_TFIDF_MANIFEST)) {
    const p1Manifest = JSON.parse(readFileSync(PHASE1_TFIDF_MANIFEST, 'utf-8'));
    const actualP1RunId = `v2-${p1Manifest.track}-${p1Manifest.timestamp}`;
    if (manifest.phase1RunId !== actualP1RunId) {
      throw new Phase2RunUnavailableError(
        'TAXONOMY_MISMATCH',
        `Phase 2 run '${expectedRunId}' links to '${manifest.phase1RunId}', which does not match canonical Phase 1 '${actualP1RunId}'.`
      );
    }
  }

  const inSampleAuc =
    typeof metadata?.metrics?.inSampleSurvivalAucRoc === 'number'
      ? metadata.metrics.inSampleSurvivalAucRoc
      : undefined;

  const anchorFailures: Phase2AnchorFailure[] = Array.isArray(manifest.anchorFailures)
    ? manifest.anchorFailures
    : [];

  return {
    phase2RunId: String(manifest.phase2RunId),
    phase1RunId: String(manifest.phase1RunId),
    taxonomyTrack: String(manifest.taxonomyTrack),
    methodologyPath: String(manifest.methodologyPath ?? 'pathA_reproduction'),
    methodologyLabel,
    runDir,
    inSampleSurvivalAucRoc: inSampleAuc,
    anchorFailures,
    files: {
      featuresParquet: path.join(runDir, 'phase2_features.parquet'),
      clusterYearMetricsParquet: path.join(runDir, 'phase2_cluster_year_citation_metrics.parquet'),
      focalInferenceCsv: path.join(runDir, 'phase2_focal_inference.csv'),
      coefficientsRawCsv: path.join(runDir, 'phase2_coefficients_raw.csv'),
      coefficientsStdCsv: path.join(runDir, 'phase2_coefficients_standardized.csv'),
      coefficientsCsv: path.join(runDir, 'phase2_coefficients.csv'),
      performanceCsv: path.join(runDir, 'phase2_performance.csv'),
      hypothesisSummaryCsv: path.join(runDir, 'phase2_hypothesis_summary.csv'),
      signalSummaryCsv: path.join(runDir, 'phase2_signal_summary.csv'),
      anchorInferenceCsv: path.join(runDir, 'phase2_anchor_inference.csv'),
      anchorResultsCsv: path.join(runDir, 'phase2_anchor_results.csv'),
      anchorSummaryCsv: path.join(runDir, 'phase2_anchor_summary.csv'),
      summaryJson: path.join(runDir, 'phase2_summary.json'),
      manifestJson: manifestPath,
      modelMetadataJson: metadataPath,
    },
  };
}
