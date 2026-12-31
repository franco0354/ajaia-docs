import { NextResponse } from "next/server";
import { z } from "zod";
import { handleZodError, jsonError } from "@/lib/api-helpers";
import { setSessionCookie, toPublicUser } from "@/lib/auth";
import { recordMetric } from "@/lib/metrics";
import { getRepository } from "@/lib/storage";

const switchDemoSchema = z.object({
  email: z.string().trim().email("Valid demo account email is required."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = switchDemoSchema.parse(body);

    const repo = getRepository();
    const user = await repo.findUserByEmail(parsed.email);
    if (!user || !user.isDemo) {
      return jsonError("Only seeded demo accounts can be switched with one click.", 403);
    }

    await setSessionCookie(user.id);
    recordMetric("auth.demo_switch", 1, { outcome: "success" });
    return NextResponse.json({ user: toPublicUser(user) });
  } catch (error) {
    const zodResp = handleZodError(error);
    if (zodResp) return zodResp;
    return jsonError("Unable to switch account.", 500);
  }
}
