import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type { BinaryObject, StorageAdapter } from "@/lib/storage/types";

export class LocalFsStorageAdapter implements StorageAdapter {
  readonly mode = "local-fs" as const;
  private readonly baseDir: string;
  private readonly keyLocks = new Map<string, Promise<unknown>>();

  constructor(baseDir?: string) {
    this.baseDir =
      baseDir ||
      process.env.AJAIA_DATA_DIR ||
      path.join(process.cwd(), "data");
  }

  private resolveSafePath(key: string): string {
    const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
    if (normalized.includes("..")) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    const target = path.resolve(this.baseDir, normalized);
    const resolvedBase = path.resolve(this.baseDir);
    if (!target.startsWith(resolvedBase)) {
      throw new Error(`Storage key escapes base directory: ${key}`);
    }
    return target;
  }

  private withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.keyLocks.get(key) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.keyLocks.set(
      key,
      next.finally(() => {
        if (this.keyLocks.get(key) === next) {
          this.keyLocks.delete(key);
        }
      })
    );
    return next;
  }

  private async atomicWrite(filePath: string, content: Buffer | string): Promise<void> {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const tempPath = `${filePath}.${crypto.randomBytes(6).toString("hex")}.tmp`;
    await fs.writeFile(tempPath, content);
    await fs.rename(tempPath, filePath);
  }

  async getJson<T>(key: string): Promise<T | null> {
    const filePath = this.resolveSafePath(key);
    try {
      const raw = await fs.readFile(filePath, "utf8");
      return JSON.parse(raw) as T;
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        return null;
      }
      throw error;
    }
  }

  async putJson<T>(key: string, value: T): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await this.withLock(key, async () => {
      await this.atomicWrite(filePath, JSON.stringify(value, null, 2));
    });
  }

  async deleteKey(key: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await this.withLock(key, async () => {
      try {
        await fs.unlink(filePath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
          throw error;
        }
      }
      // Also clean up binary sidecar metadata if present
      try {
        await fs.unlink(`${filePath}.meta.json`);
      } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
          throw error;
        }
      }
    });
  }

  async putBinary(key: string, buffer: Buffer, contentType: string): Promise<void> {
    const filePath = this.resolveSafePath(key);
    await this.withLock(key, async () => {
      await this.atomicWrite(filePath, buffer);
      await this.atomicWrite(
        `${filePath}.meta.json`,
        JSON.stringify({ contentType })
      );
    });
  }

  async getBinary(key: string): Promise<BinaryObject | null> {
    const filePath = this.resolveSafePath(key);
    try {
      const buffer = await fs.readFile(filePath);
      let contentType = "application/octet-stream";
      try {
        const metaRaw = await fs.readFile(`${filePath}.meta.json`, "utf8");
        const meta = JSON.parse(metaRaw) as { contentType?: string };
        if (meta.contentType) contentType = meta.contentType;
      } catch {
        // Fallback to default contentType
      }
      return { buffer, contentType };
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        return null;
      }
      throw error;
    }
  }
}
