import { and, desc, eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { db } from '@/db';
import { documentShares, documents, users } from '@/db/schema';
import {
  canEdit,
  normalizeTitle,
  resolveRole,
  type DocumentRole,
} from '@/lib/document-rules';
import { sanitizeDocumentHtml } from '@/lib/sanitize';

const lastEditor = alias(users, 'last_editor');

export type DocumentSummary = {
  id: string;
  title: string;
  updatedAt: string;
  collaboratorCount: number;
};

export type SharedDocumentSummary = {
  id: string;
  title: string;
  updatedAt: string;
  role: 'viewer' | 'editor';
  owner: {
    name: string;
    color: string;
  };
};

export type DocumentLists = {
  owned: DocumentSummary[];
  shared: SharedDocumentSummary[];
};

/** Documents owned by the user, with a count of people they are shared with. */
async function listOwned(userId: string): Promise<DocumentSummary[]> {
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      updatedAt: documents.updatedAt,
      collaboratorCount: sql<number>`count(${documentShares.userId})::int`,
    })
    .from(documents)
    .leftJoin(documentShares, eq(documentShares.documentId, documents.id))
    .where(eq(documents.ownerId, userId))
    .groupBy(documents.id, documents.title, documents.updatedAt)
    .orderBy(desc(documents.updatedAt));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.toISOString(),
    collaboratorCount: row.collaboratorCount,
  }));
}

/** Documents another teammate owns and has shared with this user. */
async function listShared(userId: string): Promise<SharedDocumentSummary[]> {
  const rows = await db
    .select({
      id: documents.id,
      title: documents.title,
      updatedAt: documents.updatedAt,
      role: documentShares.role,
      ownerName: users.name,
      ownerColor: users.color,
    })
    .from(documentShares)
    .innerJoin(documents, eq(documents.id, documentShares.documentId))
    .innerJoin(users, eq(users.id, documents.ownerId))
    .where(eq(documentShares.userId, userId))
    .orderBy(desc(documents.updatedAt));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.toISOString(),
    role: row.role === 'viewer' ? 'viewer' : 'editor',
    owner: { name: row.ownerName, color: row.ownerColor },
  }));
}

export async function listDocuments(userId: string): Promise<DocumentLists> {
  const [owned, shared] = await Promise.all([listOwned(userId), listShared(userId)]);

  return { owned, shared };
}

export async function createDocument(
  userId: string,
  title = 'Untitled document',
): Promise<DocumentSummary> {
  const [row] = await db
    .insert(documents)
    .values({ ownerId: userId, title })
    .returning({
      id: documents.id,
      title: documents.title,
      updatedAt: documents.updatedAt,
    });

  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.toISOString(),
    collaboratorCount: 0,
  };
}

export type DocumentDetail = {
  id: string;
  title: string;
  contentHtml: string;
  version: number;
  role: DocumentRole;
  updatedAt: string;
  owner: {
    name: string;
    color: string;
  };
  lastEditedBy: string | null;
};

/**
 * Loads a document only if the user can see it. Returns null for both "does not
 * exist" and "no access", so the page cannot distinguish the two.
 */
export async function getDocumentForUser(
  documentId: string,
  userId: string,
): Promise<DocumentDetail | null> {
  const [row] = await db
    .select({
      id: documents.id,
      title: documents.title,
      contentHtml: documents.contentHtml,
      version: documents.version,
      updatedAt: documents.updatedAt,
      ownerId: documents.ownerId,
      ownerName: users.name,
      ownerColor: users.color,
      shareRole: documentShares.role,
      lastEditorName: lastEditor.name,
    })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.ownerId))
    .leftJoin(
      documentShares,
      and(
        eq(documentShares.documentId, documents.id),
        eq(documentShares.userId, userId),
      ),
    )
    .leftJoin(lastEditor, eq(lastEditor.id, documents.lastEditedBy))
    .where(eq(documents.id, documentId))
    .limit(1);

  if (!row) return null;

  const role = resolveRole(row.ownerId, userId, row.shareRole);
  if (!role) return null;

  return {
    id: row.id,
    title: row.title,
    // Defense in depth: everything is sanitized on write, and again on read.
    contentHtml: sanitizeDocumentHtml(row.contentHtml, { enforceLimit: false }),
    version: row.version,
    role,
    updatedAt: row.updatedAt.toISOString(),
    owner: { name: row.ownerName, color: row.ownerColor },
    lastEditedBy: row.lastEditorName ?? null,
  };
}

export type SaveDocumentInput = {
  documentId: string;
  userId: string;
  baseVersion: number;
  title: string;
  contentHtml: string;
};

export type SaveDocumentResult =
  | {
      ok: true;
      document: {
        id: string;
        title: string;
        version: number;
        updatedAt: string;
      };
    }
  | { ok: false; reason: 'not_found' | 'forbidden' | 'conflict' };

/**
 * Optimistic concurrency: the update only lands if the caller's version still
 * matches, so two people saving at once cannot silently overwrite each other.
 */
export type DocumentAccess = {
  ownerId: string;
  role: DocumentRole;
};

/** The single authorization lookup reused by reading, saving and sharing. */
export async function getDocumentAccess(
  documentId: string,
  userId: string,
): Promise<DocumentAccess | null> {
  const [row] = await db
    .select({
      ownerId: documents.ownerId,
      shareRole: documentShares.role,
    })
    .from(documents)
    .leftJoin(
      documentShares,
      and(
        eq(documentShares.documentId, documents.id),
        eq(documentShares.userId, userId),
      ),
    )
    .where(eq(documents.id, documentId))
    .limit(1);

  if (!row) return null;

  const role = resolveRole(row.ownerId, userId, row.shareRole);

  return role ? { ownerId: row.ownerId, role } : null;
}

export async function updateDocument(
  input: SaveDocumentInput,
): Promise<SaveDocumentResult> {
  const access = await getDocumentAccess(input.documentId, input.userId);

  if (!access) return { ok: false, reason: 'not_found' };
  if (!canEdit(access.role)) return { ok: false, reason: 'forbidden' };

  const contentHtml = sanitizeDocumentHtml(input.contentHtml);
  const title = normalizeTitle(input.title);

  const [updated] = await db
    .update(documents)
    .set({
      title,
      contentHtml,
      version: sql`${documents.version} + 1`,
      updatedAt: new Date(),
      lastEditedBy: input.userId,
    })
    .where(
      and(
        eq(documents.id, input.documentId),
        eq(documents.version, input.baseVersion),
      ),
    )
    .returning({
      id: documents.id,
      title: documents.title,
      version: documents.version,
      updatedAt: documents.updatedAt,
    });

  if (!updated) return { ok: false, reason: 'conflict' };

  return {
    ok: true,
    document: {
      id: updated.id,
      title: updated.title,
      version: updated.version,
      updatedAt: updated.updatedAt.toISOString(),
    },
  };
}

export async function createImportedDocument(
  userId: string,
  input: {
    title: string;
    contentHtml: string;
    sourceFilename: string;
  },
): Promise<{ id: string; title: string }> {
  const [row] = await db
    .insert(documents)
    .values({
      ownerId: userId,
      title: input.title,
      contentHtml: input.contentHtml,
      sourceFilename: input.sourceFilename,
      lastEditedBy: userId,
    })
    .returning({ id: documents.id, title: documents.title });

  return row;
}
