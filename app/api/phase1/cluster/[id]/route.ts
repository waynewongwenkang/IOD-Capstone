/**
 * @file app/api/phase1/cluster/[id]/route.ts
 * @description GET /api/phase1/cluster/:id/sample
 *
 * Returns a single representative patent record (patent_id, title, year)
 * for the requested Phase 1 cluster. Uses DuckDB to query
 * data/outputs/phase1/cluster_assignments.parquet when available,
 * or falls back to a direct Parquet read via DuckDB read_parquet().
 */

import { NextResponse } from 'next/server';
import path from 'path';
import { access } from 'fs/promises';

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');
const PHASE1_DB_PATH = path.join(PHASE1_DIR, 'phase1.duckdb');

async function fileExists(p: string): Promise<boolean> {
  try { await access(p); return true; } catch { return false; }
}

function tryRequireDuckDB(): any | null {
  try { return require('duckdb'); } catch { return null; }
}

export async function GET(request: Request, { params }: { params: { id: string } }) {
  // `request` is unused here but kept for API signature compatibility.
  void request;

  const idStr = params?.id ?? null;
  const clusterId = idStr ? Number(idStr) : NaN;
  if (Number.isNaN(clusterId)) {
    return NextResponse.json({ success: false, error: { code: 'INVALID_ID', message: 'Cluster id must be a number' } }, { status: 400 });
  }

  const duckdb = tryRequireDuckDB();
  if (!duckdb) {
    return NextResponse.json({ success: false, error: { code: 'DUCKDB_NOT_INSTALLED', message: "DuckDB Node module not found. Install 'duckdb' or generate a JSON summary." } }, { status: 500 });
  }

  const useDbFile = await fileExists(PHASE1_DB_PATH);
  const db = useDbFile ? new duckdb.Database(PHASE1_DB_PATH, { access_mode: 'READ_ONLY' }) : new duckdb.Database();
  const conn = db.connect();

  const assignmentsSrc = useDbFile ? 'cluster_assignments' : `read_parquet('${ASSIGNMENTS_PARQUET.replace(/\\/g, '/')}')`;

  const sql = `SELECT patent_id, title, year FROM ${assignmentsSrc} WHERE clusterId = ? ORDER BY year DESC LIMIT 1`;

  try {
    const row = await new Promise<any>((resolve, reject) => {
      // @ts-ignore duckdb typings absent at runtime
      conn.all(sql, [clusterId], (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows && rows[0])));
    });

    try { conn.close(); } catch {}
    try { db.close(); } catch {}

    if (!row) {
      return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: `No patent found for cluster ${clusterId}` } }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { patent_id: row.patent_id, title: row.title, year: Number(row.year) } }, { status: 200 });
  } catch (err) {
    console.error('[api/phase1/cluster] query failed', err);
    try { conn.close(); } catch {}
    try { db.close(); } catch {}
    return NextResponse.json({ success: false, error: { code: 'QUERY_FAILED', message: String(err) } }, { status: 500 });
  }
}
