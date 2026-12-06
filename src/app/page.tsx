"use client";

import { useEffect, useRef, useState } from "react";
import { Info, Menu, MessageSquarePlus, Trash2 } from "lucide-react";
import { AboutModal } from "@/components/AboutModal";
import { CampusAssistLogo } from "@/components/CampusAssistLogo";
import { ChatInput } from "@/components/ChatInput";
import { ChatMessage } from "@/components/ChatMessage";
import { Sidebar } from "@/components/Sidebar";
import { TypingIndicator } from "@/components/TypingIndicator";
import { WelcomeScreen } from "@/components/WelcomeScreen";
import {
  ChatApiResponse,
  ChatHistoryItem,
  ChatMessage as ChatMessageType,
  ChatSession,
  FeedbackRating,
  SuggestedTopic,
} from "@/types/chat";

const STORAGE_KEY = "campusassist_sessions_v1";
const MAX_SAVED_SESSIONS = 15;

/**
 * Formats the current time like "10:30 AM" for chat message timestamps.
 */
function getCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Formats a short session date/time label for the Chat History sidebar.
 */
function getSessionTimeLabel(): string {
  return new Date().toLocaleDateString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Creates a concise sidebar title from the student's first message.
 */
function createSessionTitle(firstMessage: string): string {
  const cleaned = firstMessage.replace(/\s+/g, " ").trim();
  return cleaned.length > 36 ? `${cleaned.slice(0, 33)}...` : cleaned;
}

/**
 * Converts our chat bubbles into the conversation history format
 * expected by the /api/chat backend endpoint.
 * Error bubbles are skipped so failed turns do not confuse Gemini.
 */
function buildHistoryPayload(messages: ChatMessageType[]): ChatHistoryItem[] {
  return messages
    .filter((msg) => !msg.isError)
    .map((msg) => ({
      role: msg.sender === "user" ? "user" : "model",
      text: msg.text,
    }));
}

/**
 * Reads saved chat sessions safely from localStorage.
 */
function loadSavedSessions(): ChatSession[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatSession[]) : [];
  } catch {
    return [];
  }
}

/**
 * Main CampusAssist page.
 * Manages active chat messages, saved chat history, Gemini API requests,
 * source references, response feedback, and the About CampusAssist modal.
 */
export default function HomePage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  // Used to auto-scroll smoothly to the newest chat bubble
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  // Lets us cancel an in-flight API call if the user starts a New Chat
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const saved = loadSavedSessions();
    if (saved.length > 0) {
      queueMicrotask(() => setSessions(saved));
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  /**
   * Saves updated messages into the active session (or creates a new session)
   * and persists the recent chat list to localStorage.
   */
  function persistMessages(
    updatedMessages: ChatMessageType[],
    sessionIdOverride?: string
  ) {
    const targetId = sessionIdOverride ?? activeSessionId;
    if (!targetId || updatedMessages.length === 0) {
      return;
    }

    const firstUserMsg = updatedMessages.find((m) => m.sender === "user");
    const sessionTitle = firstUserMsg
      ? createSessionTitle(firstUserMsg.text)
      : "CampusAssist Chat";

    setSessions((previous) => {
      const existingIndex = previous.findIndex((s) => s.id === targetId);
      const updatedSession: ChatSession = {
        id: targetId,
        title:
          existingIndex >= 0 ? previous[existingIndex].title : sessionTitle,
        updatedAt: getSessionTimeLabel(),
        messages: updatedMessages,
      };

      const withoutCurrent = previous.filter((s) => s.id !== targetId);
      const nextSessions = [updatedSession, ...withoutCurrent].slice(
        0,
        MAX_SAVED_SESSIONS
      );

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSessions));
      } catch {
        // Ignore storage quota errors so chat keeps working smoothly
      }

      return nextSessions;
    });
  }

  /**
   * Sends a message to POST /api/chat with conversation history,
   * then displays Gemini's reply (with any verified sources) or a friendly error.
   */
  async function sendMessage(
    rawText: string,
    topicLabel?: string,
    options?: { baseMessages?: ChatMessageType[]; sessionId?: string }
  ) {
    const trimmedText = rawText.trim();
    if (!trimmedText || isTyping) {
      return;
    }

    const currentMessages = options?.baseMessages ?? messages;
    const targetSessionId =
      options?.sessionId ?? activeSessionId ?? `chat-${Date.now()}`;

    if (!activeSessionId) {
      setActiveSessionId(targetSessionId);
    }

    const history = buildHistoryPayload(currentMessages);

    const userMessage: ChatMessageType = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: trimmedText,
      timestamp: getCurrentTimeLabel(),
    };

    const messagesWithUser = [...currentMessages, userMessage];
    setMessages(messagesWithUser);
    persistMessages(messagesWithUser, targetSessionId);
    setInputText("");
    setIsTyping(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: trimmedText,
          history,
        }),
        signal: controller.signal,
      });

      let data: ChatApiResponse = {};
      try {
        data = (await response.json()) as ChatApiResponse;
      } catch {
        data = {};
      }

      if (!response.ok || !data.reply) {
        throw new Error(
          data.error ||
            "CampusAssist could not respond right now. Please try again in a moment."
        );
      }

      const assistantMessage: ChatMessageType = {
        id: `assistant-${Date.now()}`,
        sender: "assistant",
        text: data.reply,
        timestamp: getCurrentTimeLabel(),
        topicLabel,
        sources: data.sources ?? [],
        feedback: null,
      };

      const nextMessages = [...messagesWithUser, assistantMessage];
      setMessages(nextMessages);
      persistMessages(nextMessages, targetSessionId);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      const friendlyText =
        error instanceof Error && error.message
          ? error.message
          : "Network issue detected while contacting CampusAssist. Please check your connection and try again.";

      const errorMessage: ChatMessageType = {
        id: `error-${Date.now()}`,
        sender: "assistant",
        text: friendlyText,
        timestamp: getCurrentTimeLabel(),
        isError: true,
        retryPrompt: trimmedText,
      };

      const nextMessages = [...messagesWithUser, errorMessage];
      setMessages(nextMessages);
      persistMessages(nextMessages, targetSessionId);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsTyping(false);
    }
  }

  function handleSelectTopic(topic: SuggestedTopic) {
    void sendMessage(topic.question, topic.label);
  }

  function handleFeedback(messageId: string, rating: FeedbackRating) {
    setMessages((previous) => {
      const updated = previous.map((msg) =>
        msg.id === messageId ? { ...msg, feedback: rating } : msg
      );
      persistMessages(updated);
      return updated;
    });
  }

  function handleRetry(errorMessageId: string, promptText: string) {
    if (isTyping) {
      return;
    }
    // Remove the failed error bubble (and the trailing failed user bubble if present)
    const filtered = messages.filter((msg) => msg.id !== errorMessageId);
    const lastMsg = filtered[filtered.length - 1];
    const baseMessages =
      lastMsg && lastMsg.sender === "user" && lastMsg.text === promptText
        ? filtered.slice(0, -1)
        : filtered;

    void sendMessage(promptText, undefined, {
      baseMessages,
      sessionId: activeSessionId ?? undefined,
    });
  }

  function handleNewChat() {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setActiveSessionId(null);
    setMessages([]);
    setIsTyping(false);
    setInputText("");
  }

  function handleSelectSession(sessionId: string) {
    const found = sessions.find((s) => s.id === sessionId);
    if (!found) {
      return;
    }
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setActiveSessionId(found.id);
    setMessages(found.messages);
    setIsTyping(false);
    setInputText("");
  }

  function handleDeleteSession(sessionId: string) {
    setSessions((previous) => {
      const next = previous.filter((s) => s.id !== sessionId);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });

    if (activeSessionId === sessionId) {
      handleNewChat();
    }
  }

  const hasMessages = messages.length > 0;

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50">
      {/* Left Navigation Sidebar */}
      <Sidebar
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onNewChat={handleNewChat}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onSelectTopic={handleSelectTopic}
        onOpenAbout={() => setIsAboutOpen(true)}
        isTyping={isTyping}
      />

      {/* Right Main Chat Workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-gradient-to-b from-blue-50/50 via-white to-slate-50">
        {/* Top Header Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-blue-100 bg-white/95 px-3 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="rounded-xl border border-blue-100 bg-blue-50/70 p-2 text-blue-800 transition hover:bg-blue-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0 lg:hidden">
              <CampusAssistLogo size="sm" showText />
            </div>

            <div className="hidden items-center gap-2.5 lg:flex">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15" />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Student Helpdesk Assistant
                </p>
                <p className="text-xs text-slate-500">
                  Parul University • Powered by Google Gemini
                </p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAboutOpen(true)}
              aria-label="About CampusAssist"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 sm:px-3"
            >
              <Info className="h-4 w-4 text-blue-600" />
              <span className="hidden sm:inline">About</span>
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              disabled={!hasMessages && !isTyping}
              aria-label="Start new chat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-800 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-45 sm:px-3.5 sm:text-sm"
            >
              {hasMessages ? (
                <MessageSquarePlus className="h-4 w-4 text-blue-600" />
              ) : (
                <Trash2 className="h-4 w-4 text-blue-600" />
              )}
              <span className="hidden xs:inline sm:inline">New Chat</span>
            </button>
          </div>
        </header>

        {/* Scrollable Welcome Screen or Chat Bubbles */}
        <main className="flex-1 overflow-y-auto">
          {!hasMessages ? (
            <div className="flex min-h-full flex-col justify-center">
              <WelcomeScreen
                onSelectTopic={handleSelectTopic}
                onOpenAbout={() => setIsAboutOpen(true)}
                isTyping={isTyping}
              />
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-3.5 py-5 sm:px-6 sm:py-6">
              {messages.map((message) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  onFeedback={handleFeedback}
                  onRetry={handleRetry}
                  isBusy={isTyping}
                />
              ))}

              {isTyping && <TypingIndicator />}

              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Bottom Chat Message Input */}
        <ChatInput
          value={inputText}
          onChange={setInputText}
          onSend={() => void sendMessage(inputText)}
          showQuickTopics={hasMessages}
          onSelectTopic={handleSelectTopic}
          isTyping={isTyping}
        />
      </div>

      {/* About CampusAssist Modal */}
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
    </div>
  );
}
