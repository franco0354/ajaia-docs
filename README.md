# Ajaia Docs — Lightweight Collaborative Document Editor

A focused, Google Docs-inspired collaborative workspace built for the **Ajaia Full Stack Product Engineer** assessment. Designed for practical day-to-day team authoring with rich-text formatting, server-validated file imports and attachments, role-based sharing, version history, and zero-config local setup.

> **Live Deployment (Vercel):** https://ajaia-docs-zeta-liart.vercel.app  
> **Source Repository:** https://github.com/franco0354/ajaia-docs  
> **Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, TipTap, Zod, `mammoth`, `marked`, `sanitize-html`, `turndown`, Vitest

---

## Quick Reviewer Guide (Test Sharing in 15 Seconds)

Three demo accounts and three realistic sample documents are seeded automatically on first launch:

| User | Email | Password | Role in Seeded Workspace |
| :--- | :--- | :--- | :--- |
| **Alice Chen** | `alice@ajaia.demo` | `demo1234` | Product Lead — Owns 2 docs, Editor on Bob's RFC |
| **Bob Rivera** | `bob@ajaia.demo` | `demo1234` | Full-Stack Engineer — Owns 1 doc, Editor on Alice's Q1 Spec |
| **Carol Patel** | `carol@ajaia.demo` | `demo1234` | Design Partner — **Viewer** (read-only) on Alice's Q1 Spec |

**Fastest way to review:**
1. Open the app and click **Alice Chen** under *One-Click Demo Accounts* (or sign in with `alice@ajaia.demo` / `demo1234`, or register a brand-new account).
2. Notice the visible separation between **Owned by Me** (`Owner` badge) and **Shared with Me** (`Shared · Editor` / `Shared · Viewer` badges).
3. Create a new document or click **Import File** and upload `sample-import.md` (included in the repo root) — or any `.txt`, `.md`, or `.docx` file.
4. Edit with Headings, Bold, Italic, Underline, and Lists, press **Save** (`Ctrl+S`), and refresh the browser to verify persistence.
5. Click **Share**, grant access to `carol@ajaia.demo` (as Viewer) or `bob@ajaia.demo` (as Editor), then use the **top-right account menu** to switch directly to Carol or Bob to verify role-based editing vs. strict read-only access.

---

## Core & Stretch Capabilities

- **Document Creation & Rich-Text Editing**
  - Create, rename (inline in editor header or from dashboard), edit, auto-save (1.1s debounce), explicitly save snapshots (`Ctrl+S`), delete (owner-only), and reopen across refreshes.
  - TipTap editor supporting **Bold**, *Italic*, <u>Underline</u>, ~~Strikethrough~~, Inline `Code`, Headings (**H1 / H2 / H3**), Bulleted & Numbered Lists, Blockquotes, Dividers, and Undo/Redo.
  - Server-side HTML sanitization (`sanitize-html`) on every save and import.
- **File Upload Workflows**
  - **Import into Editable Document (New Doc or Append into Active Draft):**
    - Supported formats: **`.txt`**, **`.md`**, **`.docx`**
    - Max file size: **5 MB**
    - Validates extension, non-empty payload, size limit, and `.docx` ZIP archive header (`PK\x03\x04`) before parsing and sanitizing on the server.
  - **Document Attachments:**
    - Supported formats: **`.pdf`**, **`.png`**, **`.jpg`**, **`.jpeg`**, **`.webp`**, **`.txt`**, **`.md`**, **`.docx`**
    - Max file size: **4 MB** per attachment
    - Stored privately and served only through authenticated, permission-checked download routes.
- **Role-Based Sharing (Core + Stretch)**
  - Document **Owner** can grant access by email as **Editor** or **Viewer**, change roles inline, or revoke access.
  - Clear visual separation between **Owned by Me** and **Shared with Me** tabs, badges, and owner attribution.
  - Strict server-side authorization checks on every API route (`403 Forbidden` for unauthorized reads/writes/deletes/shares).
- **Version History & Export (Stretch)**
  - Automatic version checkpoints on creation, file import, explicit `Save` (`Ctrl+S`), and before restore — with one-click version restoration for Owners and Editors.
  - Export any accessible document as clean **Markdown (`.md`)** or **Print / Save as PDF** with dedicated `@media print` styling.

---

## Local Setup & Run Instructions

**Prerequisites:** Node.js 20+ and npm (no external database, API keys, or paid services required).

```bash
# 1. Install dependencies
npm install

# 2. Start the development server (persists to ./data automatically)
npm run dev
```

Open **http://localhost:3000** in your browser.

### Useful Scripts

```bash
npm run dev        # Start local Next.js dev server
npm run build      # Build production bundle
npm run start      # Run production server locally
npm run typecheck  # Run TypeScript strict type checking
npm test           # Run automated Vitest suite
```

---

## Screenshots

- **Workspace Dashboard (Owned vs. Shared):** `docs/screenshots/01-dashboard-owned-and-shared.png`
- **Rich-Text Editor & Version History:** `docs/screenshots/02-editor-toolbar-and-history.png`
- **Shared Viewer Read-Only Mode:** `docs/screenshots/03-viewer-readonly-mode.png`

---

## Environment Variables

No environment variables are required for local development. For production deployments, see `.env.example`:

| Variable | Required | Description |
| :--- | :--- | :--- |
| `SESSION_SECRET` | Recommended in prod | Secret key used to sign HMAC-SHA256 HttpOnly session cookies |
| `AJAIA_DATA_DIR` | Optional | Directory for local/volume persistent storage (defaults to `./data`) |
| `BLOB_READ_WRITE_TOKEN` | Optional | Automatically switches storage adapter to private Vercel Blob when set |

---

## Project Structure

```text
src/
├── app/
│   ├── page.tsx                              # Dashboard (SSR) or Login view
│   ├── login/page.tsx                        # Sign-in, registration & demo accounts
│   ├── docs/[id]/page.tsx                    # Document editor with SSR access checks
│   └── api/
│       ├── health/route.ts                   # Health & storage mode endpoint
│       ├── auth/{me,login,register,logout,switch-demo}/route.ts
│       └── documents/
│           ├── route.ts                      # List accessible docs, create doc
│           ├── import/route.ts               # .txt / .md / .docx server-side import
│           └── [id]/
│               ├── route.ts                  # Get, update/save, delete doc
│               ├── shares/route.ts           # Owner-only grant/update/revoke share
│               ├── versions/[versionId]/restore/route.ts
│               ├── attachments/route.ts      # Upload document attachment
│               ├── attachments/[attachmentId]/route.ts  # Authorized download/delete
│               └── export/route.ts           # Markdown (.md) export
├── components/                               # Modular client UI (Editor, Dashboard, Modals)
├── lib/
│   ├── auth.ts                               # scrypt password hashing + signed session cookies
│   ├── permissions.ts                        # Pure Owner / Editor / Viewer authorization rules
│   ├── sanitize.ts                           # Server-side HTML sanitizer + Markdown exporter
│   ├── file-import.ts                        # .txt / .md / .docx parser & file validators
│   └── storage/                              # StorageAdapter (Local/Volume FS + Vercel Blob) & Repository
└── types/domain.ts                           # Core domain models
tests/                                        # Automated Vitest unit & integration suites
```
