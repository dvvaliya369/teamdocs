const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Compact "edited" timestamp: "just now", "4 minutes ago", "3 days ago", then
 * an absolute date once something is older than a week.
 */
export function formatRelativeTime(iso: string, now = Date.now()) {
  const timestamp = new Date(iso).getTime();

  if (Number.isNaN(timestamp)) return "";

  const diff = timestamp - now;
  const abs = Math.abs(diff);

  if (abs < MINUTE) return "just now";
  if (abs < HOUR) return relative.format(Math.round(diff / MINUTE), "minute");
  if (abs < DAY) return relative.format(Math.round(diff / HOUR), "hour");
  if (abs < 7 * DAY) return relative.format(Math.round(diff / DAY), "day");

  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
