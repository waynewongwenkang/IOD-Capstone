/**
 * @file notebook-service.ts
 * @description Server-side helper to list and read Jupyter notebooks stored in /notebooks.
 *
 * Traverses subdirectories one level deep (e.g. notebooks/phase1/*.ipynb).
 * Uses base64url-encoded relative paths as stable URL-safe identifiers.
 *
 * @inputs  notebooks/**\/*.ipynb
 * @outputs NotebookSummary[], raw notebook JSON
 * @module lib/notebook-service
 */

import { readdir, readFile, access } from 'fs/promises';
import path from 'path';

const NOTEBOOK_DIR = path.join(process.cwd(), 'notebooks');

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

// ── ID utilities ──────────────────────────────────────────────────────────────

/**
 * Encode a relative path (e.g. "phase1/Phase 1 TD-IDF.ipynb") to a URL-safe base64url id.
 */
export function notebookPathToId(relPath: string): string {
  return Buffer.from(relPath, 'utf8').toString('base64url');
}

/**
 * Decode a base64url id back to a relative path. Returns null if malformed.
 */
export function notebookIdToPath(id: string): string | null {
  try {
    return Buffer.from(id, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

// ── Types ─────────────────────────────────────────────────────────────────────

export type NotebookSummary = {
  /** URL-safe base64url identifier derived from relPath */
  id: string;
  /** Path relative to notebooks/ dir, e.g. "phase1/Phase 1 TD-IDF.ipynb" */
  relPath: string;
  /** Bare filename, e.g. "Phase 1 TD-IDF.ipynb" */
  fileName: string;
  /** Subdirectory name, e.g. "phase1" */
  subDir?: string;
  /** Title from notebook metadata, if present */
  title?: string;
  /** Total cell count */
  cellCount: number;
  /** Code cell count */
  codeCount: number;
  /** Markdown cell count */
  markdownCount: number;
};

// ── Listing ───────────────────────────────────────────────────────────────────

/**
 * List all .ipynb files in the notebooks directory and one level of subdirectories.
 */
export async function listNotebooks(): Promise<NotebookSummary[]> {
  const dirExists = await fileExists(NOTEBOOK_DIR);
  if (!dirExists) return [];

  const entries = await readdir(NOTEBOOK_DIR, { withFileTypes: true });
  const notebooks: NotebookSummary[] = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const subDir = entry.name;
      const subPath = path.join(NOTEBOOK_DIR, subDir);
      let subEntries: import('fs').Dirent[];
      try {
        subEntries = await readdir(subPath, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const sub of subEntries) {
        if (!sub.isFile() || !sub.name.toLowerCase().endsWith('.ipynb')) continue;
        const relPath = `${subDir}/${sub.name}`;
        const nb = await readNotebookSummary(relPath);
        if (nb) notebooks.push(nb);
      }
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.ipynb')) {
      const nb = await readNotebookSummary(entry.name);
      if (nb) notebooks.push(nb);
    }
  }

  return notebooks;
}

/** Internal: read a notebook at a relative path and build its summary. */
async function readNotebookSummary(relPath: string): Promise<NotebookSummary | null> {
  const absPath = safeAbsPath(relPath);
  if (!absPath) return null;
  try {
    const raw = await readFile(absPath, 'utf8');
    const parsed = JSON.parse(raw) as { cells?: any[]; metadata?: Record<string, unknown> };
    const cells = Array.isArray(parsed.cells) ? parsed.cells : [];

    // Prefer explicit metadata.title, but fall back to the first markdown H1
    let title: string | undefined = undefined;
    if (typeof parsed.metadata?.title === 'string' && parsed.metadata.title.trim().length > 0) {
      title = parsed.metadata.title as string;
    } else {
      // Look for first markdown cell and extract a leading '# Title' line
      for (const c of cells) {
        if (!c || c.cell_type !== 'markdown') continue;
        const source = Array.isArray(c.source) ? c.source.join('') : String(c.source || '');
        const lines = source.split(/\r?\n/).map((l: string) => l.trim()).filter(Boolean);
        if (lines.length === 0) continue;
        // Find first line that looks like a header: '# Title' or '## Title'
        const header = lines.find((l: string) => /^#{1,3}\s+/.test(l));
        if (header) {
          title = header.replace(/^#{1,3}\s+/, '').trim();
          break;
        }
        // Otherwise use the first non-empty markdown line as a fallback
        title = lines[0];
        break;
      }
    }

    const codeCount = cells.filter((c) => c && c.cell_type === 'code').length;
    const markdownCount = cells.filter((c) => c && c.cell_type === 'markdown').length;
    const hasSub = relPath.includes('/');
    const parts = hasSub ? relPath.split('/') : [];
    const subDir = hasSub ? parts[0] : undefined;
    const fileName = hasSub ? parts[parts.length - 1] : relPath;
    return {
      id: notebookPathToId(relPath),
      relPath,
      fileName,
      subDir,
      title,
      cellCount: cells.length,
      codeCount,
      markdownCount,
    };
  } catch (err) {
    // Keep errors silent for listing but log to console for debugging in dev
    if (process.env.NODE_ENV !== 'production') console.warn('Failed to read notebook', relPath, err);
    return null;
  }
}

// ── Reading ───────────────────────────────────────────────────────────────────

/**
 * Read a notebook by its base64url id. Returns parsed JSON or null.
 */
export async function readNotebook(id: string): Promise<unknown | null> {
  const relPath = notebookIdToPath(id);
  if (!relPath) return null;
  const absPath = safeAbsPath(relPath);
  if (!absPath) return null;
  const exists = await fileExists(absPath);
  if (!exists) return null;
  try {
    const raw = await readFile(absPath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Resolve a relative path within NOTEBOOK_DIR, preventing directory traversal.
 * Returns the absolute path, or null if the path would escape the notebooks folder.
 */
function safeAbsPath(relPath: string): string | null {
  const abs = path.resolve(NOTEBOOK_DIR, relPath);
  if (abs !== NOTEBOOK_DIR && !abs.startsWith(NOTEBOOK_DIR + path.sep)) return null;
  return abs;
}
