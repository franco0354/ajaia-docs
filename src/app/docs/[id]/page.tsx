import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FileWarning, ShieldAlert } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { DocumentEditorClient } from "@/components/DocumentEditorClient";
import { getSessionUserId, toPublicUser } from "@/lib/auth";
import { getDocumentAccessRole } from "@/lib/permissions";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function DocumentPage({ params }: PageProps) {
  const { id } = await params;
  const repo = getRepository();
  const users = await repo.listUsers();
  const publicUsers = users.map(toPublicUser);
  const demoUsers = publicUsers.filter((u) => u.isDemo);

  const sessionUserId = await getSessionUserId();
  const currentUser = sessionUserId
    ? users.find((u) => u.id === sessionUserId) ?? null
    : null;

  if (!currentUser) {
    redirect("/login");
  }

  const doc = await repo.getDocument(id);

  if (!doc) {
    return (
      <div className="min-h-screen bg-bg">
        <AppHeader
          currentUser={toPublicUser(currentUser)}
          demoUsers={demoUsers}
          storageMode={repo.adapter.mode}
        />
        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-text-muted">
            <FileWarning className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-serif text-xl font-semibold text-text">
            Document not found
          </h1>
          <p className="mt-1.5 text-xs text-text-muted">
            This document may have been deleted or the URL is incorrect.
          </p>
          <Link
            href="/"
            className="ui-transition ui-press mt-6 inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to documents
          </Link>
        </main>
      </div>
    );
  }

  const accessRole = getDocumentAccessRole(doc, currentUser.id);
  if (!accessRole) {
    return (
      <div className="min-h-screen bg-bg">
        <AppHeader
          currentUser={toPublicUser(currentUser)}
          demoUsers={demoUsers}
          storageMode={repo.adapter.mode}
        />
        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-danger/30 bg-danger-soft text-danger">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="mt-4 font-serif text-xl font-semibold text-text">
            Access restricted
          </h1>
          <p className="mt-1.5 text-xs text-text-muted">
            Signed in as <span className="font-mono">{currentUser.email}</span>. Ask{" "}
            {doc.ownerName} for access, or switch demo accounts in the header.
          </p>
          <Link
            href="/"
            className="ui-transition ui-press mt-6 inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-accent-fg hover:bg-accent-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to documents
          </Link>
        </main>
      </div>
    );
  }

  return (
    <DocumentEditorClient
      currentUser={toPublicUser(currentUser)}
      demoUsers={demoUsers}
      workspaceUsers={publicUsers}
      storageMode={repo.adapter.mode}
      initialDocument={doc}
      accessRole={accessRole}
    />
  );
}
