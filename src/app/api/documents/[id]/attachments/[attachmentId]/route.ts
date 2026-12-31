import { NextResponse } from "next/server";
import { jsonError, requireAuthenticatedUser } from "@/lib/api-helpers";
import { canEditDocument, canReadDocument } from "@/lib/permissions";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; attachmentId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id, attachmentId } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  if (!canReadDocument(doc, auth.user.id)) {
    return jsonError("You do not have permission to access this attachment.", 403);
  }

  const attachment = doc.attachments.find((item) => item.id === attachmentId);
  if (!attachment) {
    return jsonError("Attachment not found.", 404);
  }

  const binary = await repo.getAttachmentBinary(attachment.storageKey);
  if (!binary) {
    return jsonError("Attachment file is missing from storage.", 404);
  }

  const encodedFilename = encodeURIComponent(attachment.filename);
  return new NextResponse(new Uint8Array(binary.buffer), {
    status: 200,
    headers: {
      "Content-Type": attachment.contentType || binary.contentType,
      "Content-Disposition": `attachment; filename="${attachment.filename.replace(/"/g, "")}"; filename*=UTF-8''${encodedFilename}`,
      "Content-Length": String(binary.buffer.length),
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id, attachmentId } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  if (!canEditDocument(doc, auth.user.id)) {
    return jsonError("Only owners and editors can remove attachments.", 403);
  }

  const updated = await repo.removeAttachment({
    docId: id,
    attachmentId,
    actor: auth.user,
  });

  if (!updated) {
    return jsonError("Attachment not found.", 404);
  }

  return NextResponse.json({ document: updated });
}
