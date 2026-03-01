/**
 * @file markdown.ts
 * @description Minimal, safe Markdown → HTML converter for server-side notebook rendering.
 * No external dependencies.
 *
 * Supported syntax:
 *  - ATX headings  (# through ######)
 *  - Fenced code blocks  (``` lang\n...\n```)
 *  - Unordered lists     (-, +, *)
 *  - Horizontal rules    (--- or ***)
 *  - Paragraphs
 *  - Inline: **bold**, *italic*, `code`, [text](url)
 *
 * HTML safety:
 *  - Fenced code blocks are extracted BEFORE HTML-escaping to avoid double-escaping.
 *  - All non-code prose is HTML-escaped before inline patterns are applied.
 *  - Output is safe to use with dangerouslySetInnerHTML from a trusted notebook source.
 *
 * @module lib/markdown
 */

/** Escape HTML special characters. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Convert a Markdown string to HTML.
 *
 * @param md   Raw Markdown text (e.g. a Jupyter notebook markdown cell source).
 * @returns    HTML string safe for server-side dangerouslySetInnerHTML.
 */
export function markdownToHtml(md: string): string {
  if (!md) return '';

  // 1. Normalise line endings
  let text = md.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // 2. Extract fenced code blocks BEFORE HTML-escaping so raw content is preserved.
  //    They are re-inserted with HTML escaping applied on step 5.
  const codeBlocks: string[] = [];
  text = text.replace(/```(?:[a-zA-Z0-9_\-. ]+)?\n([\s\S]*?)```/g, (_match, code: string) => {
    const id = codeBlocks.length.toString();
    codeBlocks.push(code); // raw — will be escaped on reinsertion
    return `{{CODEBLOCK_${id}}}`;
  });

  // 3. HTML-escape all remaining (non-code) text
  text = escapeHtml(text);

  // 4. Block-level processing
  const lines = text.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // ATX headings
    const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      const level = Math.min(6, hMatch[1].length);
      out.push(`<h${level}>${inlineFormat(hMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    // Unordered list — collect consecutive list items
    if (/^\s*([-+*])\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*([-+*])\s+/.test(lines[i])) {
        const item = lines[i].replace(/^\s*([-+*])\s+/, '');
        items.push(`<li>${inlineFormat(item)}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Horizontal rule
    if (/^-{3,}$/.test(line.trim()) || /^\*{3,}$/.test(line.trim())) {
      out.push('<hr />');
      i++;
      continue;
    }

    // Blank line — paragraph separator
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Paragraph — collect consecutive non-blank, non-special lines
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^\s*([-+*])\s+/.test(lines[i]) &&
      !/^-{3,}$/.test(lines[i].trim()) &&
      !/^\*{3,}$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    out.push(`<p>${inlineFormat(paraLines.join(' '))}</p>`);
  }

  // 5. Reinstate code blocks — escape their raw content here
  let html = out.join('\n');
  html = html.replace(/\{\{CODEBLOCK_(\d+)\}\}/g, (_match, id) => {
    const code = codeBlocks[Number(id)] ?? '';
    return `<pre><code>${escapeHtml(code)}</code></pre>`;
  });

  return html;
}

/**
 * Apply inline formatting to an already-HTML-escaped string.
 * Text is already escaped — do NOT re-escape here.
 */
function inlineFormat(s: string): string {
  if (!s) return '';

  // Inline code — content already HTML-escaped; just wrap
  s = s.replace(/`([^`]+)`/g, (_m, code) => `<code>${code}</code>`);

  // Links [text](url)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, linkText, url) => {
    const safeUrl = escapeUrl(url);
    return `<a href="${safeUrl}" rel="noopener noreferrer">${linkText}</a>`;
  });

  // Bold — **text** or __text__ (process before italic)
  s = s.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__(.*?)__/g, '<strong>$1</strong>');

  // Italic — *text* (single *, not **)
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/_([^_]+)_/g, '<em>$1</em>');

  return s;
}

/** Escape a URL for use in an HTML attribute (not prose — use escapeHtml for prose). */
function escapeUrl(s: string): string {
  return String(s).replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E');
}

export default markdownToHtml;
