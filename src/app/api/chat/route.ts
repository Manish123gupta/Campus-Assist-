import { Content, GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { retrieveKnowledgeBaseContext } from "@/lib/knowledgeBase";
import { ChatHistoryItem } from "@/types/chat";

/**
 * Currently supported, cost-effective Gemini text model.
 * Runs exclusively on the server inside this API route.
 */
const GEMINI_MODEL = "gemini-3.1-flash-lite";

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
 * Translates technical Gemini SDK errors into friendly messages
 * without ever leaking API keys or internal server details.
 */
function getFriendlyErrorDetails(error: unknown): {
  status: number;
  message: string;
} {
  const errObj = error as { status?: number; message?: string } | null;
  const statusCode = typeof errObj?.status === "number" ? errObj.status : 500;
  const rawMessage =
    typeof errObj?.message === "string" ? errObj.message.toLowerCase() : "";

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    rawMessage.includes("api key") ||
    rawMessage.includes("permission") ||
    rawMessage.includes("unauthorized")
  ) {
    return {
      status: 401,
      message:
        "CampusAssist could not authenticate with Google Gemini. Please check that GEMINI_API_KEY in your .env.local file is valid.",
    };
  }

  if (
    statusCode === 429 ||
    rawMessage.includes("quota") ||
    rawMessage.includes("rate")
  ) {
    return {
      status: 429,
      message:
        "CampusAssist is receiving too many requests right now. Please wait a few seconds and try again.",
    };
  }

  if (statusCode === 400) {
    return {
      status: 400,
      message:
        "Your message could not be processed. Please try rephrasing your question.",
    };
  }

  return {
    status: 502,
    message:
      "Sorry, CampusAssist had trouble reaching the AI service. Please try again in a moment.",
  };
}

/**
 * POST /api/chat
 * Receives the student's message and conversation history from the frontend,
 * retrieves verified FAQ context on the server (if data/parul-university-faq.txt exists),
 * calls Google Gemini safely on the server, and returns the AI reply + sources.
 */
export async function POST(request: Request) {
  try {
    // 1. Read the secret API key from server-side environment variables
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is missing on the server. Please add it to your .env.local file and restart the server.",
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

    // 5. Initialize the official @google/genai client on the server
    const ai = new GoogleGenAI({ apiKey });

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
    const friendly = getFriendlyErrorDetails(error);
    return NextResponse.json(
      { error: friendly.message },
      { status: friendly.status }
    );
  }
}
