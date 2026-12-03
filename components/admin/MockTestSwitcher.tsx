"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { MockTestSiblingOption } from "@/lib/admin/mock-test-siblings";

type MockTestMode = "edit" | "questions" | "preview";

function buildTargetHref(mockTestId: string, mode: MockTestMode, returnTo: string) {
  const encodedReturn = encodeURIComponent(returnTo);
  if (mode === "edit") return `/admin/mock-tests/${mockTestId}/edit?returnTo=${encodedReturn}`;
  if (mode === "preview") return `/admin/mock-tests/${mockTestId}/preview?returnTo=${encodedReturn}`;
  return `/admin/mock-tests/${mockTestId}/questions?returnTo=${encodedReturn}`;
}

export function MockTestSwitcher({
  currentId,
  siblings,
  mode,
  returnTo,
}: {
  currentId: string;
  siblings: MockTestSiblingOption[];
  mode: MockTestMode;
  returnTo: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (siblings.length <= 1) return null;

  const currentIndex = siblings.findIndex((item) => item.id === currentId);
  if (currentIndex === -1) return null;

  const prevTest = currentIndex > 0 ? siblings[currentIndex - 1] : null;
  const nextTest = currentIndex < siblings.length - 1 ? siblings[currentIndex + 1] : null;

  return (
    <nav
      aria-label="Switch mock test in this series"
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-2xs"
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
        <span className="text-[10px] font-black uppercase tracking-[0.14em] text-teal-800">
          Switch Test
        </span>
        <span className="text-slate-300" aria-hidden="true">
          ·
        </span>
        <label htmlFor="admin-mock-test-switcher" className="sr-only">
          Jump to mock test
        </label>
        <select
          id="admin-mock-test-switcher"
          value={currentId}
          disabled={isPending}
          onChange={(event) => {
            const targetId = event.target.value;
            if (!targetId || targetId === currentId) return;
            const href = buildTargetHref(targetId, mode, returnTo);
            startTransition(() => {
              router.push(href);
            });
          }}
          className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-900 outline-none transition focus:border-teal-600 focus:bg-white disabled:opacity-60"
        >
          {siblings.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label} ({item.status === "published" ? "Published" : item.status === "archived" ? "Hidden" : "Draft"})
            </option>
          ))}
        </select>
        {isPending && (
          <span className="text-[11px] font-semibold text-teal-700" role="status" aria-live="polite">
            Switching…
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {prevTest ? (
          <Link
            href={buildTargetHref(prevTest.id, mode, returnTo)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-950"
          >
            ← {prevTest.label}
          </Link>
        ) : (
          <span className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-400">
            ← Prev
          </span>
        )}
        {nextTest ? (
          <Link
            href={buildTargetHref(nextTest.id, mode, returnTo)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-950"
          >
            {nextTest.label} →
          </Link>
        ) : (
          <span className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-400">
            Next →
          </span>
        )}
      </div>
    </nav>
  );
}
