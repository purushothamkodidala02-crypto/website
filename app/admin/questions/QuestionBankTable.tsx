"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { indiaDateKey } from "@/lib/date";
import {
  LocationFilters,
  type LocationCategory,
  type LocationExam,
  type LocationFilterValue,
  type LocationPaper,
  type LocationSpecialization,
  type LocationSubject,
} from "@/components/admin/LocationFilters";
import { FormattedQuestionText } from "@/components/questions/FormattedQuestionText";
import { PendingButtonContent } from "@/components/feedback/LoadingSpinner";
import type { QuestionLifecycle } from "@/types/question";
import { DeleteQuestionButton } from "./DeleteQuestionButton";
import { bulkDeleteQuestions, bulkMakeQuestionsUnavailable } from "./deleteAction";

export type QuestionBankRow = {
  id: string;
  questionText: string;
  correctAnswer: string;
  isActive: boolean;
  contentLifecycle: QuestionLifecycle;
  reviewOn: string | null;
  expiresOn: string | null;
  categoryId: string;
  examId: string;
  specializationId: string;
  paperId: string;
  subjectId: string;
  examName: string;
  paperName: string;
  subjectName: string;
};

function statusOf(question: QuestionBankRow) {
  const today = indiaDateKey();

  if (!question.isActive) {
    return { label: "Unavailable", className: "bg-slate-200 text-slate-700" };
  }
  if (question.expiresOn && question.expiresOn < today) {
    return { label: "Expired", className: "bg-rose-100 text-rose-800 font-semibold" };
  }
  if (
    question.contentLifecycle === "review" &&
    question.reviewOn &&
    question.reviewOn <= today
  ) {
    return { label: "Review due", className: "bg-amber-100 text-amber-800 font-semibold" };
  }

  // Calculate upcoming expiration countdown
  if (question.contentLifecycle === "expires" && question.expiresOn) {
    const todayDate = new Date(`${today}T00:00:00Z`);
    const expiryDate = new Date(`${question.expiresOn}T00:00:00Z`);
    const diffDays = Math.ceil((expiryDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return { label: "Expires today!", className: "bg-rose-100 text-rose-900 border border-rose-300 font-bold" };
    }
    if (diffDays === 1) {
      return { label: "Expires tomorrow", className: "bg-amber-100 text-amber-900 border border-amber-300 font-bold" };
    }
    if (diffDays <= 7) {
      return { label: `Expires in ${diffDays} days`, className: "bg-amber-100 text-amber-900 border border-amber-300 font-bold" };
    }
    if (diffDays <= 30) {
      return { label: `Expires in ${diffDays}d (${question.expiresOn})`, className: "bg-amber-50 text-amber-800 border border-amber-200 font-medium" };
    }
  }

  return {
    label:
      question.contentLifecycle === "permanent"
        ? "Available"
        : question.contentLifecycle === "review"
          ? `Review ${question.reviewOn}`
          : `Expires ${question.expiresOn}`,
    className:
      question.contentLifecycle === "permanent"
        ? "bg-emerald-100 text-emerald-800"
        : "bg-sky-100 text-sky-800",
  };
}

export function QuestionBankTable({
  categories,
  exams,
  specializations,
  papers,
  subjects,
  initialLocation,
  initialSearch,
  initialPage,
  initialStatus = "all",
}: {
  categories: LocationCategory[];
  exams: LocationExam[];
  specializations: LocationSpecialization[];
  papers: LocationPaper[];
  subjects: LocationSubject[];
  initialLocation: LocationFilterValue;
  initialSearch: string;
  initialPage: number;
  initialStatus?: string;
}) {
  const [location, setLocation] = useState(initialLocation);
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [questions, setQuestions] = useState<QuestionBankRow[]>([]);
  const [page, setPage] = useState(initialPage);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkPending, setBulkPending] = useState<"delete" | "unavailable" | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const pageSize = 50;

  const visibleSubjectIds = useMemo(() => {
    if (!location.categoryId) return [];
    const examIds = new Set(exams.filter((exam) => exam.categoryId === location.categoryId && (!location.examId || exam.id === location.examId)).map((exam) => exam.id));
    const paperIds = new Set(papers.filter((paper) => examIds.has(paper.examId) && (!location.specializationId || paper.specializationId === location.specializationId) && (!location.paperId || paper.id === location.paperId)).map((paper) => paper.id));
    return subjects.filter((subject) => paperIds.has(subject.paperId) && (!location.subjectId || subject.id === location.subjectId)).map((subject) => subject.id);
  }, [exams, location, papers, subjects]);

  const subjectById = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects]);
  const paperById = useMemo(() => new Map(papers.map((paper) => [paper.id, paper])), [papers]);
  const examById = useMemo(() => new Map(exams.map((exam) => [exam.id, exam])), [exams]);
  const specializationById = useMemo(() => new Map(specializations.map((item) => [item.id, item.name])), [specializations]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === location.categoryId),
    [categories, location.categoryId]
  );
  const selectedExam = useMemo(
    () => exams.find((e) => e.id === location.examId),
    [exams, location.examId]
  );
  const selectedPaper = useMemo(
    () => papers.find((p) => p.id === location.paperId),
    [papers, location.paperId]
  );
  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === location.subjectId),
    [subjects, location.subjectId]
  );
  const hasActiveFilters = Boolean(
    location.categoryId ||
    location.examId ||
    location.paperId ||
    location.subjectId ||
    (statusFilter && statusFilter !== "all") ||
    search.trim()
  );

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        if (!location.categoryId || visibleSubjectIds.length === 0) {
          if (active) {
            setQuestions([]);
            setTotal(0);
            setLoadError("");
          }
          return;
        }
        setLoading(true);
        setLoadError("");
        const supabase = createClient();
        const today = indiaDateKey();
        let query = supabase
          .from("questions")
          .select("id, subject_id, question_text, correct_answer, is_active, content_lifecycle, review_on, expires_on", { count: "exact" })
          .in("subject_id", visibleSubjectIds);

        if (statusFilter === "expiring_soon") {
          const futureDate = new Date();
          futureDate.setDate(futureDate.getDate() + 30);
          const futureDateKey = indiaDateKey(futureDate);
          query = query
            .eq("content_lifecycle", "expires")
            .gte("expires_on", today)
            .lte("expires_on", futureDateKey);
        } else if (statusFilter === "expired") {
          query = query.eq("content_lifecycle", "expires").lt("expires_on", today);
        } else if (statusFilter === "review_due") {
          query = query.eq("content_lifecycle", "review").lte("review_on", today);
        } else if (statusFilter === "permanent") {
          query = query.eq("content_lifecycle", "permanent");
        }

        query = query
          .order("created_at", { ascending: false })
          .range((page - 1) * pageSize, page * pageSize - 1);
        const normalizedSearch = search.trim().slice(0, 100);
        if (normalizedSearch) query = query.ilike("question_text", `%${normalizedSearch}%`);
        const { data, count, error } = await query;
        if (!active) return;
        if (error) {
          setQuestions([]);
          setTotal(0);
          setLoadError("Questions could not be loaded. Refresh and try again.");
          setLoading(false);
          return;
        }

        setQuestions((data ?? []).map((question) => {
          const subject = subjectById.get(question.subject_id);
          const paper = subject ? paperById.get(subject.paperId) : undefined;
          const exam = paper ? examById.get(paper.examId) : undefined;
          const paperName = paper ? `${paper.specializationId ? `${specializationById.get(paper.specializationId) ?? "Unknown Specialisation"} / ` : ""}${paper.name}` : "Unknown Paper";
          return {
            id: question.id,
            questionText: question.question_text,
            correctAnswer: question.correct_answer,
            isActive: question.is_active,
            contentLifecycle: question.content_lifecycle as QuestionLifecycle,
            reviewOn: question.review_on,
            expiresOn: question.expires_on,
            categoryId: exam?.categoryId ?? "",
            examId: exam?.id ?? "",
            specializationId: paper?.specializationId ?? "",
            paperId: paper?.id ?? "",
            subjectId: subject?.id ?? "",
            examName: exam?.name ?? "Unknown Exam",
            paperName,
            subjectName: subject?.name ?? "Unknown Subject",
          };
        }));
        setTotal(count ?? 0);
        setLoading(false);
      })();
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [examById, location.categoryId, page, paperById, refreshKey, search, specializationById, statusFilter, subjectById, visibleSubjectIds]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const questionBankUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (location.categoryId) params.set("category", location.categoryId);
    if (location.examId) params.set("exam", location.examId);
    if (location.specializationId) params.set("specialization", location.specializationId);
    if (location.paperId) params.set("paper", location.paperId);
    if (location.subjectId) params.set("subject", location.subjectId);
    if (search.trim()) params.set("q", search.trim().slice(0, 100));
    if (statusFilter && statusFilter !== "all") params.set("status", statusFilter);
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return query ? `/admin/questions?${query}` : "/admin/questions";
  }, [location, page, search, statusFilter]);

  useEffect(() => {
    window.history.replaceState(window.history.state, "", questionBankUrl);
  }, [questionBankUrl]);

  const visibleIds = useMemo(() => questions.map((q) => q.id), [questions]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.has(id));
  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected]);

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const id of visibleIds) next.add(id);
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const singleSelectedId = useMemo(() => {
    if (selectedIds.size !== 1) return null;
    return Array.from(selectedIds)[0];
  }, [selectedIds]);

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const count = ids.length;
    const promptMsg = `Are you sure you want to permanently delete ${count} selected question${count === 1 ? "" : "s"}?\n\nAny questions assigned to mock tests or required for student reviews will be automatically protected.`;
    if (!window.confirm(promptMsg)) return;

    setBulkPending("delete");
    setBulkFeedback(null);
    const result = await bulkDeleteQuestions(ids);
    setBulkPending(null);

    if (result.success) {
      setSelectedIds(new Set());
      setBulkFeedback({ type: "success", text: result.message });
      setRefreshKey((k) => k + 1);
    } else {
      setBulkFeedback({ type: "error", text: result.message });
      setRefreshKey((k) => k + 1);
    }
  };

  const handleBulkUnavailable = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const count = ids.length;
    const promptMsg = `Mark ${count} selected question${count === 1 ? "" : "s"} as unavailable for future tests?\n\nExisting attempts and reviews remain safe.`;
    if (!window.confirm(promptMsg)) return;

    setBulkPending("unavailable");
    setBulkFeedback(null);
    const result = await bulkMakeQuestionsUnavailable(ids);
    setBulkPending(null);

    if (result.success) {
      setSelectedIds(new Set());
      setBulkFeedback({ type: "success", text: result.message });
      setRefreshKey((k) => k + 1);
    } else {
      setBulkFeedback({ type: "error", text: result.message });
      setRefreshKey((k) => k + 1);
    }
  };

  return (
    <section className="mt-10 overflow-hidden rounded-2xl border bg-white">
      <div className="border-b px-6 py-5">
        <h2 className="text-2xl font-black">Existing questions</h2>
        <p className="mt-1 text-sm text-slate-600">
          Browse the reusable Question Bank by where each question belongs. Select questions to edit, manage, or delete in bulk.
        </p>
      </div>
      <div className="space-y-4 border-b bg-slate-50 px-6 py-5">
        <LocationFilters
          categories={categories}
          exams={exams}
          specializations={specializations}
          papers={papers}
          subjects={subjects}
          value={location}
          onChange={(value) => {
            setLocation(value);
            setPage(1);
            setSelectedIds(new Set());
            setBulkFeedback(null);
          }}
          includeSubjects
        />
        <div className="flex flex-wrap items-end gap-3 sm:gap-4">
          <label className="block w-full sm:w-auto sm:flex-1 sm:min-w-[240px] text-sm font-bold">
            Search existing questions
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
                setSelectedIds(new Set());
                setBulkFeedback(null);
              }}
              placeholder="Type a word from the question"
              disabled={!location.categoryId}
              className="mt-2 w-full rounded-xl border px-4 py-2.5 font-normal disabled:cursor-not-allowed disabled:bg-slate-100"
            />
          </label>
          <label className="block w-full sm:w-auto sm:min-w-[210px] text-sm font-bold">
            Filter by status / expiry
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
                setSelectedIds(new Set());
                setBulkFeedback(null);
              }}
              disabled={!location.categoryId}
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 disabled:cursor-not-allowed disabled:bg-slate-100"
            >
              <option value="all">All statuses</option>
              <option value="expiring_soon">⚠️ Expiring soon (&le; 30 days)</option>
              <option value="expired">🛑 Expired</option>
              <option value="review_due">⏳ Review due</option>
              <option value="permanent">✅ Permanent only</option>
            </select>
          </label>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Filtered by tag / keyword:</span>

            {/* Board / Category filter chip */}
            {selectedCategory && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs">
                <span>Board: {selectedCategory.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocation({ categoryId: "", examId: "", specializationId: "", paperId: "", subjectId: "" });
                    setPage(1);
                  }}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title={`Remove "${selectedCategory.name}" filter`}
                  aria-label={`Remove "${selectedCategory.name}" filter`}
                >
                  ✕
                </button>
              </span>
            )}

            {/* Exam filter chip */}
            {selectedExam && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs">
                <span>Exam: {selectedExam.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocation((prev) => ({ ...prev, examId: "", specializationId: "", paperId: "", subjectId: "" }));
                    setPage(1);
                  }}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title={`Remove "${selectedExam.name}" filter`}
                  aria-label={`Remove "${selectedExam.name}" filter`}
                >
                  ✕
                </button>
              </span>
            )}

            {/* Paper filter chip */}
            {selectedPaper && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs">
                <span>Paper: {selectedPaper.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocation((prev) => ({ ...prev, paperId: "", subjectId: "" }));
                    setPage(1);
                  }}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title={`Remove "${selectedPaper.name}" filter`}
                  aria-label={`Remove "${selectedPaper.name}" filter`}
                >
                  ✕
                </button>
              </span>
            )}

            {/* Subject filter chip */}
            {selectedSubject && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs">
                <span>Subject: {selectedSubject.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocation((prev) => ({ ...prev, subjectId: "" }));
                    setPage(1);
                  }}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title={`Remove "${selectedSubject.name}" filter`}
                  aria-label={`Remove "${selectedSubject.name}" filter`}
                >
                  ✕
                </button>
              </span>
            )}

            {/* Status filter chip */}
            {statusFilter !== "all" && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900 shadow-2xs">
                <span>Status: {statusFilter}</span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("all");
                    setPage(1);
                  }}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title="Remove status filter"
                  aria-label="Remove status filter"
                >
                  ✕
                </button>
              </span>
            )}

            {/* Search query chip */}
            {search.trim() && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs">
                <span>&ldquo;{search.trim()}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title="Clear search keyword"
                  aria-label="Clear search keyword"
                >
                  ✕
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setLocation({ categoryId: "", examId: "", specializationId: "", paperId: "", subjectId: "" });
                setSearch("");
                setStatusFilter("all");
                setPage(1);
              }}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer ml-1"
              title="Reset all filters"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {bulkFeedback && (
        <div
          className={`mx-6 mt-4 flex items-center justify-between rounded-xl px-4 py-3 text-sm font-semibold ${
            bulkFeedback.type === "success"
              ? "border border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          <p>{bulkFeedback.text}</p>
          <button
            type="button"
            onClick={() => setBulkFeedback(null)}
            className="ml-3 text-xs font-bold uppercase tracking-wider opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {selectedIds.size > 0 && (
        <div className="sticky top-4 z-20 mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/95 p-3.5 shadow-lg backdrop-blur sm:mx-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-700 text-xs font-black text-white">
              {selectedIds.size}
            </span>
            <span className="text-sm font-bold text-teal-950">
              {selectedIds.size} question{selectedIds.size === 1 ? "" : "s"} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs font-semibold text-teal-800 underline hover:text-teal-950"
            >
              Deselect all
            </button>
            {!allVisibleSelected && questions.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAll}
                className="text-xs font-semibold text-teal-800 underline hover:text-teal-950"
              >
                Select all on this page ({questions.length})
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {singleSelectedId && (
              <Link
                href={`/admin/questions/${singleSelectedId}/edit?returnTo=${encodeURIComponent(questionBankUrl)}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-teal-800 transition"
              >
                <span>✏️</span> Edit question
              </Link>
            )}
            <button
              type="button"
              onClick={handleBulkUnavailable}
              disabled={bulkPending !== null}
              aria-busy={bulkPending === "unavailable"}
              className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 shadow-sm hover:bg-amber-100 disabled:opacity-50"
            >
              <PendingButtonContent pending={bulkPending === "unavailable"} pendingLabel="Updating…">
                Make unavailable ({selectedIds.size})
              </PendingButtonContent>
            </button>
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={bulkPending !== null}
              aria-busy={bulkPending === "delete"}
              className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
            >
              <PendingButtonContent pending={bulkPending === "delete"} pendingLabel="Deleting…">
                Delete permanently ({selectedIds.size})
              </PendingButtonContent>
            </button>
          </div>
        </div>
      )}

      {!location.categoryId ? (
        <p className="p-6 text-sm text-slate-600">
          Select a Recruiting Board above to see its questions.
        </p>
      ) : loading ? (
        <p className="p-6 text-sm text-slate-600">Loading questions…</p>
      ) : loadError ? (
        <p className="p-6 text-sm font-semibold text-red-700">{loadError}</p>
      ) : questions.length === 0 ? (
        <p className="p-6 text-sm text-slate-600">
          No questions match this location and search.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-[900px] w-full text-left">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-12 px-5 py-4">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={questions.length > 0 && allVisibleSelected}
                      ref={selectAllCheckboxRef}
                      onChange={toggleSelectAll}
                      disabled={loading || questions.length === 0}
                      aria-label="Select all visible questions"
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer disabled:cursor-not-allowed"
                    />
                  </div>
                </th>
                {!location.examId && <th className="px-5 py-4">Exam</th>}
                {!location.paperId && <th className="px-5 py-4">Paper</th>}
                {!location.subjectId && <th className="px-5 py-4">Subject</th>}
                <th className="px-5 py-4">Question</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Answer</th>
                <th className="px-5 py-4 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {questions.map((question) => {
                const status = statusOf(question);
                const isSelected = selectedIds.has(question.id);

                return (
                  <tr
                    key={question.id}
                    className={`align-top transition-colors ${
                      isSelected ? "bg-teal-50/60" : "hover:bg-slate-50/50"
                    }`}
                  >
                    <td className="w-12 px-5 py-5">
                      <div className="flex items-center pt-0.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(question.id)}
                          aria-label={`Select question: ${question.questionText.slice(0, 40)}`}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                        />
                      </div>
                    </td>
                    {!location.examId && (
                      <td className="px-5 py-5 text-sm text-slate-600">
                        {question.examName}
                      </td>
                    )}
                    {!location.paperId && (
                      <td className="px-5 py-5 text-sm text-slate-600">
                        {question.paperName}
                      </td>
                    )}
                    {!location.subjectId && (
                      <td className="px-5 py-5 text-sm text-slate-600">
                        {question.subjectName}
                      </td>
                    )}
                    <td className="min-w-[340px] max-w-xl px-5 py-5 font-semibold leading-6">
                      <FormattedQuestionText text={question.questionText} />
                    </td>
                    <td className="px-5 py-5">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </td>
                    <td className="px-5 py-5">
                      <span className="rounded-lg bg-teal-50 px-2.5 py-1.5 text-sm font-black text-teal-800">
                        Option {question.correctAnswer}
                      </span>
                    </td>
                    <td className="px-5 py-5">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/admin/questions/${question.id}/edit?returnTo=${encodeURIComponent(questionBankUrl)}`}
                          className="rounded-lg px-2.5 py-1.5 text-sm font-bold text-teal-700 hover:bg-teal-50"
                        >
                          Edit
                        </Link>
                        <DeleteQuestionButton
                          questionId={question.id}
                          questionText={question.questionText}
                          onDeleted={() => {
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              next.delete(question.id);
                              return next;
                            });
                            setRefreshKey((k) => k + 1);
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 border-t p-4">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => {
                  setPage((value) => Math.max(1, value - 1));
                  setSelectedIds(new Set());
                  setBulkFeedback(null);
                }}
                className="rounded-lg border px-3 py-2 text-sm font-bold disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm font-semibold text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => {
                  setPage((value) => Math.min(totalPages, value + 1));
                  setSelectedIds(new Set());
                  setBulkFeedback(null);
                }}
                className="rounded-lg border px-3 py-2 text-sm font-bold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
