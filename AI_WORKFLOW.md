# AI-Native Workflow Note

This note summarizes how I intentionally leveraged AI during this assessment while retaining ownership over architecture, security, UX tradeoffs, and verification.

---

## 1. AI Tools Used

- **Antigravity (Gemini coding agent & built-in browser verification):** Used as a pair-engineering environment for architectural decomposition, rapid Next.js/TypeScript/TipTap scaffolding, automated Vitest test authoring, and multi-account end-to-end browser QA.

---

## 2. Where AI Materially Sped Up Execution

1. **Full-stack vertical slice velocity:** Generated consistent, strictly typed domain interfaces (`src/types/domain.ts`) and 12 App Router API handlers with uniform Zod input validation, error formatting, and authorization guards in a fraction of the time it would take by hand.
2. **File-import & export edge-case coverage:** Quickly wired `.txt`, `.md` (`marked`), and `.docx` (`mammoth`) ingestion plus Markdown export (`turndown`) alongside a focused Vitest suite covering XSS payloads, spoofed `.docx` headers, size bounds, and role-based access rules.
3. **Repeatable multi-role browser QA:** Automated full browser walkthroughs across all three seeded personas (`Alice` → `Bob` → `Carol`), verifying persistence across real `page.reload()` cycles, real `.md` uploads, and read-only enforcement.

---

## 3. What AI-Generated Output I Changed or Rejected

Rather than accepting default generated patterns verbatim, I actively reshaped several key decisions:

1. **Rejected native SQLite (`better-sqlite3`) and cloud-only DB lock-in:**
   - Default AI scaffolds commonly reach for `better-sqlite3` or require external database credentials before the app can boot. On Node 26 / Windows and mixed reviewer machines, native C++ bindings frequently fail `node-gyp` builds, and required external credentials create friction for reviewers testing locally.
   - Instead, I designed a clean `StorageAdapter` abstraction with zero-config atomic filesystem persistence (`LocalFsStorageAdapter` with temp-file + rename and per-key async locks) that runs immediately locally and scales cleanly to persistent cloud storage in production.
2. **Prevented TipTap SSR hydration & cursor-jump bugs:**
   - Naive TipTap React wrappers frequently call `editor.commands.setContent(value)` on every prop change (causing cursor resets during debounced auto-save) and omit `immediatelyRender: false` (causing Next.js SSR hydration warnings).
   - I refactored `RichTextEditor.tsx` to drive external sync solely via an explicit `externalVersionKey` (only bumped on version restore or file-import append) and configured `immediatelyRender: false`.
3. **Hardened server-side validation beyond happy-path parsing:**
   - Added explicit ZIP magic-byte (`PK\x03\x04`) header validation for `.docx` uploads so renamed non-Word files fail with an actionable `400` message instead of opaque parser exceptions, and enforced `sanitize-html` allowlisting on every document write and import.
   - Caught and removed a redundant assertion left in an early test draft (`tests/file-import-and-sanitize.test.ts`).
4. **Polished UX & accessibility from real browser inspection:**
   - After inspecting the live browser flow, I caught that filename-derived import titles preserved lowercase kebab/snake casing (e.g., `sample import` from `sample-import.md`) and updated both server and client helpers to title-case cleanly (`Sample Import`).
   - Added proper ARIA tab semantics (`role="tablist"`, `role="tab"`, `aria-selected`) to the dashboard ownership filter controls (`All Documents` / `Owned by Me` / `Shared with Me`).

---

## 4. How I Verified Correctness, UX Quality, and Reliability

1. **Static & build verification:** Ran `npm run typecheck` (`tsc --noEmit`) and `npm run build` (`next build`) after every meaningful change, confirming zero TypeScript errors and clean static/dynamic route compilation.
2. **Automated tests (`npm test`):** Verified 12 passing Vitest unit and integration tests across 3 test suites:
   - `tests/auth.test.ts`: salted `scrypt` password hashing, HMAC-SHA256 token signing, and tamper rejection.
   - `tests/file-import-and-sanitize.test.ts`: `.txt`/`.md` conversion, XSS script/`javascript:` URL stripping, `.docx` header checks, attachment size/extension validation, and HTML-to-Markdown export.
   - `tests/permissions-and-repository.test.ts`: seeded workspace separation, cross-instance persistence, strict Owner/Editor/Viewer/unshared authorization matrices, version restoration, and attachment lifecycle cleanup.
3. **Real browser end-to-end QA:** Ran the production build locally and exercised login, dashboard filtering, rich-text formatting, save + reload persistence, `.md` file upload, sharing with Carol as Viewer, switching accounts, read-only toolbar/API enforcement, and Version History drawer rendering — confirming 0 console errors, 0 failed network responses, and clean responsive layout.
4. **Production verification:** Verified the live deployed URL end-to-end across refreshes and account switches before packaging the final deliverables.
