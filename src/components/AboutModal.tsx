"use client";

import { useEffect } from "react";
import { BookCheck, ShieldCheck, Sparkles, X } from "lucide-react";
import { CampusAssistLogo } from "@/components/CampusAssistLogo";

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Accessible "About CampusAssist" dialog explaining the application's
 * purpose, capabilities, technology stack, and privacy safeguards.
 */
export function AboutModal({ isOpen, onClose }: AboutModalProps) {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-campusassist-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative z-10 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-blue-100 bg-white p-5 shadow-2xl sm:p-7 animate-fade-in">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <CampusAssistLogo size="md" showText />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close About CampusAssist"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-slate-600">
          <div>
            <h2
              id="about-campusassist-title"
              className="text-lg font-bold text-slate-900"
            >
              About CampusAssist
            </h2>
            <p className="mt-1.5">
              <strong>CampusAssist</strong> is an AI-powered student helpdesk
              web application built for <strong>Parul University</strong>{" "}
              students and applicants. It helps answer questions across
              Admissions, Placements, Exams, Fees, Student Services, and
              University Information in a clean, accessible chat dashboard.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5">
              <Sparkles className="h-4 w-4 text-blue-700" />
              <p className="mt-2 text-xs font-bold text-slate-900">
                Multi-Turn AI Chat
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Remembers conversation context and saves recent chats locally in
                your browser.
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5">
              <BookCheck className="h-4 w-4 text-blue-700" />
              <p className="mt-2 text-xs font-bold text-slate-900">
                Verified Grounding
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Supports server-side FAQ retrieval with source references and
                never invents official facts.
              </p>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5">
              <ShieldCheck className="h-4 w-4 text-blue-700" />
              <p className="mt-2 text-xs font-bold text-slate-900">
                Private by Design
              </p>
              <p className="mt-1 text-xs text-slate-600">
                API keys stay strictly on the Next.js server via{" "}
                <code>process.env.GEMINI_API_KEY</code>.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Technology Stack
            </p>
            <p className="mt-1.5 text-xs text-slate-600">
              Next.js (App Router) • React • TypeScript • Tailwind CSS • Google
              GenAI SDK (<code>@google/genai</code>)
            </p>
          </div>

          <p className="text-xs text-slate-500">
            Note: Always verify critical deadlines, fee amounts, exam schedules,
            and official circulars directly on Parul University&apos;s official
            website or student portal.
          </p>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
