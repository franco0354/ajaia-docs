"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Edit3,
  FileText,
  FileUp,
  Paperclip,
  Plus,
  Search,
  Share2,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { ImportModal } from "@/components/ImportModal";
import { ShareModal } from "@/components/ShareModal";
import { useToast } from "@/components/Toast";
import { formatFullTimestamp, formatRelativeTime } from "@/lib/format";
import type {
  AccessRole,
  DocumentShare,
  DocumentSummary,
  PublicUser,
} from "@/types/domain";

interface DashboardClientProps {
  currentUser: PublicUser;
  demoUsers: PublicUser[];
  workspaceUsers: PublicUser[];
  storageMode: "vercel-blob" | "local-fs";
  initialDocuments: DocumentSummary[];
}

type FilterTab = "all" | "owned" | "shared";

function AccessBadge({ role }: { role: AccessRole }) {
  if (role === "owner") {
    return (
      <span className="inline-flex items-center rounded-md bg-surface-subtle px-1.5 py-0.5 text-[11px] font-medium text-text-muted">
        Owner
      </span>
    );
  }
  if (role === "editor") {
    return (
      <span className="inline-flex items-center rounded-md bg-success-soft px-1.5 py-0.5 text-[11px] font-medium text-success">
        Editor
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-warn-soft px-1.5 py-0.5 text-[11px] font-medium text-warn">
      Viewer
    </span>
  );
}

export function DashboardClient({
  currentUser,
  demoUsers,
  workspaceUsers,
  storageMode,
  initialDocuments,
}: DashboardClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [documents, setDocuments] = useState<DocumentSummary[]>(initialDocuments);
  const [tab, setTab] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<DocumentSummary | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const ownedCount = useMemo(
    () => documents.filter((d) => d.accessRole === "owner").length,
    [documents]
  );
  const sharedCount = useMemo(
    () => documents.filter((d) => d.accessRole !== "owner").length,
    [documents]
  );

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((doc) => {
      if (tab === "owned" && doc.accessRole !== "owner") return false;
      if (tab === "shared" && doc.accessRole === "owner") return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.excerpt.toLowerCase().includes(q) ||
        doc.ownerName.toLowerCase().includes(q)
      );
    });
  }, [documents, tab, query]);

  const shouldStagger = isInitialLoad;

  async function handleCreateDocument() {
    setCreating(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled document" }),
      });
      const data = (await res.json()) as { document?: { id: string }; error?: string };
      if (!res.ok || !data.document) {
        showToast({
          message: data.error || "Could not create document",
          tone: "error",
        });
        return;
      }
      router.push(`/docs/${data.document.id}`);
    } catch {
      showToast({ message: "Network error while creating document", tone: "error" });
    } finally {
      setCreating(false);
    }
  }

  async function commitRename(docId: string) {
    const nextTitle = renameDraft.trim();
    setRenamingId(null);
    if (!nextTitle) return;

    const previous = documents;
    const target = documents.find((d) => d.id === docId);
    if (!target || target.title === nextTitle) return;

    // Optimistic update
    const optimisticUpdatedAt = new Date().toISOString();
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId ? { ...d, title: nextTitle, updatedAt: optimisticUpdatedAt } : d
      )
    );

    try {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle }),
      });
      const data = (await res.json()) as {
        document?: { title: string; updatedAt: string };
        error?: string;
      };
      if (!res.ok || !data.document) {
        setDocuments(previous);
        showToast({
          message: data.error || "Unable to rename document",
          tone: "error",
        });
        return;
      }
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === docId
            ? {
                ...d,
                title: data.document!.title,
                updatedAt: data.document!.updatedAt,
              }
            : d
        )
      );
      showToast({ message: `Renamed to "${data.document.title}"` });
    } catch {
      setDocuments(previous);
      showToast({ message: "Network error while renaming", tone: "error" });
    }
  }

  async function handleDelete(docId: string) {
    const target = documents.find((d) => d.id === docId);
    const previous = documents;

    // Optimistic removal
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    setConfirmDeleteId(null);

    try {
      const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setDocuments(previous);
        showToast({
          message: data.error || "Unable to delete document",
          tone: "error",
        });
        return;
      }
      showToast({ message: `Deleted "${target?.title ?? "document"}"` });
    } catch {
      setDocuments(previous);
      showToast({ message: "Network error while deleting", tone: "error" });
    }
  }

  function handleSharesUpdated(docId: string, nextShares: DocumentShare[]) {
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === docId
          ? { ...doc, shares: nextShares, shareCount: nextShares.length }
          : doc
      )
    );
    setShareTarget((prev) =>
      prev && prev.id === docId
        ? { ...prev, shares: nextShares, shareCount: nextShares.length }
        : prev
    );
  }

  const firstName = currentUser.name.split(" ")[0];

  return (
    <div className="min-h-screen bg-bg">
      <AppHeader
        currentUser={currentUser}
        demoUsers={demoUsers}
        storageMode={storageMode}
      />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Quiet editorial header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            {firstName}&apos;s documents
          </h1>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="ui-transition ui-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text hover:border-border-strong hover:bg-surface-subtle"
            >
              <FileUp className="h-3.5 w-3.5 text-text-muted" />
              Import
            </button>
            <button
              type="button"
              onClick={handleCreateDocument}
              disabled={creating}
              className="ui-transition ui-press inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              {creating ? "Creating…" : "New document"}
            </button>
          </div>
        </div>

        {/* Filter tabs & search */}
        <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Filter documents"
            className="inline-flex w-fit items-center gap-1 rounded-lg border border-border bg-surface p-1"
          >
            {(
              [
                { id: "all", label: "All", count: documents.length },
                { id: "owned", label: "Owned by me", count: ownedCount },
                { id: "shared", label: "Shared with me", count: sharedCount },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  setIsInitialLoad(false);
                  setTab(item.id);
                }}
                className={`ui-transition ui-press inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium ${
                  tab === item.id
                    ? "bg-surface-subtle text-text"
                    : "text-text-muted hover:text-text"
                }`}
              >
                {item.label}
                <span className="font-mono text-[11px] text-text-subtle">
                  {item.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-subtle" />
            <input
              type="search"
              aria-label="Search documents"
              value={query}
              onChange={(e) => {
                setIsInitialLoad(false);
                setQuery(e.target.value);
              }}
              placeholder="Filter by title or owner…"
              className="ui-transition h-9 w-full rounded-lg border border-border bg-surface pl-8 pr-3 text-xs text-text placeholder:text-text-subtle hover:border-border-strong"
            />
          </div>
        </div>

        {/* Document list */}
        <section aria-label="Document list" className="mt-4">
          {filteredDocs.length === 0 ? (
            <div className="panel-surface px-6 py-14 text-center">
              <p className="text-sm font-medium text-text">No documents here</p>
              <p className="mt-1 text-xs text-text-subtle">
                {tab === "shared"
                  ? "Documents shared with you will appear in this view."
                  : query
                    ? "Try a different search term."
                    : "Create a new document or import a .txt, .md, or .docx file."}
              </p>
            </div>
          ) : (
            <div className="panel-surface overflow-hidden">
              <ul role="list" className="divide-y divide-border">
                {filteredDocs.map((doc, index) => {
                  const isOwner = doc.accessRole === "owner";
                  const isRenaming = renamingId === doc.id;
                  const isDeleting = confirmDeleteId === doc.id;

                  return (
                    <li
                      key={doc.id}
                      style={
                        shouldStagger
                          ? { animationDelay: `${Math.min(index, 12) * 20}ms` }
                          : undefined
                      }
                      className={`group ui-transition flex flex-col justify-between gap-2.5 px-4 py-3.5 hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:gap-4 ${
                        shouldStagger ? "animate-row-enter" : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-text-subtle" />

                          {isRenaming ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void commitRename(doc.id);
                              }}
                              className="flex min-w-0 flex-1 items-center gap-1"
                            >
                              <input
                                type="text"
                                autoFocus
                                aria-label="New document title"
                                maxLength={140}
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Escape") setRenamingId(null);
                                }}
                                className="h-8 min-w-0 flex-1 rounded-md border border-accent bg-surface px-2 text-sm font-medium text-text"
                              />
                              <button
                                type="submit"
                                aria-label="Save title"
                                className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-fg hover:bg-accent-hover"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel rename"
                                onClick={() => setRenamingId(null)}
                                className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-text-muted hover:bg-surface-subtle"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          ) : (
                            <Link
                              href={`/docs/${doc.id}`}
                              className="ui-transition truncate text-sm font-medium text-text hover:text-accent"
                            >
                              {doc.title}
                            </Link>
                          )}

                          <AccessBadge role={doc.accessRole} />
                        </div>

                        <p className="mt-1 truncate pl-5.5 text-xs text-text-muted">
                          {doc.excerpt}
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-5.5 text-[11px] text-text-subtle">
                          <span>{isOwner ? "You" : doc.ownerName}</span>
                          <span title={formatFullTimestamp(doc.updatedAt)}>
                            {formatRelativeTime(doc.updatedAt)}
                          </span>
                          <span className="font-mono">{doc.wordCount}w</span>
                          {doc.shareCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {doc.shareCount}
                            </span>
                          )}
                          {doc.attachmentCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="h-3 w-3" />
                              {doc.attachmentCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-1 pl-5.5 sm:pl-0">
                        <Link
                          href={`/docs/${doc.id}`}
                          className="ui-transition ui-press inline-flex h-8 items-center rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-text hover:border-border-strong hover:bg-surface-subtle"
                        >
                          {doc.accessRole === "viewer" ? "Read" : "Open"}
                        </Link>

                        {isOwner && !isRenaming && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(doc.id);
                                setRenameDraft(doc.title);
                              }}
                              title="Rename"
                              aria-label={`Rename ${doc.title}`}
                              className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-surface-hover hover:text-text"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareTarget(doc)}
                              title="Share"
                              aria-label={`Share ${doc.title}`}
                              className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-surface-hover hover:text-text"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                            {isDeleting ? (
                              <div className="flex h-8 items-center gap-1 rounded-md border border-danger/30 bg-danger-soft px-2">
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(doc.id)}
                                  className="text-xs font-medium text-danger hover:underline"
                                >
                                  Delete
                                </button>
                                <span className="text-text-subtle">/</span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-xs text-text-muted hover:underline"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(doc.id)}
                                title="Delete"
                                aria-label={`Delete ${doc.title}`}
                                className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-danger-soft hover:text-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </main>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(createdDoc) => {
          showToast({ message: `Imported "${createdDoc.title}"` });
          router.push(`/docs/${createdDoc.id}`);
        }}
      />

      {shareTarget && (
        <ShareModal
          open={Boolean(shareTarget)}
          onClose={() => setShareTarget(null)}
          documentId={shareTarget.id}
          documentTitle={shareTarget.title}
          ownerName={shareTarget.ownerName}
          ownerEmail={shareTarget.ownerEmail}
          shares={shareTarget.shares}
          workspaceUsers={workspaceUsers}
          onSharesUpdated={(nextShares) =>
            handleSharesUpdated(shareTarget.id, nextShares)
          }
        />
      )}
    </div>
  );
}
