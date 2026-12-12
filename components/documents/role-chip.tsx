import type { DocumentRole } from "@/lib/document-rules";

const LABELS: Record<DocumentRole, string> = {
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
};

export function RoleChip({ role }: { role: DocumentRole }) {
  const styles =
    role === "viewer"
      ? "border-line bg-[#f7f6f2] text-muted"
      : "border-accent/20 bg-accent-soft text-accent";

  return (
    <span
      className={`rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${styles}`}
    >
      {LABELS[role]}
    </span>
  );
}
