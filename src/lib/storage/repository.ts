import crypto from "node:crypto";
import { getDocumentAccessRole } from "@/lib/permissions";
import { countWords, createExcerpt, sanitizeDocumentHtml } from "@/lib/sanitize";
import { buildSeedDocuments, buildSeedUsers } from "@/lib/storage/seed";
import type { BinaryObject, StorageAdapter } from "@/lib/storage/types";
import type {
  DocumentAttachment,
  DocumentIndexEntry,
  DocumentRecord,
  DocumentSummary,
  DocumentVersion,
  ShareRole,
  UserRecord,
  VersionReason,
} from "@/types/domain";

const USERS_KEY = "meta/users.json";
const DOC_INDEX_KEY = "meta/doc-index.json";
const MAX_VERSIONS_PER_DOC = 25;

function docKey(id: string): string {
  return `docs/${id}.json`;
}

function toIndexEntry(doc: DocumentRecord): DocumentIndexEntry {
  return {
    id: doc.id,
    title: doc.title,
    ownerId: doc.ownerId,
    ownerName: doc.ownerName,
    ownerEmail: doc.ownerEmail,
    shares: doc.shares,
    attachmentCount: doc.attachments.length,
    wordCount: doc.wordCount,
    excerpt: doc.excerpt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    updatedByName: doc.updatedByName,
  };
}

export class DocumentRepository {
  readonly adapter: StorageAdapter;
  private seeded = false;
  private seedPromise: Promise<void> | null = null;
  private indexMutationChain: Promise<unknown> = Promise.resolve();

  constructor(adapter: StorageAdapter) {
    this.adapter = adapter;
  }

  private withIndexLock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.indexMutationChain.then(fn, fn);
    this.indexMutationChain = next.catch(() => undefined);
    return next;
  }

  async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    if (!this.seedPromise) {
      this.seedPromise = this.performSeed().finally(() => {
        this.seedPromise = null;
      });
    }
    await this.seedPromise;
  }

  private async performSeed(): Promise<void> {
    const existingUsers = await this.adapter.getJson<UserRecord[]>(USERS_KEY);
    if (existingUsers && existingUsers.length > 0) {
      this.seeded = true;
      return;
    }

    const nowIso = new Date().toISOString();
    const users = buildSeedUsers(nowIso);
    const docs = buildSeedDocuments(nowIso);

    await this.adapter.putJson(USERS_KEY, users);
    await Promise.all(docs.map((doc) => this.adapter.putJson(docKey(doc.id), doc)));
    await this.adapter.putJson(
      DOC_INDEX_KEY,
      docs.map((doc) => toIndexEntry(doc))
    );
    this.seeded = true;
  }

  async listUsers(): Promise<UserRecord[]> {
    await this.ensureSeeded();
    return (await this.adapter.getJson<UserRecord[]>(USERS_KEY)) ?? [];
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const users = await this.listUsers();
    return users.find((u) => u.id === userId) ?? null;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const users = await this.listUsers();
    return users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async createUser(input: {
    email: string;
    name: string;
    passwordHash: string;
    title?: string;
  }): Promise<UserRecord> {
    await this.ensureSeeded();
    return this.withIndexLock(async () => {
      const users = (await this.adapter.getJson<UserRecord[]>(USERS_KEY)) ?? [];
      const normalizedEmail = input.email.trim().toLowerCase();
      if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        throw new Error("EMAIL_EXISTS");
      }

      const palette = ["#2563EB", "#059669", "#7C3AED", "#D97706", "#DC2626", "#0891B2"];
      const color = palette[users.length % palette.length];
      const user: UserRecord = {
        id: `usr_${crypto.randomBytes(8).toString("hex")}`,
        email: normalizedEmail,
        name: input.name.trim(),
        title: input.title?.trim() || "Team Member",
        avatarColor: color,
        isDemo: false,
        passwordHash: input.passwordHash,
        createdAt: new Date().toISOString(),
      };

      await this.adapter.putJson(USERS_KEY, [...users, user]);
      return user;
    });
  }

  private async upsertIndexEntry(doc: DocumentRecord): Promise<void> {
    await this.withIndexLock(async () => {
      const index = (await this.adapter.getJson<DocumentIndexEntry[]>(DOC_INDEX_KEY)) ?? [];
      const entry = toIndexEntry(doc);
      const filtered = index.filter((item) => item.id !== doc.id);
      filtered.unshift(entry);
      filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      await this.adapter.putJson(DOC_INDEX_KEY, filtered);
    });
  }

  private async removeIndexEntry(docId: string): Promise<void> {
    await this.withIndexLock(async () => {
      const index = (await this.adapter.getJson<DocumentIndexEntry[]>(DOC_INDEX_KEY)) ?? [];
      const filtered = index.filter((item) => item.id !== docId);
      await this.adapter.putJson(DOC_INDEX_KEY, filtered);
    });
  }

  async listAccessibleDocuments(userId: string): Promise<{
    owned: DocumentSummary[];
    shared: DocumentSummary[];
    all: DocumentSummary[];
  }> {
    await this.ensureSeeded();
    const index = (await this.adapter.getJson<DocumentIndexEntry[]>(DOC_INDEX_KEY)) ?? [];

    const accessible: DocumentSummary[] = [];
    for (const entry of index) {
      const role = getDocumentAccessRole(entry, userId);
      if (!role) continue;
      accessible.push({
        ...entry,
        accessRole: role,
        shareCount: entry.shares.length,
      });
    }

    accessible.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return {
      owned: accessible.filter((d) => d.accessRole === "owner"),
      shared: accessible.filter((d) => d.accessRole !== "owner"),
      all: accessible,
    };
  }

  async getDocument(docId: string): Promise<DocumentRecord | null> {
    await this.ensureSeeded();
    return this.adapter.getJson<DocumentRecord>(docKey(docId));
  }

  async createDocument(input: {
    title: string;
    contentHtml?: string;
    owner: UserRecord;
    reason?: VersionReason;
  }): Promise<DocumentRecord> {
    await this.ensureSeeded();
    const nowIso = new Date().toISOString();
    const id = `doc_${crypto.randomBytes(8).toString("hex")}`;
    const safeTitle = input.title.trim().slice(0, 140) || "Untitled Document";
    const safeHtml = sanitizeDocumentHtml(input.contentHtml || "<p></p>");
    const wc = countWords(safeHtml);

    const initialVersion: DocumentVersion = {
      id: `ver_${crypto.randomBytes(6).toString("hex")}`,
      title: safeTitle,
      contentHtml: safeHtml,
      wordCount: wc,
      savedById: input.owner.id,
      savedByName: input.owner.name,
      reason: input.reason ?? "created",
      createdAt: nowIso,
    };

    const doc: DocumentRecord = {
      id,
      title: safeTitle,
      contentHtml: safeHtml,
      ownerId: input.owner.id,
      ownerName: input.owner.name,
      ownerEmail: input.owner.email,
      shares: [],
      attachments: [],
      versions: [initialVersion],
      wordCount: wc,
      excerpt: createExcerpt(safeHtml, safeTitle),
      createdAt: nowIso,
      updatedAt: nowIso,
      updatedById: input.owner.id,
      updatedByName: input.owner.name,
    };

    await this.adapter.putJson(docKey(id), doc);
    await this.upsertIndexEntry(doc);
    return doc;
  }

  async updateDocument(input: {
    docId: string;
    title?: string;
    contentHtml?: string;
    actor: UserRecord;
    createSnapshot?: boolean;
    snapshotReason?: VersionReason;
  }): Promise<DocumentRecord | null> {
    await this.ensureSeeded();
    const existing = await this.getDocument(input.docId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const nextTitle =
      input.title !== undefined
        ? input.title.trim().slice(0, 140) || "Untitled Document"
        : existing.title;
    const nextHtml =
      input.contentHtml !== undefined
        ? sanitizeDocumentHtml(input.contentHtml)
        : existing.contentHtml;
    const wc = countWords(nextHtml);

    const changed = nextTitle !== existing.title || nextHtml !== existing.contentHtml;
    const latestVersion = existing.versions[0];
    const shouldSnapshot =
      Boolean(input.createSnapshot) &&
      (changed ||
        !latestVersion ||
        latestVersion.contentHtml !== nextHtml ||
        latestVersion.title !== nextTitle);

    const nextVersions = [...existing.versions];
    if (shouldSnapshot) {
      nextVersions.unshift({
        id: `ver_${crypto.randomBytes(6).toString("hex")}`,
        title: nextTitle,
        contentHtml: nextHtml,
        wordCount: wc,
        savedById: input.actor.id,
        savedByName: input.actor.name,
        reason: input.snapshotReason ?? "saved",
        createdAt: nowIso,
      });
    }

    const updated: DocumentRecord = {
      ...existing,
      title: nextTitle,
      contentHtml: nextHtml,
      wordCount: wc,
      excerpt: createExcerpt(nextHtml, nextTitle),
      versions: nextVersions.slice(0, MAX_VERSIONS_PER_DOC),
      updatedAt: nowIso,
      updatedById: input.actor.id,
      updatedByName: input.actor.name,
    };

    await this.adapter.putJson(docKey(updated.id), updated);
    await this.upsertIndexEntry(updated);
    return updated;
  }

  async restoreVersion(input: {
    docId: string;
    versionId: string;
    actor: UserRecord;
  }): Promise<DocumentRecord | null> {
    await this.ensureSeeded();
    const existing = await this.getDocument(input.docId);
    if (!existing) return null;

    const target = existing.versions.find((v) => v.id === input.versionId);
    if (!target) {
      throw new Error("VERSION_NOT_FOUND");
    }

    const nowIso = new Date().toISOString();
    const versions = [...existing.versions];

    // Preserve current state before restoring if it differs from latest saved snapshot
    const latest = versions[0];
    if (
      !latest ||
      latest.contentHtml !== existing.contentHtml ||
      latest.title !== existing.title
    ) {
      versions.unshift({
        id: `ver_${crypto.randomBytes(6).toString("hex")}`,
        title: existing.title,
        contentHtml: existing.contentHtml,
        wordCount: existing.wordCount,
        savedById: input.actor.id,
        savedByName: input.actor.name,
        reason: "pre-restore",
        createdAt: nowIso,
      });
    }

    versions.unshift({
      id: `ver_${crypto.randomBytes(6).toString("hex")}`,
      title: target.title,
      contentHtml: target.contentHtml,
      wordCount: target.wordCount,
      savedById: input.actor.id,
      savedByName: input.actor.name,
      reason: "restored",
      createdAt: nowIso,
    });

    const updated: DocumentRecord = {
      ...existing,
      title: target.title,
      contentHtml: target.contentHtml,
      wordCount: target.wordCount,
      excerpt: createExcerpt(target.contentHtml, target.title),
      versions: versions.slice(0, MAX_VERSIONS_PER_DOC),
      updatedAt: nowIso,
      updatedById: input.actor.id,
      updatedByName: input.actor.name,
    };

    await this.adapter.putJson(docKey(updated.id), updated);
    await this.upsertIndexEntry(updated);
    return updated;
  }

  async deleteDocument(docId: string): Promise<boolean> {
    await this.ensureSeeded();
    const existing = await this.getDocument(docId);
    if (!existing) return false;

    await Promise.all(
      existing.attachments.map((att) => this.adapter.deleteKey(att.storageKey))
    );
    await this.adapter.deleteKey(docKey(docId));
    await this.removeIndexEntry(docId);
    return true;
  }

  async upsertShare(input: {
    docId: string;
    targetUser: UserRecord;
    role: ShareRole;
    actorId: string;
  }): Promise<DocumentRecord | null> {
    await this.ensureSeeded();
    const existing = await this.getDocument(input.docId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const nextShares = existing.shares.filter((s) => s.userId !== input.targetUser.id);
    nextShares.push({
      userId: input.targetUser.id,
      email: input.targetUser.email,
      name: input.targetUser.name,
      role: input.role,
      grantedBy: input.actorId,
      grantedAt: nowIso,
    });

    const updated: DocumentRecord = {
      ...existing,
      shares: nextShares,
      updatedAt: nowIso,
    };

    await this.adapter.putJson(docKey(updated.id), updated);
    await this.upsertIndexEntry(updated);
    return updated;
  }

  async removeShare(docId: string, targetUserId: string): Promise<DocumentRecord | null> {
    await this.ensureSeeded();
    const existing = await this.getDocument(docId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const updated: DocumentRecord = {
      ...existing,
      shares: existing.shares.filter((s) => s.userId !== targetUserId),
      updatedAt: nowIso,
    };

    await this.adapter.putJson(docKey(updated.id), updated);
    await this.upsertIndexEntry(updated);
    return updated;
  }

  async addAttachment(input: {
    docId: string;
    filename: string;
    contentType: string;
    buffer: Buffer;
    actor: UserRecord;
  }): Promise<{ document: DocumentRecord; attachment: DocumentAttachment } | null> {
    await this.ensureSeeded();
    const existing = await this.getDocument(input.docId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const attId = `att_${crypto.randomBytes(8).toString("hex")}`;
    const storageKey = `attachments/${existing.id}/${attId}`;

    await this.adapter.putBinary(storageKey, input.buffer, input.contentType);

    const attachment: DocumentAttachment = {
      id: attId,
      filename: input.filename,
      contentType: input.contentType,
      sizeBytes: input.buffer.length,
      storageKey,
      uploadedById: input.actor.id,
      uploadedByName: input.actor.name,
      uploadedAt: nowIso,
    };

    const updated: DocumentRecord = {
      ...existing,
      attachments: [attachment, ...existing.attachments],
      updatedAt: nowIso,
      updatedById: input.actor.id,
      updatedByName: input.actor.name,
    };

    await this.adapter.putJson(docKey(updated.id), updated);
    await this.upsertIndexEntry(updated);
    return { document: updated, attachment };
  }

  async getAttachmentBinary(storageKey: string): Promise<BinaryObject | null> {
    return this.adapter.getBinary(storageKey);
  }

  async removeAttachment(input: {
    docId: string;
    attachmentId: string;
    actor: UserRecord;
  }): Promise<DocumentRecord | null> {
    await this.ensureSeeded();
    const existing = await this.getDocument(input.docId);
    if (!existing) return null;

    const target = existing.attachments.find((a) => a.id === input.attachmentId);
    if (!target) return null;

    await this.adapter.deleteKey(target.storageKey);

    const nowIso = new Date().toISOString();
    const updated: DocumentRecord = {
      ...existing,
      attachments: existing.attachments.filter((a) => a.id !== input.attachmentId),
      updatedAt: nowIso,
      updatedById: input.actor.id,
      updatedByName: input.actor.name,
    };

    await this.adapter.putJson(docKey(updated.id), updated);
    await this.upsertIndexEntry(updated);
    return updated;
  }
}
