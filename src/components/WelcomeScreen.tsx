import { ArrowUpRight, Info, ShieldCheck } from "lucide-react";
import { CampusAssistLogo } from "@/components/CampusAssistLogo";
import { TopicIcon } from "@/components/TopicIcon";
import { SUGGESTED_TOPICS, WELCOME_MESSAGE } from "@/data/sampleResponses";
import { SuggestedTopic } from "@/types/chat";

interface WelcomeScreenProps {
  /** Triggered when the student clicks one of the 6 suggested topic buttons */
  onSelectTopic: (topic: SuggestedTopic) => void;
  /** Opens the About CampusAssist dialog */
  onOpenAbout: () => void;
  /** Prevents duplicate clicks while Gemini is responding */
  isTyping: boolean;
}

/**
 * Initial welcome view shown when starting a new chat.
 * Displays the CampusAssist logo, exact welcome message, 6 suggested topic cards,
 * and a quick link to About CampusAssist.
 */
export function WelcomeScreen({
  onSelectTopic,
  onOpenAbout,
  isTyping,
}: WelcomeScreenProps) {
  return (
    <div className="mx-auto my-auto flex w-full max-w-4xl flex-col items-center px-4 py-6 sm:px-6 sm:py-10 animate-fade-in">
      {/* University Helpdesk Pill */}
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-800">
        <span className="h-2 w-2 rounded-full bg-blue-600" />
        Parul University • AI Student Helpdesk
      </div>

      {/* CampusAssist Logo */}
      <CampusAssistLogo size="lg" />

      {/* Exact Welcome Message */}
      <h1 className="mt-4 whitespace-pre-line text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        {WELCOME_MESSAGE}
      </h1>

      <p className="mt-2.5 max-w-xl text-center text-sm leading-relaxed text-slate-600 sm:text-base">
        Pick a suggested topic below to start a conversation, or ask your own
        question in the message box.
      </p>

      {/* Quick Trust & About Row */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
          <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
          Verified &amp; Privacy-Safe
        </span>
        <button
          type="button"
          onClick={onOpenAbout}
          className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-blue-700 shadow-2xs transition hover:bg-blue-50"
        >
          <Info className="h-3.5 w-3.5" />
          About CampusAssist
        </button>
      </div>

      {/* 6 Suggested Question Buttons */}
      <div className="mt-7 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SUGGESTED_TOPICS.map((topic) => (
          <button
            key={topic.id}
            type="button"
            disabled={isTyping}
            onClick={() => onSelectTopic(topic)}
            className="group flex flex-col justify-between rounded-2xl border border-blue-100 bg-white p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md hover:shadow-blue-900/5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100 transition group-hover:bg-blue-600 group-hover:text-white">
                <TopicIcon name={topic.iconName} className="h-5 w-5" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-blue-600" />
            </div>

            <div className="mt-3">
              <h2 className="text-sm font-bold text-slate-900 group-hover:text-blue-700">
                {topic.label}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {topic.description}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
