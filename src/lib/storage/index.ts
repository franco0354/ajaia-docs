import { LocalFsStorageAdapter } from "@/lib/storage/local-fs";
import { DocumentRepository } from "@/lib/storage/repository";
import { VercelBlobStorageAdapter } from "@/lib/storage/vercel-blob";

let cachedRepository: DocumentRepository | null = null;

export function getRepository(): DocumentRepository {
  if (!cachedRepository) {
    const useBlob = Boolean(
      process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID
    );
    const adapter = useBlob
      ? new VercelBlobStorageAdapter()
      : new LocalFsStorageAdapter();
    cachedRepository = new DocumentRepository(adapter);
  }
  return cachedRepository;
}
