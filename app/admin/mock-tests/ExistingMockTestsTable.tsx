"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LocationFilters,
  type LocationCategory,
  type LocationExam,
  type LocationFilterValue,
  type LocationPaper,
  type LocationSpecialization,
} from "@/components/admin/LocationFilters";
import type { MockTestStatus } from "@/types/mock-test";
import { MockSymbol, StateSymbol } from "@/components/exams/CatalogSymbols";
import { mockTestLabel, studentFacingMockTestTitle } from "@/lib/exam-catalog";
import { mockTestUrl } from "@/lib/public-urls";
import { MockTestManagementButtons } from "./MockTestManagementButtons";
import { NotifyStudentsModal } from "./NotifyStudentsModal";
import { syncAllMockTestTitles } from "./manage-actions";

type ExistingMockTest = {
  id: string;
  stateId: string;
  stateName: string;
  stateCode: string;
  stateSlug: string;
  categoryId: string;
  examId: string;
  specializationId: string;
  paperId: string;
  examName: string;
  examSlug: string;
  paperSlug: string;
  paperName: string;
  paperLabel: string;
  seriesNumber: number;
  title: string;
  slug: string;
  durationMinutes: number;
  scope: "paper" | "subject";
  subjectName: string | null;
  subjectSectionId?: string | null;
  sectionName?: string | null;
  sectionSlug?: string | null;
  status: MockTestStatus;
  questionCount: number;
  targetQuestionCount: number;
  usableQuestionCount: number;
  totalMarks: number;
  attemptCount: number;
  adminAttemptCount?: number;
  replacesMockTestId: string | null;
  supersededByMockTestId: string | null;
  correctedVersionStatus: MockTestStatus | null;
  lastNotifiedAt?: string | null;
  notificationCount?: number;
};

const emptyLocation: LocationFilterValue = { categoryId: "", examId: "", specializationId: "", paperId: "", subjectId: "" };

const statusDetails: Record<MockTestStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "border border-amber-200/80 bg-amber-50/60 text-amber-800" },
  published: { label: "Published", className: "border border-emerald-200/80 bg-emerald-50/60 text-emerald-800" },
  archived: { label: "Hidden", className: "border border-slate-200/80 bg-slate-100/70 text-slate-600" },
};

export function ExistingMockTestsTable({ states, categories, exams, specializations, papers, tests, initialStateId, initialLocation, initialSearch, initialTags = [], initialStatus, initialScope = "all" }: {
  states: Array<{ id: string; name: string; code: string; slug: string }>;
  categories: Array<LocationCategory & { stateId: string }>;
  exams: LocationExam[];
  specializations: LocationSpecialization[];
  papers: LocationPaper[];
  tests: ExistingMockTest[];
  initialStateId: string;
  initialLocation: LocationFilterValue;
  initialSearch: string;
  initialTags?: string[];
  initialStatus: MockTestStatus | "all";
  initialScope?: "all" | "paper" | "subject";
}) {
  const [stateId, setStateId] = useState(initialStateId);
  const [location, setLocation] = useState(initialLocation);
  const [search, setSearch] = useState(initialSearch);
  const [selectedTags, setSelectedTags] = useState<string[]>(initialTags);
  const [status, setStatus] = useState<MockTestStatus | "all">(initialStatus);
  const [scope, setScope] = useState<"all" | "paper" | "subject">(initialScope);
  const [quickPreset, setQuickPreset] = useState<"all" | "needs-questions" | "ready-to-publish">("all");
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, { prev: MockTestStatus; next: MockTestStatus }>
  >({});

  const effectiveTests = useMemo(
    () =>
      tests.map((test) => {
        const override = statusOverrides[test.id];
        if (override && test.status === override.prev) {
          return { ...test, status: override.next };
        }
        return test;
      }),
    [tests, statusOverrides]
  );

  const haystackByTestId = useMemo(() => {
    const map = new Map<string, string>();
    for (const test of tests) {
      const seriesLabel = mockTestLabel(test.seriesNumber).toLowerCase();
      map.set(
        test.id,
        `${test.title} ${test.slug} ${test.examName} ${test.paperName} ${test.subjectName ?? ""} ${test.sectionName ?? ""} ${seriesLabel}`.toLowerCase(),
      );
    }
    return map;
  }, [tests]);

  const handleSyncTitles = async () => {
    if (!window.confirm("Standardize all mock test titles in the database to match the canonical format? This will update any legacy titles.")) {
      return;
    }
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const res = await syncAllMockTestTitles();
      setSyncMessage(res.message);
      router.refresh();
    } catch (err: unknown) {
      setSyncMessage(err instanceof Error ? err.message : "An error occurred while synchronizing titles.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTagSearch = (term: string) => {
    const cleanTerm = term.trim();
    if (!cleanTerm) return;
    const lower = cleanTerm.toLowerCase();

    setSelectedTags((prev) => {
      const exists = prev.some((t) => t.trim().toLowerCase() === lower);
      if (exists) {
        return prev.filter((t) => t.trim().toLowerCase() !== lower);
      } else {
        return [...prev, cleanTerm];
      }
    });

    if (search.trim().toLowerCase() === lower) {
      setSearch("");
    }
  };

  const removeTag = (tagToRemove: string) => {
    const lower = tagToRemove.trim().toLowerCase();
    setSelectedTags((prev) => prev.filter((t) => t.trim().toLowerCase() !== lower));
  };

  const clearAllTagFilters = () => {
    setSelectedTags([]);
    setSearch("");
  };

  const isTagActive = (term: string) => {
    const clean = term.trim().toLowerCase();
    if (!clean) return false;
    return selectedTags.some((t) => t.trim().toLowerCase() === clean) || search.trim().toLowerCase() === clean;
  };

  const handleStateClick = (clickedStateId: string) => {
    setStateId((prev) => (prev === clickedStateId ? "" : clickedStateId));
    setLocation(emptyLocation);
  };

  const handleScopeClick = (clickedScope: "paper" | "subject") => {
    setScope((prev) => (prev === clickedScope ? "all" : clickedScope));
  };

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
  const selectedState = useMemo(
    () => states.find((s) => s.id === stateId),
    [states, stateId]
  );
  const hasActiveFilters = Boolean(
    stateId ||
    location.categoryId ||
    location.examId ||
    location.paperId ||
    (status && status !== "all") ||
    (scope && scope !== "all") ||
    selectedTags.length > 0 ||
    search.trim()
  );

  const { counts, readyDraftsCount, incompleteDraftsCount } = useMemo(() => {
    let draft = 0;
    let published = 0;
    let archived = 0;
    let readyDrafts = 0;
    let incompleteDrafts = 0;

    for (const test of effectiveTests) {
      if (test.status === "draft") {
        draft += 1;
        if (
          test.questionCount === test.targetQuestionCount &&
          test.questionCount - test.usableQuestionCount === 0
        ) {
          readyDrafts += 1;
        } else {
          incompleteDrafts += 1;
        }
      } else if (test.status === "published") {
        published += 1;
      } else if (test.status === "archived") {
        archived += 1;
      }
    }

    return {
      counts: {
        all: effectiveTests.length,
        draft,
        published,
        archived,
      },
      readyDraftsCount: readyDrafts,
      incompleteDraftsCount: incompleteDrafts,
    };
  }, [effectiveTests]);

  const filtered = useMemo(() => {
    const rawQuery = search.trim().toLowerCase();
    const queryWords = rawQuery ? rawQuery.split(/\s+/).filter(Boolean) : [];
    const normalizedTags = selectedTags.map((t) => t.trim().toLowerCase()).filter(Boolean);

    return effectiveTests.filter((test) => {
      if (quickPreset === "needs-questions") {
        const isNeeds =
          test.status === "draft" &&
          (test.questionCount < test.targetQuestionCount ||
            test.questionCount - test.usableQuestionCount > 0);
        if (!isNeeds) return false;
      } else if (quickPreset === "ready-to-publish") {
        const isReady =
          test.status === "draft" &&
          test.questionCount === test.targetQuestionCount &&
          test.questionCount - test.usableQuestionCount === 0;
        if (!isReady) return false;
      }

      const matchesLocationAndState =
        (!stateId || test.stateId === stateId) &&
        (!location.categoryId || test.categoryId === location.categoryId) &&
        (!location.examId || test.examId === location.examId) &&
        (!location.specializationId || test.specializationId === location.specializationId) &&
        (!location.paperId || test.paperId === location.paperId) &&
        (status === "all" || test.status === status) &&
        (scope === "all" || test.scope === scope);

      if (!matchesLocationAndState) return false;

      if (queryWords.length === 0 && normalizedTags.length === 0) return true;

      const haystack = haystackByTestId.get(test.id) ?? "";

      // Filter by typed search query words
      if (queryWords.length > 0) {
        const queryMatches = haystack.includes(rawQuery) || queryWords.every((word) => haystack.includes(word));
        if (!queryMatches) return false;
      }

      // Filter by all selected tags (cumulative AND filter)
      if (normalizedTags.length > 0) {
        const allTagsMatch = normalizedTags.every((tag) => {
          if (haystack.includes(tag)) return true;
          const tagWords = tag.split(/\s+/).filter(Boolean);
          return tagWords.length > 0 && tagWords.every((w) => haystack.includes(w));
        });
        if (!allTagsMatch) return false;
      }

      return true;
    });
  }, [location, search, selectedTags, stateId, status, scope, quickPreset, effectiveTests, haystackByTestId]);

  const mockTestAdminUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (stateId) params.set("state", stateId);
    if (location.categoryId) params.set("category", location.categoryId);
    if (location.examId) params.set("exam", location.examId);
    if (location.specializationId) params.set("specialization", location.specializationId);
    if (location.paperId) params.set("paper", location.paperId);
    if (status !== "all") params.set("status", status);
    if (scope !== "all") params.set("scope", scope);
    if (search.trim()) params.set("q", search.trim().slice(0, 100));
    if (selectedTags.length > 0) params.set("tags", selectedTags.join(",").slice(0, 200));
    const query = params.toString();
    return query ? `/admin/mock-tests?${query}` : "/admin/mock-tests";
  }, [location, search, selectedTags, stateId, status, scope]);

  const router = useRouter();

  const prevInitialStateRef = useRef(initialStateId);
  const prevInitialLocationRef = useRef(initialLocation);

  useEffect(() => {
    prevInitialStateRef.current = initialStateId;
    prevInitialLocationRef.current = initialLocation;
  }, [initialStateId, initialLocation]);

  const [prevInitials, setPrevInitials] = useState({
    stateId: initialStateId,
    location: initialLocation,
    search: initialSearch,
    tags: initialTags,
    status: initialStatus,
    scope: initialScope,
  });

  if (
    prevInitials.stateId !== initialStateId ||
    prevInitials.location.categoryId !== initialLocation.categoryId ||
    prevInitials.location.examId !== initialLocation.examId ||
    prevInitials.location.specializationId !== initialLocation.specializationId ||
    prevInitials.location.paperId !== initialLocation.paperId ||
    prevInitials.search !== initialSearch ||
    prevInitials.tags.join(",") !== initialTags.join(",") ||
    prevInitials.status !== initialStatus ||
    prevInitials.scope !== initialScope
  ) {
    setPrevInitials({
      stateId: initialStateId,
      location: initialLocation,
      search: initialSearch,
      tags: initialTags,
      status: initialStatus,
      scope: initialScope,
    });
    setStateId(initialStateId);
    setLocation(initialLocation);
    setSearch(initialSearch);
    setSelectedTags(initialTags);
    setStatus(initialStatus);
    setScope(initialScope);
  }

  useEffect(() => {
    const handlePopState = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const urlState = searchParams.get("state") || "";
      const urlCategory = searchParams.get("category") || "";
      const urlExam = searchParams.get("exam") || "";
      const urlSpecialization = searchParams.get("specialization") || "";
      const urlPaper = searchParams.get("paper") || "";
      const urlStatus = (searchParams.get("status") as MockTestStatus) || "all";
      const urlScope = (searchParams.get("scope") as "all" | "paper" | "subject") || "all";
      const urlQ = searchParams.get("q") || "";
      const urlTagsStr = searchParams.get("tags") || "";
      const urlTags = urlTagsStr.split(",").map((t) => t.trim()).filter(Boolean);

      setStateId(urlState);
      setLocation({
        categoryId: urlCategory,
        examId: urlExam,
        specializationId: urlSpecialization,
        paperId: urlPaper,
        subjectId: "",
      });
      setStatus(["draft", "published", "archived"].includes(urlStatus) ? urlStatus : "all");
      setScope(["paper", "subject"].includes(urlScope) ? urlScope : "all");
      setSearch(urlQ);
      setSelectedTags(urlTags);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl === mockTestAdminUrl) return;
    const timer = setTimeout(() => {
      window.history.replaceState(null, "", mockTestAdminUrl);
    }, 200);
    return () => clearTimeout(timer);
  }, [mockTestAdminUrl]);

  const filteredCategories = useMemo(
    () => categories.filter((category) => !stateId || category.stateId === stateId),
    [categories, stateId],
  );

  const [page, setPage] = useState(1);
  const pageSize = 6;
  const filterKey = `${stateId}:${location.categoryId}:${location.examId}:${location.specializationId}:${location.paperId}:${search}:${selectedTags.join(",")}:${status}:${scope}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);

  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedTests = useMemo(() => {
    return filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  }, [filtered, currentPage, pageSize]);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
      {/* Header & Status Segmented Tabs */}
      <div className="border-b border-slate-200/80 bg-slate-50/50 p-4 sm:px-6 sm:py-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700">
              <span>Test Directory</span>
            </div>
            <h2 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-slate-900">
              All Mock Tests
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
              Filter by examination hierarchy, manage question assignments, and control student access.
            </p>
          </div>
          <div className="flex items-center gap-2 sm:shrink-0">
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSyncTitles}
              className="w-full sm:w-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
              title="Update all mock test titles in the database to the canonical standard format"
            >
              <span>⚙</span>
              <span>{isSyncing ? "Syncing titles…" : "Standardize all test titles"}</span>
            </button>
          </div>
        </div>

        {syncMessage && (
          <p className="mt-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
            {syncMessage}
          </p>
        )}

        {/* Clean Status Tabs & Workspace Quick Views */}
        <div className="mt-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 sm:gap-3">
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center p-1 rounded-xl bg-slate-200/60 border border-slate-200">
            {([
              ["all", "All Tests", counts.all],
              ["published", "Published", counts.published],
              ["draft", "Drafts", counts.draft],
              ["archived", "Hidden", counts.archived],
            ] as const).map(([value, label, count]) => {
              const isActive = status === value && quickPreset === "all";
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setStatus(value);
                    setQuickPreset("all");
                  }}
                  className={`flex items-center justify-center sm:justify-start gap-1.5 rounded-lg px-2.5 py-2 sm:px-3.5 sm:py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    isActive
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[11px] font-bold ${
                      isActive
                        ? "bg-slate-100 text-slate-800"
                        : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Saved Filter Presets */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 border border-slate-200/80 p-1.5 sm:p-1 rounded-xl">
            <span className="text-[10px] font-black uppercase tracking-wider text-teal-800 px-2 hidden sm:inline">
              ⚡ Quick Views:
            </span>
            <button
              type="button"
              onClick={() => {
                setQuickPreset((prev) => (prev === "needs-questions" ? "all" : "needs-questions"));
                setStatus("draft");
              }}
              className={`inline-flex flex-1 basis-[155px] sm:flex-initial min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                quickPreset === "needs-questions"
                  ? "bg-amber-600 text-white shadow-2xs"
                  : "border border-amber-200 bg-amber-50/80 text-amber-900 hover:bg-amber-100"
              }`}
            >
              <span>⚠️ Needs Questions</span>
              <span className="rounded-full bg-amber-200/90 px-1.5 py-0.2 text-[10px] font-bold text-amber-950">
                {incompleteDraftsCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickPreset((prev) => (prev === "ready-to-publish" ? "all" : "ready-to-publish"));
                setStatus("draft");
              }}
              className={`inline-flex flex-1 basis-[155px] sm:flex-initial min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                quickPreset === "ready-to-publish"
                  ? "bg-emerald-700 text-white shadow-2xs"
                  : "border border-emerald-200 bg-emerald-50/80 text-emerald-900 hover:bg-emerald-100"
              }`}
            >
              <span>✅ Ready to Publish</span>
              <span className="rounded-full bg-emerald-200/90 px-1.5 py-0.2 text-[10px] font-bold text-emerald-950">
                {readyDraftsCount}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="border-b border-slate-200/80 bg-white p-4 sm:px-6 sm:py-5 space-y-3.5 sm:space-y-4">
        {/* State Selection */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="w-full sm:w-auto text-xs font-semibold text-slate-500 mr-1">State:</span>
          <button
            type="button"
            onClick={() => {
              setStateId("");
              setLocation(emptyLocation);
            }}
            className={`min-h-[34px] rounded-lg border px-2.5 py-1.5 sm:px-3 text-xs font-semibold transition ${
              !stateId
                ? "border-slate-900 bg-slate-900 text-white font-semibold shadow-2xs"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            All States
          </button>
          {states.map((state) => {
            const isSelected = stateId === state.id;
            return (
              <button
                key={state.id}
                type="button"
                onClick={() => {
                  setStateId(state.id);
                  setLocation(emptyLocation);
                }}
                className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 sm:px-3 text-xs font-semibold transition ${
                  isSelected
                    ? "border-slate-900 bg-slate-900 text-white font-semibold shadow-2xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <StateSymbol slug={state.slug} className="h-3.5 w-3.5" />
                <span>{state.code}</span>
                <span className="text-slate-400">·</span>
                <span>{state.name}</span>
              </button>
            );
          })}
        </div>

        {/* Location Cascades */}
        <LocationFilters
          categories={filteredCategories}
          exams={exams}
          specializations={specializations}
          papers={papers}
          value={location}
          onChange={setLocation}
        />

        {/* Search & Scope Row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 pt-0.5">
          <div className="relative min-w-0 flex-1">
            <svg
              className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && search.trim()) {
                  event.preventDefault();
                  handleTagSearch(search.trim());
                  setSearch("");
                }
              }}
              placeholder="Search title, exam, paper, subject, or topic..."
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white pl-10 pr-9 py-2 text-sm sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-600 focus:ring-1 focus:ring-teal-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition text-xs cursor-pointer"
                title="Clear search"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>
          <div className="w-full sm:w-56 shrink-0">
            <select
              value={scope}
              onChange={(event) => setScope(event.target.value as "all" | "paper" | "subject")}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none transition focus:border-teal-600 focus:ring-1 focus:ring-teal-100"
            >
              <option value="all">All scopes (Paper &amp; Subject)</option>
              <option value="paper">Paper-wise only</option>
              <option value="subject">Subject-wise only</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Filtered by tag / keyword:</span>

            {/* State filter chip */}
            {selectedState && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-900 shadow-2xs">
                <span>State: {selectedState.name}</span>
                <button
                  type="button"
                  onClick={() => setStateId("")}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title={`Remove "${selectedState.name}" filter`}
                  aria-label={`Remove "${selectedState.name}" filter`}
                >
                  ✕
                </button>
              </span>
            )}

            {/* Board / Category filter chip */}
            {selectedCategory && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs">
                <span>Board: {selectedCategory.name}</span>
                <button
                  type="button"
                  onClick={() => setLocation({ categoryId: "", examId: "", specializationId: "", paperId: "", subjectId: "" })}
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
                  onClick={() => setLocation((prev) => ({ ...prev, examId: "", specializationId: "", paperId: "", subjectId: "" }))}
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
                  onClick={() => setLocation((prev) => ({ ...prev, paperId: "", subjectId: "" }))}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title={`Remove "${selectedPaper.name}" filter`}
                  aria-label={`Remove "${selectedPaper.name}" filter`}
                >
                  ✕
                </button>
              </span>
            )}

            {/* Status filter chip */}
            {status !== "all" && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900 shadow-2xs">
                <span>Status: {statusDetails[status]?.label ?? status}</span>
                <button
                  type="button"
                  onClick={() => setStatus("all")}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title="Remove status filter"
                  aria-label="Remove status filter"
                >
                  ✕
                </button>
              </span>
            )}

            {/* Scope filter chip */}
            {scope !== "all" && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 font-semibold text-purple-900 shadow-2xs">
                <span>Scope: {scope === "paper" ? "Paper-wise" : "Subject-wise"}</span>
                <button
                  type="button"
                  onClick={() => setScope("all")}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title="Remove scope filter"
                  aria-label="Remove scope filter"
                >
                  ✕
                </button>
              </span>
            )}

            {/* Selected Tags */}
            {selectedTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs"
              >
                <span>&ldquo;{tag}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title={`Remove "${tag}" filter`}
                  aria-label={`Remove "${tag}" filter`}
                >
                  ✕
                </button>
              </span>
            ))}

            {/* Typed Search Keyword */}
            {search.trim() && !selectedTags.some((t) => t.trim().toLowerCase() === search.trim().toLowerCase()) && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-semibold text-teal-900 shadow-2xs">
                <span>&ldquo;{search.trim()}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="hover:text-rose-600 font-bold ml-0.5 cursor-pointer text-slate-500 transition hover:scale-110"
                  title="Clear typed search filter"
                  aria-label="Clear typed search filter"
                >
                  ✕
                </button>
              </span>
            )}

            <span className="text-slate-400">
              ({filtered.length} {filtered.length === 1 ? "test" : "tests"} found{stateId ? " in selected state" : " across all states"})
            </span>

            <button
              type="button"
              onClick={() => {
                clearAllTagFilters();
                setStateId("");
                setLocation(emptyLocation);
                setScope("all");
                setStatus("all");
              }}
              className="text-xs font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer ml-1"
              title="Reset all active filters"
            >
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Tests List */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
            <MockSymbol className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-semibold text-slate-900">No mock tests found</h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
            No mock tests match the selected filters or search query. Try resetting your search or state filters.
          </p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-slate-100">
            {paginatedTests.map((test) => {
              const unavailableCount = test.questionCount - test.usableQuestionCount;
              const ready = test.questionCount === test.targetQuestionCount && unavailableCount === 0;
              const statusDetail = statusDetails[test.status];
              const isTG = test.stateCode.toUpperCase() === "TG";

              return (
                <article
                  key={test.id}
                  className="p-4 sm:p-6 transition hover:bg-slate-50/60"
                >
                  {/* Top Title + Status Header Row */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleStateClick(test.stateId)}
                        title={
                          stateId === test.stateId
                            ? `Active state filter: ${test.stateCode}. Click to show all states.`
                            : `Filter by state: ${test.stateCode}`
                        }
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-bold shrink-0 transition cursor-pointer hover:opacity-85 active:scale-95 ${
                          stateId === test.stateId
                            ? "ring-2 ring-slate-900 shadow-xs"
                            : ""
                        } ${
                          isTG
                            ? "border-sky-200/80 bg-sky-50/60 text-sky-800"
                            : "border-teal-200/80 bg-teal-50/60 text-teal-800"
                        }`}
                      >
                        {test.stateCode}
                      </button>

                      <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                        {mockTestLabel(test.seriesNumber)}
                      </h3>

                      <button
                        type="button"
                        onClick={() => handleScopeClick(test.scope)}
                        title={
                          scope === test.scope
                            ? `Active scope: ${test.scope === "paper" ? "Paper-wise" : "Subject-wise"}. Click to show all scopes.`
                            : `Filter by ${test.scope === "paper" ? "Paper-wise" : "Subject-wise"}`
                        }
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 transition cursor-pointer hover:bg-slate-100 active:scale-95 ${
                          scope === test.scope
                            ? "border-slate-800 bg-slate-800 text-white shadow-xs"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                      >
                        {test.scope === "paper" ? "Paper-wise" : "Subject-wise"}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {test.supersededByMockTestId && (
                        test.correctedVersionStatus === "published" ? (
                          <span className="rounded-md border border-slate-200/80 bg-slate-100/80 px-2 py-0.5 text-[11px] sm:text-xs font-medium text-slate-700">
                            Superseded by live test
                          </span>
                        ) : (
                          <span className="rounded-md border border-indigo-200/80 bg-indigo-50/60 px-2 py-0.5 text-[11px] sm:text-xs font-medium text-indigo-800">
                            Correction in progress
                          </span>
                        )
                      )}
                      {test.replacesMockTestId && (
                        <span className="rounded-md border border-violet-200/80 bg-violet-50/60 px-2 py-0.5 text-[11px] sm:text-xs font-medium text-violet-800">
                          Corrected version
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold ${statusDetail.className}`}
                      >
                        {statusDetail.label}
                      </span>
                    </div>
                  </div>

                  {/* Clickable Taxonomy Chips Row */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleTagSearch(test.examName)}
                      title={
                        isTagActive(test.examName)
                          ? `Active filter: "${test.examName}". Click to remove.`
                          : `Search "${test.examName}" across all states`
                      }
                      className={`max-w-full rounded-md border px-2 py-0.5 text-[11px] font-semibold break-words transition cursor-pointer hover:bg-slate-100 hover:border-slate-300 active:scale-95 text-left ${
                        isTagActive(test.examName)
                          ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      {test.examName}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTagSearch(test.paperName)}
                      title={
                        isTagActive(test.paperName)
                          ? `Active filter: "${test.paperName}". Click to remove.`
                          : `Search "${test.paperName}" across all states`
                      }
                      className={`max-w-full rounded-md border px-2 py-0.5 text-[11px] font-semibold break-words transition cursor-pointer hover:bg-teal-100/70 hover:border-teal-300 active:scale-95 text-left ${
                        isTagActive(test.paperName)
                          ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                          : "border-teal-200/70 bg-teal-50/50 text-teal-800"
                      }`}
                    >
                      {test.paperName}
                    </button>

                    {test.subjectName && (
                      <button
                        type="button"
                        onClick={() => handleTagSearch(test.subjectName!)}
                        title={
                          isTagActive(test.subjectName!)
                            ? `Active filter: "${test.subjectName}". Click to remove.`
                            : `Search "${test.subjectName}" across all states`
                        }
                        className={`max-w-full rounded-md border px-2 py-0.5 text-[11px] font-semibold break-words transition cursor-pointer hover:bg-indigo-100/70 hover:border-indigo-300 active:scale-95 text-left ${
                          isTagActive(test.subjectName!)
                            ? "border-indigo-700 bg-indigo-700 text-white shadow-xs"
                            : "border-indigo-200/70 bg-indigo-50/50 text-indigo-800"
                        }`}
                      >
                        {test.subjectName}
                      </button>
                    )}

                    {test.sectionName && (
                      <button
                        type="button"
                        onClick={() => handleTagSearch(test.sectionName!)}
                        title={
                          isTagActive(test.sectionName!)
                            ? `Active filter: "${test.sectionName}". Click to remove.`
                            : `Search "${test.sectionName}" across all states`
                        }
                        className={`max-w-full rounded-md border px-2 py-0.5 text-[11px] font-semibold break-words transition cursor-pointer hover:bg-purple-100/70 hover:border-purple-300 active:scale-95 text-left ${
                          isTagActive(test.sectionName!)
                            ? "border-purple-700 bg-purple-700 text-white shadow-xs"
                            : "border-purple-200/70 bg-purple-50/50 text-purple-800"
                        }`}
                      >
                        {test.sectionName}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleTagSearch(mockTestLabel(test.seriesNumber))}
                      title={
                        isTagActive(mockTestLabel(test.seriesNumber))
                          ? `Active filter: "${mockTestLabel(test.seriesNumber)}". Click to remove.`
                          : `Search "${mockTestLabel(test.seriesNumber)}" across all states`
                      }
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 transition cursor-pointer hover:bg-slate-100 active:scale-95 ${
                        isTagActive(mockTestLabel(test.seriesNumber))
                          ? "border-slate-800 bg-slate-800 text-white shadow-xs"
                          : "border-slate-200 bg-slate-50 text-slate-600"
                      }`}
                    >
                      Series #{test.seriesNumber}
                    </button>
                  </div>

                  {/* Clean Metric Indicators Strip */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-2">
                    <div className="min-w-0 col-span-2 sm:col-span-1 flex flex-wrap items-center justify-between sm:justify-start gap-1.5 rounded-xl bg-slate-50/90 border border-slate-200/70 px-3 py-2 sm:bg-transparent sm:border-0 sm:p-0">
                      <span className="text-[11px] sm:text-xs text-slate-500">Questions:</span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            ready ? "text-emerald-700/90" : "text-amber-700/90"
                          }`}
                        >
                          {test.questionCount} / {test.targetQuestionCount} target
                        </span>
                        {unavailableCount > 0 && (
                          <span className="text-rose-600 font-medium">
                            ({unavailableCount} unavailable)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5 rounded-xl bg-slate-50/90 border border-slate-200/70 px-3 py-2 sm:bg-transparent sm:border-0 sm:p-0 text-slate-600">
                      <span className="text-[10px] sm:text-xs text-slate-500">Marks</span>
                      <span className="font-semibold font-mono text-slate-900">
                        {test.totalMarks.toFixed(2).replace(/\.00$/, "")}
                      </span>
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5 rounded-xl bg-slate-50/90 border border-slate-200/70 px-3 py-2 sm:bg-transparent sm:border-0 sm:p-0 text-slate-600">
                      <span className="text-[10px] sm:text-xs text-slate-500">Duration</span>
                      <span className="font-semibold font-mono text-slate-900">
                        {test.durationMinutes} mins
                      </span>
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5 rounded-xl bg-slate-50/90 border border-slate-200/70 px-3 py-2 sm:bg-transparent sm:border-0 sm:p-0 text-slate-600">
                      <span className="text-[10px] sm:text-xs text-slate-500">Attempts</span>
                      <span className="font-semibold font-mono text-slate-900 break-words">
                        {test.adminAttemptCount && test.attemptCount === 0
                          ? `0 (${test.adminAttemptCount} admin test)`
                          : test.attemptCount}
                      </span>
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-1.5 rounded-xl bg-slate-50/90 border border-slate-200/70 px-3 py-2 sm:bg-transparent sm:border-0 sm:p-0 text-slate-600">
                      <span className="text-[10px] sm:text-xs text-slate-500">Notification</span>
                      <span
                        className={`font-semibold ${
                          test.lastNotifiedAt ? "text-sky-700" : "text-slate-700"
                        }`}
                      >
                        {test.lastNotifiedAt
                          ? `Sent (${test.notificationCount})`
                          : "Not sent"}
                      </span>
                    </div>
                  </div>

                  {/* Incomplete / Warning Notice */}
                  {!ready && (
                    <div className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/40 px-3.5 py-2.5 text-xs font-medium text-amber-900/90">
                      {unavailableCount > 0
                        ? `${unavailableCount} assigned question${
                            unavailableCount === 1 ? " is" : "s are"
                          } unavailable. Fix the questions before publishing.`
                        : `${test.questionCount} of ${test.targetQuestionCount} questions are assigned. The exact target is required before publishing.`}
                    </div>
                  )}

                  {/* Clean Synchronized Action Toolbar */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2 border-t border-slate-100 pt-3.5">
                    <Link
                      href={`/admin/mock-tests/${test.id}/edit?returnTo=${encodeURIComponent(mockTestAdminUrl)}`}
                      className="w-full sm:w-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition"
                    >
                      Manage test
                    </Link>

                    <Link
                      href={`/admin/mock-tests/${test.id}/questions?returnTo=${encodeURIComponent(mockTestAdminUrl)}`}
                      className="w-full sm:w-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition"
                    >
                      Questions ({test.questionCount})
                    </Link>

                    {test.status === "published" && (
                      <Link
                        href={mockTestUrl(
                          test.stateSlug,
                          test.examSlug,
                          test.paperSlug,
                          test.slug
                        )}
                        target="_blank"
                        className="w-full sm:w-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-sky-300 hover:text-sky-700 px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition"
                      >
                        View live ↗
                      </Link>
                    )}

                    <MockTestManagementButtons
                      mockTestId={test.id}
                      mockTestTitle={test.title}
                      status={test.status}
                      ready={ready}
                      hasAttempts={test.attemptCount > 0}
                      hasCorrectedVersion={Boolean(test.supersededByMockTestId)}
                      supersededByMockTestId={test.supersededByMockTestId}
                      correctedVersionStatus={test.correctedVersionStatus}
                      canRepublish={
                        !test.supersededByMockTestId ||
                        test.correctedVersionStatus === "draft"
                      }
                      adminAttemptCount={test.adminAttemptCount}
                      onStatusChange={(id, nextStatus) =>
                        setStatusOverrides((prev) => ({
                          ...prev,
                          [id]: { prev: test.status, next: nextStatus },
                        }))
                      }
                    />

                    <NotifyStudentsModal
                      mockTestId={test.id}
                      mockTestTitle={studentFacingMockTestTitle({
                        examName: test.examName,
                        paperLabel: test.paperLabel,
                        seriesNumber: test.seriesNumber,
                        subjectName: test.subjectName,
                        sectionName: test.sectionName,
                      })}
                      isDraft={test.status === "draft"}
                      hasNotificationHistory={Boolean(test.lastNotifiedAt)}
                      lastNotifiedAt={test.lastNotifiedAt}
                      notificationCount={test.notificationCount}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Clean Pagination Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200 bg-slate-50/70 p-4 sm:px-6 sm:py-3.5">
            <p className="text-xs sm:text-sm text-slate-600 text-center sm:text-left">
              Showing{" "}
              <span className="font-semibold text-slate-900">
                {(currentPage - 1) * pageSize + 1}
              </span>{" "}
              to{" "}
              <span className="font-semibold text-slate-900">
                {Math.min(currentPage * pageSize, filtered.length)}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-900">
                {filtered.length}
              </span>{" "}
              mock tests
            </p>
            {totalPages > 1 && (
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white"
                >
                  ← Previous
                </button>
                <span className="px-2 text-xs font-semibold text-slate-700">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white"
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
