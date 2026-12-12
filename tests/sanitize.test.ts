import { describe, expect, it } from 'vitest';

import {
  ContentTooLargeError,
  MAX_CONTENT_LENGTH,
  sanitizeDocumentHtml,
} from '@/lib/sanitize';

describe('sanitizeDocumentHtml', () => {
  it('keeps the formatting the editor produces', () => {
    const html =
      '<h1>Title</h1><p><strong>bold</strong> <em>italic</em> <u>under</u> <s>strike</s></p><ul><li><p>one</p></li></ul><ol><li><p>two</p></li></ol>';

    expect(sanitizeDocumentHtml(html)).toBe(html);
  });

  it('removes script tags and their contents', () => {
    const dirty = '<p>hello</p><script>alert("xss")</script>';

    const clean = sanitizeDocumentHtml(dirty);

    expect(clean).toBe('<p>hello</p>');
    expect(clean).not.toContain('alert');
  });

  it('strips event handlers and style attributes', () => {
    const clean = sanitizeDocumentHtml(
      '<p onclick="steal()" style="color:red">text</p>',
    );

    expect(clean).toBe('<p>text</p>');
  });

  it('blocks javascript: URLs but keeps https links', () => {
    const dirty =
      '<p><a href="javascript:alert(1)">bad</a></p><p><a href="https://example.com">good</a></p>';

    const clean = sanitizeDocumentHtml(dirty);

    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('https://example.com');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it('normalizes empty documents to an empty paragraph', () => {
    expect(sanitizeDocumentHtml('')).toBe('<p></p>');
    expect(sanitizeDocumentHtml('   ')).toBe('<p></p>');
    expect(sanitizeDocumentHtml('<script>x</script>')).toBe('<p></p>');
  });

  it('rejects content over the size limit', () => {
    const oversized = `<p>${'a'.repeat(MAX_CONTENT_LENGTH)}</p>`;

    expect(() => sanitizeDocumentHtml(oversized)).toThrow(ContentTooLargeError);
  });

  it('can skip the size check for trusted stored content', () => {
    const oversized = `<p>${'a'.repeat(MAX_CONTENT_LENGTH)}</p>`;

    expect(() =>
      sanitizeDocumentHtml(oversized, { enforceLimit: false }),
    ).not.toThrow();
  });
});
