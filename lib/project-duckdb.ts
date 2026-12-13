/**
 * @file lib/project-duckdb.ts
 * @description Shared read-only DuckDB helper for data/projectDuckDB.duckdb.
 *
 * Uses a module-level cached READ_ONLY Database instance to prevent Windows
 * file-lock contention across concurrent Next.js API requests, and provides
 * parameterized query execution plus strict taxonomy/run compatibility checks.
 */

import path from 'path';
import { existsSync, readFileSync } from 'fs';

export const PROJECT_DUCKDB_PATH = path.join(process.cwd(), 'data', 'projectDuckDB.duckdb');
const TFIDF_MANIFEST_PATH = path.join(
  process.cwd(),
  'data',
  'outputs',
  'phase1',
  'tfidf',
  'phase1_tfidf_manifest.json'
);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try {
    return require('duckdb');
  } catch {
    return null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedDb: any | null = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getProjectDuckDB(): any {
  if (cachedDb) return cachedDb;

  const duckdb = tryRequireDuckDB();
  if (!duckdb) {
    throw new Error('duckdb-not-installed: Native duckdb package is unavailable');
  }
  if (!existsSync(PROJECT_DUCKDB_PATH)) {
    throw new Error(`projectDuckDB.duckdb not found at ${PROJECT_DUCKDB_PATH}`);
  }

  cachedDb = new duckdb.Database(PROJECT_DUCKDB_PATH, { access_mode: 'READ_ONLY' });
  return cachedDb;
}

/**
 * Execute a parameterized SQL query against data/projectDuckDB.duckdb (READ_ONLY).
 */
export async function queryProjectDuckDB<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const db = getProjectDuckDB();
  const conn = db.connect();

  try {
    return await new Promise<T[]>((resolve, reject) => {
      const cb = (err: Error | null, rows?: T[]) => {
        if (err) reject(err);
        else resolve(rows ?? []);
      };
      if (params.length > 0) {
        conn.all(sql, ...params, cb);
      } else {
        conn.all(sql, cb);
      }
    });
  } finally {
    try {
      conn.close();
    } catch {
      // ignore close errors
    }
  }
}

export interface DuckDBProvenance {
  taxonomyTrack: string;
  analyticalRunId: string;
}

/**
 * Retrieve authoritative taxonomyTrack and analyticalRunId from phase1_metadata
 * (and phase1_tfidf_manifest.json when track === 'tfidf').
 * Fails closed if phase1_metadata is missing or empty.
 */
export async function getProjectDuckDBProvenance(): Promise<DuckDBProvenance> {
  const rows = await queryProjectDuckDB<{ track: string; refreshed_at: unknown }>(
    `SELECT track, refreshed_at FROM phase1_metadata LIMIT 1`
  );
  const row = rows[0];
  if (!row || !row.track || String(row.track).trim() === '') {
    throw new Error('PROVENANCE_UNAVAILABLE: phase1_metadata is missing or empty in projectDuckDB.duckdb');
  }

  const taxonomyTrack = String(row.track).trim();
  let analyticalRunId = '';

  if (taxonomyTrack === 'tfidf' && existsSync(TFIDF_MANIFEST_PATH)) {
    try {
      const manifest = JSON.parse(readFileSync(TFIDF_MANIFEST_PATH, 'utf8'));
      if (manifest?.timestamp) {
        analyticalRunId = `v2-tfidf-${String(manifest.timestamp)}`;
      }
    } catch {
      // fall through to refreshed_at
    }
  }

  if (!analyticalRunId) {
    const ts = row.refreshed_at instanceof Date
      ? row.refreshed_at.toISOString()
      : String(row.refreshed_at ?? '').trim();
    if (!ts) {
      throw new Error('PROVENANCE_UNAVAILABLE: analyticalRunId cannot be established from metadata');
    }
    analyticalRunId = `duckdb-${taxonomyTrack}-${ts}`;
  }

  return { taxonomyTrack, analyticalRunId };
}

export interface TaxonomyCheckInput {
  expectedTrack?: string | null;
  expectedRunId?: string | null;
  expectedName?: string | null;
  standalone?: boolean;
}

export type TaxonomyCheckResult =
  | {
      ok: true;
      dbTrack: string;
      analyticalRunId: string;
      actualName: string;
    }
  | {
      ok: false;
      status: 400 | 404 | 409 | 503;
      code:
        | 'INVALID_TAXONOMY_PARAM'
        | 'MISSING_TAXONOMY_CONTEXT'
        | 'PROVENANCE_UNAVAILABLE'
        | 'CLUSTER_NOT_FOUND'
        | 'TAXONOMY_MISMATCH';
      message: string;
      details?: Record<string, unknown>;
    };

/**
 * Strictly validate taxonomy identity, analytical run identity, cluster existence,
 * and optional cluster name against data/projectDuckDB.duckdb.
 */
export const provenanceProvider = {
  get: getProjectDuckDBProvenance,
};

export async function checkTaxonomyCompatibility(
  clusterId: number,
  input: TaxonomyCheckInput
): Promise<TaxonomyCheckResult> {
  // 1. Reject explicit whitespace-only parameters
  for (const [paramName, rawVal] of [
    ['expectedTrack', input.expectedTrack],
    ['expectedRunId', input.expectedRunId],
    ['expectedName', input.expectedName],
  ] as const) {
    if (rawVal !== undefined && rawVal !== null && rawVal.trim() === '') {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_TAXONOMY_PARAM',
        message: `Query parameter '${paramName}' must not be empty or whitespace-only.`,
      };
    }
  }

  const expectedTrack = input.expectedTrack?.trim() || null;
  const expectedRunId = input.expectedRunId?.trim() || null;
  const expectedName = input.expectedName?.trim() || null;

  // 2. Require explicit track AND analyticalRunId unless standalone=1 is explicitly requested
  if (!input.standalone && (!expectedTrack || !expectedRunId)) {
    return {
      ok: false,
      status: 400,
      code: 'MISSING_TAXONOMY_CONTEXT',
      message:
        'Contextual cluster lookup requires both expectedTrack and expectedRunId (or pass standalone=1 to explicitly query the DuckDB tfidf source).',
    };
  }

  // 3. Fail closed if DuckDB provenance cannot be established
  let prov: DuckDBProvenance;
  try {
    prov = await provenanceProvider.get();
  } catch (err) {
    return {
      ok: false,
      status: 503,
      code: 'PROVENANCE_UNAVAILABLE',
      message: err instanceof Error ? err.message : 'Provenance unavailable',
    };
  }

  // 4. Verify taxonomyTrack & analyticalRunId BEFORE cluster lookup
  if (expectedTrack && expectedTrack.toLowerCase() !== prov.taxonomyTrack.toLowerCase()) {
    return {
      ok: false,
      status: 409,
      code: 'TAXONOMY_MISMATCH',
      message: `Taxonomy track mismatch: requested '${expectedTrack}', but DuckDB serves '${prov.taxonomyTrack}'.`,
      details: {
        reason: 'TRACK_MISMATCH',
        dbTrack: prov.taxonomyTrack,
        analyticalRunId: prov.analyticalRunId,
        expectedTrack,
        expectedRunId,
      },
    };
  }

  if (expectedRunId && expectedRunId !== prov.analyticalRunId) {
    return {
      ok: false,
      status: 409,
      code: 'TAXONOMY_MISMATCH',
      message: `Analytical run mismatch: requested '${expectedRunId}', but DuckDB serves '${prov.analyticalRunId}'.`,
      details: {
        reason: 'RUN_ID_MISMATCH',
        dbTrack: prov.taxonomyTrack,
        analyticalRunId: prov.analyticalRunId,
        expectedTrack,
        expectedRunId,
      },
    };
  }

  // 5. Verify cluster existence (404 if absent — never bypass!)
  const nameRows = await queryProjectDuckDB<{ clusterName: string }>(
    `SELECT clusterName FROM phase1_cluster_assignments WHERE clusterId = ? LIMIT 1`,
    [clusterId]
  );
  const actualName = nameRows[0]?.clusterName ? String(nameRows[0].clusterName).trim() : null;
  if (!actualName) {
    return {
      ok: false,
      status: 404,
      code: 'CLUSTER_NOT_FOUND',
      message: `Cluster ${clusterId} not found in DuckDB '${prov.taxonomyTrack}' track.`,
      details: { dbTrack: prov.taxonomyTrack, analyticalRunId: prov.analyticalRunId, clusterId },
    };
  }

  // 6. Verify clusterName when provided (secondary guard)
  if (expectedName && expectedName.toLowerCase() !== actualName.toLowerCase()) {
    return {
      ok: false,
      status: 409,
      code: 'TAXONOMY_MISMATCH',
      message: `Cluster name mismatch for ID ${clusterId}: expected '${expectedName}', but DuckDB '${prov.taxonomyTrack}' has '${actualName}'.`,
      details: {
        reason: 'CLUSTER_NAME_MISMATCH',
        dbTrack: prov.taxonomyTrack,
        analyticalRunId: prov.analyticalRunId,
        expectedName,
        actualName,
      },
    };
  }

  return {
    ok: true,
    dbTrack: prov.taxonomyTrack,
    analyticalRunId: prov.analyticalRunId,
    actualName,
  };
}
