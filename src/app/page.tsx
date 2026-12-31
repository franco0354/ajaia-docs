import { DashboardClient } from "@/components/DashboardClient";
import { LoginView } from "@/components/LoginView";
import { getSessionUserId, toPublicUser } from "@/lib/auth";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const repo = getRepository();
  const users = await repo.listUsers();
  const publicUsers = users.map(toPublicUser);
  const demoUsers = publicUsers.filter((u) => u.isDemo);

  const sessionUserId = await getSessionUserId();
  const currentUser = sessionUserId
    ? users.find((u) => u.id === sessionUserId) ?? null
    : null;

  if (!currentUser) {
    return <LoginView demoUsers={demoUsers} />;
  }

  const docs = await repo.listAccessibleDocuments(currentUser.id);

  return (
    <DashboardClient
      currentUser={toPublicUser(currentUser)}
      demoUsers={demoUsers}
      workspaceUsers={publicUsers}
      storageMode={repo.adapter.mode}
      initialDocuments={docs.all}
    />
  );
}
