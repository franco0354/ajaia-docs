import { NextResponse } from "next/server";
import { jsonError, requireAuthenticatedUser } from "@/lib/api-helpers";
import { FileValidationError, validateAttachmentFile } from "@/lib/file-import";
import { recordMetric } from "@/lib/metrics";
import { canEditDocument } from "@/lib/permissions";
import { getRepository } from "@/lib/storage";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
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
    return jsonError("Only owners and editors can upload document attachments.", 403);
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError("Please choose a file to attach.", 400);
    }

    const { safeFilename } = validateAttachmentFile({
      filename: file.name,
      sizeBytes: file.size,
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await repo.addAttachment({
      docId: id,
      filename: safeFilename,
      contentType: file.type || "application/octet-stream",
      buffer,
      actor: auth.user,
    });

    if (!result) {
      return jsonError("Document not found.", 404);
    }

    recordMetric("documents.attachments.uploaded", 1, { outcome: "success" });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof FileValidationError) {
      recordMetric("documents.attachments.uploaded", 1, { outcome: "validation_error" });
      return jsonError(error.message, error.statusCode);
    }
    recordMetric("documents.attachments.uploaded", 1, { outcome: "error" });
    return jsonError("Failed to upload attachment.", 500);
  } finally {
    recordMetric("documents.attachments.duration_ms", performance.now() - startedAt);
  }
}
