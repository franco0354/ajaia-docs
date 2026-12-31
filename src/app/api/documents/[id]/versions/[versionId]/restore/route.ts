import { NextResponse } from "next/server";
import { jsonError, requireAuthenticatedUser } from "@/lib/api-helpers";
import { recordMetric } from "@/lib/metrics";
import { canEditDocument, getDocumentAccessRole } from "@/lib/permissions";
import { getRepository } from "@/lib/storage";

type RouteContext = { params: Promise<{ id: string; versionId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id, versionId } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  if (!canEditDocument(doc, auth.user.id)) {
    return jsonError("Only owners and editors can restore document versions.", 403);
  }

  try {
    const updated = await repo.restoreVersion({
      docId: id,
      versionId,
      actor: auth.user,
    });
    if (!updated) {
      return jsonError("Document not found.", 404);
    }
    const accessRole = getDocumentAccessRole(updated, auth.user.id);
    recordMetric("documents.version_restored", 1, { outcome: "success" });
    return NextResponse.json({ document: updated, accessRole });
  } catch (error) {
    if (error instanceof Error && error.message === "VERSION_NOT_FOUND") {
      return jsonError("Version snapshot not found.", 404);
    }
    return jsonError("Failed to restore document version.", 500);
  }
}
