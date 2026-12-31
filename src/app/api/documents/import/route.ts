import { NextResponse } from "next/server";
import { jsonError, requireAuthenticatedUser } from "@/lib/api-helpers";
import { FileValidationError, parseImportedFile } from "@/lib/file-import";
import { recordMetric } from "@/lib/metrics";
import { canEditDocument } from "@/lib/permissions";
import { getRepository } from "@/lib/storage";

export async function POST(request: Request) {
  const startedAt = performance.now();
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const targetDocumentId = formData.get("documentId");
    const customTitle = formData.get("title");

    if (!(file instanceof File)) {
      return jsonError("Please select a .txt, .md, or .docx file to import.", 400);
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const parsed = await parseImportedFile({
      filename: file.name,
      buffer,
    });

    const repo = getRepository();

    // Optional mode: append imported file into an existing document draft
    if (typeof targetDocumentId === "string" && targetDocumentId.trim().length > 0) {
      const existing = await repo.getDocument(targetDocumentId.trim());
      if (!existing) {
        return jsonError("Target document not found.", 404);
      }
      if (!canEditDocument(existing, auth.user.id)) {
        return jsonError("You do not have edit permission on this document.", 403);
      }

      const combinedHtml = `${existing.contentHtml}<hr />${parsed.contentHtml}`;
      const updated = await repo.updateDocument({
        docId: existing.id,
        contentHtml: combinedHtml,
        actor: auth.user,
        createSnapshot: true,
        snapshotReason: "imported",
      });

      recordMetric("documents.imported", 1, {
        outcome: "success",
        format: parsed.sourceFormat,
        mode: "append",
      });
      return NextResponse.json({
        document: updated,
        sourceFormat: parsed.sourceFormat,
        mode: "append",
      });
    }

    const finalTitle =
      typeof customTitle === "string" && customTitle.trim().length > 0
        ? customTitle.trim()
        : parsed.title;

    const created = await repo.createDocument({
      title: finalTitle,
      contentHtml: parsed.contentHtml,
      owner: auth.user,
      reason: "imported",
    });

    recordMetric("documents.imported", 1, {
      outcome: "success",
      format: parsed.sourceFormat,
      mode: "new",
    });
    return NextResponse.json(
      {
        document: created,
        accessRole: "owner",
        sourceFormat: parsed.sourceFormat,
        mode: "new",
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof FileValidationError) {
      recordMetric("documents.imported", 1, { outcome: "validation_error" });
      return jsonError(error.message, error.statusCode);
    }
    recordMetric("documents.imported", 1, { outcome: "error" });
    return jsonError("Failed to import file.", 500);
  } finally {
    recordMetric("documents.imported.duration_ms", performance.now() - startedAt);
  }
}
