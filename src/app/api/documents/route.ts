import { NextResponse } from "next/server";
import { z } from "zod";
import {
  handleZodError,
  jsonError,
  requireAuthenticatedUser,
} from "@/lib/api-helpers";
import { recordMetric } from "@/lib/metrics";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

const createDocSchema = z.object({
  title: z.string().trim().max(140, "Title must be 140 characters or fewer.").optional(),
  contentHtml: z.string().max(500_000, "Document content is too large.").optional(),
});

export async function GET() {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const repo = getRepository();
  const docs = await repo.listAccessibleDocuments(auth.user.id);
  return NextResponse.json(docs);
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const raw = await request.json().catch(() => ({}));
    const parsed = createDocSchema.parse(raw);

    const repo = getRepository();
    const doc = await repo.createDocument({
      title: parsed.title || "Untitled Document",
      contentHtml: parsed.contentHtml || "<p></p>",
      owner: auth.user,
      reason: "created",
    });

    recordMetric("documents.created", 1, { outcome: "success" });
    return NextResponse.json({ document: doc, accessRole: "owner" }, { status: 201 });
  } catch (error) {
    const zodResp = handleZodError(error);
    if (zodResp) return zodResp;
    recordMetric("documents.created", 1, { outcome: "error" });
    return jsonError("Failed to create document.", 500);
  } finally {
    recordMetric("documents.created.duration_ms", performance.now() - startedAt);
  }
}
