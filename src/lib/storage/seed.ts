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
    <h1>Q1 Collaborative Workspace — Product Spec</h1>
    <p><strong>Status:</strong> Active Draft &nbsp;·&nbsp; <em>Owner:</em> Alice Chen</p>
    <h2>1. Problem Statement</h2>
    <p>Cross-functional teams at Ajaia currently scatter specs across Slack threads, local Markdown files, and ad-hoc docs. We need a <u>fast, focused collaborative editor</u> where teammates can write, import existing files, and share cleanly with clear permission boundaries.</p>
    <h2>2. Core Milestones</h2>
    <ol>
      <li><strong>Rich-Text Editing:</strong> Headings, bold, italic, underline, lists, and reliable auto-save.</li>
      <li><strong>File Import &amp; Attachments:</strong> Import <code>.txt</code>, <code>.md</code>, or <code>.docx</code> directly into editable documents, plus document-level file attachments.</li>
      <li><strong>Role-Based Sharing:</strong> Owner, Editor, and Viewer access enforced server-side with a clear distinction between owned and shared docs.</li>
    </ol>
    <h2>3. Open Questions</h2>
    <ul>
      <li>Should reviewers be able to export any document to clean Markdown and printable PDF? <strong>Yes — included in v1.</strong></li>
      <li>What happens when someone edits an important spec? Automatic <em>Version History</em> snapshots allow one-click restoration.</li>
    </ul>
    <blockquote>Prioritize depth, reliability, and clear authorization boundaries over feature sprawl.</blockquote>
  `);

  const onboardingHtml = sanitizeDocumentHtml(`
    <h1>AI-Native Engineering Onboarding Guide</h1>
    <p>Welcome to Ajaia! This private draft outlines how engineers ship high-leverage product slices using AI workflows without compromising architecture or code quality.</p>
    <h2>First-Week Checklist</h2>
    <ul>
      <li>Set up the local workspace with <strong>zero paid external dependencies</strong>.</li>
      <li>Run the automated test suite (<code>npm test</code>) before opening any pull request.</li>
      <li>Document deliberate scope cuts and tradeoffs in <u>ARCHITECTURE.md</u>.</li>
    </ul>
    <h2>Engineering Standards</h2>
    <p>Every user-supplied rich-text payload and imported file is validated and sanitized on the server before persistence. Authorization checks live at the API boundary—never solely in client UI state.</p>
  `);

  const rfcHtml = sanitizeDocumentHtml(`
    <h1>API &amp; Persistence Architecture RFC</h1>
    <p><em>Author:</em> Bob Rivera · <em>Collaborators:</em> Alice Chen (Editor)</p>
    <h2>Storage Abstraction</h2>
    <p>To keep local development zero-config while guaranteeing durable serverless persistence in production, the repository layer targets a single <code>StorageAdapter</code> interface:</p>
    <ul>
      <li><strong>Local Development:</strong> Atomic file-backed persistence under <code>./data</code> with per-key async serialization.</li>
      <li><strong>Production Deployment:</strong> Private Vercel Blob object storage with read-after-write consistency (<code>useCache: false</code>) and authorized attachment streaming.</li>
    </ul>
    <h2>Next Steps (2–4 Hours)</h2>
    <ol>
      <li>Swap the storage adapter to PostgreSQL (Row-Level Security) for high-concurrency multi-tenant workspaces.</li>
      <li>Introduce CRDT-based real-time co-editing via Yjs + WebSockets.</li>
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
      excerpt: createExcerpt(item.contentHtml),
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedById: item.ownerId,
      updatedByName: item.ownerName,
    };
  });
}
