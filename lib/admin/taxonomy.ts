import "server-only";

import { revalidateTag, unstable_cache, updateTag } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";

export const ADMIN_TAXONOMY_TAG = "admin-taxonomy";

export function safeRevalidateAdminTaxonomyTag() {
  try {
    updateTag(ADMIN_TAXONOMY_TAG);
  } catch {
    try {
      revalidateTag(ADMIN_TAXONOMY_TAG, "max");
    } catch (tagErr) {
      console.warn("Failed to revalidate admin taxonomy tag:", tagErr);
    }
  }
}

export type AdminTaxonomyData = {
  states: {
    id: string;
    name: string;
    code: string;
    slug: string;
  }[];
  subjects: {
    id: string;
    paper_id: string;
    name: string;
    content_language_mode: string;
    display_order: number;
  }[];
  sections: {
    id: string;
    subject_id: string;
    name: string;
    slug: string;
    is_active: boolean | null;
  }[];
  papers: {
    id: string;
    exam_group_id: string;
    specialization_id: string | null;
    name: string;
    slug: string;
    duration_minutes: number;
    question_count: number;
    default_correct_marks: number;
    default_negative_marks: number;
    display_order: number;
  }[];
  specializations: {
    id: string;
    exam_group_id: string;
    name: string;
  }[];
  groups: {
    id: string;
    exam_id: string;
    name: string;
    slug: string;
  }[];
  categories: {
    id: string;
    state_id: string;
    name: string;
    slug: string;
  }[];
};

type TaxonomyDbClient = ReturnType<typeof createAdminClient> | ReturnType<typeof createPublicClient>;

async function fetchAdminTaxonomyFromClient(db: TaxonomyDbClient): Promise<AdminTaxonomyData> {
  const [
    statesResult,
    subjectsResult,
    sectionsResult,
    papersResult,
    specializationsResult,
    groupsResult,
    categoriesResult,
  ] = await Promise.all([
    db.from("exam_states").select("id, name, code, slug").order("display_order"),
    db
      .from("subjects")
      .select("id, paper_id, name, content_language_mode, display_order")
      .order("display_order"),
    db
      .from("subject_sections")
      .select("id, subject_id, name, slug, is_active")
      .order("display_order"),
    db
      .from("papers")
      .select(
        "id, exam_group_id, specialization_id, name, slug, duration_minutes, question_count, default_correct_marks, default_negative_marks, display_order",
      )
      .order("display_order"),
    db.from("exam_specializations").select("id, exam_group_id, name").order("display_order"),
    db.from("exam_groups").select("id, exam_id, name, slug").order("display_order"),
    db.from("exams").select("id, state_id, name, slug").order("display_order"),
  ]);

  return {
    states: (statesResult.data ?? []) as AdminTaxonomyData["states"],
    subjects: (subjectsResult.data ?? []) as AdminTaxonomyData["subjects"],
    sections: (sectionsResult.data ?? []) as AdminTaxonomyData["sections"],
    papers: (papersResult.data ?? []) as AdminTaxonomyData["papers"],
    specializations: (specializationsResult.data ?? []) as AdminTaxonomyData["specializations"],
    groups: (groupsResult.data ?? []) as AdminTaxonomyData["groups"],
    categories: (categoriesResult.data ?? []) as AdminTaxonomyData["categories"],
  };
}

export const getAdminTaxonomy = unstable_cache(
  async (): Promise<AdminTaxonomyData> => {
    try {
      const db = process.env.SUPABASE_SERVICE_ROLE_KEY
        ? createAdminClient()
        : createPublicClient();
      return await fetchAdminTaxonomyFromClient(db);
    } catch (err) {
      console.warn("Failed to load admin taxonomy with primary client, falling back:", err);
      try {
        return await fetchAdminTaxonomyFromClient(createPublicClient());
      } catch (fallbackErr) {
        console.error("Critical: Public client fallback also failed for admin taxonomy:", fallbackErr);
        return {
          states: [],
          subjects: [],
          sections: [],
          papers: [],
          specializations: [],
          groups: [],
          categories: [],
        };
      }
    }
  },
  ["admin-taxonomy-v2"],
  { tags: [ADMIN_TAXONOMY_TAG], revalidate: 300 },
);
