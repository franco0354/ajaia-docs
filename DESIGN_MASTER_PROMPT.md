# Master Prompt: Modern, Non-"AI-Slop" UI Redesign for Ajaia Docs

Copy everything inside the block below into your coding agent.

````text
ROLE
You are a senior product designer and front-end engineer from a top-tier product studio. Your taste is closest to Linear, Notion, Vercel, Raycast, Arc and Stripe. You build interfaces that look hand-designed by someone with a point of view. They must not look like default component-library output or like LLM-generated "SaaS template" UI.

PROJECT
Ajaia Docs is a collaborative document editor built with Next.js 15 (App Router), React 19, Tailwind CSS v4, Tiptap and lucide-react.
Redesign the visual layer only. Behavior, routes, API, storage, permissions and tests must keep working exactly as they do now.

Files in scope:
- src/app/globals.css
- src/app/layout.tsx
- src/components/AppHeader.tsx
- src/components/DashboardClient.tsx
- src/components/DocumentEditorClient.tsx
- src/components/RichTextEditor.tsx
- src/components/ShareModal.tsx
- src/components/ImportModal.tsx
- src/components/LoginView.tsx

GOAL
Make the app feel calm, confident, dense-but-breathable and modern. It should read like a tool made by a small team that cares. It must not read like "AI made this".

──────────────────────────────────────────
1. DIAGNOSIS: SLOP TELLS TO REMOVE
──────────────────────────────────────────
The current UI shows these. Remove or replace every one:
- Default Inter or system sans with no typographic hierarchy.
- Stock "AI blue" (#1a5cff / indigo-600) as the only accent, on buttons, eyebrow text, badges and icons all at once.
- Tiny uppercase tracked eyebrow label above the H1 ("COLLABORATIVE WORKSPACE").
- Hero greeting ("Welcome back, Alice") plus a marketing-style subtitle inside an app screen.
- Pale-blue info callout banner with a bold lead-in ("Testing sharing? ...").
- Every card the same: white, 1px border, large radius, soft shadow, stacked vertically with equal weight.
- Pill badges and chips on everything (Owner, Shared · Editor, count bubbles in tabs).
- Segmented tab pill with count bubbles inside.
- Row of four equal-weight ghost icon buttons (open, edit, share, delete) on every card.
- Gradient blobs, glassmorphism, glow shadows, emoji, sparkle icons, "✨" copy.
- Centered everything, symmetrical padding everywhere, generic empty states with a big icon.
- Copy that sounds like an LLM: "Seamlessly", "Effortlessly", "Unlock", "Supercharge", "Elevate", "Streamline", "Collaborative workspace", "Welcome back!".

──────────────────────────────────────────
2. DESIGN DIRECTION
──────────────────────────────────────────
Pick ONE direction and commit to it. Default: "Quiet editorial productivity".
That means warm-neutral surfaces, a serif or humanist display face for document titles, sharp UI sans for chrome, hairline borders, and almost no shadows.
Avoid blue-on-white SaaS.

Design tokens (define as CSS variables in globals.css, expose through Tailwind v4 `@theme`):

COLOR (use OKLCH)
- Neutrals: a warm or cool-tinted gray scale of 11 steps. Never pure #000 or #fff. Example: bg `oklch(0.985 0.003 90)`, surface `oklch(1 0 0 / 0.7)`, text `oklch(0.22 0.01 80)`.
- ONE accent, used sparingly (primary action, focus ring, selected state, links only). Pick something with character such as deep ink-green, terracotta, or electric violet-ink. No default blue.
- Semantic colors (success, warning, danger) are muted and used only for status, never decoration.
- Dark mode is first-class through `prefers-color-scheme` and a `data-theme` toggle. It uses true elevation steps, not inverted white. No pure black.
- Check WCAG AA contrast on all text, including text on tinted backgrounds.

TYPOGRAPHY
- Display or doc titles: a characterful face (e.g. "Newsreader", "Fraunces", "Instrument Serif" or "Geist" with optical sizing). UI chrome: "Geist", "Inter Tight" or "Switzer". Mono: "Geist Mono" or "JetBrains Mono". Load via `next/font`, with no layout shift.
- Modular scale (1.2): 12 / 13 / 14 / 16 / 20 / 24 / 32 / 44.
- Tight tracking on large sizes (-0.02em), normal on body. Body 14px in the app chrome and 17–18px in the editor with a 1.65 line-height.
- Use `text-wrap: balance` on headings and `text-wrap: pretty` on paragraphs.
- Use tabular numbers for counts and timestamps.

SPACE, SHAPE, DEPTH
- 4px base grid. Section rhythm is asymmetric and intentional, not equal padding everywhere.
- Radius system: 6px controls, 10px surfaces, 999px only for avatars. Do not use 16–24px radius cards.
- Depth comes from borders, subtle background steps and 1px inner highlights. Maximum one soft shadow token, used only on popovers and modals.
- Hairline borders use `color-mix(in oklab, var(--fg) 8%, transparent)`.

──────────────────────────────────────────
3. LAYOUT & COMPONENT RULES
──────────────────────────────────────────
Header
- Slim 48px bar. Wordmark or small logomark on the left. Workspace/breadcrumb context. Command-palette hint (⌘K) in the center or right. Account avatar menu on the right.
- No heavy borders. Use a single hairline or a blur-on-scroll background.

Dashboard
- Replace the hero with a compact page header: a plain "Documents" H1 at 24–28px, with a primary "New document" button (and a secondary Import) aligned right. No eyebrow, no greeting paragraph.
- Move the "testing sharing / switch user" hint into the account menu or a dismissible dev-only tooltip. Never show it as a banner.
- Default to a dense LIST view: a table-like row layout with columns for Title, Owner, Role, Updated and Words. Add an optional grid toggle. Rows use hover highlight, with no individual card borders.
- Replace the tab pill with underline tabs or a simple filter control. Show counts as quiet muted text, not bubbles.
- Role is a small text label or dot-and-text ("Owner", "Editor"), not a colored pill. Reserve color for "Shared with you".
- Row actions appear on hover or focus as a single "..." menu, with Open as the row click target. Delete lives in the menu, styled as destructive and confirmed.
- Search: ⌘K / "/" focus shortcut, an inline kbd hint, and highlighted matches in results.
- Empty states: one line of text plus one action. No giant illustration.
- Loading: skeleton rows that match the real layout. No spinners for page-level loads.

Editor
- Distraction-free canvas: a centered column of about 720px, a large serif title field (no border, placeholder "Untitled"), and generous top margin.
- Toolbar becomes a compact, sticky, hairline-separated bar with grouped icon buttons, tooltips with shortcuts, and a clear active state. Also add a floating bubble menu on text selection.
- Save state is a small quiet indicator in the header ("Saved", "Saving…") rather than a banner. Version history and Share go in a right-aligned group.
- Read-only (viewer) mode has no toolbar and a subtle "View only" label in the header. It must not look disabled or broken.
- Style Tiptap content with a proper prose system: headings, lists, blockquote, code and link styles, a placeholder, selection color and a caret in the accent color.

Modals (Share, Import)
- Max width 480px, 10px radius, one shadow token, backdrop `oklch(0 0 0 / 0.4)` with a small blur. Trap focus, close on Esc, and animate in 160ms with a slight scale and fade.
- Share: a people list with avatar, name, and a role dropdown (native-feeling select). Copy-link row at the top. No colored boxes.
- Import: dashed drop zone with a clear hover or drag state, accepted types in plain text, and a visible progress or error line.

Login
- Left-aligned, two-column on desktop: the form on one side, and on the other a restrained product visual or a real screenshot cropped at an angle. Do not center a card on a gradient.
- Demo accounts are presented as small selectable rows ("Continue as Alice · Owner"), not big colorful buttons.

──────────────────────────────────────────
4. MOTION & INTERACTION
──────────────────────────────────────────
- Durations 120–200ms, easing `cubic-bezier(0.2, 0.8, 0.2, 1)`. Animate only `opacity` and `transform`, never layout.
- Hover and focus states on EVERY interactive element. Use a visible 2px focus ring with an offset in the accent color (`:focus-visible` only).
- Subtle press feedback (scale 0.98). List rows fade in with a 20ms stagger on first load only.
- Honor `prefers-reduced-motion`.
- Optimistic UI for rename, delete and share changes, with a small toast (bottom-center, auto-dismiss) for confirmation or undo. No `alert()`.

──────────────────────────────────────────
5. COPY & CONTENT
──────────────────────────────────────────
- Write like a human product team: short, specific, lowercase-friendly, no exclamation marks.
  - "Welcome back, Alice" → remove it, or use a quiet "Alice's documents".
  - "Create rich-text documents, import .txt / .md / .docx files, and share with role-based permissions." → delete it.
  - Buttons: "New document", "Import", "Share", "Version history".
  - Timestamps: "2m ago" and "Yesterday". Show the exact time in a tooltip.
- Seed or sample document titles and excerpts must look like real work, not "Lorem ipsum" or "Q1 Collaborative Workspace — Product Spec" repeated as the excerpt. Strip the title from the excerpt preview.

──────────────────────────────────────────
6. ENGINEERING CONSTRAINTS
──────────────────────────────────────────
- Keep the stack (Next 15, React 19, Tailwind 4, Tiptap, lucide-react). Don't add a UI kit. Small headless primitives (Radix, `@radix-ui/react-dropdown-menu`, `react-hot-toast` / `sonner`, `cmdk`) are OK if they are justified.
- Use semantic HTML (`<nav>`, `<main>`, `<table>` or `role="list"`, `<button>`). Full keyboard navigation. ARIA labels on icon-only buttons. Target size at least 32px.
- Responsive from 360px up: the list collapses to stacked rows, the toolbar scrolls horizontally, and modals become bottom sheets on mobile.
- No inline hex colors in components. Only tokens. No arbitrary Tailwind values unless they are tokens.
- No behavior or API changes. `npm run typecheck`, `npm run lint` and `npm test` must all still pass. `npm run build` must succeed.
- Lighthouse a11y score 95+ and no CLS from fonts.

──────────────────────────────────────────
7. PROCESS (do this in order)
──────────────────────────────────────────
1. Read every file in scope, and look at docs/screenshots/*.png to understand the current UI.
2. Write a one-paragraph design thesis (direction, accent color, type pairing, and why). Put it in the top comment of globals.css.
3. Implement tokens and the base layer first (globals.css, layout.tsx fonts, dark mode).
4. Rebuild, in order: AppHeader → Dashboard → Editor chrome → Modals → Login.
5. Run the app (`npm run dev`) and review light AND dark at 1440px, 1024px and 390px. Take screenshots. Compare them against the slop checklist in section 1 and fix every remaining tell.
6. Replace the screenshots in docs/screenshots with the new ones.
7. Run typecheck, lint, test and build. Report what changed and why, in a short list.

──────────────────────────────────────────
8. FINAL SELF-CHECK
──────────────────────────────────────────
Before you finish, answer honestly:
- Could this screen belong to any of a thousand generic SaaS templates? If yes, add one deliberate, specific detail (type, color, layout or microcopy) until it couldn't.
- Is the accent color used in more than ~5% of the pixels? If yes, reduce it.
- Are there more than 2 border + shadow + radius combinations? If yes, unify them.
- Does any text sound like marketing copy? If yes, cut it.
- Does it still feel good with 0 documents, 1 document and 200 documents?
````

## Tips for using it
- **Pick the direction yourself if you can.** Replace "Quiet editorial productivity" in section 2 with one of these: *Linear-like dark and crisp*, *Notion-like warm paper*, or *Vercel-like monochrome with a single accent*. A named reference gives the best results.
- **Run it in two passes.** Pass 1: sections 1–2 only (tokens, type, header, dashboard). Pass 2: editor, modals and login.
- **Add references.** Attach 2–3 screenshots of apps you like. Tell the agent "match the density and spacing, not the exact look".
