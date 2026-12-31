import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  canDeleteDocument,
  canEditDocument,
  canManageShares,
  canReadDocument,
  getDocumentAccessRole,
} from "@/lib/permissions";
import { LocalFsStorageAdapter } from "@/lib/storage/local-fs";
import { DocumentRepository } from "@/lib/storage/repository";

describe("DocumentRepository, persistence & role-based sharing", () => {
  let tempDir: string;
  let repo: DocumentRepository;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "ajaia-docs-test-"));
    repo = new DocumentRepository(new LocalFsStorageAdapter(tempDir));
    await repo.ensureSeeded();
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("seeds demo accounts and clearly separates owned vs shared documents", async () => {
    const alice = await repo.findUserByEmail("alice@ajaia.demo");
    const carol = await repo.findUserByEmail("carol@ajaia.demo");
    expect(alice).not.toBeNull();
    expect(carol).not.toBeNull();

    const aliceDocs = await repo.listAccessibleDocuments(alice!.id);
    expect(aliceDocs.owned.length).toBeGreaterThanOrEqual(2);
    expect(aliceDocs.shared.length).toBeGreaterThanOrEqual(1);
    expect(aliceDocs.owned.every((d) => d.accessRole === "owner")).toBe(true);
    expect(aliceDocs.shared.every((d) => d.accessRole !== "owner")).toBe(true);

    const carolDocs = await repo.listAccessibleDocuments(carol!.id);
    expect(carolDocs.owned.length).toBe(0);
    expect(carolDocs.shared.some((d) => d.accessRole === "viewer")).toBe(true);
  });

  it("persists created, renamed, and edited documents across fresh repository instances", async () => {
    const alice = (await repo.findUserByEmail("alice@ajaia.demo"))!;

    const created = await repo.createDocument({
      title: "Launch Readiness Plan",
      contentHtml: "<h1>Launch Plan</h1><p>Initial <strong>checklist</strong>.</p>",
      owner: alice,
    });

    const updated = await repo.updateDocument({
      docId: created.id,
      title: "Launch Readiness Plan v2",
      contentHtml:
        "<h1>Launch Plan v2</h1><ul><li><strong>QA</strong> passed</li><li><u>Deployed</u></li></ul>",
      actor: alice,
      createSnapshot: true,
    });

    expect(updated?.title).toBe("Launch Readiness Plan v2");
    expect(updated?.versions.length).toBe(2);

    // Simulate process restart / refresh with a brand-new repository instance pointing to same directory
    const freshRepo = new DocumentRepository(new LocalFsStorageAdapter(tempDir));
    const reloaded = await freshRepo.getDocument(created.id);
    expect(reloaded).not.toBeNull();
    expect(reloaded!.title).toBe("Launch Readiness Plan v2");
    expect(reloaded!.contentHtml).toContain("<u>Deployed</u>");
    expect(reloaded!.versions.length).toBe(2);
  });

  it("enforces owner, editor, viewer, and unshared authorization boundaries", async () => {
    const alice = (await repo.findUserByEmail("alice@ajaia.demo"))!;
    const bob = (await repo.findUserByEmail("bob@ajaia.demo"))!;
    const carol = (await repo.findUserByEmail("carol@ajaia.demo"))!;

    const doc = await repo.createDocument({
      title: "Confidential Roadmap",
      contentHtml: "<p>Internal roadmap</p>",
      owner: alice,
    });

    // Initially private
    expect(getDocumentAccessRole(doc, alice.id)).toBe("owner");
    expect(getDocumentAccessRole(doc, bob.id)).toBeNull();
    expect(canReadDocument(doc, bob.id)).toBe(false);

    // Share with Bob as editor and Carol as viewer
    await repo.upsertShare({
      docId: doc.id,
      targetUser: bob,
      role: "editor",
      actorId: alice.id,
    });
    const sharedDoc = (await repo.upsertShare({
      docId: doc.id,
      targetUser: carol,
      role: "viewer",
      actorId: alice.id,
    }))!;

    // Owner permissions
    expect(canReadDocument(sharedDoc, alice.id)).toBe(true);
    expect(canEditDocument(sharedDoc, alice.id)).toBe(true);
    expect(canManageShares(sharedDoc, alice.id)).toBe(true);
    expect(canDeleteDocument(sharedDoc, alice.id)).toBe(true);

    // Editor permissions
    expect(canReadDocument(sharedDoc, bob.id)).toBe(true);
    expect(canEditDocument(sharedDoc, bob.id)).toBe(true);
    expect(canManageShares(sharedDoc, bob.id)).toBe(false);
    expect(canDeleteDocument(sharedDoc, bob.id)).toBe(false);

    // Viewer permissions
    expect(canReadDocument(sharedDoc, carol.id)).toBe(true);
    expect(canEditDocument(sharedDoc, carol.id)).toBe(false);
    expect(canManageShares(sharedDoc, carol.id)).toBe(false);
    expect(canDeleteDocument(sharedDoc, carol.id)).toBe(false);

    // Revoke Carol's access
    const revoked = (await repo.removeShare(doc.id, carol.id))!;
    expect(canReadDocument(revoked, carol.id)).toBe(false);
    const carolList = await repo.listAccessibleDocuments(carol.id);
    expect(carolList.all.some((d) => d.id === doc.id)).toBe(false);
  });

  it("supports version restoration while keeping a pre-restore checkpoint", async () => {
    const alice = (await repo.findUserByEmail("alice@ajaia.demo"))!;
    const doc = await repo.createDocument({
      title: "Architecture Draft",
      contentHtml: "<p>Version one body</p>",
      owner: alice,
    });
    const initialVersionId = doc.versions[0].id;

    await repo.updateDocument({
      docId: doc.id,
      title: "Architecture Draft — Rewritten",
      contentHtml: "<p>Version two body</p>",
      actor: alice,
      createSnapshot: true,
    });

    const restored = (await repo.restoreVersion({
      docId: doc.id,
      versionId: initialVersionId,
      actor: alice,
    }))!;

    expect(restored.title).toBe("Architecture Draft");
    expect(restored.contentHtml).toContain("Version one body");
    expect(restored.versions[0].reason).toBe("restored");
  });

  it("stores and retrieves binary attachments and deletes them with the document", async () => {
    const alice = (await repo.findUserByEmail("alice@ajaia.demo"))!;
    const doc = await repo.createDocument({
      title: "Design Review",
      contentHtml: "<p>See attached spec</p>",
      owner: alice,
    });

    const payload = Buffer.from("Spec attachment bytes", "utf8");
    const result = (await repo.addAttachment({
      docId: doc.id,
      filename: "notes.txt",
      contentType: "text/plain",
      buffer: payload,
      actor: alice,
    }))!;

    const retrieved = await repo.getAttachmentBinary(result.attachment.storageKey);
    expect(retrieved).not.toBeNull();
    expect(retrieved!.buffer.toString("utf8")).toBe("Spec attachment bytes");

    await repo.deleteDocument(doc.id);
    const afterDelete = await repo.getAttachmentBinary(result.attachment.storageKey);
    expect(afterDelete).toBeNull();
  });
});
