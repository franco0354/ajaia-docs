import sanitizeHtml from "sanitize-html";
import TurndownService from "turndown";

const ALLOWED_TAGS = [
  "h1",
  "h2",
  "h3",
  "h4",
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "code",
  "pre",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
  "a",
];

export function sanitizeDocumentHtml(dirtyHtml: string): string {
  const cleaned = sanitizeHtml(dirtyHtml, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "target", "rel"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    disallowedTagsMode: "discard",
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        rel: "noopener noreferrer",
        target: "_blank",
      }),
    },
  });

  const trimmed = cleaned.trim();
  return trimmed.length > 0 ? trimmed : "<p></p>";
}

export function extractPlainText(html: string): string {
  return html
    .replace(/<\/(p|h[1-6]|li|blockquote|pre|div)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(html: string): number {
  const plain = extractPlainText(html);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function createExcerpt(
  html: string,
  title?: string,
  maxLength = 150
): string {
  // Strip leading <h1> block if it duplicates the document title
  let sourceHtml = html;
  if (title) {
    const leadingH1 = sourceHtml.match(/^\s*<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (leadingH1) {
      const h1Text = extractPlainText(leadingH1[1]).toLowerCase();
      const normTitle = title.trim().toLowerCase();
      if (h1Text === normTitle || normTitle.startsWith(h1Text) || h1Text.startsWith(normTitle)) {
        sourceHtml = sourceHtml.slice(leadingH1[0].length);
      }
    }
  }

  let plain = extractPlainText(sourceHtml);
  if (title) {
    const trimmedTitle = title.trim();
    if (
      trimmedTitle.length > 0 &&
      plain.toLowerCase().startsWith(trimmedTitle.toLowerCase())
    ) {
      plain = plain
        .slice(trimmedTitle.length)
        .replace(/^[\s\-—:·|]+/, "")
        .trim();
    }
  }

  if (!plain) return "No content yet";
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}

export function htmlToMarkdown(html: string): string {
  const turndown = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
  });

  turndown.addRule("underline", {
    filter: ["u"],
    replacement: (content) => `<u>${content}</u>`,
  });

  turndown.addRule("strikethrough", {
    filter: ["s", "del"],
    replacement: (content) => `~~${content}~~`,
  });

  return turndown.turndown(sanitizeDocumentHtml(html)).trim();
}
