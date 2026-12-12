import { getCurrentUser } from '@/lib/auth';
import type { SharingFailure } from '@/lib/sharing';
import { removeCollaborator } from '@/lib/sharing';
import { isUuid } from '@/lib/session';

export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ id: string; userId: string }> };

function failureResponse(reason: SharingFailure) {
  switch (reason) {
    case 'forbidden':
      return Response.json(
        { error: 'Only the owner can manage sharing.' },
        { status: 403 },
      );
    case 'invalid_target':
      return Response.json(
        { error: 'The owner cannot be removed.' },
        { status: 400 },
      );
    default:
      return Response.json({ error: 'Collaborator not found.' }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const { id, userId } = await context.params;

  if (!isUuid(id) || !isUuid(userId)) {
    return Response.json({ error: 'Collaborator not found.' }, { status: 404 });
  }

  try {
    const result = await removeCollaborator(id, user.id, userId);

    if (!result.ok) return failureResponse(result.reason);

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error('DELETE /api/documents/[id]/shares/[userId] failed', error);

    return Response.json(
      { error: 'Unable to remove access.' },
      { status: 500 },
    );
  }
}
