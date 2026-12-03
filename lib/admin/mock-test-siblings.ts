import "server-only";

import { mockTestLabel } from "@/lib/exam-catalog";
import type { MockTestStatus } from "@/types/mock-test";

export type MockTestSiblingOption = {
  id: string;
  label: string;
  seriesNumber: number;
  status: MockTestStatus;
};

type SiblingDbClient = {
  from: (table: "mock_tests") => {
    select: (columns: string) => {
      eq: (col: string, val: string) => {
        order: (col: string, opts?: { ascending?: boolean }) => PromiseLike<{
          data: Array<{
            id: string;
            series_number: number | string | null;
            status: string;
            test_scope: string;
            subject_id: string | null;
            subject_section_id: string | null;
            superseded_by_mock_test_id: string | null;
          }> | null;
        }>;
      };
    };
  };
};

export async function fetchMockTestSiblings(
  db: unknown,
  currentTest: {
    id: string;
    paper_id: string;
    test_scope: string;
    subject_id?: string | null;
    subject_section_id?: string | null;
  },
): Promise<MockTestSiblingOption[]> {
  const client = db as SiblingDbClient;
  const { data } = await client
    .from("mock_tests")
    .select(
      "id, series_number, status, test_scope, subject_id, subject_section_id, superseded_by_mock_test_id",
    )
    .eq("paper_id", currentTest.paper_id)
    .order("series_number", { ascending: true });

  const rows = data ?? [];
  const matchingSeries = rows.filter((row) => {
    if (row.superseded_by_mock_test_id && row.id !== currentTest.id) return false;
    if (row.test_scope !== currentTest.test_scope) return false;
    if (currentTest.test_scope === "subject") {
      if ((row.subject_id ?? null) !== (currentTest.subject_id ?? null)) return false;
      if ((row.subject_section_id ?? null) !== (currentTest.subject_section_id ?? null)) {
        return false;
      }
    }
    return true;
  });

  return matchingSeries.map((row) => {
    const seriesNumber = Number(row.series_number ?? 1);
    return {
      id: row.id,
      label: mockTestLabel(seriesNumber),
      seriesNumber,
      status: row.status as MockTestStatus,
    };
  });
}
