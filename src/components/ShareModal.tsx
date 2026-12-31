"use client";

import { useState } from "react";
import { Shield, Trash2, UserPlus, X } from "lucide-react";
import { getInitials } from "@/lib/format";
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
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("editor");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!open) return null;

  const suggestedUsers = workspaceUsers.filter(
    (u) =>
      u.email.toLowerCase() !== ownerEmail.toLowerCase() &&
      !shares.some((s) => s.userId === u.id)
  );

  async function grantAccess(targetEmail: string, targetRole: ShareRole) {
    setError(null);
    setSuccess(null);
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
        setError(data.error || "Unable to share document.");
        return;
      }
      onSharesUpdated(data.document.shares);
      setEmail("");
      setSuccess(`Updated access for ${targetEmail} (${targetRole}).`);
    } catch {
      setError("Network error while updating sharing.");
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
    setSuccess(null);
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
        setError(data.error || "Unable to revoke access.");
        return;
      }
      onSharesUpdated(data.document.shares);
      setSuccess(`Removed access for ${targetEmail}.`);
    } catch {
      setError("Network error while revoking access.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="min-w-0 pr-4">
            <h2
              id="share-modal-title"
              className="flex items-center gap-2 text-base font-semibold text-slate-900"
            >
              <Shield className="h-4 w-4 text-blue-600" />
              Share Document
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">{documentTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <form onSubmit={handleFormSubmit} className="space-y-3">
            <label
              htmlFor="share-email-input"
              className="block text-xs font-semibold text-slate-700"
            >
              Grant access by workspace email
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="share-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@ajaia.demo"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
              <select
                aria-label="Permission role"
                value={role}
                onChange={(e) => setRole(e.target.value as ShareRole)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                Share
              </button>
            </div>

            {suggestedUsers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] font-medium text-slate-400">
                  Quick add:
                </span>
                {suggestedUsers.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => setEmail(candidate.email)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    {candidate.name} ({candidate.email})
                  </button>
                ))}
              </div>
            )}
          </form>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              {success}
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              People with access ({shares.length + 1})
            </h3>

            {/* Owner row */}
            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                  {getInitials(ownerName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {ownerName}
                  </p>
                  <p className="truncate text-xs text-slate-500">{ownerEmail}</p>
                </div>
              </div>
              <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                Owner
              </span>
            </div>

            {shares.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-4 text-center text-xs text-slate-500">
                Not shared with anyone yet. Add a teammate above to grant Editor or Viewer
                access.
              </p>
            ) : (
              shares.map((share) => (
                <div
                  key={share.userId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">
                      {getInitials(share.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {share.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">{share.email}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      aria-label={`Change role for ${share.name}`}
                      disabled={submitting}
                      value={share.role}
                      onChange={(e) =>
                        grantAccess(share.email, e.target.value as ShareRole)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                    >
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleRevoke(share.userId, share.email)}
                      title={`Remove ${share.name}`}
                      aria-label={`Remove ${share.name}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-6 py-3 rounded-b-2xl">
          <p className="text-[11px] text-slate-500">
            <strong>Editor</strong> can edit &amp; restore versions ·{" "}
            <strong>Viewer</strong> is strictly read-only
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
