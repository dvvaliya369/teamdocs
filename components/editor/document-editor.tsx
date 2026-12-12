"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { RoleChip } from "@/components/documents/role-chip";
import { ShareButton } from "@/components/sharing/share-button";
import { Avatar } from "@/components/ui/avatar";
import { RelativeTimestamp } from "@/components/ui/relative-time";
import type { CurrentUser } from "@/lib/auth";
import {
  normalizeTitle,
  TITLE_MAX_LENGTH,
} from "@/lib/document-rules";
import type { DocumentDetail } from "@/lib/documents";

import { EditorToolbar } from "./editor-toolbar";
import { SaveStatus, type SaveState } from "./save-status";

const AUTOSAVE_DELAY = 900;

type Props = {
  initialDocument: DocumentDetail;
  currentUser: CurrentUser;
};

export function DocumentEditor({ initialDocument, currentUser }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(initialDocument.title);
  const [status, setStatus] = useState<SaveState>("saved");
  const [conflict, setConflict] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState(initialDocument.updatedAt);
  const [lastEditorName, setLastEditorName] = useState(
    initialDocument.lastEditedBy,
  );

  const editorRef = useRef<Editor | null>(null);
  const versionRef = useRef(initialDocument.version);
  const titleRef = useRef(initialDocument.title);
  const savedTitleRef = useRef(initialDocument.title);
  const revisionRef = useRef(0);
  const savedRevisionRef = useRef(0);
  const saveLock = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressRef = useRef(false);
  const saveNowRef = useRef<() => Promise<void>>(async () => {});
  const scheduleRef = useRef<() => void>(() => {});

  const editor = useEditor(
    {
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({
          heading: { levels: [1, 2, 3] },
          link: { openOnClick: false },
        }),
      ],
      content: initialDocument.contentHtml,
      editorProps: {
        attributes: {
          class:
            "doc-prose doc-editor min-h-[52vh] focus:outline-none",
          "aria-label": "Document content",
        },
      },
      onUpdate: () => {
        if (suppressRef.current) return;

        revisionRef.current += 1;
        setStatus("unsaved");
        scheduleRef.current();
      },
    },
    [],
  );

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const performSave = useCallback(async () => {
    const currentEditor = editorRef.current;

    if (!currentEditor || saveLock.current) return;
    if (revisionRef.current === savedRevisionRef.current) return;

    const revision = revisionRef.current;

    saveLock.current = true;
    setStatus("saving");
    setMessage(null);

    try {
      const response = await fetch(`/api/documents/${initialDocument.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseVersion: versionRef.current,
          title: titleRef.current,
          contentHtml: currentEditor.getHTML(),
        }),
      });

      if (response.status === 401) {
        router.replace("/login");
        return;
      }

      if (response.status === 403) {
        currentEditor.setEditable(false);
        setMessage("You no longer have edit access to this document.");
        setStatus("error");
        return;
      }

      if (response.status === 409) {
        if (timerRef.current) clearTimeout(timerRef.current);
        currentEditor.setEditable(false);
        setConflict(true);
        setStatus("conflict");
        return;
      }

      if (!response.ok) {
        throw new Error(`PATCH /api/documents/${initialDocument.id} failed`);
      }

      const data = (await response.json()) as {
        document: { version: number; title: string; updatedAt: string };
      };

      versionRef.current = data.document.version;
      savedRevisionRef.current = revision;
      savedTitleRef.current = data.document.title;
      setUpdatedAt(data.document.updatedAt);
      setLastEditorName(currentUser.name);

      if (revisionRef.current === revision) {
        setStatus("saved");
      } else {
        setStatus("unsaved");
        scheduleRef.current();
      }
    } catch {
      setMessage("We couldn't save your changes.");
      setStatus("error");
    } finally {
      saveLock.current = false;
    }
  }, [currentUser.name, initialDocument.id, router]);

  const scheduleSave = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void saveNowRef.current();
    }, AUTOSAVE_DELAY);
  }, []);

  useEffect(() => {
    saveNowRef.current = performSave;
    scheduleRef.current = scheduleSave;
  }, [performSave, scheduleSave]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // Warn before leaving with unsaved work.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (revisionRef.current !== savedRevisionRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);

    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // Save immediately when the tab is hidden, which covers most real exits.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void saveNowRef.current();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  const handleTitleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;

      titleRef.current = value;
      setTitle(value);
      revisionRef.current += 1;
      setStatus("unsaved");
      scheduleRef.current();
    },
    [],
  );

  const handleTitleBlur = useCallback(() => {
    const normalized = normalizeTitle(titleRef.current);

    if (normalized !== titleRef.current) {
      titleRef.current = normalized;
      setTitle(normalized);
      revisionRef.current += 1;
      setStatus("unsaved");
    }

    void saveNowRef.current();
  }, []);

  const handleTitleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        event.currentTarget.blur();
      }

      if (event.key === "Escape") {
        event.preventDefault();
        titleRef.current = savedTitleRef.current;
        setTitle(savedTitleRef.current);
        event.currentTarget.blur();
      }
    },
    [],
  );

  const reloadLatest = useCallback(async () => {
    setMessage(null);

    try {
      const response = await fetch(`/api/documents/${initialDocument.id}`, {
        cache: "no-store",
      });

      if (!response.ok) throw new Error("reload failed");

      const data = (await response.json()) as { document: DocumentDetail };
      const latest = data.document;
      const currentEditor = editorRef.current;

      suppressRef.current = true;
      currentEditor?.commands.setContent(latest.contentHtml, {
        emitUpdate: false,
      });
      suppressRef.current = false;
      currentEditor?.setEditable(true);

      versionRef.current = latest.version;
      revisionRef.current = 0;
      savedRevisionRef.current = 0;
      titleRef.current = latest.title;
      savedTitleRef.current = latest.title;
      setTitle(latest.title);
      setUpdatedAt(latest.updatedAt);
      setLastEditorName(latest.lastEditedBy);
      setConflict(false);
      setStatus("saved");
    } catch {
      setMessage("We couldn't load the latest version. Try again.");
    }
  }, [initialDocument.id]);

  const retrySave = useCallback(() => {
    void saveNowRef.current();
  }, []);

  const editorLabel =
    lastEditorName && lastEditorName !== currentUser.name
      ? `Edited by ${lastEditorName} `
      : "Edited ";

  return (
    <div className="min-h-dvh bg-page">
      <header className="sticky top-0 z-20 border-b border-line bg-page/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[960px] items-center justify-between gap-4 px-6">
          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Documents</span>
          </Link>

          <div className="flex items-center gap-3.5">
            <SaveStatus state={status} onRetry={retrySave} />
            {initialDocument.role === "owner" ? (
              <ShareButton documentId={initialDocument.id} />
            ) : null}
            <Avatar
              name={currentUser.name}
              color={currentUser.color}
              size={28}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-215 px-6 py-8">
        {conflict ? (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7cbc7] bg-[#fbf2f0] px-4 py-3"
          >
            <p className="text-[13px] leading-5 text-[#7a2f28]">
              Someone else saved a newer version of this document.
            </p>
            <button
              type="button"
              onClick={() => void reloadLatest()}
              className="rounded-lg border border-[#d9b3ae] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#7a2f28] transition-colors hover:bg-[#fdf8f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
            >
              Reload latest
            </button>
          </div>
        ) : null}

        {message ? (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] leading-5 text-danger"
          >
            {message}
          </div>
        ) : null}

        <input
          value={title}
          onChange={handleTitleChange}
          onBlur={handleTitleBlur}
          onKeyDown={handleTitleKeyDown}
          maxLength={TITLE_MAX_LENGTH}
          aria-label="Document title"
          placeholder="Untitled document"
          className="w-full bg-transparent text-[30px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink placeholder:text-[#b6b9b4] focus:outline-none"
        />

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
          <RoleChip role={initialDocument.role} />
          <span aria-hidden="true">·</span>
          <RelativeTimestamp iso={updatedAt} prefix={editorLabel} />
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(32,35,33,0.04)]">
          {editor ? <EditorToolbar editor={editor} /> : <div className="h-[45px] border-b border-line bg-[#fcfbf8]" />}

          <div className="px-6 pb-16 pt-6 sm:px-10">
            {editor ? (
              <EditorContent editor={editor} />
            ) : (
              <div className="min-h-[52vh] animate-pulse rounded-lg bg-[#f7f6f2] motion-reduce:animate-none" />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
