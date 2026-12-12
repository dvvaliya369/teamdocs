import { marked } from 'marked';

import { normalizeTitle } from '@/lib/document-rules';
import {
  fileExtension,
  isSupportedFileName,
  titleFromFilename,
} from '@/lib/import-rules';
import { sanitizeDocumentHtml } from '@/lib/sanitize';

export type ImportFailure =
  | 'unsupported'
  | 'empty'
  | 'binary'
  | 'encoding'
  | 'no_content'
  | 'too_large';

export class ImportError extends Error {
  constructor(
    readonly code: ImportFailure,
    message: string,
  ) {
    super(message);
    this.name = 'ImportError';
  }
}

/**
 * Decodes UTF-8 strictly: a binary file renamed to .txt should be rejected
 * rather than turned into a document full of replacement characters.
 */
export function decodeTextFile(bytes: Uint8Array): string {
  let text: string;

  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ImportError('encoding', "This file isn't valid UTF-8 text.");
  }

  if (text.includes('\u0000')) {
    throw new ImportError(
      'binary',
      "This file doesn't look like plain text.",
    );
  }

  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Plain text keeps its paragraph breaks, everything else is escaped. */
function plainTextToHtml(text: string) {
  const paragraphs = text
    .trim()
    .split(/\n{2,}/)
    .map((paragraph) => escapeHtml(paragraph).replace(/\n/g, '<br>'));

  return `<p>${paragraphs.join('</p><p>')}</p>`;
}

/** TipTap is configured for h1–h3, so deeper headings are demoted. */
function normalizeHeadings(html: string) {
  return html
    .replace(/<h[4-6](\s[^>]*)?>/gi, '<h3>')
    .replace(/<\/h[4-6]>/gi, '</h3>');
}

export type ImportedContent = {
  title: string;
  contentHtml: string;
  sourceFilename: string;
};

/**
 * Converts uploaded text into a document payload. The result is sanitized with
 * the same allow-list used by the editor before it ever reaches the database.
 */
export function convertFileToDocument(
  fileName: string,
  text: string,
): ImportedContent {
  if (!isSupportedFileName(fileName)) {
    throw new ImportError(
      'unsupported',
      'Only .md, .markdown and .txt files can be imported.',
    );
  }

  if (!text.trim()) {
    throw new ImportError('empty', 'This file is empty.');
  }

  const rawHtml =
    fileExtension(fileName) === 'txt'
      ? plainTextToHtml(text)
      : normalizeHeadings(marked.parse(text, { async: false }) as string);

  const contentHtml = sanitizeDocumentHtml(rawHtml);

  if (contentHtml === '<p></p>') {
    throw new ImportError('no_content', 'This file has no readable content.');
  }

  return {
    title: normalizeTitle(titleFromFilename(fileName)),
    contentHtml,
    sourceFilename: fileName.slice(0, 255),
  };
}
