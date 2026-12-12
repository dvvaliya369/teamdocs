"use client";

import { Users } from "lucide-react";
import { useCallback, useState } from "react";

import { ShareDialog } from "./share-dialog";

export function ShareButton({ documentId }: { documentId: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] font-medium text-ink transition-colors duration-150 hover:border-line-strong hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page motion-reduce:transition-none"
      >
        <Users className="size-3.5" aria-hidden="true" />
        Share
      </button>

      {open ? <ShareDialog documentId={documentId} onClose={close} /> : null}
    </>
  );
}
