"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { LoginForm } from "./login-form";
import type { Teammate } from "./types";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; teammates: Teammate[] };

function SkeletonRows() {
  return (
    <div className="flex flex-col gap-2.5">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="flex h-[72px] items-center gap-3.5 rounded-xl border border-line bg-surface px-4"
        >
          <span className="size-10 shrink-0 animate-pulse rounded-full bg-line motion-reduce:animate-none" />
          <span className="flex-1">
            <span className="block h-3 w-32 animate-pulse rounded bg-line motion-reduce:animate-none" />
            <span className="mt-2 block h-2.5 w-44 animate-pulse rounded bg-line/70 motion-reduce:animate-none" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function LoginPanel() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  // Abort the previous request when retrying or unmounting, so a slow response
  // can never overwrite a newer one (or update an unmounted component).
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    fetch("/api/users", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`GET /api/users failed with ${response.status}`);
        }

        const data: unknown = await response.json();

        if (
          typeof data !== "object" ||
          data === null ||
          !Array.isArray((data as { users?: unknown }).users)
        ) {
          throw new Error("Unexpected response shape");
        }

        return (data as { users: Teammate[] }).users;
      })
      .then((teammates) => {
        if (controller.signal.aborted) return;
        setState({ status: "ready", teammates });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState({ status: "error" });
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    // Back to the skeleton immediately; the effect refetches on attempt change.
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  if (state.status === "loading") {
    return (
      <div aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading your teammates…</span>
        <SkeletonRows />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-line bg-surface px-4 py-3.5"
      >
        <p className="text-[13px] leading-5 text-danger">
          We couldn&apos;t load your workspace.
        </p>
        <button
          type="button"
          onClick={retry}
          className="mt-2 text-[13px] font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
        >
          Try again
        </button>
      </div>
    );
  }

  return <LoginForm teammates={state.teammates} />;
}
