import { del, get, put } from "@vercel/blob";
import type { BinaryObject, StorageAdapter } from "@/lib/storage/types";

async function streamToBuffer(stream: ReadableStream<Uint8Array>): Promise<Buffer> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export class VercelBlobStorageAdapter implements StorageAdapter {
  readonly mode = "vercel-blob" as const;

  async getJson<T>(key: string): Promise<T | null> {
    const result = await get(key, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return null;
    }
    const buf = await streamToBuffer(result.stream);
    return JSON.parse(buf.toString("utf8")) as T;
  }

  async putJson<T>(key: string, value: T): Promise<void> {
    await put(key, JSON.stringify(value), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json; charset=utf-8",
    });
  }

  async deleteKey(key: string): Promise<void> {
    try {
      await del(key);
    } catch {
      // Ignore missing blob on delete
    }
  }

  async putBinary(key: string, buffer: Buffer, contentType: string): Promise<void> {
    await put(key, buffer, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: contentType || "application/octet-stream",
    });
  }

  async getBinary(key: string): Promise<BinaryObject | null> {
    const result = await get(key, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) {
      return null;
    }
    const buffer = await streamToBuffer(result.stream);
    return {
      buffer,
      contentType: result.blob.contentType || "application/octet-stream",
    };
  }
}
