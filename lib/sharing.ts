import { and, asc, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { documentShares, users } from '@/db/schema';
import {
  canManageSharing,
  type Collaborator,
  type ShareRole,
} from '@/lib/document-rules';
import { getDocumentAccess } from '@/lib/documents';

export type SharingFailure =
  | 'not_found'
  | 'forbidden'
  | 'user_not_found'
  | 'invalid_target';

export type SharingResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: SharingFailure };

export type ShareTarget = {
  id: string;
  name: string;
  email: string;
  color: string;
};

function toCollaborator(
  user: ShareTarget,
  role: Collaborator['role'],
  isOwner = false,
): Collaborator {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    color: user.color,
    role,
    isOwner,
  };
}

/**
 * Returns the owner plus every collaborator. Owner-only: access management is
 * not visible to editors or viewers.
 */
export async function listCollaborators(
  documentId: string,
  requesterId: string,
): Promise<SharingResult<Collaborator[]>> {
  const access = await getDocumentAccess(documentId, requesterId);

  if (!access) return { ok: false, reason: 'not_found' };
  if (!canManageSharing(access.role)) return { ok: false, reason: 'forbidden' };

  const [owner] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      color: users.color,
    })
    .from(users)
    .where(eq(users.id, access.ownerId))
    .limit(1);

  if (!owner) return { ok: false, reason: 'not_found' };

  const shares = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      color: users.color,
      role: documentShares.role,
    })
    .from(documentShares)
    .innerJoin(users, eq(users.id, documentShares.userId))
    .where(eq(documentShares.documentId, documentId))
    .orderBy(asc(users.name));

  return {
    ok: true,
    data: [
      toCollaborator(owner, 'owner', true),
      ...shares.map((share) =>
        toCollaborator(share, share.role === 'editor' ? 'editor' : 'viewer'),
      ),
    ],
  };
}

/**
 * Grants access, or updates the role if the person already has a share row.
 * Upsert semantics make "add" and "change role" the same safe operation.
 */
export async function addCollaborator(
  documentId: string,
  requesterId: string,
  email: string,
  role: ShareRole,
): Promise<SharingResult<Collaborator>> {
  const access = await getDocumentAccess(documentId, requesterId);

  if (!access) return { ok: false, reason: 'not_found' };
  if (!canManageSharing(access.role)) return { ok: false, reason: 'forbidden' };

  const normalizedEmail = email.trim().toLowerCase();

  const [target] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      color: users.color,
    })
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`)
    .limit(1);

  if (!target) return { ok: false, reason: 'user_not_found' };
  if (target.id === access.ownerId) return { ok: false, reason: 'invalid_target' };

  const [share] = await db
    .insert(documentShares)
    .values({ documentId, userId: target.id, role })
    .onConflictDoUpdate({
      target: [documentShares.documentId, documentShares.userId],
      set: { role },
    })
    .returning({ role: documentShares.role });

  return {
    ok: true,
    data: toCollaborator(
      target,
      share.role === 'editor' ? 'editor' : 'viewer',
    ),
  };
}

export async function removeCollaborator(
  documentId: string,
  requesterId: string,
  targetUserId: string,
): Promise<SharingResult<null>> {
  const access = await getDocumentAccess(documentId, requesterId);

  if (!access) return { ok: false, reason: 'not_found' };
  if (!canManageSharing(access.role)) return { ok: false, reason: 'forbidden' };
  if (targetUserId === access.ownerId) {
    return { ok: false, reason: 'invalid_target' };
  }

  const removed = await db
    .delete(documentShares)
    .where(
      and(
        eq(documentShares.documentId, documentId),
        eq(documentShares.userId, targetUserId),
      ),
    )
    .returning({ userId: documentShares.userId });

  if (removed.length === 0) return { ok: false, reason: 'not_found' };

  return { ok: true, data: null };
}
