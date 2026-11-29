"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const loadDialog = () =>
  import("@/components/questions/ReportQuestionDialog").then((module) => module.ReportQuestionDialog);

const ReportQuestionDialog = dynamic(
  loadDialog,
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-50 grid place-items-center bg-[#0a2922]/70 px-4">
        <p role="status" className="rounded-2xl bg-white px-5 py-4 text-sm font-bold text-slate-700 shadow-xl">
          Preparing report form…
        </p>
      </div>
    ),
  },
);

export function ReportQuestionButton({
  questionId,
  attemptId = null,
  mockTestId = null,
  className = "",
}: {
  questionId: string;
  attemptId?: string | null;
  mockTestId?: string | null;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Preload report dialog chunk in idle time so clicking 'Report issue' opens instantly
    if (typeof window !== "undefined") {
      const win = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === "function") {
        const id = win.requestIdleCallback(() => void loadDialog(), { timeout: 3000 });
        return () => win.cancelIdleCallback?.(id);
      }
      const timer = setTimeout(() => void loadDialog(), 1200);
      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onMouseEnter={() => void loadDialog()}
        onTouchStart={() => void loadDialog()}
        onFocus={() => void loadDialog()}
        className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-600 transition hover:border-amber-300 hover:text-amber-800 sm:px-3 sm:py-2.5 sm:text-sm ${className}`}
      >
        Report issue
      </button>
      {open && <ReportQuestionDialog questionId={questionId} attemptId={attemptId} mockTestId={mockTestId} onClose={() => setOpen(false)} />}
    </>
  );
}
