/**
 * @file markdown.test.ts
 * @description Unit tests for lib/markdown.ts — ensures correct HTML output,
 * HTML escaping (XSS prevention), inline formatting, and code block handling.
 */

import { markdownToHtml, escapeHtml } from '@/lib/markdown';

describe('escapeHtml', () => {
  it('escapes ampersands', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });
  it('escapes angle brackets', () => {
    expect(escapeHtml('<div>')).toBe('&lt;div&gt;');
  });
  it('escapes double quotes', () => {
    expect(escapeHtml('"hello"')).toBe('&quot;hello&quot;');
  });
  it('returns empty string unchanged', () => {
    expect(escapeHtml('')).toBe('');
  });
});

describe('markdownToHtml', () => {
  it('returns empty string for empty input', () => {
    expect(markdownToHtml('')).toBe('');
  });

  // ── Headings ──────────────────────────────────────────────────────────────

  it('renders h1', () => {
    expect(markdownToHtml('# Hello')).toContain('<h1>Hello</h1>');
  });

  it('renders h2', () => {
    expect(markdownToHtml('## Sub-heading')).toContain('<h2>Sub-heading</h2>');
  });

  it('renders h3 through h6', () => {
    expect(markdownToHtml('### Three')).toContain('<h3>Three</h3>');
    expect(markdownToHtml('#### Four')).toContain('<h4>Four</h4>');
    expect(markdownToHtml('##### Five')).toContain('<h5>Five</h5>');
    expect(markdownToHtml('###### Six')).toContain('<h6>Six</h6>');
  });

  it('clamps heading level at 6 for >6 hashes', () => {
    // 7 hashes → treated as paragraph (regex only matches 1-6)
    const html = markdownToHtml('####### Seven');
    expect(html).not.toContain('<h7>');
    expect(html).toContain('<p>');
  });

  // ── Paragraphs ────────────────────────────────────────────────────────────

  it('wraps plain text in a paragraph', () => {
    expect(markdownToHtml('Hello world')).toContain('<p>Hello world</p>');
  });

  it('joins multiple consecutive lines into one paragraph', () => {
    const md = 'Line one\nLine two\nLine three';
    const html = markdownToHtml(md);
    expect(html).toContain('<p>');
    expect(html).toContain('Line one Line two Line three');
  });

  it('separates paragraphs on blank lines', () => {
    const md = 'First paragraph\n\nSecond paragraph';
    const html = markdownToHtml(md);
    expect(html).toContain('<p>First paragraph</p>');
    expect(html).toContain('<p>Second paragraph</p>');
  });

  // ── Unordered lists ───────────────────────────────────────────────────────

  it('renders unordered lists with dash items', () => {
    const html = markdownToHtml('- item one\n- item two\n- item three');
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>item one</li>');
    expect(html).toContain('<li>item two</li>');
    expect(html).toContain('<li>item three</li>');
    expect(html).toContain('</ul>');
  });

  it('renders unordered lists with * items', () => {
    const html = markdownToHtml('* alpha\n* beta');
    expect(html).toContain('<li>alpha</li>');
    expect(html).toContain('<li>beta</li>');
  });

  it('renders unordered lists with + items', () => {
    expect(markdownToHtml('+ foo')).toContain('<li>foo</li>');
  });

  // ── Inline formatting ─────────────────────────────────────────────────────

  it('renders bold with **', () => {
    expect(markdownToHtml('**bold text**')).toContain('<strong>bold text</strong>');
  });

  it('renders bold with __', () => {
    expect(markdownToHtml('__bold text__')).toContain('<strong>bold text</strong>');
  });

  it('renders italic with *', () => {
    expect(markdownToHtml('*italic*')).toContain('<em>italic</em>');
  });

  it('renders italic with _', () => {
    expect(markdownToHtml('_italic_')).toContain('<em>italic</em>');
  });

  it('renders inline code', () => {
    const html = markdownToHtml('Call `print()` now');
    expect(html).toContain('<code>print()</code>');
  });

  // ── Links ─────────────────────────────────────────────────────────────────

  it('renders links', () => {
    const html = markdownToHtml('[click here](https://example.com)');
    expect(html).toContain('<a href="https://example.com"');
    expect(html).toContain('click here');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  // ── Fenced code blocks ────────────────────────────────────────────────────

  it('renders fenced code blocks', () => {
    const input = '```python\nprint("hello")\n```';
    const html = markdownToHtml(input);
    expect(html).toContain('<pre><code>');
    expect(html).toContain('</code></pre>');
    // double-quotes should be escaped inside code blocks
    expect(html).toContain('&quot;hello&quot;');
  });

  it('renders fenced code blocks without a language tag', () => {
    const input = '```\nsome code\n```';
    const html = markdownToHtml(input);
    expect(html).toContain('<pre><code>');
    expect(html).toContain('some code');
  });

  // ── HTML escaping / XSS prevention ───────────────────────────────────────

  it('escapes raw HTML in prose (prevents XSS)', () => {
    const html = markdownToHtml('<b>not bold</b>');
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;');
  });

  it('escapes HTML tags in fenced code blocks', () => {
    const input = '```\n<script>alert(1)</script>\n```';
    const html = markdownToHtml(input);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('does NOT double-escape ampersands inside code blocks', () => {
    // The raw code contains &; after escaping it should be &amp; only once
    const input = '```\na && b\n```';
    const html = markdownToHtml(input);
    expect(html).toContain('a &amp;&amp; b');
    expect(html).not.toContain('&amp;amp;');
  });

  it('does NOT double-escape angle brackets in prose', () => {
    // Prose containing < after escaping → &lt; (not &amp;lt;)
    const html = markdownToHtml('Use a < b');
    expect(html).toContain('&lt;');
    expect(html).not.toContain('&amp;lt;');
  });

  // ── Horizontal rule ───────────────────────────────────────────────────────

  it('renders horizontal rules (---)', () => {
    const html = markdownToHtml('---');
    expect(html).toContain('<hr />');
  });

  // ── Mixed content ─────────────────────────────────────────────────────────

  it('renders a heading followed by a paragraph', () => {
    const md = '## Title\n\nSome body text.';
    const html = markdownToHtml(md);
    expect(html).toContain('<h2>Title</h2>');
    expect(html).toContain('<p>Some body text.</p>');
  });

  it('renders bold inside a list item', () => {
    const html = markdownToHtml('- **important** item');
    expect(html).toContain('<strong>important</strong>');
    expect(html).toContain('<li>');
  });
});
