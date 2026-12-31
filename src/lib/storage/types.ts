export interface BinaryObject {
  buffer: Buffer;
  contentType: string;
}

export interface StorageAdapter {
  readonly mode: "vercel-blob" | "local-fs";
  getJson<T>(key: string): Promise<T | null>;
  putJson<T>(key: string, value: T): Promise<void>;
  deleteKey(key: string): Promise<void>;
  putBinary(key: string, buffer: Buffer, contentType: string): Promise<void>;
  getBinary(key: string): Promise<BinaryObject | null>;
}
