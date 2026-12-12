export const DEFAULT_TITLE = "Untitled document";
export const TITLE_MAX_LENGTH = 200;

export type DocumentRole = "owner" | "editor" | "viewer";

/**
 * Access is derived from a single source of truth: the owner id, or a share row.
 * Owners never get a share row, so this is the only place the rule lives.
 */
export function resolveRole(
  ownerId: string,
  userId: string,
  shareRole: string | null | undefined,
): DocumentRole | null {
  if (ownerId === userId) return "owner";
  if (shareRole === "editor") return "editor";
  if (shareRole === "viewer") return "viewer";

  return null;
}

export function canEdit(role: DocumentRole | null) {
  return role === "owner" || role === "editor";
}

/** Titles are trimmed, collapsed, capped, and never empty in storage. */
export function normalizeTitle(value: string) {
  const trimmed = value.replace(/\s+/g, " ").trim();

  if (!trimmed) return DEFAULT_TITLE;

  return trimmed.slice(0, TITLE_MAX_LENGTH);
}

/** Only the owner can change who has access. Editors can edit content only. */
export function canManageSharing(role: DocumentRole | null) {
  return role === "owner";
}

export type ShareRole = "viewer" | "editor";

export type Collaborator = {
  id: string;
  name: string;
  email: string;
  color: string;
  role: DocumentRole;
  isOwner: boolean;
};
