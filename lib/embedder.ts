/**
 * @file lib/embedder.ts
 * @description Singleton query embedder using all-MiniLM-L6-v2 via @xenova/transformers.
 *
 * Provides normalised 384-dimensional float embeddings for arbitrary text.
 * Used exclusively by /api/phase3/search to embed user queries before
 * passing them to DuckDB VSS for cosine-distance nearest-neighbour retrieval.
 *
 * The pipeline is lazily initialised and cached for the lifetime of the
 * Node.js process to avoid reloading the ONNX model on every request.
 *
 * @model  Xenova/all-MiniLM-L6-v2  (mirrors sentence-transformers all-MiniLM-L6-v2)
 * @output Float32Array, length 384, L2-normalised (pooling=mean, normalize=true)
 *
 * @module lib/embedder
 */

import path from 'path';

// @xenova/transformers is ESM-only; using dynamic import() inside an async
// function avoids the "require() of ES Module" crash that occurs when the
// module is required synchronously at Next.js route compile time.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _transformers: { pipeline: any; env: any } | null = null;

export const MODEL_CACHE_DIR = path.join(process.cwd(), '.cache', 'transformers');

async function getTransformers(): Promise<{ pipeline: any; env: any }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (_transformers) return _transformers;
  // Dynamic import works for ESM packages in Next.js server routes.
  const mod = await import('@xenova/transformers');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _transformers = { pipeline: (mod as any).pipeline, env: (mod as any).env };
  _transformers.env.cacheDir = MODEL_CACHE_DIR;
  _transformers.env.useFSCache = true;
  _transformers.env.allowLocalModels = true;
  _transformers.env.allowRemoteModels = process.env.TRANSFORMERS_OFFLINE !== '1';
  return _transformers;
}

// ── Types ─────────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EmbedPipeline = (text: string, opts: Record<string, unknown>) => Promise<any>;

// ── Singleton ─────────────────────────────────────────────────────────────────

let _pipeline: EmbedPipeline | null = null;
let _loading:  Promise<EmbedPipeline> | null = null;

async function getEmbedPipeline(): Promise<EmbedPipeline> {
  if (_pipeline) return _pipeline;
  if (_loading)  return _loading as Promise<EmbedPipeline>;

  _loading = getTransformers().then(({ pipeline }) =>
    pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2').then(
      (p: EmbedPipeline) => {
        _pipeline = p;
        _loading  = null;
        return p;
      },
    ),
  );
  return _loading!;
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Embed a single text string using all-MiniLM-L6-v2.
 *
 * @param text - Raw query string (not pre-processed)
 * @returns Float32Array of length 384, L2-normalised
 * @throws Error if the model download or inference fails
 */
export async function embedText(text: string): Promise<Float32Array> {
  const p = await getEmbedPipeline();
  const output = await p(text, { pooling: 'mean', normalize: true });
  // output.data is a Float32Array backed by ONNX tensor
  return output.data as Float32Array;
}

/**
 * Format a Float32Array as a DuckDB FLOAT[384] literal safe for injection
 * directly into SQL. Values are model outputs — not user-controlled.
 */
export function vecToSqlLiteral(vec: Float32Array): string {
  return '[' + Array.from(vec).join(',') + ']::FLOAT[384]';
}
