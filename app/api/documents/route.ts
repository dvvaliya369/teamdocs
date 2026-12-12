import { z } from 'zod';

import { getCurrentUser } from '@/lib/auth';
import { createDocument, listDocuments } from '@/lib/documents';

export const dynamic = 'force-dynamic';

const createDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
});

export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: 'Not signed in.' }, { status: 401 });
  }

  try {
    const lists = await listDocuments(user.id);
    return Response.json(lists);
  } catch (error) {
    console.error('GET /api/documents failed', error);

    return Response.json(
      { error: 'Unable to load documents.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: 'Not signed in.' }, { status: 401 });
  }

  let body: unknown = {};

  try {
    body = await request.json();
  } catch {
    // An empty body is valid: it means "create with the default title".
  }

  const parsed = createDocumentSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: 'Document title must be 1–200 characters.' },
      { status: 400 },
    );
  }

  try {
    const document = await createDocument(user.id, parsed.data.title);
    return Response.json({ document }, { status: 201 });
  } catch (error) {
    console.error('POST /api/documents failed', error);

    return Response.json(
      { error: 'Unable to create the document.' },
      { status: 500 },
    );
  }
}
