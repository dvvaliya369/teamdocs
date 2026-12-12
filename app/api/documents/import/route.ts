import { getCurrentUser } from '@/lib/auth';
import { createImportedDocument } from '@/lib/documents';
import { convertFileToDocument, decodeTextFile, ImportError } from '@/lib/import';
import {
  isSupportedFileName,
  MAX_IMPORT_BYTES,
} from '@/lib/import-rules';
import { ContentTooLargeError } from '@/lib/sanitize';

export const dynamic = 'force-dynamic';

const SIZE_LABEL = '512 KB';

export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return Response.json({ error: 'Not signed in.' }, { status: 401 });
  }

  // Reject oversized multipart bodies before buffering them.
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (contentLength > MAX_IMPORT_BYTES + 64 * 1024) {
    return Response.json(
      { error: `Files must be ${SIZE_LABEL} or smaller.` },
      { status: 413 },
    );
  }

  let form: FormData;

  try {
    form = await request.formData();
  } catch {
    return Response.json(
      { error: 'Expected a multipart file upload.' },
      { status: 400 },
    );
  }

  const file = form.get('file');

  if (!(file instanceof File)) {
    return Response.json(
      { error: 'Attach a file to import.' },
      { status: 400 },
    );
  }

  if (file.size === 0) {
    return Response.json({ error: 'That file is empty.' }, { status: 400 });
  }

  if (file.size > MAX_IMPORT_BYTES) {
    return Response.json(
      { error: `Files must be ${SIZE_LABEL} or smaller.` },
      { status: 413 },
    );
  }

  if (!isSupportedFileName(file.name)) {
    return Response.json(
      { error: 'Only .md, .markdown and .txt files can be imported.' },
      { status: 400 },
    );
  }

  let text: string;

  try {
    text = decodeTextFile(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof ImportError) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    console.error('Failed to decode uploaded file', error);

    return Response.json(
      { error: 'Unable to read that file.' },
      { status: 400 },
    );
  }

  try {
    const content = convertFileToDocument(file.name, text);
    const document = await createImportedDocument(user.id, content);

    return Response.json({ document }, { status: 201 });
  } catch (error) {
    if (error instanceof ImportError) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    if (error instanceof ContentTooLargeError) {
      return Response.json(
        { error: 'That file is too large once converted.' },
        { status: 413 },
      );
    }

    console.error('POST /api/documents/import failed', error);

    return Response.json(
      { error: 'Unable to import that file.' },
      { status: 500 },
    );
  }
}
