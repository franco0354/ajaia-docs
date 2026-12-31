import { NextResponse } from "next/server";
import { z } from "zod";
import { handleZodError, jsonError } from "@/lib/api-helpers";
import { hashPassword, setSessionCookie, toPublicUser } from "@/lib/auth";
import { recordMetric } from "@/lib/metrics";
import { getRepository } from "@/lib/storage";

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name is too long."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(128, "Password is too long."),
});

export async function POST(request: Request) {
  const startedAt = performance.now();
  try {
    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const repo = getRepository();
    const user = await repo.createUser({
      name: parsed.name,
      email: parsed.email,
      passwordHash: hashPassword(parsed.password),
    });

    await setSessionCookie(user.id);
    recordMetric("auth.register", 1, { outcome: "success" });
    return NextResponse.json({ user: toPublicUser(user) }, { status: 201 });
  } catch (error) {
    const zodResp = handleZodError(error);
    if (zodResp) return zodResp;
    if (error instanceof Error && error.message === "EMAIL_EXISTS") {
      recordMetric("auth.register", 1, { outcome: "conflict" });
      return jsonError("An account with this email already exists.", 409);
    }
    recordMetric("auth.register", 1, { outcome: "error" });
    return jsonError("Unable to create account right now.", 500);
  } finally {
    recordMetric("auth.register.duration_ms", performance.now() - startedAt);
  }
}
