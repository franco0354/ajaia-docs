import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSessionUserId } from "@/lib/auth";
import { getRepository } from "@/lib/storage";
import type { UserRecord } from "@/types/domain";

export async function requireAuthenticatedUser(): Promise<
  { user: UserRecord; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const userId = await getSessionUserId();
  if (!userId) {
    return {
      errorResponse: NextResponse.json(
        { error: "Authentication required. Please sign in to continue." },
        { status: 401 }
      ),
    };
  }

  const repo = getRepository();
  const user = await repo.findUserById(userId);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Your session has expired. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  return { user };
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function handleZodError(error: unknown): NextResponse | null {
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return jsonError(first?.message || "Invalid request payload.", 400);
  }
  return null;
}
