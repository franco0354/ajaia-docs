"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Edit3,
  Eye,
  FileText,
  FileUp,
  FolderOpen,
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
import { formatRelativeTime } from "@/lib/format";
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

function RoleBadge({ role }: { role: AccessRole }) {
  if (role === "owner") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200/70">
        Owner
      </span>
    );
  }
  if (role === "editor") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200/70">
        <Edit3 className="h-2.5 w-2.5" />
        Shared · Editor
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200/80">
      <Eye className="h-2.5 w-2.5" />
      Shared · Viewer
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
  const [documents, setDocuments] = useState<DocumentSummary[]>(initialDocuments);
  const [tab, setTab] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<DocumentSummary | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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

  async function handleCreateDocument() {
    setActionError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled Document" }),
      });
      const data = (await res.json()) as { document?: { id: string }; error?: string };
      if (!res.ok || !data.document) {
        setActionError(data.error || "Could not create document.");
        return;
      }
      router.push(`/docs/${data.document.id}`);
    } catch {
      setActionError("Network error while creating document.");
    } finally {
      setCreating(false);
    }
  }

  async function commitRename(docId: string) {
    const nextTitle = renameDraft.trim();
    if (!nextTitle) {
      setRenamingId(null);
      return;
    }
    setActionError(null);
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
        setActionError(data.error || "Unable to rename document.");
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
    } finally {
      setRenamingId(null);
    }
  }

  async function handleDelete(docId: string) {
    setActionError(null);
    try {
      const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setActionError(data.error || "Unable to delete document.");
        return;
      }
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setConfirmDeleteId(null);
    } catch {
      setActionError("Network error while deleting document.");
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

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        currentUser={currentUser}
        demoUsers={demoUsers}
        storageMode={storageMode}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Top Action Bar */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Collaborative Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {currentUser.name.split(" ")[0]}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create rich-text documents, import <code>.txt</code> / <code>.md</code> /{" "}
              <code>.docx</code> files, and share with role-based permissions.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <FileUp className="h-4 w-4 text-blue-600" />
              Import File
            </button>
            <button
              type="button"
              onClick={handleCreateDocument}
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {creating ? "Creating..." : "New Document"}
            </button>
          </div>
        </div>

        {/* Reviewer Tip */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-blue-900">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-blue-600" />
            <span>
              <strong>Testing sharing?</strong> Use the top-right account menu to switch
              instantly between <strong>Alice Chen</strong> (Owner),{" "}
              <strong>Bob Rivera</strong> (Editor), and <strong>Carol Patel</strong>{" "}
              (Viewer).
            </span>
          </div>
          <span className="font-medium text-blue-700">
            {ownedCount} owned · {sharedCount} shared with you
          </span>
        </div>

        {actionError && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="rounded p-1 hover:bg-rose-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Filter Tabs & Search */}
        <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div
            role="tablist"
            aria-label="Filter documents by ownership"
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
          >
            {(
              [
                { id: "all", label: "All Documents", count: documents.length },
                { id: "owned", label: "Owned by Me", count: ownedCount },
                { id: "shared", label: "Shared with Me", count: sharedCount },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {item.label}
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    tab === item.id
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, text, or owner…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        {/* Document List */}
        <div className="mt-5">
          {filteredDocs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <FolderOpen className="mx-auto h-9 w-9 text-slate-300" />
              <h2 className="mt-3 text-sm font-semibold text-slate-800">
                No documents match this view
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {tab === "shared"
                  ? "Documents shared with you by teammates will appear here."
                  : "Create a new document or import a .txt, .md, or .docx file to get started."}
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {filteredDocs.map((doc) => {
                const isOwner = doc.accessRole === "owner";
                const isRenaming = renamingId === doc.id;
                const isDeleting = confirmDeleteId === doc.id;

                return (
                  <div
                    key={doc.id}
                    className={`group rounded-2xl border bg-white p-4 shadow-2xs transition hover:border-blue-200 hover:shadow-xs sm:px-5 ${
                      isOwner ? "border-slate-200" : "border-slate-200/90 bg-slate-50/30"
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <FileText
                            className={`h-4 w-4 shrink-0 ${
                              isOwner ? "text-blue-600" : "text-emerald-600"
                            }`}
                          />
                          {isRenaming ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitRename(doc.id);
                              }}
                              className="flex flex-1 items-center gap-1.5"
                            >
                              <input
                                type="text"
                                autoFocus
                                maxLength={140}
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                className="min-w-0 flex-1 rounded-md border border-blue-400 px-2 py-0.5 text-sm font-semibold text-slate-900 outline-none ring-2 ring-blue-500/20"
                              />
                              <button
                                type="submit"
                                aria-label="Confirm rename"
                                className="rounded-md bg-blue-600 p-1 text-white hover:bg-blue-700"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel rename"
                                onClick={() => setRenamingId(null)}
                                className="rounded-md bg-slate-100 p-1 text-slate-600 hover:bg-slate-200"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          ) : (
                            <Link
                              href={`/docs/${doc.id}`}
                              className="truncate text-base font-semibold text-slate-900 transition hover:text-blue-600"
                            >
                              {doc.title}
                            </Link>
                          )}
                          <RoleBadge role={doc.accessRole} />
                        </div>

                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {doc.excerpt}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          <span>
                            {isOwner ? "Owned by you" : `Owned by ${doc.ownerName}`}
                          </span>
                          <span>Updated {formatRelativeTime(doc.updatedAt)}</span>
                          <span>{doc.wordCount} words</span>
                          {doc.shareCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <Users className="h-3 w-3 text-slate-400" />
                              Shared with {doc.shareCount}{" "}
                              {doc.shareCount === 1 ? "person" : "people"}
                            </span>
                          )}
                          {doc.attachmentCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-slate-600">
                              <Paperclip className="h-3 w-3 text-slate-400" />
                              {doc.attachmentCount}{" "}
                              {doc.attachmentCount === 1 ? "attachment" : "attachments"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Link
                          href={`/docs/${doc.id}`}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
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
                              title="Rename document"
                              aria-label={`Rename ${doc.title}`}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setShareTarget(doc)}
                              title="Share document"
                              aria-label={`Share ${doc.title}`}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600"
                            >
                              <Share2 className="h-4 w-4" />
                            </button>
                            {isDeleting ? (
                              <div className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(doc.id)}
                                  className="text-[11px] font-semibold text-rose-700 hover:underline"
                                >
                                  Delete
                                </button>
                                <span className="text-rose-300">·</span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[11px] text-slate-600 hover:underline"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(doc.id)}
                                title="Delete document"
                                aria-label={`Delete ${doc.title}`}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(createdDoc) => {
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
