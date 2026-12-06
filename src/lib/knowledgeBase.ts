import { access, readFile } from "fs/promises";
import path from "path";
import type { SourceReference } from "@/types/chat";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "get",
  "give",
  "how",
  "i",
  "in",
  "info",
  "information",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "or",
  "parul",
  "please",
  "tell",
  "that",
  "the",
  "this",
  "to",
  "university",
  "what",
  "when",
  "where",
  "which",
  "who",
  "will",
  "with",
  "you",
  "your",
]);

export interface KnowledgeBaseEntry {
  title: string;
  content: string;
  url?: string;
}

export interface KnowledgeBaseSearchResult {
  knowledgeBaseAvailable: boolean;
  entries: KnowledgeBaseEntry[];
  sources: SourceReference[];
}

/**
 * Normalizes a word so simple plurals (e.g., "exams" -> "exam", "fees" -> "fee")
 * match reliably during keyword search.
 */
function normalizeToken(token: string): string {
  if (token.length > 4 && token.endsWith("ies")) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

/**
 * Splits text into meaningful lowercase search keywords.
 */
function extractKeywords(text: string): string[] {
  const rawTokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const keywords: string[] = [];

  for (const token of rawTokens) {
    if (token.length < 2 || STOP_WORDS.has(token)) {
      continue;
    }
    const normalized = normalizeToken(token);
    if (!STOP_WORDS.has(normalized)) {
      keywords.push(normalized);
    }
  }

  return Array.from(new Set(keywords));
}

/**
 * Finds the first http/https URL in a text block and strips trailing punctuation.
 */
function extractFirstUrl(text: string): string | undefined {
  const match = text.match(/https?:\/\/[^\s)>\]]+/i);
  if (!match) {
    return undefined;
  }
  return match[0].replace(/[.,;:!?]+$/, "");
}

/**
 * Splits data/parul-university-faq.txt into searchable sections.
 * Supports Markdown headings (## / ###), "Q:" blocks, or blank-line paragraphs.
 */
export function parseKnowledgeBaseText(rawText: string): KnowledgeBaseEntry[] {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return [];
  }

  // Split by markdown headings or blank-line gaps between entries
  const rawBlocks = normalized
    .split(/\n(?=#{1,3}\s+|Q:\s*)|\n{2,}/g)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  const entries: KnowledgeBaseEntry[] = [];

  for (const block of rawBlocks) {
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      continue;
    }

    const firstLine = lines[0]
      .replace(/^#{1,3}\s+/, "")
      .replace(/^Q:\s*/i, "")
      .trim();

    const title =
      firstLine.length > 90 ? `${firstLine.slice(0, 87)}...` : firstLine;

    entries.push({
      title: title || "Parul University FAQ",
      content: block,
      url: extractFirstUrl(block),
    });
  }

  return entries;
}

/**
 * Creates a clean short snippet from a knowledge base entry for Source References.
 */
function createExcerpt(content: string): string {
  const cleaned = content
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 160 ? `${cleaned.slice(0, 157)}...` : cleaned;
}

/**
 * Scores and returns the top matching knowledge-base entries for a student's question.
 */
export function searchKnowledgeBaseEntries(
  entries: KnowledgeBaseEntry[],
  query: string,
  maxResults = 3
): KnowledgeBaseEntry[] {
  const queryKeywords = extractKeywords(query);
  if (queryKeywords.length === 0 || entries.length === 0) {
    return [];
  }

  const scored = entries
    .map((entry) => {
      const titleTokens = new Set(extractKeywords(entry.title));
      const contentTokens = new Set(extractKeywords(entry.content));

      let score = 0;
      for (const keyword of queryKeywords) {
        if (titleTokens.has(keyword)) {
          score += 3;
        } else if (contentTokens.has(keyword)) {
          score += 1.5;
        }
      }

      return { entry, score };
    })
    .filter((item) => item.score >= 1.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults);

  return scored.map((item) => item.entry);
}

/**
 * Server-side function that reads data/parul-university-faq.txt (if present)
 * and retrieves relevant verified entries + source citations for a question.
 */
export async function retrieveKnowledgeBaseContext(
  question: string
): Promise<KnowledgeBaseSearchResult> {
  const faqFilePath = path.join(
    process.cwd(),
    "data",
    "parul-university-faq.txt"
  );

  try {
    await access(faqFilePath);
  } catch {
    return {
      knowledgeBaseAvailable: false,
      entries: [],
      sources: [],
    };
  }

  const rawText = await readFile(faqFilePath, "utf8");
  const allEntries = parseKnowledgeBaseText(rawText);

  if (allEntries.length === 0) {
    return {
      knowledgeBaseAvailable: false,
      entries: [],
      sources: [],
    };
  }

  const matchedEntries = searchKnowledgeBaseEntries(allEntries, question);
  const sources: SourceReference[] = matchedEntries.map((entry) => ({
    title: entry.title,
    excerpt: createExcerpt(entry.content),
    url: entry.url,
  }));

  return {
    knowledgeBaseAvailable: true,
    entries: matchedEntries,
    sources,
  };
}
