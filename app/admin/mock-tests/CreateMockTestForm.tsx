"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { PendingButtonContent } from "@/components/feedback/LoadingSpinner";
import { MockSymbol, StateSymbol } from "@/components/exams/CatalogSymbols";
import { formatMockNumber, mockTestLabel, displayMockTestHeading } from "@/lib/exam-catalog";
import { SearchableSelect } from "@/components/admin/SearchableSelect";
import { MockTestPdfField } from "@/components/admin/MockTestPdfField";
import { quickCreateSubjectSection } from "@/app/admin/subjects/sections/actions";
import { createMockTest, type CreateMockTestState } from "./actions";
import type { MockTestAccessType } from "@/types/mock-test";

type ExamState = { id: string; name: string; code: string; slug: string };
type Category = { id: string; stateId: string; name: string };
type Exam = { id: string; categoryId: string; name: string };
type Specialization = { id: string; examId: string; name: string };
type Paper = { id: string; examId: string; specializationId: string | null; name: string; duration: number | null; questionCount: number | null };
type Subject = { id: string; paperId: string; name: string };
type SubjectSectionOption = { id: string; subjectId: string; name: string; slug: string };
type ExistingSeries = { paperId: string; subjectId: string | null; subjectSectionId?: string | null; scope: "paper" | "subject"; seriesNumber: number };

const initialState: CreateMockTestState = { success: false, message: "" };

export function CreateMockTestForm({ states, categories, exams, specializations, papers, subjects, sections = [], existingSeries }: {
  states: ExamState[];
  categories: Category[];
  exams: Exam[];
  specializations: Specialization[];
  papers: Paper[];
  subjects: Subject[];
  sections?: SubjectSectionOption[];
  existingSeries: ExistingSeries[];
}) {
  const [result, action, pending] = useActionState(createMockTest, initialState);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!pending) {
      setIsSubmitting(false);
    }
  }, [pending]);
  const [stateId, setStateId] = useState(states[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [examId, setExamId] = useState("");
  const [specializationId, setSpecializationId] = useState("");
  const [paperId, setPaperId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [subjectSectionId, setSubjectSectionId] = useState("");
  const [scope, setScope] = useState<"paper" | "subject">("paper");
  const [accessType, setAccessType] = useState<MockTestAccessType>("free");
  const [extraSections, setExtraSections] = useState<SubjectSectionOption[]>([]);
  const [isAddingSection, setIsAddingSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState("");
  const [isAddingSectionPending, setIsAddingSectionPending] = useState(false);
  const [addSectionError, setAddSectionError] = useState<string | null>(null);
  const [durationMinutes, setDurationMinutes] = useState<number | string>(150);
  const [targetQuestionCount, setTargetQuestionCount] = useState<number | string>(1);
  const [isDurationCustom, setIsDurationCustom] = useState(false);
  const [isTargetCountCustom, setIsTargetCountCustom] = useState(false);
  const [selectedSeriesNumber, setSelectedSeriesNumber] = useState<number | string>("");
  const [isSeriesCustom, setIsSeriesCustom] = useState(false);
  const [locallyCreatedSeries, setLocallyCreatedSeries] = useState<ExistingSeries[]>([]);

  useEffect(() => {
    if (result.success && result.createdSeriesNumber && result.createdPaperId) {
      setLocallyCreatedSeries((prev) => {
        if (
          prev.some(
            (item) =>
              item.paperId === result.createdPaperId &&
              item.scope === result.createdScope &&
              item.subjectId === result.createdSubjectId &&
              item.subjectSectionId === result.createdSectionId &&
              item.seriesNumber === result.createdSeriesNumber,
          )
        ) {
          return prev;
        }
        return [
          ...prev,
          {
            paperId: result.createdPaperId!,
            scope: result.createdScope!,
            subjectId: result.createdSubjectId ?? null,
            subjectSectionId: result.createdSectionId ?? null,
            seriesNumber: result.createdSeriesNumber!,
          },
        ];
      });
      setSelectedSeriesNumber("");
      setIsSeriesCustom(false);
    }
  }, [result]);

  const allExistingSeries = useMemo(() => {
    return [...existingSeries, ...locallyCreatedSeries];
  }, [existingSeries, locallyCreatedSeries]);

  const allSections = useMemo(() => {
    const combined = [...sections];
    for (const extra of extraSections) {
      if (!combined.some((s) => s.id === extra.id)) {
        combined.push(extra);
      }
    }
    return combined;
  }, [sections, extraSections]);

  const state = states.find((item) => item.id === stateId);
  const availableCategories = useMemo(() => categories.filter((item) => item.stateId === stateId), [categories, stateId]);
  const availableExams = useMemo(() => exams.filter((item) => item.categoryId === categoryId), [exams, categoryId]);
  const availableSpecializations = useMemo(() => specializations.filter((item) => item.examId === examId), [examId, specializations]);
  const availablePapers = useMemo(() => papers.filter((item) => item.examId === examId && (specializationId ? item.specializationId === specializationId : !item.specializationId)), [papers, examId, specializationId]);
  const availableSubjects = useMemo(() => subjects.filter((item) => item.paperId === paperId), [subjects, paperId]);
  const availableSections = useMemo(() => allSections.filter((item) => item.subjectId === subjectId), [allSections, subjectId]);
  const exam = exams.find((item) => item.id === examId);
  const paper = papers.find((item) => item.id === paperId);
  const paperSpecialization = paper?.specializationId ? specializations.find((item) => item.id === paper.specializationId) : undefined;
  const subject = subjects.find((item) => item.id === subjectId);
  const section = availableSections.find((item) => item.id === subjectSectionId);
  const isCurrentAffairs = Boolean(subject?.name?.toLowerCase().includes("current affairs"));
  const sectionKind = isCurrentAffairs ? "month" : "topic";
  const SectionKind = isCurrentAffairs ? "Month" : "Topic";
  const exampleSectionPlaceholder = isCurrentAffairs ? "e.g. June" : "e.g. Time and Distance";
  const exampleSectionNames = isCurrentAffairs ? "June, July" : "Time and Distance, Percentages";

  const selectionKey = `${paperId}:${scope}:${subjectId}:${subjectSectionId}`;
  const [prevSelectionKey, setPrevSelectionKey] = useState(selectionKey);

  if (selectionKey !== prevSelectionKey) {
    setPrevSelectionKey(selectionKey);
    if (!isDurationCustom && paper?.duration) {
      setDurationMinutes(paper.duration);
    }
    if (!isTargetCountCustom) {
      setTargetQuestionCount(scope === "paper" ? (paper?.questionCount ?? 1) : 25);
    }
    setIsSeriesCustom(false);
  }

  async function handleQuickAddSection() {
    if (!subjectId || !newSectionName.trim()) return;
    setIsAddingSectionPending(true);
    setAddSectionError(null);
    try {
      const res = await quickCreateSubjectSection(subjectId, newSectionName.trim());
      if (res.success && res.section) {
        const created = res.section;
        setExtraSections((prev) => {
          if (prev.some((s) => s.id === created.id)) return prev;
          return [...prev, created];
        });
        setSubjectSectionId(created.id);
        setNewSectionName("");
        setIsAddingSection(false);
      } else {
        setAddSectionError(res.message || "Failed to create sub-section.");
      }
    } catch (err) {
      setAddSectionError(err instanceof Error ? err.message : "Failed to create sub-section.");
    } finally {
      setIsAddingSectionPending(false);
    }
  }

  const currentNumbers = useMemo(() => {
    return allExistingSeries
      .filter(
        (item) =>
          item.paperId === paperId &&
          item.scope === scope &&
          (scope === "paper" ||
            (item.subjectId === subjectId &&
              (subjectSectionId
                ? item.subjectSectionId === subjectSectionId
                : !item.subjectSectionId))),
      )
      .map((item) => item.seriesNumber);
  }, [allExistingSeries, paperId, scope, subjectId, subjectSectionId]);

  const existingNumbersSet = useMemo(() => new Set(currentNumbers), [currentNumbers]);
  const maxSeries = useMemo(() => (currentNumbers.length ? Math.max(...currentNumbers) : 0), [currentNumbers]);
  const appendSeries = maxSeries + 1;

  // Find lowest missing positive integer from 1 upwards (gap filling, e.g. deleted Mock Test 7)
  const firstAvailableSeries = useMemo(() => {
    let num = 1;
    while (existingNumbersSet.has(num)) {
      num++;
    }
    return num;
  }, [existingNumbersSet]);

  const hasGap = firstAvailableSeries < appendSeries;

  const effectiveSeries = isSeriesCustom && selectedSeriesNumber !== ""
    ? (Number(selectedSeriesNumber) || firstAvailableSeries)
    : firstAvailableSeries;
  const isSeriesTaken = isSeriesCustom && selectedSeriesNumber !== ""
    ? existingNumbersSet.has(Number(selectedSeriesNumber))
    : false;

  function resetAfterState(value: string) { if (value === stateId) return; setStateId(value); setCategoryId(""); setExamId(""); setSpecializationId(""); setPaperId(""); setSubjectId(""); setSubjectSectionId(""); }
  function resetAfterCategory(value: string) { if (value === categoryId) return; setCategoryId(value); setExamId(""); setSpecializationId(""); setPaperId(""); setSubjectId(""); setSubjectSectionId(""); }
  function resetAfterExam(value: string) { if (value === examId) return; setExamId(value); setSpecializationId(""); setPaperId(""); setSubjectId(""); setSubjectSectionId(""); }
  function resetAfterSpecialization(value: string) { if (value === specializationId) return; setSpecializationId(value); setPaperId(""); setSubjectId(""); setSubjectSectionId(""); }

  return <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
    <div className="border-b border-slate-200/80 bg-slate-50/70 px-4 py-4 sm:px-6 sm:py-5">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-teal-200 bg-teal-50 text-teal-800">
          <MockSymbol />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-800">
            New Test Series · Guided Creator
          </p>
          <h2 className="font-display mt-0.5 text-lg sm:text-xl font-bold text-slate-950">
            Create Mock Test
          </h2>
        </div>
      </div>
      <p className="mt-2.5 max-w-3xl text-xs sm:text-sm leading-relaxed text-slate-600">
        Select the state, exam, and paper to calculate the next series number and configure duration and question targets automatically.
      </p>
    </div>
    <form
      action={action}
      onSubmit={(e) => {
        if (pending || isSubmitting) {
          e.preventDefault();
          return;
        }
        setIsSubmitting(true);
      }}
      className="grid min-w-0 gap-4 p-4 md:grid-cols-2 sm:gap-5 sm:p-6"
    >
      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800">1. State / catalogue
        <select name="state_id" value={stateId} onChange={(event) => resetAfterState(event.target.value)} className="mt-1.5 w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900">
          {states.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}
        </select>
      </label>
      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800">2. Recruiting board<SearchableSelect name="exam_id" value={categoryId} onChange={resetAfterCategory} options={availableCategories.map((item) => ({ value: item.id, label: item.name }))} placeholder="Choose TGPSC, APPSC, DSC…" /></label>
      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800">3. Exam<SearchableSelect name="exam_group_id" value={examId} onChange={resetAfterExam} options={availableExams.map((item) => ({ value: item.id, label: item.name }))} placeholder="Choose Executive Officer, Group 2…" disabled={!categoryId} /></label>
      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800">Specialisation <span className="font-normal text-slate-500">(only when applicable)</span><SearchableSelect value={specializationId} onChange={resetAfterSpecialization} options={[{ value: "", label: availableSpecializations.length ? "Common / direct papers" : "No specialisation" }, ...availableSpecializations.map((item) => ({ value: item.id, label: item.name }))]} placeholder="Choose specialisation" disabled={!examId} /></label>
      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800 md:col-span-2">4. Paper<SearchableSelect name="paper_id" value={paperId} onChange={(value) => { setPaperId(value); setSubjectId(""); setSubjectSectionId(""); }} options={availablePapers.map((item) => ({ value: item.id, label: item.name }))} placeholder="Choose the exact paper" disabled={!examId} emptyMessage="No papers exist in this selection." /></label>
      <fieldset className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4"><legend className="px-1 text-xs sm:text-sm font-bold text-slate-800">Practice coverage</legend><label className="mt-1 flex items-center gap-3 text-sm"><input name="test_scope" type="radio" value="paper" checked={scope === "paper"} onChange={() => { setScope("paper"); setSubjectId(""); setSubjectSectionId(""); }} />Full paper mock</label><label className="mt-2.5 flex items-center gap-3 text-sm"><input name="test_scope" type="radio" value="subject" checked={scope === "subject"} onChange={() => setScope("subject")} />One subject only</label></fieldset>
      {scope === "subject" ? (
        <div className="min-w-0 space-y-4">
          <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800">
            Subject
            <SearchableSelect
              name="subject_id"
              value={subjectId}
              onChange={(val) => {
                setSubjectId(val);
                setSubjectSectionId("");
              }}
              options={availableSubjects.map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Choose a subject"
              disabled={!paperId}
            />
          </label>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                {SectionKind} / Sub-section <span className="font-normal text-slate-500">(optional)</span>
              </label>
              {subjectId && (
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingSection((prev) => !prev);
                    setAddSectionError(null);
                  }}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline"
                >
                  {isAddingSection ? "Cancel" : `+ Add ${sectionKind} / sub-section`}
                </button>
              )}
            </div>
            <SearchableSelect
              name="subject_section_id"
              value={subjectSectionId}
              onChange={setSubjectSectionId}
              options={[
                { value: "", label: `None (Common / Full ${subject?.name ?? "Subject"} Mock Test)` },
                ...availableSections.map((item) => ({ value: item.id, label: item.name })),
              ]}
              placeholder={availableSections.length > 0 ? `Choose ${sectionKind} or leave as Common` : `None (Common / Full ${subject?.name ?? "Subject"} Mock Test)`}
              disabled={!subjectId}
            />
            {isAddingSection && (
              <div className="mt-2 rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                <p className="text-xs font-bold text-teal-950">Add new {sectionKind} / sub-section (e.g. {exampleSectionNames})</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleQuickAddSection();
                      }
                    }}
                    placeholder={exampleSectionPlaceholder}
                    className="w-full min-w-0 sm:min-w-[160px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-200"
                    disabled={isAddingSectionPending}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddSection}
                    disabled={isAddingSectionPending || !newSectionName.trim()}
                    className="rounded-lg bg-teal-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-900 disabled:opacity-50"
                  >
                    {isAddingSectionPending ? "Adding…" : "Add"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingSection(false);
                      setNewSectionName("");
                      setAddSectionError(null);
                    }}
                    className="rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
                {addSectionError && (
                  <p className="mt-1.5 text-xs font-semibold text-red-600">{addSectionError}</p>
                )}
              </div>
            )}
            {subjectId && availableSections.length === 0 && !isAddingSection && (
              <p className="mt-1 text-xs text-slate-500">
                No {sectionKind}s or sub-sections exist for {subject?.name ?? "this subject"} yet. Click{" "}
                <button
                  type="button"
                  onClick={() => setIsAddingSection(true)}
                  className="font-bold text-teal-700 underline"
                >
                  + Add {sectionKind} / sub-section
                </button>{" "}
                to create {exampleSectionNames}, etc., or leave as Common.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-900">
          <strong>Full paper selected</strong>
          <p className="mt-1 leading-5">Questions can cover every subject assigned to this paper.</p>
        </div>
      )}

      <div className="min-w-0 md:col-span-2 rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50 to-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            {state && (
              <span className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-xl bg-slate-950 text-teal-200">
                <StateSymbol slug={state.slug} className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-[0.13em] text-teal-700">Student-facing name preview</p>
              <h3 className="font-display mt-1 text-lg sm:text-xl break-words">
                {paper
                  ? displayMockTestHeading({
                      subjectName: subject?.name,
                      sectionName: section?.name,
                      testScope: scope,
                      seriesNumber: effectiveSeries,
                    })
                  : "Choose a paper to generate the name"}
              </h3>
              {paper && (
                <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-600 break-words">
                  {state?.code} · {exam?.name} · {paperSpecialization?.name ?? paper.name}
                  {subject ? ` · ${subject.name}${section ? ` (${section.name})` : ""}` : " · Full Syllabus"}
                </p>
              )}
            </div>
          </div>
          {paper && (
            <div className="flex flex-col items-start sm:items-end gap-1">
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-teal-800 shadow-sm border border-teal-100">
                {hasGap
                  ? `Gap filled: Mock Test ${formatMockNumber(firstAvailableSeries)}`
                  : `Next in series: ${firstAvailableSeries}`}
              </span>
              {hasGap && (
                <span className="text-[11px] font-semibold text-amber-700">
                  (Slot {firstAvailableSeries} was deleted; slot {maxSeries} exists)
                </span>
              )}
            </div>
          )}
        </div>

        {paper && hasGap && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <strong>Series Gap Detected:</strong> Mock Test {formatMockNumber(firstAvailableSeries)} is missing in this series (e.g. was deleted). We defaulted to Mock Test {formatMockNumber(firstAvailableSeries)} to fill the slot.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSeriesNumber(firstAvailableSeries);
                    setIsSeriesCustom(true);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    Number(selectedSeriesNumber) === firstAvailableSeries
                      ? "bg-amber-800 text-white"
                      : "border border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                  }`}
                >
                  Use {formatMockNumber(firstAvailableSeries)} (Fill gap)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSeriesNumber(appendSeries);
                    setIsSeriesCustom(true);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    Number(selectedSeriesNumber) === appendSeries
                      ? "bg-amber-800 text-white"
                      : "border border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                  }`}
                >
                  Use {formatMockNumber(appendSeries)} (After {formatMockNumber(maxSeries)})
                </button>
              </div>
            </div>
          </div>
        )}

        {paper && (
          <div className="mt-4 pt-3 border-t border-teal-100 flex flex-wrap items-center gap-3">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
              Mock test number (Series #):
              <input
                name="series_number"
                type="number"
                min="1"
                max="999"
                required
                value={isSeriesCustom ? selectedSeriesNumber : firstAvailableSeries}
                onChange={(e) => {
                  setSelectedSeriesNumber(e.target.value);
                  setIsSeriesCustom(true);
                }}
                className="w-20 rounded-lg border bg-white px-2.5 py-1 text-xs font-black text-slate-900 focus:border-teal-600 focus:ring-1 focus:ring-teal-200"
              />
            </label>
            <input type="hidden" name="expected_series_number" value={effectiveSeries} />
            {isSeriesTaken && (
              <span className="text-xs font-bold text-red-600">
                ⚠️ Mock Test {formatMockNumber(Number(selectedSeriesNumber))} already exists! Please choose an unused number.
              </span>
            )}
            {!isSeriesTaken && (
              <span className="text-xs text-slate-500">
                Defaults to first available slot. You can edit this number if desired.
              </span>
            )}
          </div>
        )}
      </div>

      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800 md:col-span-2">Description <span className="font-normal text-slate-500">(optional)</span><textarea name="description" rows={3} placeholder="Tell students what this mock covers" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900" /></label>
      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800">Duration in minutes<input name="duration_minutes" type="number" min="1" required value={durationMinutes} onChange={(e) => { setDurationMinutes(e.target.value); setIsDurationCustom(true); }} className="mt-1.5 w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900" /></label>
      <label className="min-w-0 block text-xs sm:text-sm font-bold text-slate-800">Target questions<input name="target_question_count" type="number" min="1" max="500" required value={targetQuestionCount} onChange={(e) => { setTargetQuestionCount(e.target.value); setIsTargetCountCustom(true); }} className="mt-1.5 w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900" /><span className="mt-1 block text-xs font-normal text-slate-500">Full-paper mocks inherit the Paper count. Subject mocks can use a custom target.</span></label>
      <MockTestPdfField />
      <label className="min-w-0 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 text-sm md:col-span-2">
        <input name="allow_duplicate_questions" type="checkbox" className="h-4 w-4 shrink-0" />
        <span className="font-bold text-slate-900">Allow duplicates</span>
      </label>
      <div className="min-w-0 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 sm:p-4 text-sm text-emerald-950 md:col-span-2">
        <strong>Student access</strong>
        <div className="mt-3">
          <label className="block text-sm font-semibold">
            Access type
            <select
              name="access_type"
              value={accessType}
              onChange={(event) => setAccessType(event.target.value as MockTestAccessType)}
              className="mt-2 w-full rounded-xl border border-emerald-200 bg-white px-4 py-3 font-normal text-slate-900"
            >
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </label>
        </div>
        <p className="mt-2 leading-5 text-emerald-900">
          Free tests open to everyone. Paid tests require an active Exam Series that includes this exam. Set the selling price only in Admin → Exam series.
        </p>
      </div>
      <div className="md:col-span-2">
        <button
          disabled={pending || isSubmitting || !paperId || (scope === "subject" && !subjectId) || isSeriesTaken}
          aria-busy={pending || isSubmitting}
          className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-slate-950 px-5 py-3 text-sm font-black text-white shadow-lg disabled:opacity-50"
        >
          <PendingButtonContent pending={pending || isSubmitting} pendingLabel="Creating draft…">
            Create {paper ? mockTestLabel(effectiveSeries) : "mock test"}
          </PendingButtonContent>
        </button>
        {result.message && (
          <p
            aria-live="polite"
            className={`mt-4 text-sm font-semibold ${result.success ? "text-emerald-700" : "text-red-700"}`}
          >
            {result.message}
          </p>
        )}
      </div>
    </form>
  </section>;
}
