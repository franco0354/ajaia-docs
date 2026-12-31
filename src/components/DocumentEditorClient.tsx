"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Download,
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
import { useToast } from "@/components/Toast";
import {
  formatBytes,
  formatFullTimestamp,
  formatRelativeTime,
  formatTimestamp,
} from "@/lib/format";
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
  imported: "Imported",
  saved: "Saved",
  "pre-restore": "Before restore",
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
  const { showToast } = useToast();
  const canEdit = accessRole === "owner" || accessRole === "editor";
  const canManageShares = accessRole === "owner";

  const [doc, setDoc] = useState<DocumentRecord>(initialDocument);
  const [title, setTitle] = useState(initialDocument.title);
  const [contentHtml, setContentHtml] = useState(initialDocument.contentHtml);
  const [externalVersionKey, setExternalVersionKey] = useState(initialDocument.updatedAt);
  const [wordCount, setWordCount] = useState(initialDocument.wordCount);
  const [charCount, setCharCount] = useState(0);

  const [saveState, setSaveState] = useState<SaveState>("saved");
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
  const latestPayloadRef = useRef({
    title: initialDocument.title,
    contentHtml: initialDocument.contentHtml,
  });

  useEffect(() => {
    latestPayloadRef.current = { title, contentHtml };
  }, [title, contentHtml]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setExportOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const persistChanges = useCallback(
    async (options?: { createSnapshot?: boolean }) => {
      if (!canEdit) return;
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      const payloadTitle =
        latestPayloadRef.current.title.trim() || "Untitled document";
      const payloadHtml = latestPayloadRef.current.contentHtml;

      setSaveState("saving");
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
          showToast({
            message: data.error || "Failed to save changes",
            tone: "error",
          });
          return;
        }
        setDoc(data.document);
        setWordCount(data.document.wordCount);
        setSaveState("saved");
        if (options?.createSnapshot) {
          showToast({ message: "Saved version checkpoint" });
        }
      } catch {
        setSaveState("error");
        showToast({ message: "Network error while saving", tone: "error" });
      }
    },
    [canEdit, doc.id, showToast]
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
        setAttachmentError(data.error || "Failed to upload attachment");
        return;
      }
      setDoc(data.document);
      showToast({ message: `Attached "${file.name}"` });
    } catch {
      setAttachmentError("Network error while uploading attachment");
    } finally {
      setUploadingAttachment(false);
      if (attachmentInputRef.current) {
        attachmentInputRef.current.value = "";
      }
    }
  }

  async function handleDeleteAttachment(attachmentId: string, filename: string) {
    setAttachmentError(null);
    const previousDoc = doc;
    setDoc((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((a) => a.id !== attachmentId),
    }));

    try {
      const res = await fetch(`/api/documents/${doc.id}/attachments/${attachmentId}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        document?: DocumentRecord;
        error?: string;
      };
      if (!res.ok || !data.document) {
        setDoc(previousDoc);
        setAttachmentError(data.error || "Failed to remove attachment");
        return;
      }
      setDoc(data.document);
      showToast({ message: `Removed "${filename}"` });
    } catch {
      setDoc(previousDoc);
      setAttachmentError("Network error while removing attachment");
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
      if (!res.ok || !data.document) {
        showToast({
          message: data.error || "Unable to restore version",
          tone: "error",
        });
        return;
      }
      setDoc(data.document);
      setTitle(data.document.title);
      setContentHtml(data.document.contentHtml);
      setWordCount(data.document.wordCount);
      setExternalVersionKey(`${data.document.updatedAt}-${versionId}`);
      setSaveState("saved");
      showToast({ message: "Restored previous version" });
    } finally {
      setRestoringVersionId(null);
    }
  }

  function handleSharesUpdated(nextShares: DocumentShare[]) {
    setDoc((prev) => ({ ...prev, shares: nextShares }));
  }

  const leftSlot = (
    <div className="flex min-w-0 flex-1 items-center gap-1.5">
      <Link
        href="/"
        aria-label="Back to documents"
        title="Back to documents"
        className="ui-transition ui-press flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text"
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
          className="ui-transition h-8 min-w-0 flex-1 truncate rounded-md border border-transparent bg-transparent px-2 text-sm font-medium text-text hover:border-border focus:border-accent focus:bg-surface sm:max-w-sm"
        />
      ) : (
        <h1 className="truncate px-1 text-sm font-medium text-text sm:max-w-sm">
          {title}
        </h1>
      )}

      {accessRole === "viewer" && (
        <span className="hidden shrink-0 items-center gap-1 rounded-md bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn md:inline-flex">
          <Eye className="h-3 w-3" />
          View only
        </span>
      )}
    </div>
  );

  const rightSlot = (
    <div className="flex items-center gap-1">
      {canEdit && (
        <div className="hidden items-center pr-1 text-[11px] md:flex">
          {saveState === "saving" && (
            <span className="inline-flex items-center gap-1 text-text-subtle">
              <Loader2 className="h-3 w-3 animate-spin" />
              Saving
            </span>
          )}
          {saveState === "saved" && (
            <span className="inline-flex items-center gap-1 text-text-subtle">
              <Check className="h-3 w-3 text-success" />
              Saved
            </span>
          )}
          {saveState === "unsaved" && (
            <span className="inline-flex items-center gap-1 text-warn">
              <Clock className="h-3 w-3" />
              Unsaved
            </span>
          )}
          {saveState === "error" && (
            <button
              type="button"
              onClick={() => void persistChanges({ createSnapshot: false })}
              className="inline-flex items-center gap-1 font-medium text-danger hover:underline"
            >
              <AlertCircle className="h-3 w-3" />
              Retry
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
            title="Save checkpoint (Ctrl+S)"
            aria-label="Save checkpoint"
            className="ui-transition ui-press inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-text hover:border-border-strong hover:bg-surface-subtle disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5 text-text-muted" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            title="Import file into draft"
            aria-label="Import file into draft"
            className="ui-transition ui-press hidden h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 text-xs font-medium text-text hover:border-border-strong hover:bg-surface-subtle sm:inline-flex"
          >
            <FileUp className="h-3.5 w-3.5 text-text-muted" />
            <span className="hidden xl:inline">Import</span>
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() =>
          setDrawerTab((prev) => (prev === "attachments" ? null : "attachments"))
        }
        title="Attachments"
        aria-label="Toggle attachments"
        aria-pressed={drawerTab === "attachments"}
        className={`ui-transition ui-press hidden h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium sm:inline-flex ${
          drawerTab === "attachments"
            ? "border-accent bg-accent-soft text-accent"
            : "border-border bg-surface text-text-muted hover:border-border-strong hover:text-text"
        }`}
      >
        <Paperclip className="h-3.5 w-3.5" />
        <span className="font-mono text-[11px]">{doc.attachments.length}</span>
      </button>

      <button
        type="button"
        onClick={() =>
          setDrawerTab((prev) => (prev === "history" ? null : "history"))
        }
        title="Version history"
        aria-label="Toggle version history"
        aria-pressed={drawerTab === "history"}
        className={`ui-transition ui-press inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-medium ${
          drawerTab === "history"
            ? "border-accent bg-accent-soft text-accent"
            : "border-border bg-surface text-text-muted hover:border-border-strong hover:text-text"
        }`}
      >
        <History className="h-3.5 w-3.5" />
        <span className="hidden font-mono text-[11px] sm:inline">
          {doc.versions.length}
        </span>
      </button>

      <div className="relative hidden sm:block" ref={exportMenuRef}>
        <button
          type="button"
          onClick={() => setExportOpen((prev) => !prev)}
          title="Export"
          aria-label="Export document"
          aria-expanded={exportOpen}
          className="ui-transition ui-press inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 text-xs font-medium text-text-muted hover:border-border-strong hover:text-text"
        >
          <FileDown className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Export</span>
        </button>

        {exportOpen && (
          <div
            role="menu"
            className="panel-elevated animate-modal-enter absolute right-0 mt-1.5 w-44 p-1"
          >
            <a
              role="menuitem"
              href={`/api/documents/${doc.id}/export`}
              onClick={() => setExportOpen(false)}
              className="ui-transition flex min-h-8 items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-text hover:bg-surface-subtle"
            >
              <Download className="h-3.5 w-3.5 text-text-muted" />
              Markdown (.md)
            </a>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setExportOpen(false);
                window.print();
              }}
              className="ui-transition flex min-h-8 w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-text hover:bg-surface-subtle"
            >
              <Printer className="h-3.5 w-3.5 text-text-muted" />
              Print / PDF
            </button>
          </div>
        )}
      </div>

      {canManageShares && (
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="ui-transition ui-press inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Share</span>
          {doc.shares.length > 0 && (
            <span className="font-mono text-[10px] opacity-85">
              {doc.shares.length}
            </span>
          )}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <AppHeader
        currentUser={currentUser}
        demoUsers={demoUsers}
        storageMode={storageMode}
        leftSlot={leftSlot}
        rightSlot={rightSlot}
      />

      {!canEdit && (
        <div className="no-print border-b border-warn/25 bg-warn-soft px-4 py-2 text-center text-xs text-warn">
          <Eye className="mr-1.5 inline h-3.5 w-3.5" />
          View-only access. Owned by {doc.ownerName}.
        </div>
      )}

      <div className="relative flex flex-1">
        <main className="min-w-0 flex-1">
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
        </main>

        {drawerTab && (
          <aside
            aria-label={
              drawerTab === "attachments" ? "Attachments panel" : "Version history panel"
            }
            className="no-print fixed inset-x-0 bottom-0 z-40 max-h-[75vh] overflow-y-auto border-t border-border bg-surface shadow-lg lg:static lg:z-auto lg:max-h-none lg:w-80 lg:shrink-0 lg:border-l lg:border-t-0 lg:shadow-none"
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-border bg-surface px-4 py-2.5">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setDrawerTab("attachments")}
                  className={`ui-transition ui-press h-8 rounded-md px-2.5 text-xs font-medium ${
                    drawerTab === "attachments"
                      ? "bg-surface-subtle text-text"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  Attachments ({doc.attachments.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab("history")}
                  className={`ui-transition ui-press h-8 rounded-md px-2.5 text-xs font-medium ${
                    drawerTab === "history"
                      ? "bg-surface-subtle text-text"
                      : "text-text-muted hover:text-text"
                  }`}
                >
                  Version history ({doc.versions.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDrawerTab(null)}
                aria-label="Close side panel"
                className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-surface-subtle hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {drawerTab === "attachments" ? (
              <div className="space-y-4 p-4">
                {canEdit && (
                  <div className="rounded-lg border border-dashed border-border-strong bg-surface-subtle/50 p-4 text-center">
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
                      className="ui-transition ui-press inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text hover:border-border-strong hover:bg-surface-subtle disabled:opacity-60"
                    >
                      <Upload className="h-3.5 w-3.5 text-text-muted" />
                      {uploadingAttachment ? "Uploading…" : "Attach file"}
                    </button>
                    <p className="mt-2 text-[11px] text-text-subtle">
                      .pdf, .png, .jpg, .webp, .txt, .md, .docx · max 4 MB
                    </p>
                  </div>
                )}

                {attachmentError && (
                  <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                    {attachmentError}
                  </div>
                )}

                {doc.attachments.length === 0 ? (
                  <p className="py-6 text-center text-xs text-text-subtle">
                    No files attached.
                  </p>
                ) : (
                  <ul role="list" className="space-y-2">
                    {doc.attachments.map((att) => (
                      <li
                        key={att.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-border p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-text">
                            {att.filename}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-text-subtle">
                            {formatBytes(att.sizeBytes)} · {att.uploadedByName}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <a
                            href={`/api/documents/${doc.id}/attachments/${att.id}`}
                            title={`Download ${att.filename}`}
                            aria-label={`Download ${att.filename}`}
                            className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteAttachment(att.id, att.filename)
                              }
                              title={`Remove ${att.filename}`}
                              aria-label={`Remove ${att.filename}`}
                              className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-danger-soft hover:text-danger"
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
                <p className="text-[11px] text-text-subtle">
                  Press Save or <kbd className="font-mono">Ctrl+S</kbd> to record a
                  checkpoint.
                </p>

                <ul role="list" className="space-y-2">
                  {doc.versions.map((ver, idx) => (
                    <li
                      key={ver.id}
                      className="rounded-lg border border-border p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                          {REASON_LABELS[ver.reason] || ver.reason}
                        </span>
                        <span
                          title={formatFullTimestamp(ver.createdAt)}
                          className="font-mono text-[11px] text-text-subtle"
                        >
                          {formatTimestamp(ver.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 truncate text-xs font-medium text-text">
                        {ver.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-text-subtle">
                        <span className="font-mono">{ver.wordCount}w</span> ·{" "}
                        {ver.savedByName}
                      </p>
                      {canEdit && idx > 0 && (
                        <button
                          type="button"
                          disabled={restoringVersionId !== null}
                          onClick={() => void handleRestoreVersion(ver.id)}
                          className="ui-transition ui-press mt-2 inline-flex h-8 items-center gap-1 rounded-md border border-border bg-surface-subtle px-2.5 text-[11px] font-medium text-text hover:border-border-strong disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {restoringVersionId === ver.id
                            ? "Restoring…"
                            : "Restore version"}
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

      <footer className="no-print border-t border-border bg-surface px-4 py-2 text-[11px] text-text-subtle sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-mono">{wordCount} words</span>
            {charCount > 0 && <span className="font-mono">{charCount} chars</span>}
            <span>Owner: {doc.ownerName}</span>
          </div>
          <span title={formatFullTimestamp(doc.updatedAt)}>
            Updated {formatRelativeTime(doc.updatedAt)} by {doc.updatedByName}
          </span>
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
          showToast({ message: "Appended imported content to draft" });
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
