import { describe, expect, it } from 'vitest';

import { formatRelativeTime } from '@/lib/format';

const NOW = Date.parse('2026-12-12T12:00:00Z');

function ago(ms: number) {
  return new Date(NOW - ms).toISOString();
}

describe('formatRelativeTime', () => {
  it('renders very recent edits as "just now"', () => {
    expect(formatRelativeTime(ago(20_000), NOW)).toBe('just now');
  });

  it('renders minutes, hours and days', () => {
    expect(formatRelativeTime(ago(5 * 60_000), NOW)).toBe('5 minutes ago');
    expect(formatRelativeTime(ago(3 * 3_600_000), NOW)).toBe('3 hours ago');
    expect(formatRelativeTime(ago(2 * 86_400_000), NOW)).toBe('2 days ago');
  });

  it('falls back to a date after a week', () => {
    expect(formatRelativeTime(ago(30 * 86_400_000), NOW)).toMatch(/Nov|Dec/);
  });

  it('returns an empty string for invalid input', () => {
    expect(formatRelativeTime('not-a-date', NOW)).toBe('');
  });
});
