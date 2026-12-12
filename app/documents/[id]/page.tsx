import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DocumentEditor } from "@/components/editor/document-editor";
import { DocumentViewer } from "@/components/editor/document-viewer";
import { requireUser } from "@/lib/auth";
import { canEdit } from "@/lib/document-rules";
import { getDocumentForUser } from "@/lib/documents";
import { isUuid } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Document · TeamDocs",
};

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  if (!isUuid(id)) notFound();

  const document = await getDocumentForUser(id, user.id);

  if (!document) notFound();

  if (canEdit(document.role)) {
    return <DocumentEditor initialDocument={document} currentUser={user} />;
  }

  return <DocumentViewer document={document} />;
}
