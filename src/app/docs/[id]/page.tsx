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
      <div className="min-h-screen bg-slate-50">
        <AppHeader
          currentUser={toPublicUser(currentUser)}
          demoUsers={demoUsers}
          storageMode={repo.adapter.mode}
        />
        <main className="mx-auto max-w-lg px-4 py-20 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-200/80 text-slate-600">
            <FileWarning className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Document not found
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            This document may have been deleted or the link may be incorrect.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </main>
      </div>
    );
  }

  const accessRole = getDocumentAccessRole(doc, currentUser.id);
  if (!accessRole) {
    return (
      <div className="min-h-screen bg-slate-50">
        <AppHeader
          currentUser={toPublicUser(currentUser)}
          demoUsers={demoUsers}
          storageMode={repo.adapter.mode}
        />
        <main className="mx-auto max-w-lg px-4 py-20 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            You don&apos;t have access to this document
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Signed in as <strong>{currentUser.email}</strong>. Ask the document owner (
            {doc.ownerName}) to share it with you, or switch to another demo account in
            the top-right menu.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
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
