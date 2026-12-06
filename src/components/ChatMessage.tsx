import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  User,
} from "lucide-react";
import { CampusAssistLogo } from "@/components/CampusAssistLogo";
import {
  ChatMessage as ChatMessageType,
  FeedbackRating,
} from "@/types/chat";

interface ChatMessageProps {
  message: ChatMessageType;
  /** Saves thumbs up / thumbs down feedback for an AI response */
  onFeedback?: (messageId: string, rating: FeedbackRating) => void;
  /** Retries a failed prompt directly from an error bubble */
  onRetry?: (messageId: string, promptText: string) => void;
  /** Disables retry while another request is in flight */
  isBusy?: boolean;
}

/**
 * Renders a single chat bubble—blue on the right for the student,
 * crisp white with sources & feedback controls on the left for CampusAssist,
 * and a friendly error card with Retry when a request fails.
 */
export function ChatMessage({
  message,
  onFeedback,
  onRetry,
  isBusy = false,
}: ChatMessageProps) {
  const isUser = message.sender === "user";

  if (isUser) {
    return (
      <div className="flex items-end justify-end gap-2.5 animate-fade-in">
        <div className="min-w-0 max-w-[85%] sm:max-w-[75%] lg:max-w-[68%]">
          <div className="rounded-2xl rounded-br-sm bg-gradient-to-br from-blue-600 to-blue-700 px-4 py-3 text-sm leading-relaxed text-white shadow-sm shadow-blue-900/10">
            <p className="whitespace-pre-line break-words">{message.text}</p>
          </div>
          <p className="mt-1 text-right text-[11px] font-medium text-slate-400">
            You • {message.timestamp}
          </p>
        </div>

        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 ring-1 ring-blue-200"
          aria-hidden="true"
        >
          <User className="h-4 w-4" />
        </div>
      </div>
    );
  }

  if (message.isError) {
    return (
      <div className="flex items-start gap-3 animate-fade-in" role="alert">
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 ring-1 ring-rose-200"
          aria-hidden="true"
        >
          <AlertCircle className="h-4 w-4" />
        </div>

        <div className="min-w-0 max-w-[88%] sm:max-w-[78%] lg:max-w-[72%]">
          <div className="rounded-2xl rounded-bl-sm border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm leading-relaxed text-rose-900 shadow-sm">
            <span className="mb-1.5 inline-block rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
              Connection Notice
            </span>
            <p className="whitespace-pre-line break-words">{message.text}</p>

            {message.retryPrompt && onRetry && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRetry(message.id, message.retryPrompt!)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-400">
            CampusAssist • {message.timestamp}
          </p>
        </div>
      </div>
    );
  }

  const currentFeedback = message.feedback ?? null;
  const hasSources = Boolean(message.sources && message.sources.length > 0);

  return (
    <div className="flex items-start gap-3 animate-fade-in">
      <div className="mt-0.5 shrink-0">
        <CampusAssistLogo size="sm" />
      </div>

      <div className="min-w-0 max-w-[88%] sm:max-w-[78%] lg:max-w-[72%]">
        <div className="rounded-2xl rounded-bl-sm border border-blue-100 bg-white px-4 py-3.5 text-sm leading-relaxed text-slate-700 shadow-sm">
          {message.topicLabel && (
            <span className="mb-2 inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200/70">
              {message.topicLabel}
            </span>
          )}

          <p className="whitespace-pre-line break-words">{message.text}</p>

          {/* Verified Knowledge-Base Source References */}
          {hasSources && (
            <div className="mt-3.5 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                <BookOpen className="h-3.5 w-3.5 text-blue-700" />
                <span>Verified Knowledge Base Sources</span>
              </div>

              <ul className="mt-2 space-y-2">
                {message.sources!.map((source, index) => (
                  <li
                    key={`${source.title}-${index}`}
                    className="rounded-lg border border-blue-100/80 bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {source.title}
                      </span>
                      {source.url && (
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 font-semibold text-blue-700 hover:underline"
                        >
                          <span>Official Link</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500 break-words">
                      {source.excerpt}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Timestamp & Feedback Buttons */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-0.5">
          <p className="text-[11px] font-medium text-slate-400">
            CampusAssist • {message.timestamp}
          </p>

          {onFeedback && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Helpful response (thumbs up)"
                aria-pressed={currentFeedback === "up"}
                onClick={() =>
                  onFeedback(
                    message.id,
                    currentFeedback === "up" ? null : "up"
                  )
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                  currentFeedback === "up"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-500 hover:border-blue-200 hover:text-blue-700"
                }`}
              >
                <ThumbsUp className="h-3 w-3" />
                <span className="sr-only sm:not-sr-only">Helpful</span>
              </button>

              <button
                type="button"
                aria-label="Not helpful response (thumbs down)"
                aria-pressed={currentFeedback === "down"}
                onClick={() =>
                  onFeedback(
                    message.id,
                    currentFeedback === "down" ? null : "down"
                  )
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                  currentFeedback === "down"
                    ? "border-rose-300 bg-rose-50 text-rose-700"
                    : "border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:text-rose-700"
                }`}
              >
                <ThumbsDown className="h-3 w-3" />
                <span className="sr-only sm:not-sr-only">Needs work</span>
              </button>

              {currentFeedback && (
                <span className="text-[11px] font-medium text-slate-500">
                  Thanks for your feedback!
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
