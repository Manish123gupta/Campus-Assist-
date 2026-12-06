import { CampusAssistLogo } from "@/components/CampusAssistLogo";

/**
 * Animated loading indicator shown while CampusAssist checks context
 * and waits for Google Gemini to generate a reply.
 */
export function TypingIndicator() {
  return (
    <div
      className="flex items-start gap-3 animate-fade-in"
      role="status"
      aria-live="polite"
      aria-label="CampusAssist is generating a response"
    >
      <div className="mt-0.5 shrink-0">
        <CampusAssistLogo size="sm" />
      </div>

      <div className="rounded-2xl rounded-bl-sm border border-blue-100 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-bounce [animation-delay:-0.3s]" />
            <span className="h-2 w-2 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.15s]" />
            <span className="h-2 w-2 rounded-full bg-blue-400 animate-bounce" />
          </div>
          <span className="text-xs font-medium text-slate-600">
            CampusAssist is thinking...
          </span>
        </div>
      </div>
    </div>
  );
}
