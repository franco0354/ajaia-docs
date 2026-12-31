"use client";

import { useEffect, useState } from "react";
import { Trash2, UserPlus, X } from "lucide-react";
import { useToast } from "@/components/Toast";
import { getAvatarToneClass, getInitials } from "@/lib/format";
import type { DocumentShare, PublicUser, ShareRole } from "@/types/domain";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  documentId: string;
  documentTitle: string;
  ownerName: string;
  ownerEmail: string;
  shares: DocumentShare[];
  workspaceUsers: PublicUser[];
  onSharesUpdated: (nextShares: DocumentShare[]) => void;
}

export function ShareModal({
  open,
  onClose,
  documentId,
  documentTitle,
  ownerName,
  ownerEmail,
  shares,
  workspaceUsers,
  onSharesUpdated,
}: ShareModalProps) {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [submitting, setSubmitting] = useState(false);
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

  const suggestedUsers = workspaceUsers.filter(
    (u) =>
      u.email.toLowerCase() !== ownerEmail.toLowerCase() &&
      !shares.some((s) => s.userId === u.id)
  );

  async function grantAccess(targetEmail: string, targetRole: ShareRole) {
    setError(null);
    const previousShares = shares;
    const matchedUser = workspaceUsers.find(
      (u) => u.email.toLowerCase() === targetEmail.toLowerCase()
    );

    // Optimistic update when target user is already known in workspace
    if (matchedUser) {
      const optimistic: DocumentShare[] = [
        ...shares.filter((s) => s.userId !== matchedUser.id),
        {
          userId: matchedUser.id,
          email: matchedUser.email,
          name: matchedUser.name,
          role: targetRole,
          grantedBy: ownerEmail,
          grantedAt: new Date().toISOString(),
        },
      ];
      onSharesUpdated(optimistic);
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, role: targetRole }),
      });
      const data = (await res.json()) as {
        document?: { shares: DocumentShare[] };
        error?: string;
      };
      if (!res.ok || !data.document) {
        onSharesUpdated(previousShares);
        setError(data.error || "Unable to update sharing");
        return;
      }
      onSharesUpdated(data.document.shares);
      setEmail("");
      showToast({ message: `Shared with ${targetEmail} as ${targetRole}` });
    } catch {
      onSharesUpdated(previousShares);
      setError("Network error while updating sharing");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    await grantAccess(email.trim(), role);
  }

  async function handleRevoke(userId: string, targetEmail: string) {
    setError(null);
    const previousShares = shares;
    onSharesUpdated(shares.filter((s) => s.userId !== userId));

    setSubmitting(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId }),
      });
      const data = (await res.json()) as {
        document?: { shares: DocumentShare[] };
        error?: string;
      };
      if (!res.ok || !data.document) {
        onSharesUpdated(previousShares);
        setError(data.error || "Unable to remove collaborator");
        return;
      }
      onSharesUpdated(data.document.shares);
      showToast({ message: `Removed access for ${targetEmail}` });
    } catch {
      onSharesUpdated(previousShares);
      setError("Network error while removing access");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-text/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel-elevated animate-modal-enter w-full max-w-lg rounded-b-none sm:rounded-b-xl">
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div className="min-w-0 pr-4">
            <h2
              id="share-modal-title"
              className="text-sm font-semibold text-text"
            >
              Share
            </h2>
            <p className="mt-0.5 truncate text-xs text-text-subtle">
              {documentTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-surface-subtle hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-5 py-4">
          <form onSubmit={handleFormSubmit} className="space-y-2.5">
            <label
              htmlFor="share-email-input"
              className="block text-xs font-medium text-text-muted"
            >
              Add people by email
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="share-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@ajaia.demo"
                className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-xs text-text placeholder:text-text-subtle"
              />
              <div className="flex gap-2">
                <select
                  aria-label="Permission role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as ShareRole)}
                  className="h-9 rounded-lg border border-border bg-surface px-2.5 py-0 text-xs font-medium leading-9 text-text"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button
                  type="submit"
                  disabled={submitting}
                  className="ui-transition ui-press inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-accent-fg hover:bg-accent-hover disabled:opacity-60"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Share
                </button>
              </div>
            </div>

            {suggestedUsers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {suggestedUsers.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setEmail(candidate.email)}
                    className="ui-transition ui-press inline-flex h-8 items-center rounded-md border border-border bg-surface-subtle px-2 text-[11px] font-medium text-text-muted hover:border-border-strong hover:text-text"
                  >
                    {candidate.name}
                  </button>
                ))}
              </div>
            )}
          </form>

          {error && (
            <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-[11px] font-medium text-text-subtle">
              People with access ({shares.length + 1})
            </h3>

            <div className="flex items-center justify-between rounded-lg border border-border bg-surface-subtle/50 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-accent-fg ${getAvatarToneClass(ownerEmail)}`}
                >
                  {getInitials(ownerName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-text">{ownerName}</p>
                  <p className="truncate font-mono text-[11px] text-text-subtle">
                    {ownerEmail}
                  </p>
                </div>
              </div>
              <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-text-muted">
                Owner
              </span>
            </div>

            {shares.length === 0 ? (
              <p className="py-3 text-center text-xs text-text-subtle">
                Only visible to you.
              </p>
            ) : (
              <ul role="list" className="space-y-1.5">
                {shares.map((share) => (
                  <li
                    key={share.userId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-accent-fg ${getAvatarToneClass(share.userId)}`}
                      >
                        {getInitials(share.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-text">
                          {share.name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-text-subtle">
                          {share.email}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <select
                        aria-label={`Role for ${share.name}`}
                        disabled={submitting}
                        value={share.role}
                        onChange={(e) =>
                          void grantAccess(share.email, e.target.value as ShareRole)
                        }
                        className="h-8 rounded-md border border-border bg-surface px-2 text-xs text-text"
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleRevoke(share.userId, share.email)}
                        title={`Remove ${share.name}`}
                        aria-label={`Remove ${share.name}`}
                        className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border px-5 py-3">
          <p className="text-[11px] text-text-subtle">
            Editors can edit and restore versions. Viewers are read-only.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="ui-transition ui-press h-8 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-text hover:bg-surface-subtle"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
