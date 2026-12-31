"use client";

import { useRef, useState } from "react";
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
      setError(
        `Unsupported file "${file.name}". Please upload a .txt, .md, or .docx file.`
      );
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setError("The selected file is empty.");
      return;
    }

    if (file.size > MAX_BYTES) {
      setSelectedFile(null);
      setError("File exceeds the 5 MB size limit.");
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
      setError("Please select a .txt, .md, or .docx file first.");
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2
              id="import-modal-title"
              className="flex items-center gap-2 text-base font-semibold text-slate-900"
            >
              <FileUp className="h-4 w-4 text-blue-600" />
              {isAppendMode
                ? "Import File into Current Draft"
                : "Import File as Editable Document"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Supported formats: <strong>.txt</strong>, <strong>.md</strong>,{" "}
              <strong>.docx</strong> (max 5 MB). Formatting is parsed and sanitized on
              the server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import dialog"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0] ?? null;
              pickFile(file);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${
              dragging
                ? "border-blue-500 bg-blue-50/70"
                : selectedFile
                  ? "border-emerald-300 bg-emerald-50/40"
                  : "border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.md,.docx"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            <UploadCloud className="mx-auto h-8 w-8 text-blue-600" />
            {selectedFile ? (
              <div className="mt-2">
                <p className="text-sm font-semibold text-slate-900">
                  {selectedFile.name}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatBytes(selectedFile.size)} · Click to choose a different file
                </p>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-sm font-medium text-slate-800">
                  Drop a file here, or{" "}
                  <span className="text-blue-600 underline">browse</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Accepts .txt, .md, or .docx up to 5 MB
                </p>
              </div>
            )}
          </div>

          {!isAppendMode && (
            <div>
              <label
                htmlFor="import-doc-title"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Document Title (optional)
              </label>
              <input
                id="import-doc-title"
                type="text"
                maxLength={140}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Defaults to the uploaded filename"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              <FileUp className="h-3.5 w-3.5" />
              {uploading
                ? "Importing..."
                : isAppendMode
                  ? "Append to Document"
                  : "Import & Open Editor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
