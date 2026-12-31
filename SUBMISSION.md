# Submission Overview — Ajaia Full Stack Product Engineer Assessment

**Candidate:** Franco Gregorio (`francogregorio2004@gmail.com`)  
**Application:** Ajaia Docs — Lightweight Collaborative Document Editor

---

## Live Links & Repository

- **Live Deployed App (Vercel):** https://ajaia-docs-zeta-liart.vercel.app
- **Source Repository (GitHub):** https://github.com/franco0354/ajaia-docs
- **Walkthrough Video URL:** See `WALKTHROUGH_VIDEO_URL.txt` (and submitted in the assessment portal)

---

## Seeded Test Accounts & Credentials

All seeded demo accounts work via both **One-Click Demo Login** (on `/login` and in the top-right account switcher) and standard email/password sign-in:

| Name | Email | Password | Seeded Permissions |
| :--- | :--- | :--- | :--- |
| **Alice Chen** | `alice@ajaia.demo` | `demo1234` | Owner of 2 docs (*Q1 Collaborative Workspace — Product Spec*, *AI-Native Engineering Onboarding Guide*); **Editor** on Bob's *API & Persistence Architecture RFC* |
| **Bob Rivera** | `bob@ajaia.demo` | `demo1234` | Owner of *API & Persistence Architecture RFC*; **Editor** on Alice's *Q1 Spec* |
| **Carol Patel** | `carol@ajaia.demo` | `demo1234` | **Viewer** (strict read-only) on Alice's *Q1 Spec* |

You can also register a brand-new user via **Create Account** and share documents with that email.

---

## What Is Included in This Google Drive Folder

1. **`ajaia-docs-source.zip`** — Complete source code (excluding `node_modules`, `.next`, and local runtime data), ready to run locally with zero external setup.
2. **`README.md`** — Local setup, run/test commands, supported file formats & limits, and reviewer quick-start guide.
3. **`ARCHITECTURE.md`** — Architecture decisions, prioritization rationale, security/RBAC model, persistence design, and 2–4 hour roadmap.
4. **`AI_WORKFLOW.md`** — Practical AI-native engineering workflow note detailing tools used, speedups, rejected/modified outputs, and verification steps.
5. **`SUBMISSION.md`** — This manifest listing all deliverables, credentials, working scope, deliberate cuts, and next steps.
6. **`LIVE_URL.txt`** — Direct clickable live deployment URL (`https://ajaia-docs-zeta-liart.vercel.app`).
7. **`WALKTHROUGH_VIDEO_URL.txt`** — Link to the 3–5 minute walkthrough video.
8. **`screenshots/`** — Production screenshots showing the Login/Demo Switcher, Dashboard (Owned vs. Shared), Rich-Text Editor, File Import modal, Sharing modal, and View-only shared mode + Version History.

---

## Local Setup & Verification (Zero Paid Dependencies)

```bash
npm install
npm run dev      # Opens http://localhost:3000 with automatic local ./data persistence
npm test         # Runs 12 automated Vitest unit & integration tests
npm run typecheck
npm run build
```

A sample Markdown file (`sample-import.md`) is included in the project root to test file import immediately.

---

## Working Capabilities vs. Intentional Scope Cuts

### Working End-to-End
- **Document Creation & Rich-Text Editing:** Create, inline rename, rich-text formatting (H1–H3, Bold, Italic, Underline, Strikethrough, Inline Code, Bulleted/Numbered lists, Blockquote, Divider, Undo/Redo), debounced auto-save, explicit `Ctrl+S` save checkpoints, owner-only delete, and durable reload persistence.
- **File Upload Workflows:**
  - Import `.txt`, `.md`, or `.docx` (max 5 MB) into a new editable document or append into an active draft, with server-side validation, `.docx` ZIP header verification, and HTML sanitization.
  - Upload and download document-scoped attachments (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.txt`, `.md`, `.docx`, max 4 MB) served exclusively through authorized routes.
- **Role-Based Sharing:** Document Owner can grant, upgrade/downgrade (`Editor` ↔ `Viewer`), and revoke access by email; dashboard visually separates **Owned by Me** and **Shared with Me** with role badges; server-side API authorization blocks unauthorized edits, shares, deletes, and reads (`403 Forbidden`).
- **Persistence & Production Deployment:** Deployed live on Vercel with a Private Vercel Blob store (`useCache: false` read-after-write consistency and authorized attachment streaming), plus an automatic atomic local filesystem adapter (`./data`) for zero-config local setup.
- **Stretch Features Completed:** Role-based sharing (`Owner` / `Editor` / `Viewer`), Version History with one-click restore, and Export to Markdown (`.md`) + Print/Save as PDF.
- **Automated Tests:** 12 Vitest tests across auth/session signing, file import/sanitization/validation, and repository persistence/RBAC boundaries.

### Intentionally Deferred (What I Would Build Next in 2–4 Hours)
1. **PostgreSQL + Row-Level Security Adapter:** Swap the storage adapter to Postgres (`pg` / Supabase) for horizontal multi-replica scaling and SQL full-text search.
2. **Real-Time Co-Editing & Presence:** Add Yjs CRDT synchronization and live collaborator cursors over WebSockets.
3. **Inline Anchored Comments & Suggestion Mode:** Add range-anchored discussion threads on ProseMirror selections.
4. **Automated Playwright E2E CI Gate:** Run browser regression tests in GitHub Actions on every PR.
