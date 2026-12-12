import { describe, expect, it } from 'vitest';

import {
  canEdit,
  canManageSharing,
  DEFAULT_TITLE,
  normalizeTitle,
  resolveRole,
  TITLE_MAX_LENGTH,
} from '@/lib/document-rules';

const OWNER = 'owner-id';
const USER = 'user-id';

describe('resolveRole', () => {
  it('gives the owner access even without a share row', () => {
    expect(resolveRole(OWNER, OWNER, null)).toBe('owner');
  });

  it('owner role wins over a mistakenly present share row', () => {
    expect(resolveRole(OWNER, OWNER, 'viewer')).toBe('owner');
  });

  it('maps share roles', () => {
    expect(resolveRole(OWNER, USER, 'editor')).toBe('editor');
    expect(resolveRole(OWNER, USER, 'viewer')).toBe('viewer');
  });

  it('returns null for strangers and unknown roles', () => {
    expect(resolveRole(OWNER, USER, null)).toBeNull();
    expect(resolveRole(OWNER, USER, 'admin')).toBeNull();
  });
});

describe('canEdit', () => {
  it('allows owners and editors only', () => {
    expect(canEdit('owner')).toBe(true);
    expect(canEdit('editor')).toBe(true);
    expect(canEdit('viewer')).toBe(false);
    expect(canEdit(null)).toBe(false);
  });
});

describe('normalizeTitle', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeTitle('  My   notes \n')).toBe('My notes');
  });

  it('falls back to the default title', () => {
    expect(normalizeTitle('')).toBe(DEFAULT_TITLE);
    expect(normalizeTitle('   ')).toBe(DEFAULT_TITLE);
  });

  it('caps long titles', () => {
    const long = 'a'.repeat(TITLE_MAX_LENGTH + 50);

    expect(normalizeTitle(long)).toHaveLength(TITLE_MAX_LENGTH);
  });
});

describe('canManageSharing', () => {
  it('allows only the owner to manage access', () => {
    expect(canManageSharing('owner')).toBe(true);
    expect(canManageSharing('editor')).toBe(false);
    expect(canManageSharing('viewer')).toBe(false);
    expect(canManageSharing(null)).toBe(false);
  });
});
