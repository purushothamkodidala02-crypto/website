import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import {
  MockSymbol,
  PaperSymbol,
  StateSymbol,
} from "@/components/exams/CatalogSymbols";
import { ExamSelectionGrid, type ExamSelectionItem } from "@/components/exams/ExamSelectionGrid";
import { CatalogTestGrid, type CatalogTestFilterItem } from "@/components/exams/CatalogTestGrid";
import { SubjectFilterRibbon } from "@/components/exams/SubjectFilterRibbon";
import { PublicHeader } from "@/components/site/PublicHeader";
import { CatalogSteps } from "@/components/exams/CatalogSteps";
import { getMockTestCatalogData } from "@/lib/catalog-data";
import { hasMockTestSuffixOrMention, displayMockTestHeading } from "@/lib/exam-catalog";
import {
  categoryUrl,
  examUrl,
  mockTestUrl,
  paperUrl,
  specializationUrl,
  stateUrl,
  subjectUrl,
} from "@/lib/public-urls";
import { expandSearchableText, scoreCatalogMatch } from "@/lib/catalog-search";
import { getExamTeluguMetadata } from "@/lib/telugu-seo";
import { buildPaperDisplayMap, type OrderedPaper } from "@/lib/papers";
import { MockTestCardAction } from "@/components/mock-tests/MockTestCardAction";
import { StudentResumePracticeBanner } from "@/components/site/StudentResumePracticeBanner";
import { resolvePublicRoute } from "@/lib/public-route-data";
import { formatMarkValue, resolveMockTestScoring, summarizeExamNegativeMarking } from "@/lib/scoring";
import { SupportPromptModal } from "@/components/growth/SupportPromptModal";
import { getGrowthSettings } from "@/lib/growth-settings";

// ⚡ Cache on global Edge CDN and revalidate every 5 minutes
export const revalidate = 300;

export type Filters = {
  state?: string;
  category?: string;
  exam?: string;
  specialization?: string;
  paper?: string;
  subject?: string;
  section?: string;
  q?: string;
  type?: string;
  page?: string;
  view?: string;
};

export type MockTestsPageProps = {
  searchParams: Promise<Filters>;
};

export type InternalMockTestsPageProps = MockTestsPageProps & {
  canonicalPath?: string;
};

type MockTestStats = {
  mock_test_id: string;
  question_count: number;
  total_marks: number;
  maximum_negative_marks: number;
};

type CatalogTest = {
  id: string;
  paper_id: string;
  subject_id: string | null;
  subject_section_id?: string | null;
  test_scope: string;
  series_number: number;
  title: string;
  description: string | null;
  duration_minutes: number;
  target_question_count: number | null;
  access_type: string;
  pdf_url?: string | null;
  slug: string;
  paper: { id: string; name: string; slug: string };
  exam: { id: string; name: string; slug: string };
  category: { id: string; name: string; slug: string };
  state: { id: string; name: string; code: string; slug: string };
  subject?: { id: string; name: string; slug: string };
  section?: { id: string; name: string; slug: string };
  paperDisplay?: { number: number; shortLabel: string; label: string };
  questions: number | null;
  marks: number | null;
  negativeMarks: number;
};

export async function generateMetadata({ searchParams }: MockTestsPageProps): Promise<Metadata> {
  const filters = await searchParams;
  const title = "TG & AP State Exam Mock Tests";
  const description =
    "Choose your state, exam and paper to find the right mock-test series. Practise Telangana and Andhra Pradesh exams in English and Telugu.";
  const isFiltered = Boolean(
    filters.state || filters.exam || filters.paper || filters.q || filters.type || filters.view ||
      (filters.page && filters.page !== "1"),
  );

  return {
    title,
    description,
    alternates: { canonical: "/mock-tests" },
    robots: isFiltered ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      url: "/mock-tests",
      title,
      description,
      siteName: "Varadhi Prep",
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Varadhi Prep state exam mock tests" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}

function withQuery(path: string, filters: Filters = {}) {
  const params = new URLSearchParams();
  for (const key of ["q", "type", "page", "view", "section"] as const) {
    const value = filters[key];
    if (value && value !== "all") params.set(key, value);
  }
  const query = params.toString();
  return `${path}${query ? `?${query}` : ""}`;
}

function testTypeUrl(
  type: "all" | "paper" | "subject",
  stateSlug: string,
  examSlug: string,
  paperSlug: string,
  subjectSlug?: string,
) {
  const path = type === "subject" && subjectSlug
    ? subjectUrl(stateSlug, examSlug, paperSlug, subjectSlug)
    : paperUrl(stateSlug, examSlug, paperSlug);
  return withQuery(path, { type });
}

export default async function MockTestsPage(
  props: InternalMockTestsPageProps,
): Promise<React.ReactElement>;
export default async function MockTestsPage(
  props: MockTestsPageProps,
): Promise<React.ReactElement>;
export default async function MockTestsPage(
  props: InternalMockTestsPageProps,
) {
  const { searchParams, canonicalPath } = props;
  const filters = await searchParams;
  const [catalog, growthSettings] = await Promise.all([
    getMockTestCatalogData(),
    getGrowthSettings(),
  ]);
  if (catalog.hasError) {
    // Throw instead of rendering a 200 OK error banner so ISR / CDN never caches a broken catalogue page.
    throw new Error("The mock-test catalogue could not be loaded.");
  }
  const { states, categories, exams, specializations, papers, subjects, sections = [] } = catalog;
  const paperDisplayById = buildPaperDisplayMap(papers as OrderedPaper[]);
  const stateById = new Map(states.map((item) => [item.id, item]));
  const categoryById = new Map(categories.map((item) => [item.id, item]));
  const examById = new Map(exams.map((item) => [item.id, item]));
  const specializationById = new Map(specializations.map((item) => [item.id, item]));
  const paperById = new Map(papers.map((item) => [item.id, item]));
  const subjectById = new Map(subjects.map((item) => [item.id, item]));
  const sectionById = new Map(sections.map((item) => [item.id, item]));
  const statsByTestId = new Map(
    (catalog.stats as MockTestStats[]).map((item) => [item.mock_test_id, item]),
  );

  let selectedState = states.find((state) => state.slug === filters.state || state.id === filters.state);
  if (!selectedState && filters.state) selectedState = (await resolvePublicRoute({ stateSlug: filters.state }))?.state;
  let selectedCategory = selectedState
    ? categories.find((category) => category.state_id === selectedState.id && (category.slug === filters.category || category.id === filters.category))
    : undefined;
  if (!selectedCategory && selectedState && filters.category) selectedCategory = (await resolvePublicRoute({ stateSlug: selectedState.slug, categorySlug: filters.category }))?.category;
  const stateExams = selectedState
    ? exams.filter((exam) => categoryById.get(exam.exam_id)?.state_id === selectedState.id && (!selectedCategory || exam.exam_id === selectedCategory.id))
    : [];
  let selectedExam = stateExams.find((exam) => exam.id === filters.exam || exam.slug === filters.exam);
  if (!selectedExam && selectedState && filters.exam) selectedExam = (await resolvePublicRoute({ stateSlug: selectedState.slug, examSlug: filters.exam }))?.exam;
  let selectedSpecialization = selectedExam
    ? specializations.find((item) => item.exam_group_id === selectedExam.id && (item.id === filters.specialization || item.slug === filters.specialization))
    : undefined;
  if (!selectedSpecialization && selectedState && selectedExam && filters.specialization) selectedSpecialization = (await resolvePublicRoute({ stateSlug: selectedState.slug, examSlug: selectedExam.slug, specializationSlug: filters.specialization }))?.specialization;
  const examPapers = selectedExam ? papers.filter((paper) => paper.exam_group_id === selectedExam.id && (!selectedSpecialization || paper.specialization_id === selectedSpecialization.id || !paper.specialization_id)) : [];
  let selectedPaper = examPapers.find((paper) => paper.id === filters.paper || paper.slug === filters.paper);
  if (!selectedPaper && selectedState && selectedExam && filters.paper) selectedPaper = (await resolvePublicRoute({ stateSlug: selectedState.slug, examSlug: selectedExam.slug, paperSlug: filters.paper }))?.paper;
  let selectedSubject = selectedPaper
    ? subjects.find((subject) => subject.paper_id === selectedPaper.id && (subject.id === filters.subject || subject.slug === filters.subject))
    : undefined;
  if (!selectedSubject && selectedState && selectedExam && selectedPaper && filters.subject) selectedSubject = (await resolvePublicRoute({ stateSlug: selectedState.slug, examSlug: selectedExam.slug, paperSlug: selectedPaper.slug, subjectSlug: filters.subject }))?.subject;
  if (!canonicalPath && selectedState) {
    const destination = selectedSubject && selectedExam && selectedPaper
      ? subjectUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug, selectedSubject.slug)
      : selectedPaper && selectedExam
        ? paperUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug)
        : selectedSpecialization && selectedExam
          ? specializationUrl(selectedState.slug, selectedExam.slug, selectedSpecialization.slug)
        : selectedExam
          ? examUrl(selectedState.slug, selectedExam.slug)
          : selectedCategory
            ? categoryUrl(selectedState.slug, selectedCategory.slug)
          : stateUrl(selectedState.slug);
    permanentRedirect(withQuery(destination, filters));
  }
  const resolvedCategory = selectedExam ? categoryById.get(selectedExam.exam_id) : selectedCategory;
  const query = filters.q?.trim().toLowerCase() ?? "";
  const isSearching = Boolean(query);
  const selectedType = filters.type === "paper" || filters.type === "subject"
    ? filters.type
    : selectedSubject
      ? "subject"
      : "all";

  const subjectSections = selectedSubject
    ? sections.filter((s) => s.subject_id === selectedSubject.id && s.is_active)
    : [];
  const selectedSection = filters.section
    ? subjectSections.find((s) => s.slug === filters.section || s.id === filters.section)
    : undefined;

  const needsTests = Boolean(selectedState || isSearching || selectedPaper);

  const tests = needsTests
    ? catalog.tests.flatMap((test) => {
        const paper = paperById.get(test.paper_id);
        const exam = paper ? examById.get(paper.exam_group_id) : undefined;
        const category = exam ? categoryById.get(exam.exam_id) : undefined;
        const state = category ? stateById.get(category.state_id) : undefined;
        if (!paper || !exam || !category || !state) return [];
        const subject = test.subject_id ? subjectById.get(test.subject_id) : undefined;
        const specialization = paper.specialization_id ? specializationById.get(paper.specialization_id) : undefined;
        const section = test.subject_section_id ? sectionById.get(test.subject_section_id) : undefined;
        const paperDisplay = paperDisplayById.get(paper.id);
        const stats = statsByTestId.get(test.id);
        const configuredQuestionCount = Number(test.target_question_count ?? paper.question_count ?? 0);
        const questions = stats
          ? Number(stats.question_count)
          : configuredQuestionCount > 0
            ? configuredQuestionCount
            : null;
        const defaultCorrectMarks = Number(paper.default_correct_marks ?? 0);
        const marks = stats
          ? Number(stats.total_marks)
          : questions !== null && defaultCorrectMarks > 0
            ? questions * defaultCorrectMarks
            : null;
        const scoring = resolveMockTestScoring({
          stats,
          targetQuestionCount: test.target_question_count,
          paperQuestionCount: paper.question_count,
          defaultCorrectMarks: paper.default_correct_marks,
          defaultNegativeMarks: paper.default_negative_marks,
        });
        const negativeMarks = scoring.negativeMarks;
        const timestamp = new Date(test.published_at || test.created_at || test.updated_at || 0).getTime();
        return [{ ...test, paper, exam, category, state, subject, specialization, section, paperDisplay, questions, marks, negativeMarks, timestamp }];
      })
    : [];

  const hasUnsectionedTests = selectedSubject && needsTests
    ? tests.find((t) => t.subject?.id === selectedSubject.id && !t.subject_section_id) !== undefined
    : false;

  const paperCountsByExam = new Map<string, number>();
  const subjectTextByExam = new Map<string, string[]>();

  if (isSearching) {
    const subjectsByPaperId = new Map<string, string[]>();
    for (const s of subjects) {
      if (!s.is_active) continue;
      const existing = subjectsByPaperId.get(s.paper_id) ?? [];
      existing.push(`${s.name} ${s.description ?? ""}`);
      subjectsByPaperId.set(s.paper_id, existing);
    }
    for (const paper of papers) {
      paperCountsByExam.set(paper.exam_group_id, (paperCountsByExam.get(paper.exam_group_id) ?? 0) + 1);
      const examSubjects = subjectsByPaperId.get(paper.id);
      if (examSubjects && examSubjects.length > 0) {
        const existing = subjectTextByExam.get(paper.exam_group_id) ?? [];
        existing.push(...examSubjects);
        subjectTextByExam.set(paper.exam_group_id, existing);
      }
    }
  }

  const examMetaById = isSearching
    ? new Map(
        exams.map((exam) => {
          const category = categoryById.get(exam.exam_id);
          const state = category ? stateById.get(category.state_id) : undefined;
          const teluguData = state ? getExamTeluguMetadata(exam.slug, exam.name, state.slug) : null;
          const patternText = teluguData?.pattern
            ? `${teluguData.pattern.authority} ${teluguData.pattern.stages.join(" ")} ${teluguData.pattern.subjects.map((sub) => `${sub.name} ${sub.teluguName} ${sub.description}`).join(" ")}`
            : "";
          const scheduleText = teluguData?.schedule
            ? `${teluguData.schedule.authority} ${teluguData.schedule.postName} ${teluguData.schedule.prelimsExamDate} ${teluguData.schedule.events.map((e) => `${e.title} ${e.teluguTitle} ${e.detail}`).join(" ")}`
            : "";
          const jobProfileText = teluguData?.jobProfile
            ? `${teluguData.jobProfile.roleTitle} ${teluguData.jobProfile.department} ${teluguData.jobProfile.payScale} ${teluguData.jobProfile.grossSalaryMonthly} ${teluguData.jobProfile.eligibility.education} ${teluguData.jobProfile.eligibility.ageLimit} ${teluguData.jobProfile.duties.map((d) => `${d.title} ${d.teluguTitle ?? ""} ${d.description}`).join(" ")}`
            : "";
          const searchable = expandSearchableText([
            state?.name,
            state?.code,
            category?.name,
            exam.name,
            exam.description,
            teluguData?.teluguName,
            teluguData?.keywords.join(" "),
            patternText,
            scheduleText,
            jobProfileText,
            subjectTextByExam.get(exam.id)?.join(" "),
            "exam syllabus pattern mock test timeline duties salary",
          ]);
          return [exam.id, { state, category, teluguData, searchable }] as const;
        }),
      )
    : new Map<string, { state?: typeof states[0]; category?: typeof categories[0]; teluguData?: ReturnType<typeof getExamTeluguMetadata>; searchable?: string }>();

  const matchingExams = isSearching
    ? exams
        .flatMap((exam) => {
          const meta = examMetaById.get(exam.id);
          if (!meta?.state || !meta.category) return [];
          if (selectedState && meta.state.id !== selectedState.id) return [];
          if (selectedCategory && meta.category.id !== selectedCategory.id) return [];
          if (selectedExam && exam.id !== selectedExam.id) return [];
          const primary = `${meta.state.name} ${meta.state.code} ${exam.name} ${meta.teluguData?.teluguName ?? ""}`;
          const score = scoreCatalogMatch(meta.searchable, query, primary);
          return score > 0
            ? [{
                exam,
                state: meta.state,
                category: meta.category,
                teluguData: meta.teluguData,
                paperCount: paperCountsByExam.get(exam.id) ?? 0,
                score,
              }]
            : [];
        })
        .sort((a, b) => b.score - a.score)
    : [];

  const scoreByTestId = new Map<string, number>();
  const matchingTests = needsTests
    ? tests.filter((test) => {
        const matchesFilters =
          (!selectedState || test.state.id === selectedState.id) &&
          (!selectedCategory || test.category.id === selectedCategory.id) &&
          (!selectedExam || test.exam.id === selectedExam.id) &&
          (!selectedSpecialization || test.specialization?.id === selectedSpecialization.id || !test.specialization) &&
          (!selectedPaper || test.paper.id === selectedPaper.id) &&
          (selectedType !== "subject" || !selectedSubject || test.subject?.id === selectedSubject.id) &&
          (selectedType === "all" || test.test_scope === selectedType) &&
          (!selectedSection
            ? (selectedSubject && subjectSections.length > 0 && !isSearching
                ? (hasUnsectionedTests ? !test.subject_section_id : true)
                : true)
            : test.subject_section_id === selectedSection.id);

        if (!matchesFilters) return false;
        if (!query) return true;

        const examMeta = examMetaById.get(test.exam.id);
        const primary = `${test.state.name} ${test.state.code} ${test.exam.name} ${test.paperDisplay?.label ?? test.paper.name} ${test.subject?.name ?? ""} ${test.title}`;
        const searchable = expandSearchableText([
          primary,
          test.category.name,
          test.section?.name,
          test.description,
          test.exam.description,
          test.paper.description,
          test.subject?.description,
          examMeta?.teluguData?.teluguName,
          examMeta?.teluguData?.keywords.join(" "),
          examMeta?.teluguData?.pattern?.authority,
          examMeta?.teluguData?.pattern?.subjects.map((sub) => `${sub.name} ${sub.teluguName}`).join(" "),
          examMeta?.teluguData?.jobProfile?.roleTitle,
          examMeta?.teluguData?.schedule?.postName,
          "exam syllabus pattern mock test timeline duties salary",
        ]);
        const score = scoreCatalogMatch(searchable, query, primary);
        if (score > 0) {
          scoreByTestId.set(test.id, score);
          return true;
        }
        return false;
      })
    : [];

  if (needsTests && matchingTests.length > 1) {
    matchingTests.sort((a, b) => {
      if (isSearching) {
        const scoreDiff = (scoreByTestId.get(b.id) ?? 0) - (scoreByTestId.get(a.id) ?? 0);
        if (scoreDiff !== 0) return scoreDiff;
      }
      if (selectedSubject || selectedSection) {
        const diff = Number(a.series_number ?? 0) - Number(b.series_number ?? 0);
        if (diff !== 0) return diff;
        return (b.timestamp ?? 0) - (a.timestamp ?? 0);
      }
      const timeDiff = (b.timestamp ?? 0) - (a.timestamp ?? 0);
      if (timeDiff !== 0) return timeDiff;
      return Number(b.series_number ?? 0) - Number(a.series_number ?? 0);
    });
  }

  const pageSize = 24;
  const requestedPage = Number.parseInt(filters.page ?? "1", 10);
  const totalPages = Math.max(1, Math.ceil(matchingTests.length / pageSize));
  const currentPage = Number.isFinite(requestedPage)
    ? Math.min(totalPages, Math.max(1, requestedPage))
    : 1;
  const paginatedTests = matchingTests.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const stateStats = new Map(states.map((state) => {
    const stateCategoryIds = new Set(categories.filter((category) => category.state_id === state.id).map((category) => category.id));
    return [state.id, {
      exams: exams.filter((exam) => stateCategoryIds.has(exam.exam_id)).length,
    }];
  }));

  const dataError = catalog.hasError;
    const currentPaperTests = selectedPaper
    ? tests.filter((t) => (!selectedState || t.state.id === selectedState.id) && (!selectedExam || t.exam.id === selectedExam.id) && (!selectedSpecialization || t.specialization?.id === selectedSpecialization.id || !t.specialization) && t.paper.id === selectedPaper.id)
    : [];
  const currentPaperAllCount = currentPaperTests.length;
  const currentPaperOnlyCount = currentPaperTests.filter((t) => t.test_scope === "paper").length;
  const currentSubjectOnlyCount = currentPaperTests.filter((t) => t.test_scope === "subject").length;

  const paperSubjects = selectedPaper
    ? subjects.filter((subject) => {
        if (subject.paper_id !== selectedPaper.id || !subject.is_active) return false;
        const testCount = tests.filter((t) => t.subject?.id === subject.id).length;
        return testCount > 0;
      })
    : [];
  const examSelectionItems: ExamSelectionItem[] = selectedState
    ? stateExams.map((exam) => {
      const category = categoryById.get(exam.exam_id);
      const teluguMeta = getExamTeluguMetadata(exam.slug, exam.name, selectedState.slug);
      return {
        id: exam.id,
        name: exam.name,
        slug: exam.slug,
        boardName: category?.name ?? "Exam board",
        contextLabel: `${selectedState.code} · ${category?.name ?? "Exam board"}`,
        paperCount: papers.filter((paper) => paper.exam_group_id === exam.id).length,
        href: examUrl(selectedState.slug, exam.slug),
        teluguName: teluguMeta?.teluguName,
        description: exam.description ?? undefined,
      };
    })
    : [];

  const rootExamSelectionItems: ExamSelectionItem[] = !selectedState && !isSearching
    ? exams.flatMap((exam) => {
        const category = categoryById.get(exam.exam_id);
        const state = category ? stateById.get(category.state_id) : undefined;
        if (!state) return [];
        const teluguMeta = getExamTeluguMetadata(exam.slug, exam.name, state.slug);
        return [{
          id: exam.id,
          name: exam.name.toLowerCase().includes(state.name.toLowerCase()) ? exam.name : `${state.name} ${exam.name}`,
          slug: exam.slug,
          boardName: `${state.code} · ${category?.name ?? "Exam"}`,
          contextLabel: `${state.name} · ${category?.name ?? "Exam board"}`,
          paperCount: papers.filter((paper) => paper.exam_group_id === exam.id).length,
          href: examUrl(state.slug, exam.slug),
          teluguName: teluguMeta?.teluguName,
          description: exam.description ?? undefined,
        }];
      })
    : [];

  return (
    <main className="student-page min-h-screen bg-[#f6faf8] text-[#132621] w-full max-w-full overflow-x-hidden">
      <PublicHeader />
      <section className="border-b border-slate-200/80 bg-gradient-to-b from-[#eaf2ef]/70 via-[#f2f7f5]/50 to-[#f6faf8]">
        <div className="relative mx-auto grid max-w-7xl gap-6 px-3.5 sm:gap-8 sm:px-6 lg:px-8 py-6 sm:py-10 md:grid-cols-[1.18fr_0.82fr] md:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/90 bg-teal-50/90 px-3 py-1 text-xs font-semibold text-teal-900">
                <MockSymbol className="h-3.5 w-3.5 text-teal-700" /> Official Pattern Test Series
              </span>
              {selectedState && (
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {selectedState.name}
                </span>
              )}
            </div>
            <h1 className="font-display mt-3.5 max-w-3xl text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              {selectedExam && selectedState
                ? hasMockTestSuffixOrMention(selectedExam.name)
                  ? selectedExam.name.toLowerCase().includes(selectedState.name.toLowerCase())
                    ? selectedExam.name
                    : `${selectedExam.name} for ${selectedState.name}`
                  : `${selectedExam.name} Mock Tests (${selectedState.code})`
                : "State Competitive Exam Mock Tests"}
            </h1>
            <p className="mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base sm:leading-7">
              {selectedExam
                ? (() => {
                    const scopePapers = selectedPaper ? [selectedPaper] : examPapers;
                    const scopeNegative = summarizeExamNegativeMarking(scopePapers);
                    const markingPhrase =
                      scopePapers.length === 0
                        ? "official exam scoring"
                        : scopeNegative.hasAnyNegative && !scopeNegative.hasNoNegative
                          ? "negative marking"
                          : scopeNegative.hasAnyNegative
                            ? "official paper-wise marking"
                            : "zero negative marking";
                    return `Practise timed ${selectedExam.name} papers designed to the latest official syllabus with bilingual questions, ${markingPhrase}, and instant detailed solutions.`;
                  })()
                : "Full-length papers and targeted subject practice for Telangana and Andhra Pradesh competitive exams with real exam timing and scoring."}
            </p>
          </div>
          <form action="/mock-tests" method="get" className="min-w-0 w-full rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 shadow-xs">
            {selectedState && <input type="hidden" name="state" value={selectedState.slug} />}
            <p className="text-xs font-bold uppercase tracking-wider text-teal-800">Search Test Series</p>
            <div className="mt-2.5 flex min-w-0 gap-2">
              <input
                id="catalog-search"
                name="q"
                type="search"
                defaultValue={filters.q ?? ""}
                placeholder="Search exam, paper, or topic..."
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50/50 px-3 sm:px-4 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 transition"
              />
              <button
                type="submit"
                className="inline-flex h-11 shrink-0 px-3.5 sm:px-4 items-center justify-center rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-semibold text-sm transition shadow-xs"
                aria-label="Search mock tests"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m16.5 16.5 4 4" />
                </svg>
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">e.g. Group 2, Constable, General Studies, Current Affairs</p>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-3.5 py-6 pb-20 sm:px-8 sm:py-10 sm:pb-14">
        <CatalogSteps
          state={selectedState ? { value: selectedState.name, href: "/mock-tests" } : undefined}
          exam={selectedState && selectedExam ? { value: selectedExam.name, href: stateUrl(selectedState.slug) } : undefined}
          paper={selectedState && selectedExam && selectedPaper ? { value: paperDisplayById.get(selectedPaper.id)?.shortLabel ?? selectedPaper.name, href: examUrl(selectedState.slug, selectedExam.slug) } : undefined}
        />

        {!isSearching && !selectedState && <StudentResumePracticeBanner className="mb-6" />}

        {dataError ? (
          <section className="mt-7 rounded-3xl border border-red-200 bg-red-50 p-7 text-red-800">
            <h2 className="font-display text-xl">The mock-test catalogue could not be loaded.</h2>
            <p className="mt-2 text-sm">Please refresh the page after the catalogue database update is applied.</p>
          </section>
        ) : isSearching ? (
          <div className="space-y-8">
            {matchingExams.length > 0 && (
              <CatalogSection
                eyebrow="Exam & Syllabus Guides"
                title={`Matching exams & syllabus (${matchingExams.length})`}
                description="Open official exam syllabus breakdowns, selection stages, and free bilingual mock test series."
              >
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {matchingExams.map((item) => {
                    const displayExamTitle = item.exam.name.toLowerCase().includes(item.state.name.toLowerCase())
                      ? item.exam.name
                      : `${item.state.name} ${item.exam.name}`;
                    return (
                    <div
                      key={item.exam.id}
                      className="flex flex-col justify-between rounded-2xl border border-teal-200/80 bg-white p-5 shadow-2xs transition hover:border-teal-400 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-[11px] font-bold text-teal-900">
                            {item.state.code} · {item.category.name}
                          </span>
                          <span className="text-xs font-semibold text-slate-500">
                            {item.paperCount} paper{item.paperCount === 1 ? "" : "s"}
                          </span>
                        </div>
                        <h3 className="font-display mt-3 text-lg font-bold text-slate-900">
                          {displayExamTitle}
                        </h3>
                        {item.teluguData && (
                          <p className="mt-1 text-xs font-semibold text-teal-800">
                            {item.teluguData.teluguName}
                          </p>
                        )}
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {item.exam.description?.trim() ||
                            item.teluguData?.bilingualDescription ||
                            `Complete exam syllabus, pattern, and free bilingual mock tests for ${item.exam.name}.`}
                        </p>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <Link
                          href={examUrl(item.state.slug, item.exam.slug)}
                          prefetch={false}
                          className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-teal-800 hover:bg-teal-900 px-4 py-2 text-xs font-semibold text-white transition shadow-xs"
                        >
                          Explore {item.exam.name} Tests →
                        </Link>
                      </div>
                    </div>
                  );})}
                </div>
              </CatalogSection>
            )}
            <CatalogSection eyebrow="Search results" title={`${matchingTests.length} result${matchingTests.length === 1 ? "" : "s"} for “${filters.q?.trim()}”`} action={<Link href={selectedState ? stateUrl(selectedState.slug) : "/mock-tests"} className="text-sm font-bold text-teal-800">Clear search</Link>}>
              <TestGrid tests={paginatedTests} />
              <CatalogPagination filters={filters} page={currentPage} totalPages={totalPages} basePath={selectedState && selectedExam ? examUrl(selectedState.slug, selectedExam.slug) : selectedState ? stateUrl(selectedState.slug) : "/mock-tests"} />
            </CatalogSection>
          </div>
        ) : !selectedState ? (
          <div className="space-y-8">
            <CatalogSection
              eyebrow="Step 1"
              title="Choose your target state"
              description="Select your state to explore dedicated competitive exams, official syllabus papers, and practice series."
            >
              <div className="student-stagger grid gap-4 md:grid-cols-3">
                {states.map((state) => {
                  const stats = stateStats.get(state.id) ?? { exams: 0 };
                  return (
                    <Link
                      key={state.id}
                      href={stateUrl(state.slug)}
                      prefetch={false}
                      className="student-card group flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-teal-400 hover:shadow-md"
                    >
                      <div>
                        <span className="flex items-start justify-between gap-4">
                          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-slate-200/80 bg-slate-50 text-slate-700 shadow-2xs transition-all duration-200 group-hover:scale-105 group-hover:border-slate-300 group-hover:bg-slate-100 group-hover:text-slate-900">
                            <StateSymbol slug={state.slug} className="h-6 w-6" />
                          </span>
                          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-black tracking-wide text-slate-700">
                            {state.code}
                          </span>
                        </span>
                        <h2 className="font-display mt-5 text-2xl font-bold text-slate-950 group-hover:text-teal-800 transition">
                          {state.name}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          {state.description}
                        </p>
                      </div>
                      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
                        <span className="font-bold text-slate-600">
                          {stats.exams} exam{stats.exams === 1 ? "" : "s"}
                        </span>
                        <span className="font-black text-teal-700 transition group-hover:translate-x-1">
                          View exams →
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </CatalogSection>

            {rootExamSelectionItems.length > 0 && (
              <CatalogSection
                eyebrow="Quick Jump"
                title="Or jump straight to an exam"
                description="Browse and filter available Telangana and Andhra Pradesh exam series directly."
              >
                <ExamSelectionGrid
                  exams={rootExamSelectionItems}
                  searchPlaceholder="Filter exams across all states..."
                />
              </CatalogSection>
            )}
          </div>
        ) : !selectedExam ? (
          <CatalogSection
            eyebrow={`${selectedState.code} · Step 2`}
            title={`Select an exam in ${selectedState.name}`}
            description="Choose your competitive exam to view available papers and mock test series."
            action={<Link href="/mock-tests" className="text-sm font-bold text-teal-800">← Change state</Link>}
          >
            {stateExams.length === 0 ? <EmptyCatalog title="No exams are available for this state yet" detail="Active exams will appear here after they are added to the catalogue." /> : <ExamSelectionGrid exams={examSelectionItems} />}
          </CatalogSection>
        ) : !selectedPaper ? (
          <CatalogSection
            eyebrow={`${selectedState.code} · ${resolvedCategory?.name} · Step 3`}
            title={`Select a paper for ${selectedExam.name}`}
            description="Choose a paper to practice full-length mock tests or targeted subject practice."
            action={<Link href={stateUrl(selectedState.slug)} className="text-sm font-bold text-teal-800">← Change exam</Link>}
          >
            {examPapers.length === 0 ? <EmptyCatalog title="No papers are available yet" detail="The admin can add papers from the Exam Structure workspace." /> : <div className="student-stagger grid gap-3 sm:gap-4 md:grid-cols-2">{examPapers.map((paper) => {
              const display = paperDisplayById.get(paper.id);
              const specialization = paper.specialization_id ? specializationById.get(paper.specialization_id) : undefined;
              const paperTests = tests.filter((test) => test.paper.id === paper.id);
              return <Link key={paper.id} href={paperUrl(selectedState.slug, selectedExam.slug, paper.slug)} prefetch={false} className="student-card group flex min-w-0 items-center gap-3.5 sm:gap-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm transition hover:border-teal-400 hover:shadow-md">
                <span className="grid h-10 w-10 sm:h-12 sm:w-12 shrink-0 place-items-center rounded-xl border border-teal-100 bg-teal-50/70 text-teal-900 shadow-2xs transition-all duration-200 group-hover:scale-105 group-hover:border-teal-200 group-hover:bg-teal-100"><PaperSymbol className="h-5 w-5 sm:h-6 sm:w-6" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-teal-200/80 bg-teal-50 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-teal-800">
                      {display?.shortLabel ?? "Paper"}
                    </span>
                    {specialization && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-700 leading-snug">
                        {specialization.name}
                      </span>
                    )}
                  </span>
                  <strong className="font-display mt-1.5 block text-base sm:text-lg font-bold leading-snug text-slate-900 group-hover:text-teal-800 transition break-words">{paper.name}</strong>
                  <span className="mt-1 sm:mt-1.5 block text-xs font-semibold text-slate-500">{paperTests.length} mock test{paperTests.length === 1 ? "" : "s"}</span>
                </span>
                <span className="text-base sm:text-lg font-black text-teal-700 transition group-hover:translate-x-1 shrink-0 ml-1">→</span>
              </Link>;
            })}</div>}
          </CatalogSection>
        ) : (
          <CatalogSection
            eyebrow={`${selectedState.code} · ${selectedExam.name} · ${paperDisplayById.get(selectedPaper.id)?.shortLabel}`}
            title="Available Mock Tests"
            description="Take timed tests simulating real examination conditions with instant scorecards and detailed bilingual answers."
            action={
              selectedSubject ? (
                <div className="flex items-center gap-3">
                  <Link
                    href={testTypeUrl("subject", selectedState.slug, selectedExam.slug, selectedPaper.slug)}
                    className="text-sm font-bold text-teal-800 hover:text-teal-950"
                  >
                    All subjects →
                  </Link>
                  <Link
                    href={examUrl(selectedState.slug, selectedExam.slug)}
                    className="text-sm font-bold text-slate-500 hover:text-slate-700"
                  >
                    Change paper
                  </Link>
                </div>
              ) : (
                <Link href={examUrl(selectedState.slug, selectedExam.slug)} className="text-sm font-bold text-teal-800 hover:text-teal-950">
                  Change paper
                </Link>
              )
            }
          >
            <div className="mb-6 inline-flex max-w-full flex-wrap items-center gap-1 sm:gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-100/90 p-1 sm:p-1.5 shadow-2xs">
              {([
                ['all', 'All Tests', currentPaperAllCount],
                ['paper', 'Full-Length Tests', currentPaperOnlyCount],
                ['subject', 'Subject Practice', currentSubjectOnlyCount],
              ] as const).map(([value, label, count]) => {
                const isActive = selectedType === value;
                return (
                  <Link
                    key={value}
                    href={testTypeUrl(value, selectedState.slug, selectedExam.slug, selectedPaper.slug, selectedSubject?.slug)}
                    className={`inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all duration-150 ${
                      isActive
                        ? "bg-teal-800 text-white shadow-xs"
                        : "text-slate-700 hover:text-slate-950 hover:bg-white/80"
                    }`}
                  >
                    <span>{label}</span>
                    {count > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-bold ${
                          isActive
                            ? "bg-teal-900/70 text-teal-100"
                            : "bg-slate-200/90 text-slate-700"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            {selectedType !== "paper" && paperSubjects.length > 0 && (
              <SubjectFilterRibbon
                headerLabel={selectedSubject ? `Subject: ${selectedSubject.name}` : "Filter by Subject"}
                subjectCount={paperSubjects.length}
                hasSelectedSubject={Boolean(selectedSubject)}
                allSubjectsHref={testTypeUrl(selectedType === "all" ? "all" : "subject", selectedState.slug, selectedExam.slug, selectedPaper.slug)}
                scrollContainerClassName="flex items-center gap-2 overflow-x-auto touch-pan-x no-scrollbar scroll-smooth py-0.5"
              >
                <Link
                  href={testTypeUrl(selectedType === "all" ? "all" : "subject", selectedState.slug, selectedExam.slug, selectedPaper.slug)}
                  data-selected={!selectedSubject}
                  className={`inline-flex min-h-[42px] sm:min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap active:scale-[0.98] ${
                    !selectedSubject
                      ? "bg-teal-800 text-white shadow-xs border border-teal-800"
                      : "border border-slate-200 bg-slate-50/90 text-slate-700 hover:border-teal-300 hover:bg-white"
                  }`}
                >
                  <span>{!selectedSubject ? "✓ " : ""}All subjects</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                      !selectedSubject ? "bg-teal-900/70 text-teal-100" : "bg-slate-200/90 text-slate-700"
                    }`}
                  >
                    {selectedType === "subject" ? currentSubjectOnlyCount : currentPaperAllCount}
                  </span>
                </Link>
                {paperSubjects.map((sub) => {
                  const isSelected = selectedSubject?.id === sub.id;
                  const subTestsCount = tests.filter((t) => t.subject?.id === sub.id).length;
                  return (
                    <Link
                      key={sub.id}
                      href={subjectUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug, sub.slug)}
                      prefetch={true}
                      data-selected={isSelected}
                      className={`inline-flex min-h-[42px] sm:min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap active:scale-[0.98] ${
                        isSelected
                          ? "bg-teal-800 text-white shadow-xs border border-teal-800"
                          : "border border-slate-200 bg-slate-50/90 text-slate-700 hover:border-teal-300 hover:bg-white"
                      }`}
                    >
                      <span className="leading-snug">{isSelected ? "✓ " : ""}{sub.name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                          isSelected ? "bg-teal-900/70 text-teal-100" : "bg-slate-200/90 text-slate-700"
                        }`}
                      >
                        {subTestsCount}
                      </span>
                    </Link>
                  );
                })}
              </SubjectFilterRibbon>
            )}

            {selectedType === "subject" && !selectedSubject && paperSubjects.length > 0 && (
              <div className="mb-10">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.14em] text-teal-700">
                      Subject Catalogue
                    </p>
                    <h3 className="font-display mt-0.5 text-xl font-bold text-slate-900 sm:text-2xl">
                      Choose a subject for targeted practice
                    </h3>
                  </div>
                </div>

                <div className="student-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {paperSubjects.map((sub) => {
                    const subTestsCount = tests.filter((t) => t.subject?.id === sub.id).length;
                    return (
                      <Link
                        key={sub.id}
                        href={subjectUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug, sub.slug)}
                        className="student-card group flex min-w-0 flex-col justify-between rounded-2xl sm:rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs transition hover:border-teal-400 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="grid h-10 w-10 sm:h-11 sm:w-11 shrink-0 place-items-center rounded-xl sm:rounded-2xl border border-teal-100/90 bg-teal-50/70 text-teal-900 shadow-2xs transition-all duration-200 group-hover:scale-105 group-hover:border-teal-200 group-hover:bg-teal-100">
                              <PaperSymbol className="h-5 w-5 sm:h-6 sm:w-6" />
                            </span>
                            <span className="rounded-full border border-teal-200/80 bg-teal-50/70 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-teal-900 leading-snug">
                              {paperDisplayById.get(selectedPaper.id)?.shortLabel ?? "Paper"}
                            </span>
                          </div>
                          <h3 className="font-display mt-3 text-base sm:text-lg font-bold leading-snug text-slate-950 group-hover:text-teal-800 transition break-words">
                            {sub.name}
                          </h3>
                          {sub.description ? (
                            <p className="mt-1 text-xs text-slate-600 line-clamp-2 break-words">
                              {sub.description}
                            </p>
                          ) : (
                            <p className="mt-1 text-xs text-slate-400 break-words">
                              {selectedState.code} · {selectedExam.name}
                            </p>
                          )}
                        </div>
                        <div className="mt-3.5 sm:mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs sm:text-sm">
                          <span className="font-bold text-slate-600">
                            {subTestsCount} mock test{subTestsCount === 1 ? "" : "s"}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-bold text-teal-800 transition group-hover:translate-x-1">
                            Open tests →
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sub-sections grid when in subject view and sections exist and not filtering to a section */}
            {selectedType === "subject" && selectedSubject && subjectSections.length > 0 && !selectedSection && (
              <div className="mb-10">
                <div className="mb-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.14em] text-teal-700">
                    Monthly &amp; Topic Practice
                  </p>
                  <h3 className="font-display mt-0.5 text-xl font-bold text-slate-900 sm:text-2xl">
                    Choose a month or topic in {selectedSubject.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Select a month to practise its dedicated series of mock tests.
                  </p>
                </div>

                <div className="student-stagger grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {subjectSections.map((sec) => {
                    const secTests = tests.filter((t) => t.subject_section_id === sec.id);
                    return (
                      <Link
                        key={sec.id}
                        href={withQuery(subjectUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug, selectedSubject.slug), {
                          ...filters,
                          section: sec.slug,
                          page: undefined,
                        })}
                        className="student-card group flex min-w-0 flex-col justify-between rounded-2xl sm:rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs transition hover:border-teal-400 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99]"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="grid h-9 w-9 sm:h-10 sm:w-10 place-items-center rounded-xl sm:rounded-2xl border border-slate-200/80 bg-slate-50 text-slate-700 shadow-2xs transition-all duration-200 group-hover:scale-105 group-hover:border-slate-300 group-hover:bg-slate-100 group-hover:text-slate-900">
                              <svg className="h-4 w-4 sm:h-5 sm:w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="18" height="18" x="3" y="4" rx="2" /><line x1="16" x2="16" y1="2" y2="6" /><line x1="8" x2="8" y1="2" y2="6" /><line x1="3" x2="21" y1="10" y2="10" /></svg>
                            </span>
                            <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold tracking-wide text-teal-800">
                              {secTests.length} test{secTests.length === 1 ? "" : "s"}
                            </span>
                          </div>
                          <h4 className="font-display mt-3 text-base sm:text-lg font-bold text-slate-950 group-hover:text-teal-800 transition break-words">
                            {sec.name}
                          </h4>
                        </div>
                        <div className="mt-3.5 sm:mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                          <span className="font-semibold text-slate-500">Practice series</span>
                          <span className="font-black text-teal-800 transition group-hover:translate-x-1">
                            Open tests →
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sub-section header banner when viewing a specific section */}
            {selectedType === "subject" && selectedSubject && selectedSection && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/60 p-4">
                <div className="flex items-center gap-3">
                  <Link
                    href={withQuery(subjectUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug, selectedSubject.slug), {
                      ...filters,
                      section: undefined,
                      page: undefined,
                    })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-50 transition shadow-sm"
                  >
                    ← Back to all {selectedSubject.name}
                  </Link>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Sub-section</span>
                    <h4 className="font-display text-base font-bold text-slate-900">{selectedSection.name}</h4>
                  </div>
                </div>
                <span className="rounded-full bg-teal-800 px-3 py-1 text-xs font-black text-white">
                  {matchingTests.length} Mock Test{matchingTests.length === 1 ? "" : "s"}
                </span>
              </div>
            )}

            {(!selectedSubject || subjectSections.length === 0 || selectedSection || matchingTests.length > 0) && (
              <div className="mb-5">
                <p className="text-[11px] font-black uppercase tracking-[0.12em] text-teal-700">
                  {selectedSection
                    ? `${selectedSection.name} Tests`
                    : selectedSubject && subjectSections.length > 0
                      ? (hasUnsectionedTests ? "Common Subject Practice" : `${selectedSubject.name} Practice Tests`)
                      : selectedSubject
                        ? `${selectedSubject.name} Tests`
                        : selectedType === "subject"
                          ? "Timed Practice"
                          : "Mock Series"}
                </p>
                <h3 className="font-display mt-0.5 text-xl font-bold text-slate-900 sm:text-2xl">
                  {selectedSection
                    ? `${selectedSubject?.name} · ${selectedSection.name} Mock Tests`
                    : selectedSubject && subjectSections.length > 0
                      ? (hasUnsectionedTests ? `Common ${selectedSubject.name} Mock Tests` : `${selectedSubject.name} Mock Tests`)
                      : selectedSubject
                        ? `${selectedSubject.name} Mock Tests`
                        : selectedType === "subject"
                          ? "Latest mock tests in all subjects"
                          : "Latest Uploaded Mock Tests"}
                </h3>
              </div>
            )}

            {(!selectedSubject || subjectSections.length === 0 || selectedSection || matchingTests.length > 0) && (
              <TestGrid
                tests={
                  selectedType === "subject" && !selectedSubject
                    ? paginatedTests.slice(0, 4)
                    : paginatedTests
                }
              />
            )}

            {selectedType === "subject" && !selectedSubject && paginatedTests.length > 4 ? (
              <div className="mt-6 flex justify-center">
                <p className="text-xs font-semibold text-slate-500">
                  Select any subject above to practice all {matchingTests.length} tests
                </p>
              </div>
            ) : (
              <CatalogPagination
                filters={filters}
                page={currentPage}
                totalPages={totalPages}
                basePath={
                  selectedType === "subject" && selectedSubject
                    ? subjectUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug, selectedSubject.slug)
                    : paperUrl(selectedState.slug, selectedExam.slug, selectedPaper.slug)
                }
              />
            )}
          </CatalogSection>
        )}
      </div>

      {growthSettings.enabled && growthSettings.targetRoutes.mockTests && (
        <SupportPromptModal settings={growthSettings} />
      )}
    </main>
  );
}

function CatalogSection({ eyebrow, title, description, action, children }: { eyebrow: string; title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <section className="mt-6 sm:mt-8"><div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4"><div><p className="text-xs font-black uppercase tracking-[0.15em] text-teal-700">{eyebrow}</p><h2 className="font-display mt-1.5 sm:mt-2 text-xl sm:text-2xl lg:text-3xl tracking-tight break-words">{title}</h2>{description && <p className="mt-1.5 sm:mt-2 max-w-2xl text-xs sm:text-sm leading-relaxed sm:leading-6 text-slate-600">{description}</p>}</div>{action}</div>{children}</section>;
}

function TestGrid({ tests }: { tests: CatalogTest[] }) {
  if (tests.length === 0) return <EmptyCatalog title="No matching mock tests" detail="Try another paper or clear the current search." />;
  const items: CatalogTestFilterItem[] = tests.map((test) => {
    const testNum = String(test.series_number ?? 1).padStart(2, "0");
    const isFree = test.access_type === "free";
    const testHref = mockTestUrl(test.state.slug, test.exam.slug, test.paper.slug, test.slug);
    const marksDisplay = test.marks === null ? "—" : Number(test.marks).toFixed(2).replace(/\.00$/, "");
    const folderUrl = test.subject
      ? subjectUrl(test.state.slug, test.exam.slug, test.paper.slug, test.subject.slug)
      : paperUrl(test.state.slug, test.exam.slug, test.paper.slug);
    const folderName = test.subject?.name ?? test.paper.name;
    const testHeading = displayMockTestHeading({
      subjectName: test.subject?.name,
      sectionName: test.section?.name,
      testScope: test.test_scope,
      seriesNumber: Number(test.series_number ?? 1),
    });
    const searchText = `${testHeading} ${test.exam.name} ${test.paper.name} ${test.subject?.name ?? ""} ${test.section?.name ?? ""}`.toLowerCase();

    return {
      id: test.id,
      isFree,
      searchText,
      node: (
        <article
          key={test.id}
          className="student-card group relative min-w-0 max-w-full overflow-hidden flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs transition hover:border-teal-400 hover:shadow-md"
        >
          <div className="min-w-0 max-w-full">
            <div className="flex items-start justify-between gap-2.5 sm:gap-3 min-w-0 max-w-full">
              <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
                <span className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-teal-50/70 text-xs font-black text-teal-900 shadow-2xs transition-all duration-200 group-hover:border-teal-200 group-hover:bg-teal-100">
                  {testNum}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700 leading-snug break-words">
                    {test.state.code} · {test.exam.name} · {test.paperDisplay?.shortLabel ?? "Paper"}
                  </p>
                  <h3 className="font-display mt-0.5 text-sm sm:text-base font-bold leading-snug text-slate-900 transition group-hover:text-teal-800 sm:text-lg break-words">
                    <Link href={testHref} prefetch={false} className="hover:underline">
                      {testHeading}
                    </Link>
                  </h3>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold ${
                  isFree
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-amber-50 text-amber-900 border border-amber-200"
                }`}
              >
                {isFree ? "Free" : "Paid"} {/* Paid series */}
              </span>
            </div>

            <div className="mt-3.5 flex items-center justify-between gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs border border-slate-100 min-w-0 max-w-full">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-black text-slate-900">{test.questions ?? "—"}</span>
                <span className="text-[11px] font-medium text-slate-500">Questions</span>
              </div>
              <span className="text-slate-300 font-bold" aria-hidden="true">•</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-black text-slate-900">{test.duration_minutes}</span>
                <span className="text-[11px] font-medium text-slate-500">Mins</span>
              </div>
              <span className="text-slate-300 font-bold" aria-hidden="true">•</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-black text-slate-900">{marksDisplay}</span>
                <span className="text-[11px] font-medium text-slate-500">Marks</span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between border-t border-slate-100 pt-3 gap-2 min-w-0 max-w-full">
            <span className="text-xs font-semibold text-slate-500 leading-snug">
              {test.negativeMarks > 0 ? `-${formatMarkValue(test.negativeMarks)} Negative · Bilingual` : "No Negative · Bilingual"}
            </span>
            <div className="shrink-0 ml-auto">
              <MockTestCardAction
                testId={test.id}
                testHref={testHref}
                pdfUrl={test.pdf_url}
                testTitle={testHeading}
                folderUrl={folderUrl}
                folderName={folderName}
                folderType={test.subject ? "subject" : "paper"}
                examName={test.exam.name}
                paperName={test.paper.name}
                subjectName={test.subject?.name}
                stateCode={test.state.code}
              />
            </div>
          </div>
        </article>
      ),
    };
  });
  return <CatalogTestGrid items={items} />;
}

function CatalogPagination({ filters, page, totalPages, basePath }: { filters: Filters; page: number; totalPages: number; basePath: string }) {
  if (totalPages <= 1) return null;
  const pageHref = (nextPage?: number) => {
    const nextFilters = { ...filters, page: nextPage && nextPage > 1 ? String(nextPage) : undefined };
    return withQuery(basePath, nextFilters);
  };

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "ellipsis")[] = [];
    pages.push(1);
    if (page > 3) {
      pages.push("ellipsis");
    }
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    if (page < totalPages - 2) {
      pages.push("ellipsis");
    }
    pages.push(totalPages);
    return pages;
  };

  const pageItems = getPageNumbers();

  return (
    <nav aria-label="Mock-test pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      <Link
        href={pageHref(page - 1)}
        prefetch={true}
        aria-disabled={page === 1}
        className={`inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition sm:text-sm ${
          page === 1 ? "pointer-events-none opacity-40" : "hover:border-teal-400 hover:text-teal-900 hover:shadow-xs"
        }`}
      >
        <span aria-hidden="true">←</span>
        <span>Previous</span>
      </Link>

      <div className="flex items-center gap-1.5">
        {pageItems.map((item, idx) => {
          if (item === "ellipsis") {
            return (
              <span key={`ellipsis-${idx}`} className="px-1 text-xs font-bold text-slate-400 select-none sm:text-sm">
                …
              </span>
            );
          }
          const isCurrent = item === page;
          return isCurrent ? (
            <span
              key={item}
              aria-current="page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-800 text-xs font-bold text-white shadow-2xs sm:h-9 sm:w-9 sm:text-sm"
            >
              {item}
            </span>
          ) : (
            <Link
              key={item}
              href={pageHref(item)}
              prefetch={true}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 shadow-2xs transition hover:border-teal-400 hover:text-teal-900 hover:shadow-xs sm:h-9 sm:w-9 sm:text-sm"
              aria-label={`Go to page ${item}`}
            >
              {item}
            </Link>
          );
        })}
      </div>

      <Link
        href={pageHref(Math.min(totalPages, page + 1))}
        prefetch={true}
        aria-disabled={page === totalPages}
        className={`inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition sm:text-sm ${
          page === totalPages ? "pointer-events-none opacity-40" : "hover:border-teal-400 hover:text-teal-900 hover:shadow-xs"
        }`}
      >
        <span>Next</span>
        <span aria-hidden="true">→</span>
      </Link>
    </nav>
  );
}

function EmptyCatalog({ title, detail }: { title: string; detail: string }) {
  return <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center"><h3 className="font-display text-xl">{title}</h3><p className="mt-2 text-sm text-slate-600">{detail}</p></div>;
}
