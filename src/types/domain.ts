export type ShareRole = "editor" | "viewer";
export type AccessRole = "owner" | ShareRole;

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  title: string;
  avatarColor: string;
  isDemo: boolean;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  title: string;
  avatarColor: string;
  isDemo: boolean;
}

export interface DocumentShare {
  userId: string;
  email: string;
  name: string;
  role: ShareRole;
  grantedBy: string;
  grantedAt: string;
}

export type VersionReason =
  | "created"
  | "imported"
  | "saved"
  | "pre-restore"
  | "restored";

export interface DocumentVersion {
  id: string;
  title: string;
  contentHtml: string;
  wordCount: number;
  savedById: string;
  savedByName: string;
  reason: VersionReason;
  createdAt: string;
}

export interface DocumentAttachment {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  storageKey: string;
  uploadedById: string;
  uploadedByName: string;
  uploadedAt: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  contentHtml: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  shares: DocumentShare[];
  attachments: DocumentAttachment[];
  versions: DocumentVersion[];
  wordCount: number;
  excerpt: string;
  createdAt: string;
  updatedAt: string;
  updatedById: string;
  updatedByName: string;
}

export interface DocumentIndexEntry {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  shares: DocumentShare[];
  attachmentCount: number;
  wordCount: number;
  excerpt: string;
  createdAt: string;
  updatedAt: string;
  updatedByName: string;
}

export interface DocumentSummary extends DocumentIndexEntry {
  accessRole: AccessRole;
  shareCount: number;
}
