import Link from "next/link";
import { notFound } from "next/navigation";
import { CreateQuestionForm } from "@/app/admin/questions/CreateQuestionForm";
import { getAdminTaxonomy } from "@/lib/admin/taxonomy";
import type { SubjectContentLanguageMode } from "@/types/subject";
import { createClient } from "@/lib/supabase/server";

export default async function NewMockTestQuestionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ returnTo?: string | string[] }> }) {
  const { id } = await params;
  const { returnTo } = await searchParams;
  const supabase = await createClient();
  const [mockTestResult, taxonomy] = await Promise.all([
    supabase.from("mock_tests").select("id, paper_id, subject_id, test_scope, title, status").eq("id", id).maybeSingle(),
    getAdminTaxonomy(),
  ]);
  if (!mockTestResult.data) notFound();
  const mockTest = mockTestResult.data;
  const isDraft = mockTest.status === "draft";
  const mockTestsPath = typeof returnTo === "string" && (returnTo === "/admin/mock-tests" || returnTo.startsWith("/admin/mock-tests?")) ? returnTo : "/admin/mock-tests";
  const questionsPath = `/admin/mock-tests/${id}/questions?returnTo=${encodeURIComponent(mockTestsPath)}`;
  const papers = taxonomy.papers;
  const testPaper = papers.find((paper) => paper.id === mockTest.paper_id);
  const examGroup = testPaper ? taxonomy.groups.find((group) => group.id === testPaper.exam_group_id) : null;

  return <div className="space-y-5">
    <div>
      <Link href={questionsPath} className="text-sm font-semibold text-teal-800 hover:underline">← Back to {mockTest.title} Questions</Link>
      <div className="mt-3 border-b border-slate-200/80 pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">Add question to this mock test</h1>
        <p className="mt-1 text-sm text-slate-600">This question is created and assigned only to {mockTest.title}.</p>
      </div>
    </div>
    {isDraft ? (
      <CreateQuestionForm
        categories={taxonomy.categories.map((item) => ({ id: item.id, name: item.name }))}
        exams={taxonomy.groups.map((item) => ({ id: item.id, categoryId: item.exam_id, name: item.name }))}
        specializations={taxonomy.specializations.map((item) => ({ id: item.id, examId: item.exam_group_id, name: item.name }))}
        papers={papers.map((item) => ({ id: item.id, examId: item.exam_group_id, specializationId: item.specialization_id, name: item.name }))}
        subjects={taxonomy.subjects.map((item) => ({ id: item.id, paperId: item.paper_id, name: item.name, contentLanguageMode: item.content_language_mode as SubjectContentLanguageMode }))}
        mockTest={{ id: mockTest.id, paperId: mockTest.paper_id, subjectId: mockTest.subject_id, testScope: mockTest.test_scope as "paper" | "subject", label: `${examGroup?.name ?? "Exam"} · ${testPaper?.name ?? "Paper"}${mockTest.subject_id ? ` · ${taxonomy.subjects.find((subject) => subject.id === mockTest.subject_id)?.name ?? "Subject"}` : ""}` }}
      />
    ) : (
      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm leading-6 text-amber-950 font-semibold">
        This mock test is published or archived, so its questions are locked to protect student test attempts.
      </div>
    )}
  </div>;
}
