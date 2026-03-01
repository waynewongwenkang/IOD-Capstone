/**
 * @file markdown.ts
 * @description Minimal, safe Markdown → HTML converter used for server-side notebook rendering.
 * - Escapes raw HTML
 * - Supports headings, paragraphs, code blocks, inline code, bold, italics, links, unordered lists
 * - Produces only a small set of tags so output is safe to render as HTML from server
 */

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function markdownToHtml(md: string): string {
  if (!md) return '';

  // Normalize newlines
  let text = md.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Escape all HTML first
  text = escapeHtml(text);

  // Extract fenced code blocks first
  const codeBlocks: string[] = [];
  text = text.replace(/```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g, (_, code) => {
    const id = codeBlocks.length.toString();
    codeBlocks.push(code);
    return `{{CODEBLOCK_${id}}}`;
  });

  // Split lines for block-level processing
  const lines = text.split('\n');
  const out: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Headings
    const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (hMatch) {
      const level = Math.min(6, hMatch[1].length);
      out.push(`<h${level}>${hMatch[2]}</h${level}>`);
      i++;
      continue;
    }

    // Unordered list block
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

    // Blank line -> skip (paragraph separation)
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Paragraph (collect consecutive non-blank, non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== '' && !/^(#{1,6})\s+/.test(lines[i]) && !/^\s*([-+*])\s+/.test(lines[i])) {
      paraLines.push(lines[i]);
      i++;
    }
    out.push(`<p>${inlineFormat(paraLines.join(' '))}</p>`);
  }

  // Reinstate code blocks
  let html = out.join('\n');
  html = html.replace(/\{\{CODEBLOCK_(\d+)\}\}/g, (_, id) => {
    const code = codeBlocks[Number(id)] ?? '';
    return `<pre><code>${escapeHtml(code)}</code></pre>`;
  });

  return html;
}

// Inline formatting: links, bold, italics, inline code
function inlineFormat(s: string): string {
  if (!s) return '';

  // Inline code `code`
  s = s.replace(/`([^`]+)`/g, (_, code) => `<code>${escapeHtml(code)}</code>`);

  // Links [text](url)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
    const safeUrl = escapeAttr(url);
    return `<a href="${safeUrl}" rel="noopener noreferrer">${text}</a>`;
  });

  // Bold **text** or __text__
  s = s.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__(.*?)__/g, '<strong>$1</strong>');

  // Italic *text* or _text_
  s = s.replace(/\*(.*?)\*/g, '<em>$1</em>');
  s = s.replace(/_(.*?)_/g, '<em>$1</em>');

  return s;
}

function escapeAttr(s: string): string {
  return String(s).replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E');
}

export default markdownToHtml;
