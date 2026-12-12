# TeamDocs

TeamDocs is a lightweight collaborative document workspace for small teams. Create documents, format content, share access with teammates, and import existing Markdown or text files — all from one place.

**Live Demo:** _Add your Vercel URL after deployment._

## Demo Accounts

TeamDocs uses a simple profile picker for this demo. No passwords are required.

| Name | Email | Suggested demo role |
|---|---|---|
| Alice Rivera | `alice@ajaia.dev` | Document owner; manages sharing |
| Bob Okafor | `bob@ajaia.dev` | Collaborator with editing access |
| Carol Lindqvist | `carol@ajaia.dev` | Collaborator with viewing access |

To try the sharing flow, sign in as Alice, open a document, and use **Share** to add Bob as an Editor and Carol as a Viewer. Sign out and switch profiles to see the document from each teammate's perspective.

## Features

- **Document management** — Create documents from the dashboard, rename them inline, and reopen them later.
- **Rich-text editing** — Bold, italic, underline, H1–H3, bulleted and numbered lists, blockquotes, code, and undo/redo.
- **Reliable saving** — Debounced autosave, visible save status, save-on-blur, flush when the tab is hidden, and a navigation warning for unsaved changes.
- **Document sharing** — Owner, editor, and viewer roles. Owners can add collaborators, change roles, and remove access.
- **Workspace dashboard** — Separate My Documents and Shared with Me sections, collaborator counts, and relative timestamps.
- **File import** — Import `.md`, `.markdown`, and `.txt` files as editable documents.
- **Read-only access** — Viewers get a server-rendered document view without loading the editor JavaScript.
- **Server-side permissions** — Access rules are enforced by the API, not just by the interface.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router and Route Handlers) |
| UI | React 19, Tailwind CSS 4 |
| Editor | TipTap 3 (ProseMirror) |
| Database | PostgreSQL on Neon |
| ORM and migrations | Drizzle ORM and drizzle-kit |
| Authentication | Signed HS256 JWT in an httpOnly cookie (`jose`) |
| Validation | Zod |
| HTML sanitization | `sanitize-html` |
| Markdown import | `marked` (server-side) |
| Tests | Vitest |

## Getting Started

### Prerequisites

- Node.js 20 or later
- pnpm
- A PostgreSQL database (Neon's free tier is sufficient)

### Installation

```bash
git clone <your-repo-url>
cd teamdocs

pnpm install

cp .env.example .env.local
```

Add the required environment variables to `.env.local`, then run:

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). You will be redirected to the login page.

### Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string. For Neon, use the pooled (`-pooler`) host where appropriate. |
| `JWT_SECRET` | Yes | Secret used to sign session cookies. Generate one with `openssl rand -base64 32`. |

Environment files are excluded from Git. The `.env.example` file documents the required variables.

### Neon Setup

1. Create a project at [neon.tech](https://neon.tech).
2. Copy the connection string from the Neon dashboard.
3. Add it to `.env.local` as `DATABASE_URL`.
4. Run `pnpm db:migrate` and `pnpm db:seed`.

## Available Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start the development server |
| `pnpm build` | Create a production build |
| `pnpm start` | Run the production build |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run the Vitest suite (38 tests) |
| `pnpm db:generate` | Generate a migration from `db/schema.ts` |
| `pnpm db:migrate` | Apply pending migrations |
| `pnpm db:seed` | Create the three demo users (idempotent) |
| `pnpm db:studio` | Open Drizzle Studio |

## How It Works

### Data Model

The database uses three main tables, defined in [`db/schema.ts`](db/schema.ts):

- `users` — Seeded demo accounts with case-insensitive unique email addresses.
- `documents` — Document owner, title, sanitized HTML content, source filename, and a version counter.
- `document_shares` — Document/user access records with a `viewer` or `editor` role.

Document access follows one rule: a user can access a document if they own it or have a matching share record. Owners do not need a separate share record.

### Authentication

The login page displays the seeded team profiles. Selecting a profile sends its user ID to `POST /api/session`.

The server creates a seven-day JWT and stores it in an httpOnly cookie with `sameSite=lax`. The cookie is marked `secure` for HTTPS requests.

`lib/auth.ts` verifies the session and loads the current user. Protected pages and API routes check the session on the server.

### Permissions

| Action | Owner | Editor | Viewer |
|---|:---:|:---:|:---:|
| Read document | Yes | Yes | Yes |
| Edit content and rename | Yes | Yes | No |
| View sharing settings | Yes | No | No |
| Add, change, or remove access | Yes | No | No |

Only owners can manage sharing. Users without access receive `404` for document reads, so the API does not reveal whether a private document exists. Viewers are also blocked from writes by the API.

### Saving and Concurrent Edits

The editor sends updates to `PATCH /api/documents/[id]` with the last version it read.

The database update succeeds only if the document's current version still matches the submitted version, then increments it.

If another session has already saved a newer version, the stale request receives `409`. The editor preserves the local state and offers the user the option to reload the latest version.

This prevents silent overwrites without requiring a real-time collaboration or merge system.

### HTML Sanitization

Document HTML is processed by `sanitize-html` on every write and again when read.

The allow-list removes scripts, event handlers, styles, unsupported tags, and unsafe URL schemes. Imported Markdown is passed through the same sanitization pipeline before it is stored.

### File Import

`POST /api/documents/import` accepts `multipart/form-data` with a single `file` field.

- `.md` and `.markdown` files are converted to HTML with `marked`, then sanitized. Heading levels H4–H6 are reduced to H3 to match the editor's supported heading levels.
- `.txt` files are HTML-escaped and converted into paragraphs.
- The maximum file size is 512 KB.
- Files must contain valid UTF-8 text and readable content.

Empty files, unsupported extensions, binary content, and files with no readable content are rejected with appropriate error responses.

## Testing

Run the checks locally:

```bash
pnpm test
pnpm lint
pnpm build
```

The current Vitest suite contains 38 tests covering session token handling, role resolution, title rules, HTML sanitization, Markdown and text conversion, and relative-time formatting.

### Recommended End-to-End Checks

1. Sign in as Alice, create a document, format some text, refresh, and confirm the content is still there.
2. Share the document with Bob as Editor. Sign in as Bob and confirm he can edit it.
3. Share the document with Carol as Viewer. Sign in as Carol and confirm the document is read-only.
4. Import a Markdown file and confirm its headings and lists appear correctly in the editor.
5. Try saving from two tabs and confirm a stale version is detected rather than silently overwriting newer content.

## Deployment

TeamDocs runs as one Next.js application backed by PostgreSQL.

1. Push the repository to GitHub.
2. Import the repository into [Vercel](https://vercel.com/new).
3. Add `DATABASE_URL` and `JWT_SECRET` under **Project → Settings → Environment Variables** for the required deployment environments.
4. Apply migrations and seed the production database:

   ```bash
   DATABASE_URL="<production-database-url>" pnpm db:migrate
   DATABASE_URL="<production-database-url>" pnpm db:seed
   ```

5. Deploy the application and add the production URL to the top of this README.

The project can be run using Vercel's Hobby plan and Neon's free tier, subject to their current plan limits.

## Project Structure

```text
app/
  api/
    documents/             # Document list and creation
      [id]/                # Read and update a document
        shares/            # Sharing endpoints
      import/              # File import
    session/               # Sign in and sign out
    users/                 # Teammate list for login
  documents/               # Dashboard and editor pages
  login/

components/
  auth/
  documents/
  editor/
  sharing/
  ui/

db/
  schema.ts
  index.ts
  seed.ts
  migrations/

lib/
  auth.ts
  session.ts
  documents.ts
  sharing.ts
  document-rules.ts
  sanitize.ts
  import.ts
  import-rules.ts
  format.ts

tests/
```

## Scope

TeamDocs focuses on the core document workflow: creating and editing documents, autosaving changes, sharing with teammates, applying role-based permissions, and importing Markdown or plain-text files.

The following features are outside the current scope:

- Real-time collaboration and presence
- Comments, suggestions, and version history
- `.docx` and PDF import
- Password-based authentication, OAuth, and email invitations
- Document deletion, folders, search, and public links
- Image import; Markdown tables are not fully represented in the editor

These limits keep the project focused on the core collaborative document workflow rather than trying to reproduce a full-scale document suite.