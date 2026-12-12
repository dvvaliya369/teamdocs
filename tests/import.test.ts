import { describe, expect, it } from 'vitest';

import {
  convertFileToDocument,
  decodeTextFile,
  ImportError,
} from '@/lib/import';
import { titleFromFilename } from '@/lib/import-rules';

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ImportError);
    expect((error as ImportError).code).toBe(code);
    return;
  }

  throw new Error(`Expected ImportError with code ${code}`);
}

describe('markdown import', () => {
  it('preserves headings, emphasis and lists', () => {
    const { contentHtml } = convertFileToDocument(
      'notes.md',
      '# Title\n\nSome **bold** and *italic* text.\n\n- one\n- two',
    );

    expect(contentHtml).toContain('<h1>Title</h1>');
    expect(contentHtml).toContain('<strong>bold</strong>');
    expect(contentHtml).toContain('<em>italic</em>');
    expect(contentHtml).toContain('<ul>');
    expect(contentHtml).toContain('<li>one</li>');
    expect(contentHtml).toContain('<li>two</li>');
  });

  it('preserves ordered lists, blockquotes and code', () => {
    const { contentHtml } = convertFileToDocument(
      'notes.md',
      '1. first\n2. second\n\n> quoted\n\n```\nconst a = 1;\n```',
    );

    expect(contentHtml).toContain('<ol>');
    expect(contentHtml).toContain('<blockquote>');
    expect(contentHtml).toContain('<pre><code>');
  });

  it('demotes h4-h6 to h3 because the editor supports h1-h3', () => {
    const { contentHtml } = convertFileToDocument(
      'notes.md',
      '#### Deep\n\n##### Deeper',
    );

    expect(contentHtml).toContain('<h3>Deep</h3>');
    expect(contentHtml).toContain('<h3>Deeper</h3>');
    expect(contentHtml).not.toMatch(/<h[4-6]/);
  });

  it('keeps safe links', () => {
    const { contentHtml } = convertFileToDocument(
      'notes.md',
      '[TeamDocs](https://example.com)',
    );

    expect(contentHtml).toContain('href="https://example.com"');
    expect(contentHtml).toContain('rel="noopener noreferrer"');
  });

  it('strips scripts and event handlers from raw HTML in markdown', () => {
    const { contentHtml } = convertFileToDocument(
      'notes.md',
      '# Hi\n\n<script>alert(1)</script>\n\n<p onclick="steal()">text</p>',
    );

    expect(contentHtml).not.toContain('<script');
    expect(contentHtml).not.toContain('onclick');
    expect(contentHtml).toContain('<h1>Hi</h1>');
  });

  it('rejects files with no readable content', () => {
    expectCode(
      () => convertFileToDocument('image.md', '![alt](https://x.test/a.png)'),
      'no_content',
    );
  });
});

describe('plain text import', () => {
  it('escapes HTML and keeps paragraph breaks', () => {
    const { contentHtml } = convertFileToDocument(
      'notes.txt',
      '<script>alert(1)</script>\n\nline one\nline two',
    );

    expect(contentHtml).toContain('&lt;script&gt;');
    expect(contentHtml).not.toContain('<script>');
    expect(contentHtml).toContain('<br');
  });
});

describe('file validation', () => {
  it('derives a readable title from the filename', () => {
    expect(titleFromFilename('my-notes.md')).toBe('my notes');
    expect(titleFromFilename('.txt')).toBe('Imported document');
  });

  it('rejects unsupported extensions', () => {
    expectCode(
      () => convertFileToDocument('notes.pdf', 'hello'),
      'unsupported',
    );
  });

  it('rejects empty files', () => {
    expectCode(() => convertFileToDocument('notes.md', '   \n  '), 'empty');
  });
});

describe('decoding', () => {
  it('strips a UTF-8 BOM and normalizes line endings', () => {
    const bytes = new TextEncoder().encode('\uFEFF# Hi\r\n\r\nthere');

    expect(decodeTextFile(bytes)).toBe('# Hi\n\nthere');
  });

  it('rejects binary content disguised as text', () => {
    expectCode(
      () => decodeTextFile(new Uint8Array([0x41, 0x00, 0x42])),
      'binary',
    );
  });

  it('rejects invalid UTF-8', () => {
    expectCode(() => decodeTextFile(new Uint8Array([0xff, 0xfe, 0xfd])), 'encoding');
  });
});
