"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  // Synchronous guard; state alone can lag behind a fast double click.
  const inFlight = useRef(false);

  const handleSignOut = useCallback(async () => {
    if (inFlight.current) return;

    inFlight.current = true;
    setPending(true);
    setError(false);

    try {
      const response = await fetch("/api/session", { method: "DELETE" });

      if (!response.ok) {
        throw new Error(`DELETE /api/session failed with ${response.status}`);
      }

      router.push("/login");
      router.refresh();
    } catch {
      setError(true);
      setPending(false);
      inFlight.current = false;
    }
  }, [router]);

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={() => void handleSignOut()}
        disabled={pending}
        aria-busy={pending || undefined}
        className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] font-medium text-ink transition-colors duration-150 hover:border-line-strong hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:opacity-60 motion-reduce:transition-none"
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {error ? (
        <p role="alert" className="text-[12px] text-danger">
          Couldn&apos;t sign out. Try again.
        </p>
      ) : null}
    </div>
  );
}
