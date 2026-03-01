/**
 * @file notebook-service.ts
 * @description Simple server-side helper to list and read Jupyter notebooks stored in /notebooks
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

export type NotebookSummary = {
  fileName: string;
  title?: string;
  cellCount: number;
};

/** List .ipynb files in the notebooks directory and return basic metadata */
export async function listNotebooks(): Promise<NotebookSummary[]> {
  const exists = await fileExists(NOTEBOOK_DIR);
  if (!exists) return [];

  const names = await readdir(NOTEBOOK_DIR);
  const notebooks = [] as NotebookSummary[];
  for (const n of names) {
    if (!n.toLowerCase().endsWith('.ipynb')) continue;
    const p = path.join(NOTEBOOK_DIR, n);
    try {
      const raw = await readFile(p, 'utf8');
      const parsed = JSON.parse(raw);
      const cells = Array.isArray(parsed.cells) ? parsed.cells : [];
      const title = typeof parsed.metadata?.title === 'string' ? parsed.metadata.title : undefined;
      notebooks.push({ fileName: n, title, cellCount: cells.length });
    } catch (err) {
      // skip malformed files
    }
  }
  return notebooks;
}

/** Read a notebook file and return parsed JSON (or null if missing/malformed) */
export async function readNotebook(fileName: string): Promise<any | null> {
  const safe = path.basename(fileName);
  const p = path.join(NOTEBOOK_DIR, safe);
  const exists = await fileExists(p);
  if (!exists) return null;
  try {
    const raw = await readFile(p, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}
