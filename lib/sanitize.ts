import sanitizeHtml from 'sanitize-html';

/** ~1 MB of HTML. Well beyond a long document, small enough to bound a request. */
export const MAX_CONTENT_LENGTH = 1_000_000;

export class ContentTooLargeError extends Error {
  constructor() {
    super('Document content is too large.');
    this.name = 'ContentTooLargeError';
  }
}

/**
 * Only the tags our editor can produce. `a` is included because TipTap's
 * StarterKit parses pasted links into link marks even without a link button.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'br',
    'strong',
    'b',
    'em',
    'i',
    'u',
    's',
    'h1',
    'h2',
    'h3',
    'ul',
    'ol',
    'li',
    'blockquote',
    'code',
    'pre',
    'hr',
    'a',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  disallowedTagsMode: 'discard',
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', {
      rel: 'noopener noreferrer',
      target: '_blank',
    }),
  },
};

/**
 * Server-side only. Strips scripts, event handlers, styles, unknown tags and
 * unsafe URL schemes. Empty documents normalize to a single empty paragraph.
 */
export function sanitizeDocumentHtml(
  html: string,
  { enforceLimit = true }: { enforceLimit?: boolean } = {},
) {
  if (enforceLimit && html.length > MAX_CONTENT_LENGTH) {
    throw new ContentTooLargeError();
  }

  const clean = sanitizeHtml(html, OPTIONS).trim();

  return clean.length > 0 ? clean : '<p></p>';
}
