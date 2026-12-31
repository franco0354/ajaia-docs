import { NextResponse } from "next/server";
import { z } from "zod";
import {
  handleZodError,
  jsonError,
  requireAuthenticatedUser,
} from "@/lib/api-helpers";
import { recordMetric } from "@/lib/metrics";
import { canManageShares } from "@/lib/permissions";
import { getRepository } from "@/lib/storage";

const grantShareSchema = z.object({
  email: z.string().trim().email("Please enter a valid collaborator email."),
  role: z.enum(["editor", "viewer"]),
});

const removeShareSchema = z.object({
  userId: z.string().trim().min(1, "Collaborator userId is required."),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  if (!canManageShares(doc, auth.user.id)) {
    return jsonError("Only the document owner can manage sharing settings.", 403);
  }

  try {
    const body = await request.json();
    const parsed = grantShareSchema.parse(body);

    const targetUser = await repo.findUserByEmail(parsed.email);
    if (!targetUser) {
      return jsonError(
        `No workspace account found for "${parsed.email}". Try bob@ajaia.demo, carol@ajaia.demo, or register a new user first.`,
        404
      );
    }

    if (targetUser.id === doc.ownerId) {
      return jsonError("You already own this document.", 400);
    }

    const updated = await repo.upsertShare({
      docId: id,
      targetUser,
      role: parsed.role,
      actorId: auth.user.id,
    });

    recordMetric("documents.shared", 1, { outcome: "granted", role: parsed.role });
    return NextResponse.json({ document: updated });
  } catch (error) {
    const zodResp = handleZodError(error);
    if (zodResp) return zodResp;
    return jsonError("Failed to update sharing settings.", 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await requireAuthenticatedUser();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const repo = getRepository();
  const doc = await repo.getDocument(id);
  if (!doc) {
    return jsonError("Document not found.", 404);
  }

  if (!canManageShares(doc, auth.user.id)) {
    return jsonError("Only the document owner can revoke access.", 403);
  }

  try {
    const body = await request.json();
    const parsed = removeShareSchema.parse(body);

    const updated = await repo.removeShare(id, parsed.userId);
    recordMetric("documents.shared", 1, { outcome: "revoked" });
    return NextResponse.json({ document: updated });
  } catch (error) {
    const zodResp = handleZodError(error);
    if (zodResp) return zodResp;
    return jsonError("Failed to revoke access.", 500);
  }
}
