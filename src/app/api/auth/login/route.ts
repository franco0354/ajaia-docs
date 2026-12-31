import { NextResponse } from "next/server";
import { z } from "zod";
import { handleZodError, jsonError } from "@/lib/api-helpers";
import { setSessionCookie, toPublicUser, verifyPassword } from "@/lib/auth";
import { recordMetric } from "@/lib/metrics";
import { getRepository } from "@/lib/storage";

const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(request: Request) {
  const startedAt = performance.now();
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const repo = getRepository();
    const user = await repo.findUserByEmail(parsed.email);
    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      recordMetric("auth.login", 1, { outcome: "invalid_credentials" });
      return jsonError("Invalid email or password.", 401);
    }

    await setSessionCookie(user.id);
    recordMetric("auth.login", 1, { outcome: "success" });
    return NextResponse.json({ user: toPublicUser(user) });
  } catch (error) {
    const zodResp = handleZodError(error);
    if (zodResp) return zodResp;
    recordMetric("auth.login", 1, { outcome: "error" });
    return jsonError("Unable to sign in right now.", 500);
  } finally {
    recordMetric("auth.login.duration_ms", performance.now() - startedAt);
  }
}
