/** Import rules shared by the client (validation) and server (enforcement). */

export const MAX_IMPORT_BYTES = 512 * 1024; // 512 KB
export const ACCEPTED_EXTENSIONS = [".md", ".markdown", ".txt"] as const;
export const ACCEPT_ATTRIBUTE = ".md,.markdown,.txt,text/markdown,text/plain";

export function fileExtension(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function isSupportedFileName(name: string) {
  return (ACCEPTED_EXTENSIONS as readonly string[]).includes(
    `.${fileExtension(name)}`,
  );
}

/** "my-notes.md" -> "my notes" */
export function titleFromFilename(name: string) {
  const base = name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return base || "Imported document";
}
