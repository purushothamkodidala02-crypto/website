import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { StudentPreview, type PreviewQuestion } from "./StudentPreview";
import { MockTestSwitcher } from "@/components/admin/MockTestSwitcher";
import { mockTestQuestionsHref, mockTestsListReturnTo } from "@/lib/admin/mock-test-navigation";
import { fetchMockTestSiblings } from "@/lib/admin/mock-test-siblings";
import { getAdminTaxonomy } from "@/lib/admin/taxonomy";
import { BackButton } from "@/components/admin/BackButton";

export default async function MockTestStudentPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ question?: string | string[]; returnTo?: string | string[] }>;
}) {
  const { id } = await params;
  const { question, returnTo } = await searchParams;
  const initialQuestion = typeof question === "string" && /^\d+$/.test(question) ? Number(question) : 1;
  const supabase = await createClient();
  const db = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;

  const [testResult, assignmentsResult, attemptCountResult, taxonomy] = await Promise.all([
    db.from("mock_tests").select("id, title, status, paper_id, test_scope, subject_id, subject_section_id").eq("id", id).maybeSingle(),
    db.from("mock_test_questions").select("question_id, question_order, marks, negative_marks").eq("mock_test_id", id).order("question_order"),
    db.from("test_attempts").select("id", { count: "exact", head: true }).eq("mock_test_id", id),
    getAdminTaxonomy(),
  ]);

  if (!testResult.data) notFound();

  const assignments = assignmentsResult.data ?? [];
  const questionIds = [...new Set(assignments.map((assignment) => assignment.question_id))];

  // Batch query questions in parallel chunks of 40 to avoid URL query string limits on large tests
  const questionsData: Array<{
    id: string;
    subject_id: string;
    question_text: string;
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    question_text_te: string | null;
    option_a_te: string | null;
    option_b_te: string | null;
    option_c_te: string | null;
    option_d_te: string | null;
    correct_answer: "A" | "B" | "C" | "D";
    explanation: string | null;
    explanation_te: string | null;
    image_url: string | null;
    image_url_te: string | null;
  }> = [];

  const fetchQuestionsPromise = (async () => {
    if (questionIds.length === 0) return;
    const chunkSize = 40;
    const chunks: string[][] = [];
    for (let i = 0; i < questionIds.length; i += chunkSize) {
      chunks.push(questionIds.slice(i, i + chunkSize));
    }
    const chunkResults = await Promise.all(
      chunks.map(async (chunk) => {
        let { data: qRows, error: qErr } = await db
          .from("questions")
          .select("id, subject_id, question_text, option_a, option_b, option_c, option_d, question_text_te, option_a_te, option_b_te, option_c_te, option_d_te, correct_answer, explanation, explanation_te, image_url, image_url_te")
          .in("id", chunk);
        if (qErr && (qErr.message?.includes("image_url_te") || qErr.code === "42703")) {
          const fallback = await db
            .from("questions")
            .select("id, subject_id, question_text, option_a, option_b, option_c, option_d, question_text_te, option_a_te, option_b_te, option_c_te, option_d_te, correct_answer, explanation, explanation_te, image_url")
            .in("id", chunk);
          qRows = fallback.data ? (fallback.data as any[]).map((r) => ({ ...r, image_url_te: null })) : null;
          qErr = fallback.error;
        }
        if (qErr) {
          console.warn("Could not load questions batch for preview:", qErr.message);
        }
        return (qRows ?? []) as typeof questionsData;
      }),
    );
    for (const rows of chunkResults) {
      questionsData.push(...rows);
    }
  })();

  const [, siblings] = await Promise.all([
    fetchQuestionsPromise,
    fetchMockTestSiblings(db, testResult.data),
  ]);

  const questionById = new Map(questionsData.map((item) => [item.id, item]));
  const languageBySubject = new Map(taxonomy.subjects.map((subject) => [subject.id, subject.content_language_mode as PreviewQuestion["languageMode"]]));
  const subjectDisplayOrder = new Map(taxonomy.subjects.map((subject) => [subject.id, Number(subject.display_order ?? 999)]));
  const sortedAssignments = [...assignments].sort((a, b) => {
    const itemA = questionById.get(a.question_id);
    const itemB = questionById.get(b.question_id);
    const orderA = itemA ? (subjectDisplayOrder.get(itemA.subject_id) ?? 999) : 999;
    const orderB = itemB ? (subjectDisplayOrder.get(itemB.subject_id) ?? 999) : 999;
    if (orderA !== orderB) return orderA - orderB;
    return a.question_order - b.question_order;
  });
  const questions: PreviewQuestion[] = sortedAssignments.flatMap((assignment) => {
    const item = questionById.get(assignment.question_id);
    if (!item) return [];
    const m = Number(assignment.marks);
    const nm = Number(assignment.negative_marks);
    return [{
      id: item.id,
      marks: Number.isFinite(m) ? m : 1,
      negativeMarks: Number.isFinite(nm) ? nm : 0,
      questionText: item.question_text,
      optionA: item.option_a,
      optionB: item.option_b,
      optionC: item.option_c,
      optionD: item.option_d,
      questionTextTe: item.question_text_te,
      optionATe: item.option_a_te,
      optionBTe: item.option_b_te,
      optionCTe: item.option_c_te,
      optionDTe: item.option_d_te,
      correctAnswer: item.correct_answer,
      explanation: item.explanation,
      explanationTe: item.explanation_te,
      imageUrl: item.image_url,
      imageUrlTe: item.image_url_te,
      languageMode: languageBySubject.get(item.subject_id) ?? "bilingual",
    }];
  });
  const listReturnTo = mockTestsListReturnTo(returnTo);
  const questionsHref = mockTestQuestionsHref(id, listReturnTo);
  const settingsHref = `/admin/mock-tests/${id}/edit?returnTo=${encodeURIComponent(listReturnTo)}`;
  const isDraft = testResult.data.status === "draft";
  const studentAttemptCount = attemptCountResult.count ?? 0;
  const canEdit = true;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackButton fallbackHref={questionsHref} label="← Back" className="text-sm font-semibold text-teal-800 hover:underline" />
        <Link href={settingsHref} className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition">
          Mock Test Settings
        </Link>
      </div>
      <MockTestSwitcher currentId={id} siblings={siblings} mode="preview" returnTo={listReturnTo} />
      <div className="border-b border-slate-200/80 pb-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-800">Quality check</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Student Preview</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Review how students read each question and explanation. Answer keys below are visible only to administrators.
        </p>
      </div>
      {!isDraft && (
        <p className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm font-medium leading-6 text-sky-950">
          <span className="font-bold">Live Mock Test: </span>
          This mock test is published{studentAttemptCount > 0 ? ` with ${studentAttemptCount} student ${studentAttemptCount === 1 ? "attempt" : "attempts"}` : ""}. You can click <strong>Edit this question</strong> on any question to add diagram images, fix options, or update explanations. Updates will safely reflect in student reviews.
        </p>
      )}
      <StudentPreview mockTestId={id} questions={questions} canEdit={canEdit} backHref={questionsHref} listReturnTo={listReturnTo} initialQuestion={initialQuestion} />
    </div>
  );
}
