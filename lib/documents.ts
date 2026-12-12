import { desc, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { documentShares, documents, users } from '@/db/schema';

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
