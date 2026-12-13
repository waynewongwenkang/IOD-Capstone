/**
 * @file lib/phase3-run.ts
 * @description Manifest-driven active Phase 3 analytical run resolver.
 *
 * Reads data/outputs/phase3/active_run.json, validates the active run's
 * phase3_manifest.json and phase3_model_metadata.json against the canonical
 * Phase 1 TF-IDF manifest and active Phase 2 run, and fails closed if
 * canonical artifacts are missing or mismatched (never silently falling back
 * to historical Taxonomy A data).
 */

import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { resolveActivePhase2Run, Phase2RunUnavailableError } from './phase2-run';

const PHASE3_ROOT = path.join(process.cwd(), 'data', 'outputs', 'phase3');
const ACTIVE_RUN_CONFIG = path.join(PHASE3_ROOT, 'active_run.json');
const PHASE1_TFIDF_MANIFEST = path.join(
  process.cwd(),
  'data',
  'outputs',
  'phase1',
  'tfidf',
  'phase1_tfidf_manifest.json'
);

export interface ActivePhase3Run {
  phase3RunId: string;
  phase2RunId: string;
  phase1RunId: string;
  taxonomyTrack: string;
  methodologyPath: string;
  methodologyLabel: string;
  runDir: string;
  scoringWindow: number[];
  volatilityDdofHistorical: number;
  ddof0VsDdof1Impact?: {
    clustersWithChangedRank: number;
    totalClusters: number;
    maxAbsRankDelta: number;
    spearmanRho: number;
  };
  inSampleTrainingSurvivalAucRoc?: number;
  embeddingModel: {
    name: string;
    dim: number;
    pooling: string;
    normalize: boolean;
  };
  limitations: string[];
  files: {
    scoredClustersParquet: string;
    simScoringBaseParquet: string;
    searchBaseParquet: string;
    clusterEmbeddingsParquet: string;
    leaderboardCsv: string;
    modelCoefficientsCsv: string;
    survivalRocPointsCsv: string;
    trainingSummaryJson: string;
    summaryJson: string;
    methodsCardMd: string;
    manifestJson: string;
    modelMetadataJson: string;
  };
}

export class Phase3RunUnavailableError extends Error {
  readonly code: 'PHASE3_RUN_UNAVAILABLE' | 'TAXONOMY_MISMATCH';
  constructor(code: 'PHASE3_RUN_UNAVAILABLE' | 'TAXONOMY_MISMATCH', message: string) {
    super(message);
    this.name = 'Phase3RunUnavailableError';
    this.code = code;
  }
}

export function resolveActivePhase3Run(): ActivePhase3Run {
  if (!existsSync(ACTIVE_RUN_CONFIG)) {
    throw new Phase3RunUnavailableError(
      'PHASE3_RUN_UNAVAILABLE',
      'Missing data/outputs/phase3/active_run.json; refusing silent fallback to historical Taxonomy A artifacts.'
    );
  }

  let activeCfg: {
    activeRunId?: string;
    runDir?: string;
    expectedTrack?: string;
    expectedPhase1RunId?: string;
    expectedPhase2RunId?: string;
    expectedEmbeddingModel?: string;
    expectedEmbeddingDim?: number;
    methodologyLabel?: string;
  };
  try {
    activeCfg = JSON.parse(readFileSync(ACTIVE_RUN_CONFIG, 'utf-8'));
  } catch (err) {
    throw new Phase3RunUnavailableError(
      'PHASE3_RUN_UNAVAILABLE',
      `Malformed data/outputs/phase3/active_run.json: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const expectedRunId = String(activeCfg.activeRunId ?? '').trim();
  const relDir = String(activeCfg.runDir ?? '').trim();
  const expectedTrack = String(activeCfg.expectedTrack ?? 'tfidf').trim();
  const expectedP1RunId = String(activeCfg.expectedPhase1RunId ?? '').trim();
  const expectedP2RunId = String(activeCfg.expectedPhase2RunId ?? '').trim();
  const expectedEmbedModel = String(activeCfg.expectedEmbeddingModel ?? 'Xenova/all-MiniLM-L6-v2').trim();
  const expectedEmbedDim = Number(activeCfg.expectedEmbeddingDim ?? 384);
  const methodologyLabel = String(
    activeCfg.methodologyLabel ?? 'Historical Methodology Reproduction — Path A'
  ).trim();

  if (!expectedRunId || !relDir) {
    throw new Phase3RunUnavailableError(
      'PHASE3_RUN_UNAVAILABLE',
      'data/outputs/phase3/active_run.json must specify activeRunId and runDir.'
    );
  }

  const runDir = path.resolve(PHASE3_ROOT, relDir);
  if (!runDir.startsWith(PHASE3_ROOT + path.sep)) {
    throw new Phase3RunUnavailableError(
      'PHASE3_RUN_UNAVAILABLE',
      'Invalid runDir outside data/outputs/phase3.'
    );
  }

  const manifestPath = path.join(runDir, 'phase3_manifest.json');
  const metadataPath = path.join(runDir, 'phase3_model_metadata.json');
  if (!existsSync(manifestPath) || !existsSync(metadataPath)) {
    throw new Phase3RunUnavailableError(
      'PHASE3_RUN_UNAVAILABLE',
      `Canonical Phase 3 run '${expectedRunId}' manifest/metadata missing in ${relDir}.`
    );
  }

  let manifest: Record<string, unknown>;
  let metadata: Record<string, unknown>;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'));
  } catch (err) {
    throw new Phase3RunUnavailableError(
      'PHASE3_RUN_UNAVAILABLE',
      `Malformed Phase 3 manifest or metadata: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (manifest.phase3RunId !== expectedRunId) {
    throw new Phase3RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 3 run ID mismatch: active_run expects '${expectedRunId}', manifest has '${String(manifest.phase3RunId)}'.`
    );
  }

  if (manifest.taxonomyTrack !== expectedTrack) {
    throw new Phase3RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 3 taxonomy mismatch: expected '${expectedTrack}', manifest has '${String(manifest.taxonomyTrack)}'.`
    );
  }

  if (expectedP1RunId && manifest.phase1RunId !== expectedP1RunId) {
    throw new Phase3RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 1/Phase 3 run ID mismatch: expected '${expectedP1RunId}', Phase 3 manifest links '${String(manifest.phase1RunId)}'.`
    );
  }

  if (expectedP2RunId && manifest.phase2RunId !== expectedP2RunId) {
    throw new Phase3RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 2/Phase 3 run ID mismatch: expected '${expectedP2RunId}', Phase 3 manifest links '${String(manifest.phase2RunId)}'.`
    );
  }

  // Validate model metadata alignment with manifest
  if (
    metadata.phase3RunId !== manifest.phase3RunId ||
    metadata.phase2RunId !== manifest.phase2RunId ||
    metadata.phase1RunId !== manifest.phase1RunId ||
    metadata.taxonomyTrack !== manifest.taxonomyTrack
  ) {
    throw new Phase3RunUnavailableError(
      'TAXONOMY_MISMATCH',
      'Phase 3 model metadata identity does not match phase3_manifest.json.'
    );
  }

  // Validate embedding model metadata compatibility
  const embedMeta = (manifest.embeddingModel ?? {}) as Record<string, unknown>;
  if (
    String(embedMeta.name ?? '') !== expectedEmbedModel ||
    Number(embedMeta.dim ?? 0) !== expectedEmbedDim ||
    String(embedMeta.pooling ?? '') !== 'mean' ||
    embedMeta.normalize !== true
  ) {
    throw new Phase3RunUnavailableError(
      'TAXONOMY_MISMATCH',
      `Phase 3 embedding metadata mismatch: expected ${expectedEmbedModel} (${expectedEmbedDim}d, mean, normalized).`
    );
  }

  // Cross-verify against canonical Phase 1 TF-IDF manifest when present
  if (existsSync(PHASE1_TFIDF_MANIFEST)) {
    const p1Manifest = JSON.parse(readFileSync(PHASE1_TFIDF_MANIFEST, 'utf-8'));
    const actualP1RunId = `v2-${p1Manifest.track}-${p1Manifest.timestamp}`;
    if (manifest.phase1RunId !== actualP1RunId) {
      throw new Phase3RunUnavailableError(
        'TAXONOMY_MISMATCH',
        `Phase 3 run '${expectedRunId}' links to '${String(manifest.phase1RunId)}', which does not match canonical Phase 1 '${actualP1RunId}'.`
      );
    }
  }

  // Cross-verify against active Phase 2 run
  try {
    const p2Run = resolveActivePhase2Run();
    if (manifest.phase2RunId !== p2Run.phase2RunId || manifest.taxonomyTrack !== p2Run.taxonomyTrack) {
      throw new Phase3RunUnavailableError(
        'TAXONOMY_MISMATCH',
        `Phase 3 run '${expectedRunId}' (Phase 2 link '${String(manifest.phase2RunId)}', track '${String(manifest.taxonomyTrack)}') is incompatible with active Phase 2 run '${p2Run.phase2RunId}' (track '${p2Run.taxonomyTrack}').`
      );
    }
  } catch (err) {
    if (err instanceof Phase3RunUnavailableError) throw err;
    if (err instanceof Phase2RunUnavailableError) {
      throw new Phase3RunUnavailableError(
        err.code === 'TAXONOMY_MISMATCH' ? 'TAXONOMY_MISMATCH' : 'PHASE3_RUN_UNAVAILABLE',
        `Active Phase 2 run check failed during Phase 3 resolution: ${err.message}`
      );
    }
    throw err;
  }

  const files = {
    scoredClustersParquet: path.join(runDir, 'phase3_scored_clusters.parquet'),
    simScoringBaseParquet: path.join(runDir, 'phase3_sim_scoring_base.parquet'),
    searchBaseParquet: path.join(runDir, 'phase3_search_base.parquet'),
    clusterEmbeddingsParquet: path.join(runDir, 'phase3_cluster_embeddings.parquet'),
    leaderboardCsv: path.join(runDir, 'phase3_leaderboard.csv'),
    modelCoefficientsCsv: path.join(runDir, 'phase3_model_coefficients.csv'),
    survivalRocPointsCsv: path.join(runDir, 'phase3_survival_roc_points.csv'),
    trainingSummaryJson: path.join(runDir, 'phase3_training_summary.json'),
    summaryJson: path.join(runDir, 'phase3_summary.json'),
    methodsCardMd: path.join(runDir, 'phase3_methods_card.md'),
    manifestJson: manifestPath,
    modelMetadataJson: metadataPath,
  };

  // Fail closed if any required artifact is missing
  const requiredPaths = [
    files.scoredClustersParquet,
    files.searchBaseParquet,
    files.clusterEmbeddingsParquet,
    files.leaderboardCsv,
    files.modelCoefficientsCsv,
    files.survivalRocPointsCsv,
    files.trainingSummaryJson,
    files.summaryJson,
  ];
  for (const reqPath of requiredPaths) {
    if (!existsSync(reqPath)) {
      throw new Phase3RunUnavailableError(
        'PHASE3_RUN_UNAVAILABLE',
        `Required Phase 3 artifact missing: ${path.basename(reqPath)} in ${relDir}.`
      );
    }
  }

  return {
    phase3RunId: String(manifest.phase3RunId),
    phase2RunId: String(manifest.phase2RunId),
    phase1RunId: String(manifest.phase1RunId),
    taxonomyTrack: String(manifest.taxonomyTrack),
    methodologyPath: String(manifest.methodologyPath ?? 'pathA_reproduction'),
    methodologyLabel,
    runDir,
    scoringWindow: Array.isArray(metadata.scoringWindow)
      ? metadata.scoringWindow.map((y) => Number(y))
      : [2021, 2022, 2023],
    volatilityDdofHistorical: Number(metadata.volatilityDdofHistorical ?? 0),
    ddof0VsDdof1Impact: metadata.ddof0VsDdof1Impact as ActivePhase3Run['ddof0VsDdof1Impact'],
    inSampleTrainingSurvivalAucRoc:
      typeof metadata.inSampleTrainingSurvivalAucRoc === 'number'
        ? metadata.inSampleTrainingSurvivalAucRoc
        : undefined,
    embeddingModel: {
      name: String(embedMeta.name),
      dim: Number(embedMeta.dim),
      pooling: String(embedMeta.pooling),
      normalize: Boolean(embedMeta.normalize),
    },
    limitations: Array.isArray(metadata.limitations)
      ? metadata.limitations.map((item) => String(item))
      : [],
    files,
  };
}
