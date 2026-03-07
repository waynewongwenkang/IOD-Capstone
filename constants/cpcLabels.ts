/**
 * @file constants/cpcLabels.ts
 * @description Static lookup for CPC subclass codes → human-readable titles.
 *
 * Used by CpcDistributionChart and the range-drilldown panel to display
 * labels like "G06F — Electric digital data processing".
 *
 * The JSON source (data/cpc_titles.json) contains ~300+ CPC subclass entries.
 * Bundled at build time — no runtime file I/O required.
 *
 * @module constants
 */

import cpcTitlesJson from '../data/cpc_titles.json';

const CPC_TITLES = cpcTitlesJson as Record<string, string>;

/**
 * Look up the human-readable title for a CPC subclass code.
 *
 * Normalises input to the first 4 characters (uppercase) before lookup.
 * Falls back to returning the raw code when no entry is found.
 *
 * @param code - CPC code or token, e.g. "G06F", "g06f4/00", "G06F 17/30"
 * @returns Full title string, e.g. "Electric digital data processing", or the code itself
 */
export function getCpcLabel(code: string): string {
  if (!code) return '';
  const normalised = code.trim().toUpperCase().slice(0, 4);
  return CPC_TITLES[normalised] ?? code;
}

/**
 * Look up the full "CODE — Title" label string for display.
 *
 * @param code - CPC code or token
 * @returns e.g. "G06F — Electric digital data processing"
 */
export function getCpcDisplayLabel(code: string): string {
  const normalised = code.trim().toUpperCase().slice(0, 4);
  const title = CPC_TITLES[normalised];
  return title ? `${normalised} — ${title}` : normalised;
}

export default CPC_TITLES;
