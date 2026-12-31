import { describe, expect, it } from "vitest";
import {
  FileValidationError,
  MAX_ATTACHMENT_FILE_BYTES,
  MAX_IMPORT_FILE_BYTES,
  parseImportedFile,
  validateAttachmentFile,
} from "@/lib/file-import";
import { createExcerpt, htmlToMarkdown, sanitizeDocumentHtml } from "@/lib/sanitize";

describe("File import parsing, validation, and HTML sanitization", () => {
  it("imports plain .txt files into structured paragraphs and neutralizes HTML", async () => {
    const raw =
      "First paragraph with <script>alert('xss')</script> text.\nSecond line.\n\nThird paragraph.";
    const parsed = await parseImportedFile({
      filename: "sprint_meeting-notes.txt",
      buffer: Buffer.from(raw, "utf8"),
    });

    expect(parsed.title).toBe("Sprint Meeting Notes");
    expect(parsed.sourceFormat).toBe("txt");
    expect(parsed.contentHtml).toContain("<p>");
    expect(parsed.contentHtml).toContain("<br />");
    expect(parsed.contentHtml).not.toContain("<script>");
    expect(parsed.contentHtml).toContain("&lt;script&gt;");
  });

  it("imports .md files into rich formatting while stripping dangerous scripts and links", async () => {
    const md = [
      "# Project Kickoff",
      "",
      "This has **bold**, *italic*, and [safe](https://ajaia.ai) plus [bad](javascript:alert(1)).",
      "",
      "- Item one",
      "- Item two",
      "",
      "<script>window.pwned = true</script>",
    ].join("\n");

    const parsed = await parseImportedFile({
      filename: "kickoff-brief.md",
      buffer: Buffer.from(md, "utf8"),
    });

    expect(parsed.sourceFormat).toBe("md");
    expect(parsed.contentHtml).toContain("<h1>Project Kickoff</h1>");
    expect(parsed.contentHtml).toContain("<strong>bold</strong>");
    expect(parsed.contentHtml).toContain("<em>italic</em>");
    expect(parsed.contentHtml).toContain("<ul>");
    expect(parsed.contentHtml).not.toContain("<script>");
    expect(parsed.contentHtml).not.toContain("javascript:");
  });

  it("rejects unsupported extensions, empty files, oversized files, and spoofed .docx headers", async () => {
    await expect(
      parseImportedFile({
        filename: "malware.exe",
        buffer: Buffer.from("MZ", "utf8"),
      })
    ).rejects.toThrow(FileValidationError);

    await expect(
      parseImportedFile({
        filename: "empty.txt",
        buffer: Buffer.alloc(0),
      })
    ).rejects.toThrow(FileValidationError);

    await expect(
      parseImportedFile({
        filename: "huge.txt",
        buffer: Buffer.alloc(MAX_IMPORT_FILE_BYTES + 1, "a"),
      })
    ).rejects.toThrow(FileValidationError);

    await expect(
      parseImportedFile({
        filename: "fake.docx",
        buffer: Buffer.from("not-a-real-zip-docx", "utf8"),
      })
    ).rejects.toThrow(/archive header/i);
  });

  it("validates attachment extensions and size bounds", () => {
    expect(
      validateAttachmentFile({ filename: "architecture.pdf", sizeBytes: 1024 })
    ).toEqual({
      safeFilename: "architecture.pdf",
      extension: ".pdf",
    });

    expect(() =>
      validateAttachmentFile({ filename: "script.sh", sizeBytes: 512 })
    ).toThrow(FileValidationError);

    expect(() =>
      validateAttachmentFile({
        filename: "large.pdf",
        sizeBytes: MAX_ATTACHMENT_FILE_BYTES + 1,
      })
    ).toThrow(FileValidationError);
  });

  it("sanitizes unsafe HTML attributes and converts clean HTML to Markdown", () => {
    const clean = sanitizeDocumentHtml(
      '<h2 onclick="evil()">Heading</h2><p>Hello <strong>world</strong> and <u>underline</u></p>'
    );
    expect(clean).not.toContain("onclick");
    expect(clean).toContain("<h2>Heading</h2>");

    const md = htmlToMarkdown(clean);
    expect(md).toContain("## Heading");
    expect(md).toContain("**world**");
    expect(md).toContain("<u>underline</u>");

    const excerpt = createExcerpt(
      "<h1>Q1 Spec</h1><p>Actual summary content for teammates.</p>",
      "Q1 Spec"
    );
    expect(excerpt).toBe("Actual summary content for teammates.");
  });
});
