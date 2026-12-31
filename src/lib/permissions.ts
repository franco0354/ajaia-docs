import type { AccessRole, DocumentIndexEntry, DocumentRecord } from "@/types/domain";

type AccessCheckTarget = Pick<DocumentRecord | DocumentIndexEntry, "ownerId" | "shares">;

export function getDocumentAccessRole(
  doc: AccessCheckTarget,
  userId: string
): AccessRole | null {
  if (doc.ownerId === userId) {
    return "owner";
  }
  const share = doc.shares.find((entry) => entry.userId === userId);
  return share ? share.role : null;
}

export function canReadDocument(doc: AccessCheckTarget, userId: string): boolean {
  return getDocumentAccessRole(doc, userId) !== null;
}

export function canEditDocument(doc: AccessCheckTarget, userId: string): boolean {
  const role = getDocumentAccessRole(doc, userId);
  return role === "owner" || role === "editor";
}

export function canManageShares(doc: AccessCheckTarget, userId: string): boolean {
  return getDocumentAccessRole(doc, userId) === "owner";
}

export function canDeleteDocument(doc: AccessCheckTarget, userId: string): boolean {
  return getDocumentAccessRole(doc, userId) === "owner";
}
