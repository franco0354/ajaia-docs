import { NextResponse } from "next/server";
import { z } from "zod";
import {
  handleZodError,
  jsonError,
  requireAuthenticatedUser,
} from "@/lib/api-helpers";
import { recordMetric } from "@/lib/metrics";
import {
  canDeleteDocument,
  canEditDocument,
  getDocumentAccessRole,
} from "@/lib/permissions";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

const updateDocSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Document title cannot be empty.")
      .max(140, "Title must be 140 characters or fewer.")
      .optional(),
    contentHtml: z.string().max(500_000, "Document content is too large.").optional(),
    createSnapshot: z.boolean().optional(),
  })
  .refine(
    (data) => data.title !== undefined || data.contentHtml !== undefined,
    { message: "Provide at least title or contentHtml to update." }
  );

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  const accessRole = getDocumentAccessRole(doc, auth.user.id);
  if (!accessRole) {
    return jsonError("You do not have permission to view this document.", 403);
  }

  return NextResponse.json({ document: doc, accessRole });
}

export async function PATCH(request: Request, context: RouteContext) {
  const startedAt = performance.now();
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  if (!canEditDocument(doc, auth.user.id)) {
    recordMetric("documents.saved", 1, { outcome: "forbidden" });
    return jsonError(
      "You have view-only access to this document and cannot make edits.",
      403
    );
  }

  try {
    const body = await request.json();
    const parsed = updateDocSchema.parse(body);

    const updated = await repo.updateDocument({
      docId: id,
      title: parsed.title,
      contentHtml: parsed.contentHtml,
      actor: auth.user,
      createSnapshot: parsed.createSnapshot ?? false,
      snapshotReason: "saved",
    });

    if (!updated) {
      return jsonError("Document not found.", 404);
    }

    const accessRole = getDocumentAccessRole(updated, auth.user.id);
    recordMetric("documents.saved", 1, { outcome: "success" });
    return NextResponse.json({ document: updated, accessRole });
  } catch (error) {
    const zodResp = handleZodError(error);
    if (zodResp) return zodResp;
    recordMetric("documents.saved", 1, { outcome: "error" });
    return jsonError("Failed to save document.", 500);
  } finally {
    recordMetric("documents.saved.duration_ms", performance.now() - startedAt);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  if (!canDeleteDocument(doc, auth.user.id)) {
    return jsonError("Only the document owner can delete this document.", 403);
  }

  await repo.deleteDocument(id);
  recordMetric("documents.deleted", 1, { outcome: "success" });
  return NextResponse.json({ ok: true });
}
