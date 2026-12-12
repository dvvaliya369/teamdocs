import { ArrowLeft, Eye } from "lucide-react";
import Link from "next/link";

import { RoleChip } from "@/components/documents/role-chip";
import { RelativeTimestamp } from "@/components/ui/relative-time";
import type { DocumentDetail } from "@/lib/documents";

export function DocumentViewer({ document }: { document: DocumentDetail }) {
  return (
    <div className="min-h-dvh bg-page">
      <header className="sticky top-0 z-20 border-b border-line bg-page/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-240 items-center justify-between gap-4 px-6">
          <Link
            href="/documents"
            className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Documents</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[11.5px] font-medium text-muted">
            <Eye className="size-3.5" aria-hidden="true" />
            View only
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-215 px-6 py-8">
        <h1 className="text-[30px] font-semibold leading-[1.2] tracking-tight text-ink">
          {document.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
          <RoleChip role={document.role} />
          <span aria-hidden="true">·</span>
          <span>Shared by {document.owner.name}</span>
          <span aria-hidden="true">·</span>
          <RelativeTimestamp iso={document.updatedAt} prefix="Edited " />
        </div>

        <article className="mt-6 rounded-xl border border-line bg-surface px-6 py-10 shadow-[0_1px_2px_rgba(32,35,33,0.04)] sm:px-10">
          <div
            className="doc-prose"
            dangerouslySetInnerHTML={{ __html: document.contentHtml }}
          />
        </article>
      </main>
    </div>
  );
}
