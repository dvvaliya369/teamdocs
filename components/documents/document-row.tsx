import { ChevronRight, FileText } from "lucide-react";
import Link from "next/link";

import { RoleChip } from "@/components/documents/role-chip";
import { Avatar } from "@/components/ui/avatar";
import type { DocumentSummary, SharedDocumentSummary } from "@/lib/documents";
import { formatRelativeTime } from "@/lib/format";

function DocumentIcon() {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f3f2ee] text-[#6f736e]">
      <FileText className="size-4" aria-hidden="true" />
    </span>
  );
}

function RowLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5 transition-colors duration-150 hover:border-line-strong hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-page motion-reduce:transition-none"
    >
      {children}
      <ChevronRight
        className="size-4 shrink-0 text-[#b3b7b1] transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
        aria-hidden="true"
      />
    </Link>
  );
}

export function OwnedDocumentRow({ document }: { document: DocumentSummary }) {
  const { collaboratorCount } = document;

  const sharingLabel =
    collaboratorCount === 0
      ? "Only you"
      : `${collaboratorCount} ${collaboratorCount === 1 ? "collaborator" : "collaborators"}`;

  return (
    <li>
      <RowLink href={`/documents/${document.id}`}>
        <DocumentIcon />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-medium text-ink">
            {document.title}
          </span>
          <span className="mt-0.5 block truncate text-[12.5px] text-muted">
            Edited {formatRelativeTime(document.updatedAt)} · {sharingLabel}
          </span>
        </span>
      </RowLink>
    </li>
  );
}

export function SharedDocumentRow({
  document,
}: {
  document: SharedDocumentSummary;
}) {
  return (
    <li>
      <RowLink href={`/documents/${document.id}`}>
        <DocumentIcon />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-medium text-ink">
            {document.title}
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-[12.5px] text-muted">
            <Avatar
              name={document.owner.name}
              color={document.owner.color}
              size={24}
            />
            <span className="truncate">
              {document.owner.name} · Edited{" "}
              {formatRelativeTime(document.updatedAt)}
            </span>
          </span>
        </span>

        <RoleChip role={document.role} />
      </RowLink>
    </li>
  );
}
