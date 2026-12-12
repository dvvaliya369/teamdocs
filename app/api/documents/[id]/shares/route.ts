import { z } from 'zod';

import { getCurrentUser } from '@/lib/auth';
import {
  addCollaborator,
  listCollaborators,
  type SharingFailure,
} from '@/lib/sharing';
import { isUuid } from '@/lib/session';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string }> };

const addSchema = z.object({
  email: z.email().max(254),
  role: z.enum(['viewer', 'editor']),
});

function failureResponse(reason: SharingFailure) {
  switch (reason) {
    case 'forbidden':
      return Response.json(
        { error: 'Only the owner can manage sharing.' },
        { status: 403 },
      );
    case 'user_not_found':
      return Response.json(
        { error: 'No teammate with that email address.' },
        { status: 404 },
      );
    case 'invalid_target':
      return Response.json(
        { error: 'The owner already has full access.' },
        { status: 400 },
      );
    default:
      return Response.json({ error: 'Document not found.' }, { status: 404 });
  }
}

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
    const result = await listCollaborators(id, user.id);

    if (!result.ok) return failureResponse(result.reason);

    return Response.json({ collaborators: result.data });
  } catch (error) {
    console.error('GET /api/documents/[id]/shares failed', error);

    return Response.json(
      { error: 'Unable to load sharing settings.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const { id } = await context.params;

  if (!isUuid(id)) {
    return Response.json({ error: 'Document not found.' }, { status: 404 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Expected a JSON body.' }, { status: 400 });
  }

  const parsed = addSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: 'Enter a valid email and access level.' },
      { status: 400 },
    );
  }

  try {
    const result = await addCollaborator(
      id,
      user.id,
      parsed.data.email,
      parsed.data.role,
    );

    if (!result.ok) return failureResponse(result.reason);

    return Response.json({ collaborator: result.data }, { status: 201 });
  } catch (error) {
    console.error('POST /api/documents/[id]/shares failed', error);

    return Response.json(
      { error: 'Unable to update sharing.' },
      { status: 500 },
    );
  }
}
