import { hashPassword } from "@/lib/auth";
import { countWords, createExcerpt, sanitizeDocumentHtml } from "@/lib/sanitize";
import type { DocumentRecord, UserRecord } from "@/types/domain";

export const DEMO_PASSWORD = "demo1234";

export const DEMO_USER_PROFILES = [
  {
    id: "usr_alice",
    email: "alice@ajaia.demo",
    name: "Alice Chen",
    title: "Product Lead",
    avatarColor: "#2563EB",
  },
  {
    id: "usr_bob",
    email: "bob@ajaia.demo",
    name: "Bob Rivera",
    title: "Full-Stack Engineer",
    avatarColor: "#059669",
  },
  {
    id: "usr_carol",
    email: "carol@ajaia.demo",
    name: "Carol Patel",
    title: "Design Partner",
    avatarColor: "#7C3AED",
  },
] as const;

export function buildSeedUsers(nowIso: string): UserRecord[] {
  const sharedHash = hashPassword(DEMO_PASSWORD);
  return DEMO_USER_PROFILES.map((profile) => ({
    ...profile,
    isDemo: true,
    passwordHash: sharedHash,
    createdAt: nowIso,
  }));
}

export function buildSeedDocuments(nowIso: string): DocumentRecord[] {
  const specHtml = sanitizeDocumentHtml(`
    <h2>Problem statement</h2>
    <p>Product specs currently live across Slack threads, local Markdown files, and ad-hoc notes. We need a single workspace where teammates can draft, import existing files, and share with clear read or edit boundaries.</p>
    <h2>Core scope</h2>
    <ol>
      <li><strong>Rich-text editing:</strong> Headings, bold, italic, underline, lists, and reliable auto-save.</li>
      <li><strong>File import and attachments:</strong> Convert <code>.txt</code>, <code>.md</code>, or <code>.docx</code> into editable drafts, and attach supporting reference files.</li>
      <li><strong>Role-based sharing:</strong> Owner, editor, and viewer permissions enforced at the API boundary.</li>
    </ol>
    <h2>Open decisions</h2>
    <ul>
      <li>Markdown and printable PDF export are included in v1.</li>
      <li>Named checkpoints in <em>Version history</em> allow one-click recovery before major edits.</li>
    </ul>
    <blockquote>Prioritize depth, reliability, and clear authorization boundaries over feature sprawl.</blockquote>
  `);

  const onboardingHtml = sanitizeDocumentHtml(`
    <h2>First week</h2>
    <p>This internal guide covers local setup, code review norms, and how we document architectural tradeoffs before shipping.</p>
    <ul>
      <li>Boot the app locally with <code>npm install &amp;&amp; npm run dev</code> — no paid external services required.</li>
      <li>Run <code>npm test</code> and <code>npm run typecheck</code> before opening a pull request.</li>
      <li>Record deliberate scope cuts in <u>ARCHITECTURE.md</u> alongside the implementation.</li>
    </ul>
    <h2>Security defaults</h2>
    <p>User-supplied HTML and uploaded files are validated and sanitized on the server before storage. Access checks are enforced in route handlers rather than relying on client state.</p>
  `);

  const rfcHtml = sanitizeDocumentHtml(`
    <h2>Storage abstraction</h2>
    <p>To keep local development zero-config while preserving durable state in production, the repository layer targets a single <code>StorageAdapter</code> contract:</p>
    <ul>
      <li><strong>Local and volume storage:</strong> Atomic temp-file rename writes with per-key async serialization.</li>
      <li><strong>Object storage:</strong> Private Vercel Blob reads with <code>useCache: false</code> and authorized attachment streaming.</li>
    </ul>
    <h2>Next steps</h2>
    <ol>
      <li>Add a PostgreSQL adapter with row-level security for multi-replica workspaces.</li>
      <li>Layer Yjs over WebSockets for real-time cursor presence and concurrent edits.</li>
    </ol>
  `);

  const docs: Array<{
    id: string;
    title: string;
    contentHtml: string;
    ownerId: string;
    ownerName: string;
    ownerEmail: string;
    shares: DocumentRecord["shares"];
  }> = [
    {
      id: "doc_q1_product_spec",
      title: "Q1 Collaborative Workspace — Product Spec",
      contentHtml: specHtml,
      ownerId: "usr_alice",
      ownerName: "Alice Chen",
      ownerEmail: "alice@ajaia.demo",
      shares: [
        {
          userId: "usr_bob",
          email: "bob@ajaia.demo",
          name: "Bob Rivera",
          role: "editor",
          grantedBy: "usr_alice",
          grantedAt: nowIso,
        },
        {
          userId: "usr_carol",
          email: "carol@ajaia.demo",
          name: "Carol Patel",
          role: "viewer",
          grantedBy: "usr_alice",
          grantedAt: nowIso,
        },
      ],
    },
    {
      id: "doc_ai_onboarding",
      title: "AI-Native Engineering Onboarding Guide",
      contentHtml: onboardingHtml,
      ownerId: "usr_alice",
      ownerName: "Alice Chen",
      ownerEmail: "alice@ajaia.demo",
      shares: [],
    },
    {
      id: "doc_architecture_rfc",
      title: "API & Persistence Architecture RFC",
      contentHtml: rfcHtml,
      ownerId: "usr_bob",
      ownerName: "Bob Rivera",
      ownerEmail: "bob@ajaia.demo",
      shares: [
        {
          userId: "usr_alice",
          email: "alice@ajaia.demo",
          name: "Alice Chen",
          role: "editor",
          grantedBy: "usr_bob",
          grantedAt: nowIso,
        },
      ],
    },
  ];

  return docs.map((item) => {
    const wc = countWords(item.contentHtml);
    return {
      ...item,
      attachments: [],
      versions: [
        {
          id: `ver_${item.id}_initial`,
          title: item.title,
          contentHtml: item.contentHtml,
          wordCount: wc,
          savedById: item.ownerId,
          savedByName: item.ownerName,
          reason: "created",
          createdAt: nowIso,
        },
      ],
      wordCount: wc,
      excerpt: createExcerpt(item.contentHtml, item.title),
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedById: item.ownerId,
      updatedByName: item.ownerName,
    };
  });
}
