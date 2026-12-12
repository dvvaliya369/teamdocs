"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { DocumentLists, DocumentSummary } from "@/lib/documents";

import {
  OwnedDocumentRow,
  SharedDocumentRow,
} from "./document-row";
import { ImportButton } from "./import-button";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: DocumentLists };

function SkeletonList() {
  return (
    <div className="flex flex-col gap-2">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="flex h-[68px] items-center gap-3.5 rounded-xl border border-line bg-surface px-4"
        >
          <span className="size-9 shrink-0 animate-pulse rounded-lg bg-line motion-reduce:animate-none" />
          <span className="flex-1">
            <span className="block h-3 w-44 animate-pulse rounded bg-line motion-reduce:animate-none" />
            <span className="mt-2 block h-2.5 w-28 animate-pulse rounded bg-line/70 motion-reduce:animate-none" />
          </span>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface/60 px-6 py-9 text-center">
      <p className="text-[14px] font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-5 text-muted">
        {body}
      </p>
    </div>
  );
}

function SectionHeading({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="text-[13px] font-semibold text-ink">{label}</h2>
      <span className="text-[12px] tabular-nums text-muted">{count}</span>
    </div>
  );
}

export function DashboardLists() {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const createLock = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    fetch("/api/documents", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          router.push("/login");
          return null;
        }

        if (!response.ok) {
          throw new Error(`GET /api/documents failed with ${response.status}`);
        }

        const data = (await response.json()) as DocumentLists;
        return data;
      })
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        setState({ status: "ready", data });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState({ status: "error" });
      });

    return () => controller.abort();
  }, [attempt, router]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  const handleCreate = useCallback(async () => {
    if (createLock.current) return;

    createLock.current = true;
    setCreating(true);
    setCreateError(null);

    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(`POST /api/documents failed with ${response.status}`);
      }

      const { document } = (await response.json()) as {
        document: DocumentSummary;
      };

      setState((previous) =>
        previous.status === "ready"
          ? {
              status: "ready",
              data: {
                owned: [document, ...previous.data.owned],
                shared: previous.data.shared,
              },
            }
          : previous,
      );
    } catch {
      setCreateError("We couldn't create the document. Please try again.");
    } finally {
      createLock.current = false;
      setCreating(false);
    }
  }, [router]);

  return (
    <div>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">
            Documents
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Create, edit, and share documents with your team.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ImportButton />
          <button
            type="button"
            onClick={() => void handleCreate()}
            disabled={creating}
            aria-busy={creating || undefined}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-accent px-3.5 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#2a4f4a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:opacity-70 motion-reduce:transition-none"
          >
            <Plus className="size-4" aria-hidden="true" />
            {creating ? "Creating…" : "New document"}
          </button>
        </div>
      </div>

      <div aria-live="polite">
        {createError ? (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {createError}
          </p>
        ) : null}
      </div>

      {state.status === "loading" ? (
        <div className="mt-8" aria-busy="true" aria-live="polite">
          <span className="sr-only">Loading your documents…</span>
          <SkeletonList />
        </div>
      ) : null}

      {state.status === "error" ? (
        <div
          role="alert"
          className="mt-8 rounded-xl border border-line bg-surface px-4 py-3.5"
        >
          <p className="text-[13px] text-danger">
            We couldn&apos;t load your documents.
          </p>
          <button
            type="button"
            onClick={retry}
            className="mt-2 text-[13px] font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
          >
            Try again
          </button>
        </div>
      ) : null}

      {state.status === "ready" ? (
        <>
          <section className="mt-9">
            <SectionHeading
              label="My documents"
              count={state.data.owned.length}
            />
            <ul className="mt-3 flex flex-col gap-2">
              {state.data.owned.length === 0 ? (
                <li>
                  <EmptyState
                    title="No documents yet"
                    body="Create your first document and it will show up here."
                  />
                </li>
              ) : (
                state.data.owned.map((document) => (
                  <OwnedDocumentRow key={document.id} document={document} />
                ))
              )}
            </ul>
          </section>

          <section className="mt-8">
            <SectionHeading
              label="Shared with me"
              count={state.data.shared.length}
            />
            <ul className="mt-3 flex flex-col gap-2">
              {state.data.shared.length === 0 ? (
                <li>
                  <EmptyState
                    title="Nothing shared yet"
                    body="When a teammate shares a document with you, it will appear here."
                  />
                </li>
              ) : (
                state.data.shared.map((document) => (
                  <SharedDocumentRow key={document.id} document={document} />
                ))
              )}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}
