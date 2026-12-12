"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

import { TeammateOption } from "./teammate-option";
import type { Teammate } from "./types";

export function LoginForm({ teammates }: { teammates: Teammate[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A ref, not state: the double-submit guard must be correct *synchronously*
  // on click, before React has re-rendered with the new pending state.
  const inFlight = useRef(false);

  // Stable identity keeps memoized rows from re-rendering when this form does.
  const handleSelect = useCallback(
    async (userId: string) => {
      if (inFlight.current) return;

      inFlight.current = true;
      setPendingId(userId);
      setError(null);

      try {
        const response = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId }),
        });

        if (!response.ok) {
          throw new Error(`Session request failed with ${response.status}`);
        }

        router.push("/documents");
        router.refresh();
      } catch {
        setError("We couldn't sign you in. Please try again.");
        setPendingId(null);
        inFlight.current = false;
      }
    },
    [router],
  );

  return (
    <div>
      <div className="flex flex-col gap-2.5">
        {teammates.map((teammate) => (
          <TeammateOption
            key={teammate.id}
            teammate={teammate}
            pending={pendingId === teammate.id}
            disabled={pendingId !== null}
            onSelect={handleSelect}
          />
        ))}
      </div>

      {teammates.length === 0 ? (
        <p className="mt-4 rounded-lg border border-line bg-surface px-4 py-3 text-[13px] text-muted">
          No teammates found. Run <code className="font-mono text-[12px]">pnpm db:seed</code> to
          load the demo accounts.
        </p>
      ) : null}

      <div aria-live="polite">
        {error ? (
          <p role="alert" className="mt-3.5 text-[13px] leading-5 text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
