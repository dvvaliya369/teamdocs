"use client";

import { formatRelativeTime } from "@/lib/format";

/**
 * Relative times differ between the server render and hydration, so the element
 * opts out of hydration mismatch warnings and keeps a machine-readable value.
 */
export function RelativeTimestamp({
  iso,
  prefix = "",
}: {
  iso: string;
  prefix?: string;
}) {
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {prefix}
      {formatRelativeTime(iso)}
    </time>
  );
}
