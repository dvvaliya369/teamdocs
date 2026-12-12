import { z } from 'zod';

import { getCurrentUser } from '@/lib/auth';
import { TITLE_MAX_LENGTH } from '@/lib/document-rules';
import { getDocumentForUser, updateDocument } from '@/lib/documents';
import { ContentTooLargeError, MAX_CONTENT_LENGTH } from '@/lib/sanitize';
import { isUuid } from '@/lib/session';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

const saveSchema = z.object({
  baseVersion: z.number().int().positive(),
  title: z.string().max(TITLE_MAX_LENGTH),
  contentHtml: z.string(),
});

export async function GET(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const { id } = await context.params;

  if (!isUuid(id)) {
    return Response.json({ error: 'Document not found.' }, { status: 404 });
  }

  try {
    const document = await getDocumentForUser(id, user.id);

    if (!document) {
      return Response.json({ error: 'Document not found.' }, { status: 404 });
    }

    return Response.json({ document });
  } catch (error) {
    console.error('GET /api/documents/[id] failed', error);

    return Response.json(
      { error: 'Unable to load the document.' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const { id } = await context.params;

  if (!isUuid(id)) {
    return Response.json({ error: 'Document not found.' }, { status: 404 });
  }

  // Reject obviously oversized bodies before parsing them.
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (contentLength > MAX_CONTENT_LENGTH + 10_000) {
    return Response.json({ error: 'Document is too large.' }, { status: 413 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Expected a JSON body.' }, { status: 400 });
  }

  const parsed = saveSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: 'Invalid document payload.' },
      { status: 400 },
    );
  }

  try {
    const result = await updateDocument({
      documentId: id,
      userId: user.id,
      baseVersion: parsed.data.baseVersion,
      title: parsed.data.title,
      contentHtml: parsed.data.contentHtml,
    });

    if (!result.ok) {
      switch (result.reason) {
        case 'not_found':
          return Response.json(
            { error: 'Document not found.' },
            { status: 404 },
          );
        case 'forbidden':
          return Response.json(
            { error: 'You cannot edit this document.' },
            { status: 403 },
          );
        case 'conflict':
          return Response.json(
            {
              error: 'This document changed since you loaded it.',
              code: 'VERSION_CONFLICT',
            },
            { status: 409 },
          );
      }
    }

    return Response.json({ document: result.document });
  } catch (error) {
    if (error instanceof ContentTooLargeError) {
      return Response.json({ error: 'Document is too large.' }, { status: 413 });
    }

    console.error('PATCH /api/documents/[id] failed', error);

    return Response.json(
      { error: 'Unable to save the document.' },
      { status: 500 },
    );
  }
}
