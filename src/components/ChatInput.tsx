import { FormEvent, KeyboardEvent } from "react";
import { SendHorizontal } from "lucide-react";
import { SUGGESTED_TOPICS } from "@/data/sampleResponses";
import { SuggestedTopic } from "@/types/chat";

interface ChatInputProps {
  /** Current text typed by the student */
  value: string;
  /** Updates the input text state */
  onChange: (value: string) => void;
  /** Sends the current message */
  onSend: () => void;
  /** Shows quick-topic chips when a conversation has already started */
  showQuickTopics: boolean;
  /** Triggered when clicking a quick-topic chip */
  onSelectTopic: (topic: SuggestedTopic) => void;
  /** Disables sending while CampusAssist is typing */
  isTyping: boolean;
}

/**
 * Bottom chat input bar with Enter-to-send support and a Send button.
 */
export function ChatInput({
  value,
  onChange,
  onSend,
  showQuickTopics,
  onSelectTopic,
  isTyping,
}: ChatInputProps) {
  const canSend = value.trim().length > 0 && !isTyping;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSend) {
      onSend();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Send on Enter, allow new lines with Shift + Enter
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSend) {
        onSend();
      }
    }
  }

  return (
    <div className="border-t border-blue-100 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6 sm:py-4">
      <div className="mx-auto max-w-4xl">
        {/* Compact topic chips shown once chatting starts */}
        {showQuickTopics && (
          <div className="mb-2.5 flex items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 text-[11px] font-semibold text-slate-400">
              Quick topics:
            </span>
            {SUGGESTED_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                disabled={isTyping}
                onClick={() => onSelectTopic(topic)}
                className="shrink-0 rounded-full border border-blue-200 bg-blue-50/70 px-3 py-1 text-xs font-medium text-blue-800 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {topic.label}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-2 rounded-2xl border border-blue-200 bg-slate-50/70 p-2 shadow-xs transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/20"
        >
          <label htmlFor="campusassist-input" className="sr-only">
            Type your message to CampusAssist
          </label>
          <textarea
            id="campusassist-input"
            rows={1}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask CampusAssist about admissions, exams, fees, placements..."
            className="max-h-32 min-h-[42px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          >
            <span className="hidden sm:inline">Send</span>
            <SendHorizontal className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-2 text-center text-[11px] text-slate-400">
          Powered by Google Gemini • Press{" "}
          <kbd className="font-semibold">Enter</kbd> to send • Verify official
          university notices for live dates &amp; fees
        </p>
      </div>
    </div>
  );
}
