import { Content, GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { retrieveKnowledgeBaseContext } from "@/lib/knowledgeBase";
import { ChatHistoryItem } from "@/types/chat";

/**
 * Ensure Vercel always runs this route in the Node.js runtime
 * (required for @google/genai Node client and server-side fs access).
 */
export const runtime = "nodejs";

/**
 * Primary cost-effective Gemini text model, plus backup model used
 * automatically if the primary model stays overloaded (HTTP 503).
 */
const PRIMARY_GEMINI_MODEL = "gemini-3.1-flash-lite";
const BACKUP_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Official Gemini Developer API endpoint (never Vertex AI).
 */
const GEMINI_DEVELOPER_API_URL = "https://generativelanguage.googleapis.com";

/**
 * Conservative retry budget tuned for Vercel serverless timeouts:
 * up to 2 attempts per model (initial + 1 retry) with short exponential backoff + jitter.
 */
const MAX_ATTEMPTS_PER_MODEL = 2;
const INITIAL_BACKOFF_MS = 400;
const MAX_BACKOFF_MS = 1200;

/**
 * Maximum number of past messages sent as conversation context
 * to keep responses fast and token usage cost-effective.
 */
const MAX_HISTORY_ITEMS = 20;

const UNAVAILABLE_KB_RESPONSE =
  "I don't have verified information for that yet.\nPlease check the official Parul University website or contact the university directly.";

/**
 * Base instructions used when no local knowledge base file is loaded yet.
 */
const GENERAL_SYSTEM_INSTRUCTION = `
You are CampusAssist, a helpful, friendly AI student helpdesk assistant for Parul University.

Guidelines:
- Keep answers clear, well-structured, polite, and easy for students to read.
- Help with general student topics such as Admissions, Placements, Exams, Fees, Student Services, and University Information.
- Strict Accuracy Rule: Do NOT invent or guess specific Parul University fees, exam dates, timetables, attendance policies, cutoff scores, placement percentages, phone numbers, email addresses, or internal university procedures. When exact live details are needed, clearly tell the student to verify them on Parul University's official website, official student portal, or the relevant university office.
- Keep responses concise unless the student asks for a detailed step-by-step explanation.
`.trim();

/**
 * Strict grounded instructions used when data/parul-university-faq.txt is loaded.
 */
function buildGroundedSystemInstruction(contextBlocks: string[]): string {
  return `
You are CampusAssist, a helpful AI student helpdesk assistant for Parul University.

STRICT GROUNDING RULES:
1. Answer university questions ONLY using the Verified University Knowledge Base Context provided below.
2. Do NOT invent or guess fees, exam dates, timetables, attendance policies, phone numbers, or university procedures that are not stated in the context.
3. Include relevant official source links if they appear in the verified context.
4. If the verified context does not contain enough information to answer the question accurately, respond with this exact message:
"${UNAVAILABLE_KB_RESPONSE}"

VERIFIED UNIVERSITY KNOWLEDGE BASE CONTEXT:
${contextBlocks.join("\n\n---\n\n")}
`.trim();
}

/**
 * Reads process.env.GEMINI_API_KEY on the server.
 * Safely cleans common copy-paste issues in Vercel Environment Variables:
 * surrounding whitespace/newlines, surrounding quotes, or an accidental "GEMINI_API_KEY=" prefix.
 */
function readServerApiKey(): string {
  let cleaned = process.env.GEMINI_API_KEY?.trim() ?? "";
  cleaned = cleaned.replace(/^["']|["']$/g, "").trim();
  if (cleaned.startsWith("GEMINI_API_KEY=")) {
    cleaned = cleaned.slice("GEMINI_API_KEY=".length).trim();
    cleaned = cleaned.replace(/^["']|["']$/g, "").trim();
  }
  return cleaned;
}

/**
 * Returns a safe label describing where environment variables are configured.
 */
function getConfigLocationLabel(): string {
  return process.env.VERCEL
    ? "Vercel Environment Variables"
    : "your .env.local file";
}

/**
 * Removes any potential secret tokens, query keys, or authorization strings
 * before logging an error message on the server.
 */
function sanitizeErrorMessage(message: string): string {
  return message
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_API_KEY]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]")
    .replace(/(x-goog-api-key["':\s=]+)[^\s,"'}]+/gi, "$1[REDACTED]")
    .slice(0, 500);
}

interface ParsedGeminiError {
  errorName: string;
  httpStatus: number;
  errorCode: string;
  reason: string;
  sanitizedMessage: string;
}

/**
 * Extracts structured error name, HTTP status, Google error code/reason, and a
 * sanitized message from @google/genai ApiError (whose message often contains JSON).
 * Never accesses or logs request headers, authorization headers, or API keys.
 */
function parseGeminiError(error: unknown): ParsedGeminiError {
  const errObj = error as {
    name?: unknown;
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
  } | null;

  const errorName =
    error instanceof Error && error.name
      ? error.name
      : typeof errObj?.name === "string" && errObj.name
        ? errObj.name
        : "UnknownError";

  let httpStatus =
    typeof errObj?.status === "number"
      ? errObj.status
      : typeof errObj?.statusCode === "number"
        ? errObj.statusCode
        : 500;

  let errorCode =
    typeof errObj?.code === "string" || typeof errObj?.code === "number"
      ? String(errObj.code)
      : "UNKNOWN_ERROR";

  let reason = "";
  let messageText =
    typeof errObj?.message === "string"
      ? errObj.message
      : "Unexpected error calling Google Gemini";

  // @google/genai ApiError.message commonly wraps Google's JSON error payload
  try {
    const parsed = JSON.parse(messageText) as {
      error?: {
        code?: number;
        status?: string;
        message?: string;
        details?: Array<{ reason?: string }>;
      };
    };

    if (parsed?.error) {
      if (typeof parsed.error.code === "number") {
        httpStatus = parsed.error.code;
      }
      if (typeof parsed.error.status === "string") {
        errorCode = parsed.error.status;
      }
      if (typeof parsed.error.message === "string") {
        messageText = parsed.error.message;
      }
      const firstReason = parsed.error.details?.find(
        (detail) => typeof detail?.reason === "string"
      )?.reason;
      if (firstReason) {
        reason = firstReason;
      }
    }
  } catch {
    // Message was plain text rather than JSON
  }

  return {
    errorName,
    httpStatus,
    errorCode,
    reason,
    sanitizedMessage: sanitizeErrorMessage(messageText),
  };
}

/**
 * Returns true only for temporary overload / rate-limit errors (503 / 429).
 * Permanent errors (400, 401, 403, 404, invalid API key) are never retried.
 */
function isTemporaryOverloadError(parsed: ParsedGeminiError): boolean {
  if (parsed.httpStatus === 503 || parsed.httpStatus === 429) {
    return true;
  }
  return (
    parsed.errorCode === "UNAVAILABLE" ||
    parsed.errorCode === "RESOURCE_EXHAUSTED"
  );
}

/**
 * Calculates exponential backoff with random jitter to prevent retry storms
 * while keeping delays short enough for Vercel serverless timeouts.
 */
function getBackoffWithJitterMs(retryIndex: number): number {
  const exponential = Math.min(
    INITIAL_BACKOFF_MS * 2 ** retryIndex,
    MAX_BACKOFF_MS
  );
  const jitter = Math.floor(Math.random() * 250);
  return exponential + jitter;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ModelAttemptResult {
  replyText: string;
  modelUsed: string;
  attemptsUsed: number;
}

/**
 * Calls a specific Gemini model with limited retries on temporary 503/429 errors.
 * Throws immediately on permanent errors (such as invalid API key or permission errors).
 */
async function sendWithModelRetries(params: {
  ai: GoogleGenAI;
  model: string;
  history: Content[];
  systemInstruction: string;
  message: string;
}): Promise<{ replyText: string; attemptsUsed: number }> {
  const { ai, model, history, systemInstruction, message } = params;
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS_PER_MODEL; attempt++) {
    try {
      const chat = ai.chats.create({
        model,
        history,
        config: {
          systemInstruction,
        },
      });

      const response = await chat.sendMessage({ message });
      const replyText = response.text?.trim() ?? "";

      return { replyText, attemptsUsed: attempt };
    } catch (error) {
      lastError = error;
      const parsed = parseGeminiError(error);

      if (!isTemporaryOverloadError(parsed)) {
        throw error;
      }

      if (attempt < MAX_ATTEMPTS_PER_MODEL) {
        const delayMs = getBackoffWithJitterMs(attempt - 1);
        console.warn("[CampusAssist /api/chat] Temporary Gemini error, retrying", {
          model,
          attempt,
          httpStatus: parsed.httpStatus,
          errorCode: parsed.errorCode,
          retryAfterMs: delayMs,
          sanitizedMessage: parsed.sanitizedMessage,
        });
        await sleep(delayMs);
      }
    }
  }

  throw lastError;
}

/**
 * Tries the primary model first with retries, then falls back to the backup
 * model if the primary model still fails with 503 UNAVAILABLE (or 429).
 */
async function generateReplyWithFallback(params: {
  ai: GoogleGenAI;
  history: Content[];
  systemInstruction: string;
  message: string;
}): Promise<ModelAttemptResult> {
  const { ai, history, systemInstruction, message } = params;

  try {
    const primaryResult = await sendWithModelRetries({
      ai,
      model: PRIMARY_GEMINI_MODEL,
      history,
      systemInstruction,
      message,
    });

    return {
      replyText: primaryResult.replyText,
      modelUsed: PRIMARY_GEMINI_MODEL,
      attemptsUsed: primaryResult.attemptsUsed,
    };
  } catch (primaryError) {
    const parsedPrimary = parseGeminiError(primaryError);

    const shouldTryBackup =
      parsedPrimary.httpStatus === 503 ||
      parsedPrimary.errorCode === "UNAVAILABLE" ||
      parsedPrimary.httpStatus === 429 ||
      parsedPrimary.errorCode === "RESOURCE_EXHAUSTED";

    if (!shouldTryBackup) {
      throw primaryError;
    }

    console.warn(
      "[CampusAssist /api/chat] Primary model unavailable, switching to backup model",
      {
        primaryModel: PRIMARY_GEMINI_MODEL,
        backupModel: BACKUP_GEMINI_MODEL,
        httpStatus: parsedPrimary.httpStatus,
        errorCode: parsedPrimary.errorCode,
        sanitizedMessage: parsedPrimary.sanitizedMessage,
      }
    );

    const backupResult = await sendWithModelRetries({
      ai,
      model: BACKUP_GEMINI_MODEL,
      history,
      systemInstruction,
      message,
    });

    return {
      replyText: backupResult.replyText,
      modelUsed: BACKUP_GEMINI_MODEL,
      attemptsUsed: MAX_ATTEMPTS_PER_MODEL + backupResult.attemptsUsed,
    };
  }
}

/**
 * Converts frontend chat history into the exact format expected by @google/genai,
 * making sure turns start with "user" and alternate cleanly between "user" and "model".
 */
function buildGeminiHistory(rawHistory: unknown): Content[] {
  if (!Array.isArray(rawHistory)) {
    return [];
  }

  const recentItems = rawHistory.slice(-MAX_HISTORY_ITEMS);
  const formatted: Content[] = [];

  for (const item of recentItems) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const candidate = item as Partial<ChatHistoryItem>;
    const role =
      candidate.role === "user" || candidate.role === "model"
        ? candidate.role
        : null;
    const text =
      typeof candidate.text === "string" ? candidate.text.trim() : "";

    if (!role || !text) {
      continue;
    }

    // Gemini chat history must start with a "user" message
    if (formatted.length === 0 && role !== "user") {
      continue;
    }

    // Ensure roles alternate ("user" -> "model" -> "user" ...)
    const previousRole = formatted[formatted.length - 1]?.role;
    if (previousRole === role) {
      continue;
    }

    formatted.push({
      role,
      parts: [{ text }],
    });
  }

  // History passed to chats.create() should end on a "model" turn
  // because the new incoming message will be the next "user" turn.
  if (formatted.length > 0 && formatted[formatted.length - 1].role === "user") {
    formatted.pop();
  }

  return formatted;
}

/**
 * Translates parsed Gemini SDK errors into accurate, friendly messages
 * without ever leaking API keys or internal server details.
 */
function getFriendlyErrorDetails(parsed: ParsedGeminiError): {
  status: number;
  message: string;
} {
  const { httpStatus, errorCode, reason, sanitizedMessage } = parsed;
  const lowerMessage = sanitizedMessage.toLowerCase();
  const configLocation = getConfigLocationLabel();
  const diagnosticTag = `(${httpStatus} ${errorCode}${reason ? ` / ${reason}` : ""})`;

  if (
    reason === "API_KEY_HTTP_REFERRER_BLOCKED" ||
    reason === "API_KEY_IP_ADDRESS_BLOCKED" ||
    lowerMessage.includes("referer") ||
    lowerMessage.includes("referrer") ||
    lowerMessage.includes("ip address")
  ) {
    return {
      status: 403,
      message: `Google Gemini blocked this server request because of API key restrictions ${diagnosticTag}. Remove HTTP referrer or IP restrictions on the key so server requests from Vercel are allowed.`,
    };
  }

  if (
    reason === "API_KEY_INVALID" ||
    httpStatus === 401 ||
    lowerMessage.includes("api key not valid") ||
    lowerMessage.includes("api_key_invalid")
  ) {
    return {
      status: 401,
      message: `CampusAssist could not authenticate with Google Gemini ${diagnosticTag}. Please check that GEMINI_API_KEY in ${configLocation} is a valid Google AI Studio key for the right Vercel environment (Production/Preview).`,
    };
  }

  if (
    httpStatus === 403 ||
    errorCode === "PERMISSION_DENIED" ||
    lowerMessage.includes("permission") ||
    lowerMessage.includes("unauthorized") ||
    lowerMessage.includes("leaked")
  ) {
    return {
      status: 403,
      message: `Google Gemini denied permission for this request ${diagnosticTag}. Please verify that GEMINI_API_KEY in ${configLocation} is active, enabled for the Generative Language API, and not restricted or revoked.`,
    };
  }

  if (
    httpStatus === 404 ||
    errorCode === "NOT_FOUND" ||
    lowerMessage.includes("not found")
  ) {
    return {
      status: 502,
      message: `The configured Gemini AI model was not found or is unavailable for this API key ${diagnosticTag}.`,
    };
  }

  if (
    httpStatus === 503 ||
    errorCode === "UNAVAILABLE" ||
    lowerMessage.includes("high demand") ||
    lowerMessage.includes("unavailable")
  ) {
    return {
      status: 503,
      message:
        "CampusAssist is experiencing high demand right now and both AI models are temporarily busy. Please wait a few seconds and try again.",
    };
  }

  if (
    httpStatus === 429 ||
    errorCode === "RESOURCE_EXHAUSTED" ||
    lowerMessage.includes("quota") ||
    lowerMessage.includes("rate")
  ) {
    return {
      status: 429,
      message:
        "CampusAssist is receiving too many requests right now. Please wait a few seconds and try again.",
    };
  }

  if (httpStatus === 400) {
    return {
      status: 400,
      message: `Your message could not be processed ${diagnosticTag}. Please try rephrasing your question.`,
    };
  }

  return {
    status: 502,
    message: `Sorry, CampusAssist had trouble reaching the AI service ${diagnosticTag}. Please try again in a moment.`,
  };
}

/**
 * POST /api/chat
 * Receives the student's message and conversation history from the frontend,
 * retrieves verified FAQ context on the server (if data/parul-university-faq.txt exists),
 * calls Google Gemini Developer API safely on the server with retries and fallback,
 * and returns the AI reply + sources.
 */
export async function POST(request: Request) {
  const apiKey = readServerApiKey();
  const hasGeminiApiKey = apiKey.length > 0;

  try {
    // 1. Check whether GEMINI_API_KEY exists on the server without displaying its value
    if (!hasGeminiApiKey) {
      console.error("[CampusAssist /api/chat] Missing GEMINI_API_KEY", {
        hasGeminiApiKey: false,
        errorName: "MissingApiKeyError",
        httpStatus: 500,
        errorCode: "MISSING_ENV_VAR",
        sanitizedMessage: "GEMINI_API_KEY is not configured on the server.",
      });

      return NextResponse.json(
        {
          error: `GEMINI_API_KEY is missing on the server. Please add it to ${getConfigLocationLabel()} and redeploy or restart the server.`,
        },
        { status: 500 }
      );
    }

    // 2. Parse and validate the incoming JSON body
    let body: { message?: unknown; history?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request format. Please send JSON data." },
        { status: 400 }
      );
    }

    const message =
      typeof body.message === "string" ? body.message.trim() : "";

    if (!message) {
      return NextResponse.json(
        { error: "Please enter a message before sending." },
        { status: 400 }
      );
    }

    if (message.length > 4000) {
      return NextResponse.json(
        {
          error:
            "Your message is too long. Please keep it under 4,000 characters.",
        },
        { status: 400 }
      );
    }

    // 3. Retrieve verified university FAQ entries on the server (if present)
    const kbResult = await retrieveKnowledgeBaseContext(message);

    // If a knowledge base file is active and nothing matches, avoid guessing
    if (kbResult.knowledgeBaseAvailable && kbResult.entries.length === 0) {
      return NextResponse.json({
        reply: UNAVAILABLE_KB_RESPONSE,
        sources: [],
        knowledgeBaseLoaded: true,
      });
    }

    const systemInstruction = kbResult.knowledgeBaseAvailable
      ? buildGroundedSystemInstruction(
          kbResult.entries.map((entry) => entry.content)
        )
      : GENERAL_SYSTEM_INSTRUCTION;

    // 4. Build conversation history for multi-turn chat
    const history = buildGeminiHistory(body.history);

    // 5. Initialize the official @google/genai client locked to the Gemini Developer API.
    // retryOptions.attempts = 1 prevents the SDK's internal 5-attempt / 60s retry loop
    // from exhausting Vercel serverless timeouts before our backup model runs.
    const ai = new GoogleGenAI({
      apiKey,
      vertexai: false,
      httpOptions: {
        baseUrl: GEMINI_DEVELOPER_API_URL,
        retryOptions: {
          attempts: 1,
        },
      },
    });

    // 6. Send the student's new message with exponential-backoff retries & backup fallback
    const { replyText, modelUsed, attemptsUsed } =
      await generateReplyWithFallback({
        ai,
        history,
        systemInstruction,
        message,
      });

    if (!replyText) {
      console.error("[CampusAssist /api/chat] Empty Gemini response", {
        hasGeminiApiKey,
        model: modelUsed,
        errorName: "EmptyResponseError",
        httpStatus: 502,
        errorCode: "EMPTY_RESPONSE",
        sanitizedMessage: "Gemini returned an empty response.",
      });

      return NextResponse.json(
        {
          error:
            "CampusAssist received an empty response. Please try asking your question again.",
        },
        { status: 502 }
      );
    }

    // Log which model succeeded without exposing any API keys or secrets
    console.info("[CampusAssist /api/chat] Response generated", {
      model: modelUsed,
      usedBackupModel: modelUsed !== PRIMARY_GEMINI_MODEL,
      attemptsUsed,
    });

    return NextResponse.json({
      reply: replyText,
      sources: kbResult.sources,
      knowledgeBaseLoaded: kbResult.knowledgeBaseAvailable,
    });
  } catch (error) {
    const parsedError = parseGeminiError(error);

    // Safe server-side diagnostic logging (never logs API keys, auth headers, or request headers)
    console.error("[CampusAssist /api/chat] Gemini SDK error", {
      hasGeminiApiKey,
      errorName: parsedError.errorName,
      httpStatus: parsedError.httpStatus,
      errorCode: parsedError.errorCode,
      reason: parsedError.reason || undefined,
      sanitizedMessage: parsedError.sanitizedMessage,
    });

    const friendly = getFriendlyErrorDetails(parsedError);
    return NextResponse.json(
      { error: friendly.message },
      { status: friendly.status }
    );
  }
}
