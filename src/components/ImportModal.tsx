"use client";

import { useEffect, useRef, useState } from "react";
import { FileUp, UploadCloud, X } from "lucide-react";
import { formatBytes } from "@/lib/format";
import type { DocumentRecord } from "@/types/domain";

const ALLOWED_EXT = [".txt", ".md", ".docx"];
const MAX_BYTES = 5 * 1024 * 1024;

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  targetDocumentId?: string;
  onImported: (document: DocumentRecord) => void;
}

export function ImportModal({
  open,
  onClose,
  targetDocumentId,
  onImported,
}: ImportModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isAppendMode = Boolean(targetDocumentId);

  function pickFile(file: File | null) {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_EXT.some((ext) => lower.endsWith(ext));
    if (!validExt) {
      setSelectedFile(null);
      setError(`Unsupported file "${file.name}". Use .txt, .md, or .docx.`);
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setError("Selected file is empty.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      setError("File exceeds the 5 MB limit.");
      return;
    }

    setSelectedFile(file);
    if (!isAppendMode && !customTitle) {
      const stripped = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[_-]+/g, " ")
        .trim()
        .replace(/\b[a-z]/g, (c) => c.toUpperCase());
      setCustomTitle(stripped);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedFile) {
      setError("Select a .txt, .md, or .docx file.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (targetDocumentId) {
        formData.append("documentId", targetDocumentId);
      } else if (customTitle.trim()) {
        formData.append("title", customTitle.trim());
      }

      const res = await fetch("/api/documents/import", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        document?: DocumentRecord;
        error?: string;
      };

      if (!res.ok || !data.document) {
        setError(data.error || "Unable to import file.");
        return;
      }

      setSelectedFile(null);
      setCustomTitle("");
      onImported(data.document);
      onClose();
    } catch {
      setError("Network error while importing file.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-text/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel-elevated animate-modal-enter w-full max-w-lg rounded-b-none sm:rounded-b-xl">
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <h2
              id="import-modal-title"
              className="text-sm font-semibold text-text"
            >
              {isAppendMode ? "Import into draft" : "Import document"}
            </h2>
            <p className="mt-0.5 text-xs text-text-subtle">
              Supports .txt, .md, and .docx up to 5 MB.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-surface-subtle hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickFile(e.dataTransfer.files?.[0] ?? null);
            }}
            onClick={() => inputRef.current?.click()}
            className={`ui-transition cursor-pointer rounded-lg border border-dashed p-6 text-center ${
              dragging
                ? "border-accent bg-accent-soft"
                : selectedFile
                  ? "border-success/50 bg-success-soft"
                  : "border-border-strong bg-surface-subtle/50 hover:bg-surface-subtle"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.md,.docx"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            <UploadCloud className="mx-auto h-6 w-6 text-text-muted" />
            {selectedFile ? (
              <div className="mt-2">
                <p className="text-xs font-medium text-text">{selectedFile.name}</p>
                <p className="mt-0.5 font-mono text-[11px] text-text-subtle">
                  {formatBytes(selectedFile.size)}
                </p>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-xs font-medium text-text">
                  Drop a file here, or <span className="text-accent underline">browse</span>
                </p>
                <p className="mt-0.5 text-[11px] text-text-subtle">
                  .txt, .md, or .docx · max 5 MB
                </p>
              </div>
            )}
          </div>

          {!isAppendMode && (
            <div>
              <label
                htmlFor="import-doc-title"
                className="mb-1 block text-xs font-medium text-text-muted"
              >
                Title
              </label>
              <input
                id="import-doc-title"
                type="text"
                maxLength={140}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Defaults to filename"
                className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-text placeholder:text-text-subtle"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="ui-transition ui-press h-8 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text hover:bg-surface-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="ui-transition ui-press inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-50"
            >
              <FileUp className="h-3.5 w-3.5" />
              {uploading
                ? "Importing…"
                : isAppendMode
                  ? "Append to draft"
                  : "Import"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
