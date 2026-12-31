import { NextResponse } from "next/server";
import { jsonError, requireAuthenticatedUser } from "@/lib/api-helpers";
import { canReadDocument } from "@/lib/permissions";
import { htmlToMarkdown } from "@/lib/sanitize";
import { getRepository } from "@/lib/storage";

export const dynamic = "force-dynamic";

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

  if (!canReadDocument(doc, auth.user.id)) {
    return jsonError("You do not have permission to export this document.", 403);
  }

  const markdown = `# ${doc.title}\n\n${htmlToMarkdown(doc.contentHtml)}\n`;
  const slug =
    doc.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "document";

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.md"`,
      "Cache-Control": "private, no-store",
    },
  });
}
