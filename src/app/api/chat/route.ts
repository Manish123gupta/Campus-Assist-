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
 * Currently supported, cost-effective Gemini text model.
 * Runs exclusively on the server inside this API route.
 */
const GEMINI_MODEL = "gemini-3.1-flash-lite";

/**
 * Official Gemini Developer API endpoint (never Vertex AI).
 */
const GEMINI_DEVELOPER_API_URL = "https://generativelanguage.googleapis.com";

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
      message: `The configured Gemini AI model (${GEMINI_MODEL}) was not found or is unavailable for this API key ${diagnosticTag}.`,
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
 * calls Google Gemini Developer API safely on the server, and returns the AI reply + sources.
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

    // 5. Initialize the official @google/genai client locked to the Gemini Developer API
    // Explicitly setting vertexai: false prevents GOOGLE_GENAI_USE_VERTEXAI or
    // GOOGLE_GENAI_USE_ENTERPRISE environment variables from switching to Vertex AI.
    const ai = new GoogleGenAI({
      apiKey,
      vertexai: false,
      httpOptions: {
        baseUrl: GEMINI_DEVELOPER_API_URL,
      },
    });

    const chat = ai.chats.create({
      model: GEMINI_MODEL,
      history,
      config: {
        systemInstruction,
      },
    });

    // 6. Send the student's new message and wait for Gemini's reply
    const response = await chat.sendMessage({ message });
    const replyText = response.text?.trim();

    if (!replyText) {
      console.error("[CampusAssist /api/chat] Empty Gemini response", {
        hasGeminiApiKey,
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
