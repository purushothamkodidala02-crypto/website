import "server-only";

import { revalidateTag, unstable_cache, updateTag } from "next/cache";
import { safeRevalidateAdminTaxonomyTag } from "@/lib/admin/taxonomy";
import { buildMockTestTitle } from "@/lib/exam-catalog";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";

export const PUBLIC_CATALOG_TAG = "public-catalog";

const CATALOG_IN_MEMORY_TTL_MS = 5 * 60 * 1000; // 5 minutes
const TRANSIENT_RETRY_DELAY_MS = 150;

export function safeRevalidateCatalogTag() {
  memHomeCatalog = null;
  memMockCatalog = null;
  memDashboardCatalog = null;
  try {
    updateTag(PUBLIC_CATALOG_TAG);
  } catch {
    try {
      revalidateTag(PUBLIC_CATALOG_TAG, "max");
    } catch (tagErr) {
      console.warn("Failed to revalidate public catalog tag:", tagErr);
    }
  }
  safeRevalidateAdminTaxonomyTag();
}

function hasCatalogSupabaseEnv() {
  return true;
}

function getCatalogSupabaseClient() {
  try {
    return createAdminClient();
  } catch {
    return createPublicClient();
  }
}

async function fetchWithTransientRetry<T>(
  queryFn: () => Promise<T>,
  hasFailure: (result: T) => boolean,
): Promise<T> {
  const first = await queryFn();
  if (!hasFailure(first)) return first;
  await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS));
  return queryFn();
}

function formatSupabaseErrors(entries: Array<[string, { message?: string; code?: string } | null | undefined]>) {
  return entries
    .filter((entry): entry is [string, { message?: string; code?: string }] => Boolean(entry[1]))
    .map(([name, err]) => `${name}: ${err.code ? `${err.code} ` : ""}${err.message ?? "unknown error"}`)
    .join("; ");
}

const fetchHomeCatalogData = unstable_cache(
  async () => {
    if (!hasCatalogSupabaseEnv()) {
      throw new Error("Home catalog Supabase environment is not configured.");
    }

    const supabase = getCatalogSupabaseClient();
    const results = await fetchWithTransientRetry(
      () =>
        Promise.all([
          supabase.from("exam_states").select("id, name, code, slug, description, seo_title, seo_description, display_order, is_active").order("display_order"),
          supabase.from("exams").select("id, state_id, name, slug, is_active").order("display_order"),
          supabase.from("exam_groups").select("id, exam_id, name, slug, is_active").order("display_order"),
          supabase.from("papers").select("id, exam_group_id, is_active"),
          supabase.from("mock_tests").select("id, paper_id").eq("status", "published"),
        ]),
      ([statesResult, categoriesResult, examsResult, papersResult, testsResult]) =>
        Boolean(
          statesResult.error ||
            categoriesResult.error ||
            examsResult.error ||
            papersResult.error ||
            testsResult.error,
        ),
    );

    const [statesResult, categoriesResult, examsResult, papersResult, testsResult] = results;
    const errorSummary = formatSupabaseErrors([
      ["exam_states", statesResult.error],
      ["exams", categoriesResult.error],
      ["exam_groups", examsResult.error],
      ["papers", papersResult.error],
      ["mock_tests", testsResult.error],
    ]);
    if (errorSummary) {
      throw new Error(`Home catalog query failed: ${errorSummary}`);
    }

    const allStates = statesResult.data ?? [];
    const allCategories = categoriesResult.data ?? [];
    const allExams = examsResult.data ?? [];
    const allPapers = papersResult.data ?? [];
    const tests = testsResult.data ?? [];
    const publishedPaperIds = new Set(tests.map((test) => test.paper_id));
    const publishedExamIds = new Set(allPapers.filter((paper) => publishedPaperIds.has(paper.id)).map((paper) => paper.exam_group_id));
    const publishedCategoryIds = new Set(allExams.filter((exam) => publishedExamIds.has(exam.id)).map((exam) => exam.exam_id));
    const publishedStateIds = new Set(allCategories.filter((category) => publishedCategoryIds.has(category.id)).map((category) => category.state_id));

    return {
      states: allStates.filter((state) => state.is_active || publishedStateIds.has(state.id)),
      categories: allCategories.filter((category) => category.is_active || publishedCategoryIds.has(category.id)),
      exams: allExams.filter((exam) => exam.is_active || publishedExamIds.has(exam.id)),
      papers: allPapers.filter((paper) => paper.is_active || publishedPaperIds.has(paper.id)),
      tests,
      hasStateError: false,
    };
  },
  ["home-catalog-v3"],
  { tags: [PUBLIC_CATALOG_TAG], revalidate: 300 },
);

type HomeCatalogData = Awaited<ReturnType<typeof fetchHomeCatalogData>>;
let memHomeCatalog: { data: HomeCatalogData; expiresAt: number } | null = null;
let lastGoodHomeCatalog: HomeCatalogData | null = null;

export async function getHomeCatalogData(): Promise<HomeCatalogData> {
  const now = Date.now();
  if (memHomeCatalog && !memHomeCatalog.data.hasStateError && now < memHomeCatalog.expiresAt) {
    return memHomeCatalog.data;
  }
  try {
    const data = await fetchHomeCatalogData();
    if (!data.hasStateError) {
      memHomeCatalog = { data, expiresAt: now + CATALOG_IN_MEMORY_TTL_MS };
      lastGoodHomeCatalog = data;
    }
    return data;
  } catch (err) {
    console.error("Failed to load home catalog:", err);
    if (lastGoodHomeCatalog) {
      return lastGoodHomeCatalog;
    }
    return {
      states: [],
      categories: [],
      exams: [],
      papers: [],
      tests: [],
      hasStateError: true,
    };
  }
}

const fetchMockTestCatalogData = unstable_cache(
  async () => {
    if (!hasCatalogSupabaseEnv()) {
      throw new Error("Mock-test catalog Supabase environment is not configured.");
    }

    const supabase = getCatalogSupabaseClient();
    const results = await fetchWithTransientRetry(
      () =>
        Promise.all([
          supabase.from("exam_states").select("id, name, code, slug, description, seo_title, seo_description, display_order, is_active").order("display_order"),
          supabase.from("exams").select("id, state_id, name, slug, seo_title, seo_description, is_active").order("display_order"),
          supabase.from("exam_groups").select("id, exam_id, name, slug, description, seo_title, seo_description, is_active").order("display_order"),
          supabase.from("exam_specializations").select("id, exam_group_id, name, slug, description, seo_title, seo_description, is_active").order("display_order"),
          supabase.from("papers").select("id, exam_group_id, specialization_id, name, slug, description, seo_title, seo_description, display_order, duration_minutes, question_count, default_correct_marks, default_negative_marks, is_active").order("display_order"),
          supabase.from("subjects").select("id, paper_id, name, slug, description, seo_title, seo_description, is_active").order("display_order"),
          supabase.from("subject_sections").select("id, subject_id, name, slug, description, display_order, is_active").order("display_order"),
          supabase.from("mock_tests").select("id, paper_id, subject_id, subject_section_id, test_scope, series_number, title, slug, description, seo_title, seo_description, duration_minutes, target_question_count, access_type, pdf_url, created_at, published_at, updated_at").eq("status", "published").order("series_number"),
          supabase.rpc("get_published_mock_test_stats"),
        ]),
      ([statesResult, categoriesResult, examsResult, , papersResult, subjectsResult, , testsResult]) =>
        Boolean(
          statesResult.error ||
            categoriesResult.error ||
            examsResult.error ||
            papersResult.error ||
            subjectsResult.error ||
            testsResult.error,
        ),
    );

    const [statesResult, categoriesResult, examsResult, specializationsResult, papersResult, subjectsResult, sectionsResult, testsResult, statsResult] = results;
    const coreErrorSummary = formatSupabaseErrors([
      ["exam_states", statesResult.error],
      ["exams", categoriesResult.error],
      ["exam_groups", examsResult.error],
      ["papers", papersResult.error],
      ["subjects", subjectsResult.error],
      ["mock_tests", testsResult.error],
    ]);
    if (coreErrorSummary) {
      // Throw inside unstable_cache so Next.js never caches a failed/partial catalog payload.
      throw new Error(`Mock-test catalog query failed: ${coreErrorSummary}`);
    }

    const allStates = statesResult.data ?? [];
    const allCategories = categoriesResult.data ?? [];
    const allExams = examsResult.data ?? [];
    const allSpecializations = specializationsResult.data ?? [];
    const allPapers = papersResult.data ?? [];
    const allSubjects = subjectsResult.data ?? [];
    const allSections = sectionsResult.data ?? [];
    const tests = testsResult.data ?? [];
    const publishedPaperIds = new Set(tests.map((test) => test.paper_id));
    const publishedSubjectIds = new Set(tests.map((test) => test.subject_id).filter((id): id is string => Boolean(id)));
    const testPapers = allPapers.filter((paper) => publishedPaperIds.has(paper.id));
    const publishedExamIds = new Set(testPapers.map((paper) => paper.exam_group_id));
    const publishedSpecializationIds = new Set(testPapers.map((paper) => paper.specialization_id).filter((id): id is string => Boolean(id)));
    const publishedCategoryIds = new Set(allExams.filter((exam) => publishedExamIds.has(exam.id)).map((exam) => exam.exam_id));
    const publishedStateIds = new Set(allCategories.filter((category) => publishedCategoryIds.has(category.id)).map((category) => category.state_id));

    const stateMap = new Map(allStates.map((item) => [item.id, item]));
    const categoryMap = new Map(allCategories.map((item) => [item.id, item]));
    const examMap = new Map(allExams.map((item) => [item.id, item]));
    const specializationMap = new Map(allSpecializations.map((item) => [item.id, item]));
    const paperMap = new Map(allPapers.map((item) => [item.id, item]));
    const subjectMap = new Map(allSubjects.map((item) => [item.id, item]));
    const sectionMap = new Map(allSections.map((item) => [item.id, item]));

    const standardizedTests = tests.map((test) => {
      const paper = paperMap.get(test.paper_id);
      const exam = paper ? examMap.get(paper.exam_group_id) : undefined;
      const category = exam ? categoryMap.get(exam.exam_id) : undefined;
      const state = category ? stateMap.get(category.state_id) : undefined;
      const specialization = paper?.specialization_id ? specializationMap.get(paper.specialization_id) : undefined;
      const subject = test.subject_id ? subjectMap.get(test.subject_id) : undefined;
      const section = test.subject_section_id ? sectionMap.get(test.subject_section_id) : undefined;

      if (state && exam && paper) {
        const canonicalTitle = buildMockTestTitle({
          stateCode: state.code,
          examName: exam.name,
          paperName: specialization?.name ?? paper.name,
          subjectName: subject?.name,
          sectionName: section?.name,
          seriesNumber: Number(test.series_number ?? 1),
        });
        return { ...test, title: canonicalTitle };
      }
      return test;
    });

    return {
      states: allStates.filter((state) => state.is_active || publishedStateIds.has(state.id)),
      categories: allCategories.filter((category) => category.is_active || publishedCategoryIds.has(category.id)),
      exams: allExams.filter((exam) => exam.is_active || publishedExamIds.has(exam.id)),
      specializations: allSpecializations.filter((specialization) => specialization.is_active || publishedSpecializationIds.has(specialization.id)),
      papers: allPapers.filter((paper) => paper.is_active || publishedPaperIds.has(paper.id)),
      subjects: allSubjects.filter((subject) => subject.is_active || publishedSubjectIds.has(subject.id)),
      sections: allSections.filter((section) => section.is_active),
      tests: standardizedTests,
      stats: statsResult.data ?? [],
      hasError: Boolean(
        statesResult.error ||
          categoriesResult.error ||
          examsResult.error ||
          papersResult.error ||
          subjectsResult.error ||
          testsResult.error,
      ),
      hasSupplementaryError: Boolean(specializationsResult.error || statsResult.error),
    };
  },
  ["mock-test-catalog-v11"],
  { tags: [PUBLIC_CATALOG_TAG], revalidate: 300 },
);

type MockCatalogData = Awaited<ReturnType<typeof fetchMockTestCatalogData>>;
let memMockCatalog: { data: MockCatalogData; expiresAt: number } | null = null;
let lastGoodMockCatalog: MockCatalogData | null = null;

export async function getMockTestCatalogData(): Promise<MockCatalogData> {
  const now = Date.now();
  if (memMockCatalog && !memMockCatalog.data.hasError && now < memMockCatalog.expiresAt) {
    return memMockCatalog.data;
  }
  try {
    const data = await fetchMockTestCatalogData();
    if (!data.hasError) {
      memMockCatalog = { data, expiresAt: now + CATALOG_IN_MEMORY_TTL_MS };
      lastGoodMockCatalog = data;
      return data;
    }
    if (lastGoodMockCatalog) {
      return lastGoodMockCatalog;
    }
    return data;
  } catch (err) {
    console.error("Failed to load mock-test catalog:", err);
    if (lastGoodMockCatalog) {
      return lastGoodMockCatalog;
    }
    return {
      states: [],
      categories: [],
      exams: [],
      specializations: [],
      papers: [],
      subjects: [],
      sections: [],
      tests: [],
      stats: [],
      hasError: true,
      hasSupplementaryError: true,
    };
  }
}

const fetchDashboardCatalogData = unstable_cache(
  async () => {
    if (!hasCatalogSupabaseEnv()) {
      throw new Error("Dashboard catalog Supabase environment is not configured.");
    }

    const supabase = getCatalogSupabaseClient();
    const results = await fetchWithTransientRetry(
      () =>
        Promise.all([
          supabase.from("exam_states").select("id, name, code, slug, display_order, is_active").order("display_order"),
          supabase.from("exams").select("id, state_id, name, slug, is_active").order("display_order"),
          supabase.from("exam_groups").select("id, exam_id, name, slug, is_active").order("display_order"),
          supabase.from("papers").select("id, exam_group_id, specialization_id, name, slug, display_order, is_active").order("display_order"),
          supabase
            .from("mock_tests")
            .select("id, paper_id, subject_id, test_scope, series_number, display_order, title, duration_minutes, slug, access_type")
            .eq("status", "published")
            .order("display_order", { ascending: true })
            .order("series_number", { ascending: true }),
        ]),
      ([statesResult, categoriesResult, examsResult, papersResult, testsResult]) =>
        Boolean(
          statesResult.error ||
            categoriesResult.error ||
            examsResult.error ||
            papersResult.error ||
            testsResult.error,
        ),
    );

    const [statesResult, categoriesResult, examsResult, papersResult, testsResult] = results;
    const errorSummary = formatSupabaseErrors([
      ["exam_states", statesResult.error],
      ["exams", categoriesResult.error],
      ["exam_groups", examsResult.error],
      ["papers", papersResult.error],
      ["mock_tests", testsResult.error],
    ]);
    if (errorSummary) {
      throw new Error(`Dashboard catalog query failed: ${errorSummary}`);
    }

    return {
      states: statesResult.data ?? [],
      categories: categoriesResult.data ?? [],
      exams: examsResult.data ?? [],
      papers: papersResult.data ?? [],
      tests: testsResult.data ?? [],
    };
  },
  ["dashboard-catalog-v2"],
  { tags: [PUBLIC_CATALOG_TAG], revalidate: 300 },
);

type DashboardCatalogData = Awaited<ReturnType<typeof fetchDashboardCatalogData>>;
let memDashboardCatalog: { data: DashboardCatalogData; expiresAt: number } | null = null;
let lastGoodDashboardCatalog: DashboardCatalogData | null = null;

export async function getDashboardCatalogData(): Promise<DashboardCatalogData> {
  const now = Date.now();
  if (memDashboardCatalog && now < memDashboardCatalog.expiresAt) {
    return memDashboardCatalog.data;
  }
  try {
    const data = await fetchDashboardCatalogData();
    memDashboardCatalog = { data, expiresAt: now + CATALOG_IN_MEMORY_TTL_MS };
    lastGoodDashboardCatalog = data;
    return data;
  } catch (err) {
    console.error("Failed to load dashboard catalog:", err);
    if (lastGoodDashboardCatalog) {
      return lastGoodDashboardCatalog;
    }
    return {
      states: [],
      categories: [],
      exams: [],
      papers: [],
      tests: [],
    };
  }
}
