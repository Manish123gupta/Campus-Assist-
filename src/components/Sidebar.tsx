import {
  Info,
  MessageSquare,
  MessageSquarePlus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { CampusAssistLogo } from "@/components/CampusAssistLogo";
import { TopicIcon } from "@/components/TopicIcon";
import { SUGGESTED_TOPICS } from "@/data/sampleResponses";
import { ChatSession, SuggestedTopic } from "@/types/chat";

interface SidebarProps {
  /** Whether the mobile slide-over menu is open */
  isOpen: boolean;
  /** Closes the mobile slide-over menu */
  onClose: () => void;
  /** Starts a fresh conversation while keeping saved history */
  onNewChat: () => void;
  /** Saved chat sessions shown in the Recent Chats list */
  sessions: ChatSession[];
  /** Currently active chat session ID */
  activeSessionId: string | null;
  /** Switches to a saved chat session */
  onSelectSession: (sessionId: string) => void;
  /** Deletes a single saved chat session */
  onDeleteSession: (sessionId: string) => void;
  /** Sends a suggested topic question when clicked */
  onSelectTopic: (topic: SuggestedTopic) => void;
  /** Opens the About CampusAssist modal */
  onOpenAbout: () => void;
  /** Disables starting a new topic while CampusAssist is typing */
  isTyping: boolean;
}

/**
 * University dashboard sidebar with CampusAssist branding, New Chat button,
 * Recent Chats history, quick-access topics, and About CampusAssist link.
 */
export function Sidebar({
  isOpen,
  onClose,
  onNewChat,
  sessions,
  activeSessionId,
  onSelectSession,
  onDeleteSession,
  onSelectTopic,
  onOpenAbout,
  isTyping,
}: SidebarProps) {
  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-blue-950 via-blue-900 to-blue-950 text-white">
      {/* Top Branding */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <CampusAssistLogo size="md" showText variant="light" />
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-blue-200 transition hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* New Chat Button */}
      <div className="px-4 pt-4">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onClose();
          }}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-900 shadow-sm transition hover:bg-blue-50 active:scale-[0.99]"
        >
          <MessageSquarePlus className="h-4 w-4 text-blue-700" />
          New Chat
        </button>
      </div>

      {/* Scrollable Recent Chats + Helpdesk Topics */}
      <div className="mt-5 flex-1 space-y-6 overflow-y-auto px-4 pb-4">
        {/* Saved Chat History */}
        <div>
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-blue-200/80">
            Chat History
          </p>

          {sessions.length === 0 ? (
            <p className="mt-2 px-2 text-xs text-blue-200/70">
              Your conversations will appear here automatically.
            </p>
          ) : (
            <ul className="mt-2 space-y-1" aria-label="Chat history">
              {sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <li key={session.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(session.id);
                        onClose();
                      }}
                      className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                        isActive
                          ? "bg-white/15 text-white ring-1 ring-white/20"
                          : "text-blue-100/90 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <MessageSquare className="h-4 w-4 shrink-0 text-blue-300" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">
                          {session.title}
                        </p>
                        <p className="text-[10px] text-blue-200/70">
                          {session.updatedAt}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Delete chat ${session.title}`}
                      className="rounded-lg p-1.5 text-blue-200/60 transition hover:bg-white/10 hover:text-rose-200 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Suggested Helpdesk Topics */}
        <div>
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-blue-200/80">
            Quick Topics
          </p>

          <nav className="mt-2 space-y-1" aria-label="Helpdesk topics">
            {SUGGESTED_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                disabled={isTyping}
                onClick={() => {
                  onSelectTopic(topic);
                  onClose();
                }}
                className="group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-blue-100 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-200 transition group-hover:bg-blue-500/30 group-hover:text-white">
                  <TopicIcon name={topic.iconName} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-xs font-medium">
                  {topic.label}
                </span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Footer: About CampusAssist & AI Status */}
      <div className="space-y-2.5 border-t border-white/10 p-4">
        <button
          type="button"
          onClick={() => {
            onOpenAbout();
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-left text-xs font-semibold text-blue-100 transition hover:bg-white/15 hover:text-white"
        >
          <Info className="h-4 w-4 text-blue-300" />
          <span>About CampusAssist</span>
        </button>

        <div className="rounded-xl bg-white/10 p-3 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-100">
            <Sparkles className="h-3.5 w-3.5 text-blue-300" />
            <span>Gemini AI Connected</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-blue-200/85">
            Secure server-side AI with anti-hallucination guardrails. Always
            verify official circulars on the university portal.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-72 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
