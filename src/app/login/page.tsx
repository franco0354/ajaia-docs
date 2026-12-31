import { redirect } from "next/navigation";
import { LoginView } from "@/components/LoginView";
import { getSessionUserId, toPublicUser } from "@/lib/auth";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const repo = getRepository();
  const users = await repo.listUsers();
  const sessionUserId = await getSessionUserId();

  if (sessionUserId && users.some((u) => u.id === sessionUserId)) {
    redirect("/");
  }

  const demoUsers = users.map(toPublicUser).filter((u) => u.isDemo);
  return <LoginView demoUsers={demoUsers} />;
}
