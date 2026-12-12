"use client";

import { Check, FileText, UploadCloud, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { createPortal } from "react-dom";

import {
  ACCEPT_ATTRIBUTE,
  isSupportedFileName,
  MAX_IMPORT_BYTES,
} from "@/lib/import-rules";

type Status = "idle" | "uploading" | "success";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function validateFile(file: File) {
  if (!isSupportedFileName(file.name)) {
    return "Only .md, .markdown and .txt files are supported.";
  }

  if (file.size === 0) return "That file is empty.";

  if (file.size > MAX_IMPORT_BYTES) {
    return "Files must be 512 KB or smaller.";
  }

  return null;
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const browseRef = useRef<HTMLButtonElement | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const lockRef = useRef(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    document.body.style.overflow = "hidden";
    browseRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

      const nodes = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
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
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [onClose]);

  useEffect(() => {
    return () => {
      xhrRef.current?.abort();
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    };
  }, []);

  const selectFile = useCallback((files: FileList | null) => {
    const next = files?.[0];
    if (!next) return;

    const problem = validateFile(next);

    if (problem) {
      setFile(null);
      setError(problem);
      return;
    }

    setError(null);
    setFile(next);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLButtonElement>) => {
      event.preventDefault();
      setDragging(false);
      selectFile(event.dataTransfer.files);
    },
    [selectFile],
  );

  const startImport = useCallback(() => {
    if (!file || lockRef.current) return;

    lockRef.current = true;
    setStatus("uploading");
    setProgress(0);
    setError(null);

    const form = new FormData();
    form.append("file", file);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", "/api/documents/import");

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      setProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    };

    xhr.onload = () => {
      lockRef.current = false;
      xhrRef.current = null;

      if (xhr.status === 401) {
        router.replace("/login");
        return;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText) as {
            document?: { id?: string };
          };
          const id = data.document?.id;

          if (!id) throw new Error("missing document id");

          setProgress(100);
          setStatus("success");
          redirectTimer.current = setTimeout(() => {
            router.push(`/documents/${id}`);
          }, 550);
        } catch {
          setError("The server returned an unexpected response.");
          setStatus("idle");
        }
        return;
      }

      let message = "Import failed. Please try again.";

      try {
        const data = JSON.parse(xhr.responseText) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        // Keep the generic message for non-JSON error bodies.
      }

      setError(message);
      setStatus("idle");
    };

    xhr.onerror = () => {
      lockRef.current = false;
      xhrRef.current = null;
      setError("We couldn't reach the server. Please try again.");
      setStatus("idle");
    };

    xhr.onabort = () => {
      lockRef.current = false;
      xhrRef.current = null;
    };

    xhr.send(form);
  }, [file, router]);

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
        aria-labelledby="import-dialog-title"
        className="w-full max-w-120 rounded-t-2xl border border-line bg-surface shadow-[0_24px_70px_rgba(32,35,33,0.22)] sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2
              id="import-dialog-title"
              className="text-[16px] font-semibold tracking-[-0.01em] text-ink"
            >
              Import document
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">
              Turn a Markdown or text file into an editable document.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="grid size-8 shrink-0 place-items-center rounded-md text-[#8a8e89] transition-colors hover:bg-[#f1f0ec] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-5">
          {status === "success" ? (
            <div className="flex flex-col items-center rounded-xl border border-accent/20 bg-[#f1f6f3] px-6 py-9 text-center">
              <span className="grid size-10 place-items-center rounded-full bg-white text-accent">
                <Check className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-3 text-[14px] font-medium text-ink">
                Imported successfully
              </p>
              <p className="mt-1 text-[12.5px] text-muted">
                Opening your document…
              </p>
            </div>
          ) : file ? (
            <div className="rounded-xl border border-line bg-[#fbfaf7] p-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-[#6f736e]">
                  <FileText className="size-4" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium text-ink">
                    {file.name}
                  </p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {formatSize(file.size)} · ready to import
                  </p>
                </div>

                {status === "idle" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setError(null);
                      inputRef.current?.click();
                    }}
                    aria-label="Choose a different file"
                    className="grid size-8 place-items-center rounded-md text-[#9a9e99] transition-colors hover:bg-[#f1f0ec] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {status === "uploading" ? (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11.5px] text-muted">
                    <span>Importing…</span>
                    <span className="tabular-nums">{progress}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-150 ease-out motion-reduce:transition-none"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startImport}
                  className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg bg-accent px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2a4f4a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-reduce:transition-none"
                >
                  Import document
                </button>
              )}
            </div>
          ) : (
            <button
              ref={browseRef}
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(event) => {
                if (event.currentTarget.contains(event.relatedTarget as Node)) {
                  return;
                }
                setDragging(false);
              }}
              onDrop={handleDrop}
              className={[
                "flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors duration-150 motion-reduce:transition-none",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                dragging
                  ? "border-accent/50 bg-[#f1f6f3]"
                  : "border-line-strong bg-[#fbfaf7] hover:border-accent/40 hover:bg-[#f8f8f4]",
              ].join(" ")}
            >
              <span className="grid size-10 place-items-center rounded-full bg-white text-accent shadow-[0_1px_2px_rgba(32,35,33,0.06)]">
                <UploadCloud className="size-5" aria-hidden="true" />
              </span>
              <span className="mt-3 text-[13.5px] font-medium text-ink">
                Drag and drop your file
              </span>
              <span className="mt-1 text-[12.5px] text-muted">
                or{" "}
                <span className="text-accent underline underline-offset-2">
                  browse
                </span>{" "}
                to choose one
              </span>
              <span className="mt-3 text-[11.5px] text-muted">
                .md, .markdown or .txt · up to 512 KB
              </span>
            </button>
          )}

          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            className="hidden"
            onChange={(event) => {
              selectFile(event.target.files);
              event.target.value = "";
            }}
          />

          <div aria-live="polite">
            {error ? (
              <p role="alert" className="mt-3 text-[12.5px] leading-5 text-danger">
                {error}
              </p>
            ) : null}
          </div>
        </div>

        <p className="border-t border-line px-5 py-3 text-[11.5px] leading-4 text-muted">
          Markdown headings, lists and emphasis are preserved. Imported
          documents are private until you share them.
        </p>
      </div>
    </div>,
    document.body,
  );
}
