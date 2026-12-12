import { FileText } from "lucide-react";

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

function RoleChip({ role }: { role: "viewer" | "editor" }) {
  const styles =
    role === "editor"
      ? "border-accent/20 bg-accent-soft text-accent"
      : "border-line bg-[#f7f6f2] text-muted";

  return (
    <span
      className={`rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${styles}`}
    >
      {role === "editor" ? "Editor" : "Viewer"}
    </span>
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
      <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5">
        <DocumentIcon />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-medium text-ink">
            {document.title}
          </span>
          <span className="mt-0.5 block truncate text-[12.5px] text-muted">
            Edited {formatRelativeTime(document.updatedAt)} · {sharingLabel}
          </span>
        </span>
      </div>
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
      <div className="flex items-center gap-3.5 rounded-xl border border-line bg-surface px-4 py-3.5">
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
      </div>
    </li>
  );
}
