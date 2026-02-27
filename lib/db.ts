/**
 * @file db.ts
 * @description Filesystem data loader for pre-computed phase summary JSON files.
 *
 * Replaces the previous Prisma/MongoDB client. The analytical pipeline produces
 * Parquet outputs which are exported to compact JSON summaries by the tools/
 * export scripts. This module reads those JSON files at request time.
 *
 * @module lib/db
 */

import fs from 'fs';
import path from 'path';

const DATA_ROOT = path.join(process.cwd(), 'data', 'outputs');

/**
 * Reads and parses a pre-computed phase summary JSON file.
 * Returns null if the file does not exist yet (phase not yet run).
 *
 * @param relativePath - path relative to data/outputs/, e.g. 'phase1/phase1_summary.json'
 */
export function readOutputJson<T>(relativePath: string): T | null {
  const fullPath = path.join(DATA_ROOT, relativePath);
  try {
    const raw = fs.readFileSync(fullPath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Returns true if a pre-computed output JSON file exists on disk.
 */
export function outputExists(relativePath: string): boolean {
  return fs.existsSync(path.join(DATA_ROOT, relativePath));
}

// ── Legacy stub ──────────────────────────────────────────────────────────────
// Kept so imports of `db` from older files don't immediately error at the
// module level. Remove once all callers are updated.
export const db = {
  datasetMetadata: { findFirst: async () => null },
} as const;

export default db;
