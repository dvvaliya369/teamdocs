import { ArrowRight } from "lucide-react";
import { memo, useMemo, type CSSProperties } from "react";

import type { Teammate } from "./types";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

type Props = {
  teammate: Teammate;
  pending: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
};

/**
 * Memoized because the parent re-renders on unrelated state (error text,
 * pending id). The handler is passed by reference and receives the id, so it
 * stays stable across renders — an inline arrow here would defeat memo().
 */
function TeammateOptionComponent({ teammate, pending, disabled, onSelect }: Props) {
  // Stable object identity so memo()'s prop comparison isn't invalidated by a
  // fresh style object on every parent render.
  const avatarStyle = useMemo<CSSProperties>(
    () => ({
      backgroundColor: `color-mix(in srgb, ${teammate.color} 14%, #ffffff)`,
      color: `color-mix(in srgb, ${teammate.color} 62%, #14201c)`,
      boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${teammate.color} 20%, #ffffff)`,
    }),
    [teammate.color],
  );

  const label = initials(teammate.name);

  return (
    <button
      type="button"
      onClick={() => onSelect(teammate.id)}
      disabled={disabled}
      aria-busy={pending || undefined}
      aria-label={`Sign in as ${teammate.name}`}
      className={[
        "group flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left",
        "transition-[background-color,border-color] duration-150 ease-out motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page",
        pending
          ? "border-accent/30 bg-accent-soft"
          : "border-line bg-surface hover:border-line-strong hover:bg-hover",
        disabled && !pending ? "cursor-not-allowed opacity-70" : "",
      ].join(" ")}
    >
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-semibold"
        style={avatarStyle}
      >
        {label}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-medium text-ink">
          {teammate.name}
        </span>
        <span className="mt-0.5 block truncate text-[12.5px] text-muted">
          {teammate.email}
        </span>
      </span>

      {pending ? (
        <svg
          className="size-4 shrink-0 animate-spin text-accent motion-reduce:animate-none"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
          <path d="M14.5 8a6.5 6.5 0 0 0-6.5-6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : (
        <ArrowRight
          className="size-4 shrink-0 text-[#a9ada8] transition-transform duration-150 ease-out group-hover:translate-x-0.5 motion-reduce:transform-none"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

export const TeammateOption = memo(TeammateOptionComponent);
