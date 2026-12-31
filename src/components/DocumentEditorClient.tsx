"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileUp,
  History,
  Loader2,
  Paperclip,
  Printer,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { ImportModal } from "@/components/ImportModal";
import { RichTextEditor } from "@/components/RichTextEditor";
import { ShareModal } from "@/components/ShareModal";
import { formatBytes, formatRelativeTime, formatTimestamp } from "@/lib/format";
import type {
  AccessRole,
  DocumentRecord,
  DocumentShare,
  PublicUser,
} from "@/types/domain";

interface DocumentEditorClientProps {
  currentUser: PublicUser;
  demoUsers: PublicUser[];
  workspaceUsers: PublicUser[];
  storageMode: "vercel-blob" | "local-fs";
  initialDocument: DocumentRecord;
  accessRole: AccessRole;
}

type SaveState = "saved" | "unsaved" | "saving" | "error";
type DrawerTab = "attachments" | "history" | null;

const REASON_LABELS: Record<string, string> = {
  created: "Created",
  imported: "File Imported",
  saved: "Saved Snapshot",
  "pre-restore": "Before Restore",
  restored: "Restored",
};

export function DocumentEditorClient({
  currentUser,
  demoUsers,
  workspaceUsers,
  storageMode,
  initialDocument,
  accessRole,
}: DocumentEditorClientProps) {
  const canEdit = accessRole === "owner" || accessRole === "editor";
  const canManageShares = accessRole === "owner";

  const [doc, setDoc] = useState<DocumentRecord>(initialDocument);
  const [title, setTitle] = useState(initialDocument.title);
  const [contentHtml, setContentHtml] = useState(initialDocument.contentHtml);
  const [externalVersionKey, setExternalVersionKey] = useState(initialDocument.updatedAt);
  const [wordCount, setWordCount] = useState(initialDocument.wordCount);
  const [charCount, setCharCount] = useState(0);

  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(null);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const latestPayloadRef = useRef({ title: initialDocument.title, contentHtml: initialDocument.contentHtml });

  useEffect(() => {
    latestPayloadRef.current = { title, contentHtml };
  }, [title, contentHtml]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const persistChanges = useCallback(
    async (options?: { createSnapshot?: boolean; overrideTitle?: string; overrideHtml?: string }) => {
      if (!canEdit) return;
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const payloadTitle = (options?.overrideTitle ?? latestPayloadRef.current.title).trim() || "Untitled Document";
      const payloadHtml = options?.overrideHtml ?? latestPayloadRef.current.contentHtml;

      setSaveState("saving");
      setSaveError(null);
      try {
        const res = await fetch(`/api/documents/${doc.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: payloadTitle,
            contentHtml: payloadHtml,
            createSnapshot: Boolean(options?.createSnapshot),
          }),
        });
        const data = (await res.json()) as {
          document?: DocumentRecord;
          error?: string;
        };
        if (!res.ok || !data.document) {
          setSaveState("error");
          setSaveError(data.error || "Failed to save changes.");
          return;
        }
        setDoc(data.document);
        setWordCount(data.document.wordCount);
        setSaveState("saved");
      } catch {
        setSaveState("error");
        setSaveError("Network error while saving.");
      }
    },
    [canEdit, doc.id]
  );

  const scheduleAutosave = useCallback(() => {
    if (!canEdit) return;
    setSaveState("unsaved");
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = setTimeout(() => {
      void persistChanges({ createSnapshot: false });
    }, 1100);
  }, [canEdit, persistChanges]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  // Ctrl+S / Cmd+S keyboard shortcut for explicit save + version snapshot
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (canEdit) {
          void persistChanges({ createSnapshot: true });
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, persistChanges]);

  async function handleAttachmentUpload(file: File | null) {
    if (!file) return;
    setAttachmentError(null);
    setUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/documents/${doc.id}/attachments`, {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        document?: DocumentRecord;
        error?: string;
      };
      if (!res.ok || !data.document) {
        setAttachmentError(data.error || "Failed to upload attachment.");
        return;
      }
      setDoc(data.document);
    } catch {
      setAttachmentError("Network error while uploading attachment.");
    } finally {
      setUploadingAttachment(false);
      if (attachmentInputRef.current) {
        attachmentInputRef.current.value = "";
      }
    }
  }

  async function handleDeleteAttachment(attachmentId: string) {
    setAttachmentError(null);
    try {
      const res = await fetch(`/api/documents/${doc.id}/attachments/${attachmentId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        document?: DocumentRecord;
        error?: string;
      };
      if (!res.ok || !data.document) {
        setAttachmentError(data.error || "Failed to delete attachment.");
        return;
      }
      setDoc(data.document);
    } catch {
      setAttachmentError("Network error while removing attachment.");
    }
  }

  async function handleRestoreVersion(versionId: string) {
    if (!canEdit) return;
    setRestoringVersionId(versionId);
    try {
      const res = await fetch(
        `/api/documents/${doc.id}/versions/${versionId}/restore`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        document?: DocumentRecord;
        error?: string;
      };
      if (res.ok && data.document) {
        setDoc(data.document);
        setTitle(data.document.title);
        setContentHtml(data.document.contentHtml);
        setWordCount(data.document.wordCount);
        setExternalVersionKey(`${data.document.updatedAt}-${versionId}`);
        setSaveState("saved");
      }
    } finally {
      setRestoringVersionId(null);
    }
  }

  function handleSharesUpdated(nextShares: DocumentShare[]) {
    setDoc((prev) => ({ ...prev, shares: nextShares }));
  }

  const leftSlot = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <Link
        href="/"
        title="Back to dashboard"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
      </Link>
      {canEdit ? (
        <input
          type="text"
          aria-label="Document title"
          maxLength={140}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            scheduleAutosave();
          }}
          onBlur={() => {
            if (saveState === "unsaved") {
              void persistChanges({ createSnapshot: false });
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              (e.target as HTMLInputElement).blur();
              void persistChanges({ createSnapshot: false });
            }
          }}
          className="min-w-0 flex-1 truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-900 outline-none transition hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 sm:max-w-md"
        />
      ) : (
        <h1 className="truncate px-1 text-sm font-semibold text-slate-900 sm:max-w-md">
          {title}
        </h1>
      )}

      {accessRole === "owner" ? (
        <span className="hidden shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 md:inline">
          Owner
        </span>
      ) : accessRole === "editor" ? (
        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 md:inline-flex">
          <Edit3 className="h-2.5 w-2.5" />
          Editor
        </span>
      ) : (
        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 md:inline-flex">
          <Eye className="h-2.5 w-2.5" />
          View Only
        </span>
      )}
    </div>
  );

  const rightSlot = (
    <div className="flex items-center gap-1.5">
      {canEdit && (
        <div className="hidden items-center gap-1.5 pr-1 text-xs md:flex">
          {saveState === "saving" && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              Saving…
            </span>
          )}
          {saveState === "saved" && (
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          {saveState === "unsaved" && (
            <span className="inline-flex items-center gap-1 text-amber-700">
              <Clock className="h-3.5 w-3.5" />
              Unsaved
            </span>
          )}
          {saveState === "error" && (
            <button
              type="button"
              onClick={() => void persistChanges({ createSnapshot: false })}
              className="inline-flex items-center gap-1 font-medium text-rose-600 hover:underline"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              Retry save
            </button>
          )}
        </div>
      )}

      {canEdit && (
        <>
          <button
            type="button"
            onClick={() => void persistChanges({ createSnapshot: true })}
            disabled={saveState === "saving"}
            title="Save version snapshot (Ctrl+S)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5 text-blue-600" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            title="Import .txt, .md, or .docx into this draft"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FileUp className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden xl:inline">Import</span>
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() =>
          setDrawerTab((prev) => (prev === "attachments" ? null : "attachments"))
        }
        title="Document attachments"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
          drawerTab === "attachments"
            ? "border-blue-300 bg-blue-50 text-blue-700"
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Paperclip className="h-3.5 w-3.5" />
        <span>{doc.attachments.length}</span>
      </button>

      <button
        type="button"
        onClick={() =>
          setDrawerTab((prev) => (prev === "history" ? null : "history"))
        }
        title="Version history"
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
          drawerTab === "history"
            ? "border-blue-300 bg-blue-50 text-blue-700"
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <History className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{doc.versions.length}</span>
      </button>

      <div className="relative" ref={exportMenuRef}>
        <button
          type="button"
          onClick={() => setExportOpen((prev) => !prev)}
          title="Export document"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Export</span>
        </button>

        {exportOpen && (
          <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
            <a
              href={`/api/documents/${doc.id}/export`}
              onClick={() => setExportOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              Download Markdown (.md)
            </a>
            <button
              type="button"
              onClick={() => {
                setExportOpen(false);
                window.print();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <Printer className="h-3.5 w-3.5 text-slate-500" />
              Print / Save as PDF
            </button>
          </div>
        )}
      </div>

      {canManageShares && (
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700"
        >
          <Share2 className="h-3.5 w-3.5" />
          Share
          {doc.shares.length > 0 && (
            <span className="rounded-full bg-white/20 px-1.5 text-[10px]">
              {doc.shares.length}
            </span>
          )}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <AppHeader
        currentUser={currentUser}
        demoUsers={demoUsers}
        storageMode={storageMode}
        leftSlot={leftSlot}
        rightSlot={rightSlot}
      />

      {!canEdit && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
          <Eye className="mr-1.5 inline h-3.5 w-3.5 text-amber-700" />
          You have <strong>View-only access</strong> to this shared document (owned by{" "}
          {doc.ownerName}). Editing, renaming, and uploads are disabled.
        </div>
      )}

      {saveError && (
        <div className="no-print border-b border-rose-200 bg-rose-50 px-4 py-2 text-center text-xs font-medium text-rose-700">
          {saveError}
        </div>
      )}

      <div className="flex flex-1">
        <div className="min-w-0 flex-1">
          <RichTextEditor
            initialHtml={contentHtml}
            externalVersionKey={externalVersionKey}
            editable={canEdit}
            onChange={(nextHtml, stats) => {
              setContentHtml(nextHtml);
              setWordCount(stats.words);
              setCharCount(stats.characters);
              scheduleAutosave();
            }}
          />
        </div>

        {/* Collapsible Right Drawer: Attachments or Version History */}
        {drawerTab && (
          <aside className="no-print w-full max-w-sm shrink-0 border-l border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setDrawerTab("attachments")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    drawerTab === "attachments"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Attachments ({doc.attachments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab("history")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    drawerTab === "history"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  History ({doc.versions.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDrawerTab(null)}
                aria-label="Close side panel"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {drawerTab === "attachments" ? (
              <div className="space-y-4 p-4">
                {canEdit && (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center">
                    <input
                      ref={attachmentInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.docx"
                      className="hidden"
                      onChange={(e) =>
                        void handleAttachmentUpload(e.target.files?.[0] ?? null)
                      }
                    />
                    <button
                      type="button"
                      disabled={uploadingAttachment}
                      onClick={() => attachmentInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingAttachment ? "Uploading…" : "Attach File"}
                    </button>
                    <p className="mt-2 text-[11px] text-slate-500">
                      Allowed: .pdf, .png, .jpg, .webp, .txt, .md, .docx (max 4 MB)
                    </p>
                  </div>
                )}

                {attachmentError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {attachmentError}
                  </div>
                )}

                {doc.attachments.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No files attached to this document yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {doc.attachments.map((att) => (
                      <li
                        key={att.id}
                        className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {att.filename}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatBytes(att.sizeBytes)} · by {att.uploadedByName}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <a
                            href={`/api/documents/${doc.id}/attachments/${att.id}`}
                            title={`Download ${att.filename}`}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteAttachment(att.id)}
                              title={`Remove ${att.filename}`}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="space-y-3 p-4">
                <p className="text-[11px] text-slate-500">
                  Press <strong>Save</strong> (or <code>Ctrl+S</code>) anytime to capture
                  a named checkpoint you can restore later.
                </p>

                <ul className="space-y-2.5">
                  {doc.versions.map((ver, idx) => (
                    <li
                      key={ver.id}
                      className="rounded-xl border border-slate-200 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {REASON_LABELS[ver.reason] || ver.reason}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {formatTimestamp(ver.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-xs font-semibold text-slate-900">
                        {ver.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {ver.wordCount} words · {ver.savedByName}
                      </p>
                      {canEdit && idx > 0 && (
                        <button
                          type="button"
                          disabled={restoringVersionId !== null}
                          onClick={() => void handleRestoreVersion(ver.id)}
                          className="mt-2 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {restoringVersionId === ver.id
                            ? "Restoring…"
                            : "Restore this version"}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Status Bar */}
      <footer className="no-print border-t border-slate-200 bg-white px-4 py-2 text-[11px] text-slate-500 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span>{wordCount} words</span>
            {charCount > 0 && <span>{charCount} characters</span>}
            <span>
              Owner: <strong className="font-medium text-slate-700">{doc.ownerName}</strong>
            </span>
          </div>
          <div>
            Last updated {formatRelativeTime(doc.updatedAt)} by {doc.updatedByName}
          </div>
        </div>
      </footer>

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        targetDocumentId={doc.id}
        onImported={(updatedDoc) => {
          setDoc(updatedDoc);
          setContentHtml(updatedDoc.contentHtml);
          setWordCount(updatedDoc.wordCount);
          setExternalVersionKey(`${updatedDoc.updatedAt}-imported`);
          setSaveState("saved");
        }}
      />

      {canManageShares && (
        <ShareModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          documentId={doc.id}
          documentTitle={title}
          ownerName={doc.ownerName}
          ownerEmail={doc.ownerEmail}
          shares={doc.shares}
          workspaceUsers={workspaceUsers}
          onSharesUpdated={handleSharesUpdated}
        />
      )}
    </div>
  );
}
