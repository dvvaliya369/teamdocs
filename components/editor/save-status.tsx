"use client";

import { Check, Loader2 } from "lucide-react";

export type SaveState = "saved" | "unsaved" | "saving" | "error" | "conflict";

const LABELS: Record<SaveState, string> = {
  saved: "All changes saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  error: "Couldn't save",
  conflict: "Out of date",
};

export function SaveStatus({
  state,
  onRetry,
}: {
  state: SaveState;
  onRetry: () => void;
}) {
  if (state === "error") {
    return (
      <div className="flex items-center gap-2 text-[12.5px] text-danger">
        <span>{LABELS.error}</span>
        <button
          type="button"
          onClick={onRetry}
          className="font-medium underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-1.5 text-[12.5px] ${
        state === "conflict" ? "text-danger" : "text-muted"
      }`}
      aria-live="polite"
    >
      {state === "saved" ? (
        <Check className="size-3.5" aria-hidden="true" />
      ) : null}
      {state === "saving" ? (
        <Loader2
          className="size-3.5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : null}
      {state === "unsaved" ? (
        <span
          className="size-1.5 rounded-full bg-[#b3b7b1]"
          aria-hidden="true"
        />
      ) : null}
      <span>{LABELS[state]}</span>
    </div>
  );
}
