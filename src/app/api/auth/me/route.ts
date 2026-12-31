import { NextResponse } from "next/server";
import { getSessionUserId, toPublicUser } from "@/lib/auth";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const repo = getRepository();
  const users = await repo.listUsers();
  const sessionUserId = await getSessionUserId();
  const currentUser = sessionUserId
    ? users.find((u) => u.id === sessionUserId) ?? null
    : null;

  const publicUsers = users.map(toPublicUser);
  return NextResponse.json({
    user: currentUser ? toPublicUser(currentUser) : null,
    demoUsers: publicUsers.filter((u) => u.isDemo),
    workspaceUsers: publicUsers,
    storageMode: repo.adapter.mode,
  });
}
