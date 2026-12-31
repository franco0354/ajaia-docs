"use client";

import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";

interface DeleteConfirmModalProps {
  open: boolean;
  documentTitle: string;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  open,
  documentTitle,
  deleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !deleting) {
        onCancel();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, deleting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-text/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      aria-describedby="delete-modal-description"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="panel-elevated animate-modal-enter w-full max-w-md rounded-b-none sm:rounded-b-xl">
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-danger">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2
              id="delete-modal-title"
              className="text-sm font-semibold text-text"
            >
              Delete document
            </h2>
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            aria-label="Close delete dialog"
            className="btn-icon"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4">
          <p
            id="delete-modal-description"
            className="text-xs leading-relaxed text-text-muted"
          >
            Are you sure you want to permanently delete{" "}
            <span className="font-semibold text-text">
              &ldquo;{documentTitle}&rdquo;
            </span>
            ? Its content, sharing permissions, version history, and attachments
            will be removed and cannot be undone.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="btn-secondary btn-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="ui-transition ui-press inline-flex h-8 items-center justify-center rounded-lg bg-danger px-3 text-xs font-medium text-accent-fg shadow-2xs hover:opacity-90 disabled:opacity-55"
          >
            {deleting ? "Deleting…" : "Delete document"}
          </button>
        </div>
      </div>
    </div>
  );
}
