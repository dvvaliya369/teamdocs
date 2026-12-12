import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Seeded demo accounts. There are no passwords: identity is chosen at sign-in
 * and carried in a signed session cookie.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    /** Avatar tint, e.g. "#6366f1". Purely cosmetic. */
    color: text('color').notNull().default('#6366f1'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Emails are compared case-insensitively when sharing, so uniqueness must
    // be case-insensitive too or "Alice@x.com" could coexist with "alice@x.com".
    uniqueIndex('users_email_lower_unique').on(sql`lower(${table.email})`),
  ],
);

export const documents = pgTable(
  'documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default('Untitled document'),
    /** Sanitized HTML. Never store client-provided markup without sanitizing. */
    contentHtml: text('content_html').notNull().default(''),
    /** Optimistic-concurrency counter: bumped on every successful save. */
    version: integer('version').notNull().default(1),
    /** Set only when the document was created by importing a file. */
    sourceFilename: text('source_filename'),
    lastEditedBy: uuid('last_edited_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('documents_owner_idx').on(table.ownerId),
    index('documents_updated_idx').on(table.updatedAt),
  ],
);

/**
 * Access is derived: a user may open a document when they own it OR have a row
 * here. Owners never get a share row, so there is a single source of truth.
 */
export const documentShares = pgTable(
  'document_shares',
  {
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.documentId, table.userId] }),
    index('document_shares_user_idx').on(table.userId),
    check('document_shares_role_check', sql`${table.role} in ('viewer', 'editor')`),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type DocumentShare = typeof documentShares.$inferSelect;
export type ShareRole = DocumentShare['role'];
