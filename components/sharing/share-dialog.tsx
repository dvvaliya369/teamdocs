"use client";

import { Loader2, UserMinus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Avatar } from "@/components/ui/avatar";
import { RoleChip } from "@/components/documents/role-chip";
import { RoleSelect } from "@/components/sharing/role-select";
import type {
  Collaborator,
  ShareRole,
} from "@/lib/document-rules";

type LoadState = "loading" | "error" | "ready";

type TeammateOption = {
  id: string;
  name: string;
  email: string;
  color: string;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function sortCollaborators(list: Collaborator[]) {
  return [...list].sort((a, b) => {
    if (a.isOwner !== b.isOwner) return a.isOwner ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export function ShareDialog({
  documentId,
  onClose,
}: {
  documentId: string;
  onClose: () => void;
}) {
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [teammates, setTeammates] = useState<TeammateOption[]>([]);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("viewer");
  const [adding, setAdding] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    emailInputRef.current?.focus();

    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !panel) return;

      const nodes = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((node) => node.offsetParent !== null);

      if (nodes.length === 0) return;

      const first = nodes[0];
      const last = nodes[nodes.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetch(`/api/documents/${documentId}/shares`, {
        cache: "no-store",
        signal: controller.signal,
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(`shares request failed with ${response.status}`);
        }
        const data = (await response.json()) as { collaborators: Collaborator[] };
        return data.collaborators ?? [];
      }),
      fetch("/api/users", { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) return [];
          const data = (await response.json()) as { users: TeammateOption[] };
          return data.users ?? [];
        })
        .catch(() => []),
    ])
      .then(([nextCollaborators, nextTeammates]) => {
        if (controller.signal.aborted) return;
        setCollaborators(sortCollaborators(nextCollaborators));
        setTeammates(nextTeammates);
        setLoadState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadState("error");
      });

    return () => controller.abort();
  }, [documentId, reloadKey]);

  const retry = useCallback(() => {
    setLoadState("loading");
    setReloadKey((value) => value + 1);
  }, []);

  const handleAdd = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const trimmed = email.trim();
      if (!trimmed || adding) return;

      setAdding(true);
      setFormError(null);
      setNotice(null);

      try {
        const response = await fetch(`/api/documents/${documentId}/shares`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmed, role }),
        });

        const data = (await response.json().catch(() => ({}))) as {
          collaborator?: Collaborator;
          error?: string;
        };

        if (!response.ok || !data.collaborator) {
          setFormError(data.error ?? "We couldn't add that person.");
          return;
        }

        const collaborator = data.collaborator;

        setCollaborators((previous) =>
          sortCollaborators([
            ...previous.filter((item) => item.id !== collaborator.id),
            collaborator,
          ]),
        );
        setEmail("");
        setNotice(`Added ${collaborator.name}.`);
      } catch {
        setFormError("We couldn't add that person. Please try again.");
      } finally {
        setAdding(false);
      }
    },
    [adding, documentId, email, role],
  );

  const handleRoleChange = useCallback(
    async (collaborator: Collaborator, nextRole: ShareRole) => {
      if (busyUserId || collaborator.role === nextRole) return;

      const previousRole = collaborator.role;
      setBusyUserId(collaborator.id);
      setFormError(null);
      setNotice(null);
      setCollaborators((previous) =>
        previous.map((item) =>
          item.id === collaborator.id ? { ...item, role: nextRole } : item,
        ),
      );

      try {
        const response = await fetch(`/api/documents/${documentId}/shares`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: collaborator.email, role: nextRole }),
        });

        if (!response.ok) throw new Error("role change failed");

        setNotice(
          `${collaborator.name} is now ${nextRole === "editor" ? "an editor" : "a viewer"}.`,
        );
      } catch {
        setCollaborators((previous) =>
          previous.map((item) =>
            item.id === collaborator.id
              ? { ...item, role: previousRole }
              : item,
          ),
        );
        setFormError("We couldn't change that access level. Please try again.");
      } finally {
        setBusyUserId(null);
      }
    },
    [busyUserId, documentId],
  );

  const handleRemove = useCallback(
    async (collaborator: Collaborator) => {
      if (busyUserId) return;

      setBusyUserId(collaborator.id);
      setFormError(null);
      setNotice(null);

      try {
        const response = await fetch(
          `/api/documents/${documentId}/shares/${collaborator.id}`,
          { method: "DELETE" },
        );

        if (!response.ok && response.status !== 404) {
          throw new Error("remove failed");
        }

        setCollaborators((previous) =>
          previous.filter((item) => item.id !== collaborator.id),
        );
        setNotice(`Removed ${collaborator.name}.`);
      } catch {
        setFormError("We couldn't remove that person. Please try again.");
      } finally {
        setBusyUserId(null);
      }
    },
    [busyUserId, documentId],
  );

  const owner = collaborators.find((item) => item.isOwner);
  const candidates = teammates.filter(
    (candidate) => !collaborators.some((item) => item.id === candidate.id),
  );

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#202321]/35 p-0 backdrop-blur-[1px] sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        className="max-h-[92dvh] w-full max-w-130 overflow-y-auto rounded-t-2xl border border-line bg-surface shadow-[0_24px_70px_rgba(32,35,33,0.22)] sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2
              id="share-dialog-title"
              className="text-[16px] font-semibold tracking-[-0.01em] text-ink"
            >
              Share document
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Only people listed here can open this document.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sharing dialog"
            className="grid size-8 shrink-0 place-items-center rounded-md text-[#8a8e89] transition-colors hover:bg-[#f1f0ec] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleAdd} className="border-b border-line px-5 py-4">
          <label
            htmlFor="share-email"
            className="text-[12px] font-medium text-ink"
          >
            Add people
          </label>

          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              ref={emailInputRef}
              id="share-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="teammate@ajaia.dev"
              autoComplete="off"
              list="share-teammates"
              className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-[13px] text-ink placeholder:text-[#a9ada8] focus:border-accent/40 focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
            <datalist id="share-teammates">
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.email}>
                  {candidate.name}
                </option>
              ))}
            </datalist>

            <RoleSelect
              value={role}
              onChange={setRole}
              ariaLabel="Access level for the person you are adding"
              align="right"
            />

            <button
              type="submit"
              disabled={adding || email.trim().length === 0}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 text-[12.5px] font-medium text-white transition-colors hover:bg-[#2a4f4a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50 motion-reduce:transition-none"
            >
              {adding ? (
                <Loader2
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : null}
              {adding ? "Adding…" : "Add"}
            </button>
          </div>

          <div aria-live="polite">
            {formError ? (
              <p role="alert" className="mt-2 text-[12.5px] text-danger">
                {formError}
              </p>
            ) : null}
            {notice ? (
              <p className="mt-2 text-[12.5px] text-accent">{notice}</p>
            ) : null}
          </div>
        </form>

        <section className="px-5 py-4">
          <h3 className="text-[12px] font-medium text-ink">
            People with access
          </h3>

          {loadState === "loading" ? (
            <div className="mt-3 flex flex-col gap-2" aria-busy="true">
              {[0, 1].map((index) => (
                <div key={index} className="flex items-center gap-3 py-2">
                  <span className="size-8 animate-pulse rounded-full bg-line motion-reduce:animate-none" />
                  <span className="flex-1">
                    <span className="block h-2.5 w-28 animate-pulse rounded bg-line motion-reduce:animate-none" />
                    <span className="mt-1.5 block h-2 w-40 animate-pulse rounded bg-line/70 motion-reduce:animate-none" />
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {loadState === "error" ? (
            <div className="mt-3 rounded-lg border border-line bg-[#fbfaf7] px-3 py-2.5">
              <p role="alert" className="text-[12.5px] text-danger">
                We couldn&apos;t load sharing settings.
              </p>
              <button
                type="button"
                onClick={retry}
                className="mt-1.5 text-[12.5px] font-medium text-accent underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                Try again
              </button>
            </div>
          ) : null}

          {loadState === "ready" ? (
            <ul className="mt-1 divide-y divide-line">
              {collaborators.map((collaborator) => (
                <li
                  key={collaborator.id}
                  className="flex items-center gap-3 py-2.5"
                >
                  <Avatar
                    name={collaborator.name}
                    color={collaborator.color}
                    size={32}
                  />

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-medium text-ink">
                      {collaborator.name}
                      {collaborator.isOwner && owner ? " (you)" : ""}
                    </p>
                    <p className="truncate text-[12px] text-muted">
                      {collaborator.email}
                    </p>
                  </div>

                  {collaborator.isOwner ? (
                    <RoleChip role="owner" />
                  ) : (
                    <div className="flex items-center gap-1">
                      <RoleSelect
                        value={
                          collaborator.role === "editor" ? "editor" : "viewer"
                        }
                        onChange={(nextRole) =>
                          void handleRoleChange(collaborator, nextRole)
                        }
                        ariaLabel={`Access level for ${collaborator.name}`}
                        variant="compact"
                        align="right"
                        disabled={busyUserId !== null}
                      />

                      <button
                        type="button"
                        onClick={() => void handleRemove(collaborator)}
                        disabled={busyUserId !== null}
                        aria-label={`Remove ${collaborator.name}`}
                        className="grid size-8 place-items-center rounded-md text-[#9a9e99] transition-colors hover:bg-[#fbeeec] hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 disabled:opacity-50 motion-reduce:transition-none"
                      >
                        <UserMinus className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <p className="border-t border-line px-5 py-3 text-[11.5px] leading-4 text-muted">
          Viewers can read. Editors can edit. Only the owner can manage access.
        </p>
      </div>
    </div>,
    document.body,
  );
}
