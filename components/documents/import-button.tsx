"use client";

import { Upload } from "lucide-react";
import { useCallback, useState } from "react";

import { ImportDialog } from "./import-dialog";

export function ImportButton() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors duration-150 hover:border-line-strong hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page motion-reduce:transition-none"
      >
        <Upload className="size-4" aria-hidden="true" />
        Import
      </button>

      {open ? <ImportDialog onClose={close} /> : null}
    </>
  );
}
