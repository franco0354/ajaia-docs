import path from "node:path";
import mammoth from "mammoth";
import { marked } from "marked";
import { sanitizeDocumentHtml } from "@/lib/sanitize";

export const SUPPORTED_IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export type SupportedImportExtension = (typeof SUPPORTED_IMPORT_EXTENSIONS)[number];

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const SUPPORTED_ATTACHMENT_EXTENSIONS = [
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".txt",
  ".md",
  ".docx",
] as const;

export const MAX_ATTACHMENT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB

export class FileValidationError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "FileValidationError";
    this.statusCode = statusCode;
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function deriveTitleFromFilename(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  const normalized = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized) return "Imported Document";
  const titled = normalized.replace(/\b[a-z]/g, (char) => char.toUpperCase());
  return titled.slice(0, 120);
}

export function getLowerExtension(filename: string): string {
  return path.extname(filename).toLowerCase();
}

export function validateAttachmentFile(input: {
  filename: string;
  sizeBytes: number;
}): { safeFilename: string; extension: string } {
  const cleanName = path.basename(input.filename || "").trim();
  if (!cleanName) {
    throw new FileValidationError("A file name is required.");
  }

  const ext = getLowerExtension(cleanName);
  if (
    !SUPPORTED_ATTACHMENT_EXTENSIONS.includes(
      ext as (typeof SUPPORTED_ATTACHMENT_EXTENSIONS)[number]
    )
  ) {
    throw new FileValidationError(
      `Unsupported attachment format "${ext || "unknown"}". Allowed formats: ${SUPPORTED_ATTACHMENT_EXTENSIONS.join(", ")}.`
    );
  }

  if (input.sizeBytes <= 0) {
    throw new FileValidationError("Uploaded file is empty.");
  }

  if (input.sizeBytes > MAX_ATTACHMENT_FILE_BYTES) {
    throw new FileValidationError(
      `Attachment exceeds the ${Math.round(MAX_ATTACHMENT_FILE_BYTES / (1024 * 1024))} MB size limit.`
    );
  }

  const safeFilename = cleanName.replace(/[^\w.\- ()]/g, "_").slice(0, 140);
  return { safeFilename, extension: ext };
}

export async function parseImportedFile(input: {
  filename: string;
  buffer: Buffer;
}): Promise<{
  title: string;
  contentHtml: string;
  sourceFormat: "txt" | "md" | "docx";
}> {
  const cleanName = path.basename(input.filename || "").trim();
  if (!cleanName) {
    throw new FileValidationError("A file name is required.");
  }

  const ext = getLowerExtension(cleanName);
  if (!SUPPORTED_IMPORT_EXTENSIONS.includes(ext as SupportedImportExtension)) {
    throw new FileValidationError(
      `Unsupported file type "${ext || "unknown"}". Supported formats for document import: ${SUPPORTED_IMPORT_EXTENSIONS.join(", ")}.`
    );
  }

  if (!input.buffer || input.buffer.length === 0) {
    throw new FileValidationError("The uploaded file is empty.");
  }

  if (input.buffer.length > MAX_IMPORT_FILE_BYTES) {
    throw new FileValidationError(
      `File exceeds the ${Math.round(MAX_IMPORT_FILE_BYTES / (1024 * 1024))} MB import limit.`
    );
  }

  const title = deriveTitleFromFilename(cleanName);

  if (ext === ".txt") {
    const text = input.buffer.toString("utf8").replace(/\r\n/g, "\n").trim();
    if (!text) {
      return { title, contentHtml: "<p></p>", sourceFormat: "txt" };
    }
    const paragraphs = text
      .split(/\n{2,}/)
      .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br />")}</p>`)
      .join("");
    return {
      title,
      contentHtml: sanitizeDocumentHtml(paragraphs),
      sourceFormat: "txt",
    };
  }

  if (ext === ".md") {
    const markdown = input.buffer.toString("utf8");
    const rendered = await marked.parse(markdown, { gfm: true, breaks: false });
    return {
      title,
      contentHtml: sanitizeDocumentHtml(rendered),
      sourceFormat: "md",
    };
  }

  // .docx validation: DOCX files are ZIP archives starting with PK\x03\x04
  const isZipHeader =
    input.buffer.length >= 4 &&
    input.buffer[0] === 0x50 &&
    input.buffer[1] === 0x4b &&
    input.buffer[2] === 0x03 &&
    input.buffer[3] === 0x04;

  if (!isZipHeader) {
    throw new FileValidationError(
      "The uploaded .docx file appears invalid or corrupted (missing DOCX archive header)."
    );
  }

  try {
    const result = await mammoth.convertToHtml({ buffer: input.buffer });
    return {
      title,
      contentHtml: sanitizeDocumentHtml(result.value),
      sourceFormat: "docx",
    };
  } catch {
    throw new FileValidationError(
      "Unable to parse the uploaded .docx file. Please verify it is a valid Microsoft Word document."
    );
  }
}
