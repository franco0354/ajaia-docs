# Architecture Note — Ajaia Docs

## 1. Product Scoping & Prioritization

Given the 4–6 hour delivery constraint, I optimized for a **coherent, deeply reliable vertical slice** rather than attempting shallow coverage of every Google Docs feature.

### What I Prioritized
1. **Editing ergonomics & persistence confidence:** Built on TipTap/ProseMirror with a calm paper-sheet surface, standard keyboard shortcuts (`Ctrl+B/I/U/S`), debounced auto-save, explicit version checkpoints, and strict server-side HTML sanitization so formatted documents survive refreshes without XSS risks.
2. **Product-relevant file handling:** Supported both primary real-world document workflows: importing `.txt`, `.md`, and `.docx` files directly into editable rich-text documents (new or appended to the active draft) **and** uploading/downloading document-scoped reference attachments behind permission checks.
3. **Real, demonstrable sharing & authorization:** Rather than a client-only mock, every endpoint enforces server-side `Owner` / `Editor` / `Viewer` authorization using signed `HttpOnly` session cookies — paired with a one-click demo account switcher so reviewers can validate multi-user permissions in seconds.
4. **Zero-friction local setup + durable production persistence:** Designed the persistence layer so reviewers can run `npm install && npm run dev` with zero database containers, paid services, or API keys, while the deployed app persists durably across refreshes and server restarts.

### Deliberate Scope Cuts
- **No real-time CRDT co-editing / live cursors (Yjs/WebSockets):** Adds operational complexity and WebSocket state management that would risk diluting core editing, import, and RBAC quality within a 4-hour box.
- **No inline margin comments or suggestion mode:** Deferred in favor of Version History + Restore and Markdown/PDF Export, which directly reinforce the core authoring loop.
- **No third-party OAuth/SSO providers:** Kept auth self-contained (`scrypt` password hashing + HMAC-signed `HttpOnly` cookies + seeded demo accounts) so reviewers never hit external login setup hurdles.

---

## 2. System Architecture

```text
Browser (Next.js App Router + React 19 + TipTap)
  │  Cookie: ajaia_docs_session (HttpOnly, SameSite=Lax, HMAC-SHA256)
  ▼
Next.js Route Handlers (/api/auth/*, /api/documents/*)
  ├─ Validation: Zod request schemas + explicit file size/extension/header checks
  ├─ Authorization: src/lib/permissions.ts (Owner / Editor / Viewer enforcement)
  ├─ Sanitization & Parsing: sanitize-html, marked (.md), mammoth (.docx), turndown (export)
  └─ Repository Layer: src/lib/storage/repository.ts (DocumentRepository)
       │  StorageAdapter interface
       ├── LocalFsStorageAdapter   → Atomic temp-file+rename + per-key async locks (local / persistent volume)
       └── VercelBlobStorageAdapter → Private Vercel Blob (useCache: false) for serverless deployments
```

### Key Architectural Decisions

1. **Repository + `StorageAdapter` Boundary (`src/lib/storage/`)**
   - Separating domain logic (`DocumentRepository`) from storage I/O (`StorageAdapter`) keeps the application completely decoupled from hosting infrastructure and avoids native C++ SQLite (`better-sqlite3`) build failures across Node versions and operating systems.
   - `LocalFsStorageAdapter` uses atomic write-to-temp-and-rename plus per-key async lock chains to prevent partial writes or JSON corruption under rapid auto-save bursts, and works seamlessly both on a local developer machine (`./data`) and on a mounted persistent cloud volume (`AJAIA_DATA_DIR=/data`).
   - Document listing reads a lightweight `meta/doc-index.json` summary index rather than loading full document bodies and version histories on dashboard render, keeping dashboard loads fast while individual documents live in `docs/{id}.json`.

2. **Defense-in-Depth Security & Authorization**
   - **Never trust client UI state:** Even though the editor hides formatting controls, share buttons, and rename inputs for `Viewer` accounts, every `PATCH`, `DELETE`, `POST /shares`, `POST /attachments`, and `POST /versions/.../restore` route re-checks the signed session cookie and evaluates `permissions.ts` server-side, returning `401` or `403`.
   - **Authorized attachment streaming:** Attachments are never served from public static URLs; downloads stream through `/api/documents/[id]/attachments/[attachmentId]` only after verifying `canReadDocument(doc, user.id)`.
   - **Rich-text XSS prevention & `.docx` validation:** Every saved HTML payload and imported `.txt`/`.md`/`.docx` conversion passes through `sanitizeDocumentHtml()` with an explicit tag/attribute/scheme allowlist (`http`, `https`, `mailto`). Uploaded `.docx` buffers are checked for the ZIP archive magic header (`PK\x03\x04`) prior to calling `mammoth`.

3. **Editor State Synchronization**
   - TipTap runs with `immediatelyRender: false` to prevent React 19 / Next.js SSR hydration mismatches.
   - Normal typing updates local state and triggers a 1.1s debounced `PATCH` without pushing HTML back into ProseMirror (avoiding cursor jumps). External mutations (restoring a previous version or appending an imported file) bump an explicit `externalVersionKey` prop so the editor cleanly reloads content only when needed.

---

## 3. What I Would Build Next (With 2–4 More Hours)

1. **PostgreSQL + Row-Level Security Adapter:** Implement a `PostgresStorageAdapter` behind the existing `StorageAdapter` / repository contract (using `pg` or Supabase Postgres) to support multi-instance horizontal scaling, ACID multi-row transactions, and full-text search via `tsvector`.
2. **Real-Time Co-Editing & Presence:** Add Yjs (`@tiptap/extension-collaboration` + `y-websocket` or Supabase Realtime broadcast) for live multi-user cursors and conflict-free concurrent editing.
3. **Playwright E2E CI Pipeline:** Add automated browser regression tests in GitHub Actions running against every pull request alongside the existing Vitest unit/integration suite.
4. **Anchored Inline Comments & Shareable Link Tokens:** Support comment threads attached to ProseMirror text ranges and optional revocable view-only share links.
