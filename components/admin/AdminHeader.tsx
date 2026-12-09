"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { resolveStudentDisplayInfo } from "@/lib/student-name";

type BreadcrumbInfo = {
  parent?: string;
  parentHref?: string;
  title: string;
};

const PATH_TITLES: Record<string, BreadcrumbInfo> = {
  "/admin": { title: "Overview" },
  "/admin/mock-tests": { parent: "Assessments", title: "Mock Tests" },
  "/admin/questions": { parent: "Content Bank", title: "Question Bank" },
  "/admin/similarity": { parent: "Quality", title: "Similarity Scanner" },
  "/admin/excel-import-guide": { parent: "Tools", title: "Excel Import Guide" },
  "/admin/question-reports": { parent: "Quality", title: "Question Reports" },
  "/admin/exams": { parent: "Curriculum", title: "Exam Catalogue" },
  "/admin/groups": { parent: "Curriculum", title: "Exams & Papers" },
  "/admin/subjects": { parent: "Curriculum", title: "Subjects & Syllabus" },
  "/admin/exam-pages": { parent: "Curriculum", title: "Public Pages" },
  "/admin/access": { parent: "Commerce", title: "Exam Series & Access" },
  "/admin/students": { parent: "Users", title: "Registrations & Sales" },
  "/admin/results": { parent: "Assessments", title: "Results & Submissions" },
  "/admin/growth-settings": { parent: "Commerce", title: "Help Us Grow Pop-up" },
  "/admin/surveys": { parent: "Feedback", title: "Student Surveys & Feedback" },
};

function getBreadcrumb(pathname: string): BreadcrumbInfo {
  if (PATH_TITLES[pathname]) return PATH_TITLES[pathname];

  if (pathname.startsWith("/admin/mock-tests/")) {
    if (pathname.endsWith("/questions")) {
      return { parent: "Mock Tests", parentHref: "/admin/mock-tests", title: "Manage Questions" };
    }
    if (pathname.endsWith("/preview")) {
      return { parent: "Mock Tests", parentHref: "/admin/mock-tests", title: "Preview Test" };
    }
    if (pathname.endsWith("/edit")) {
      return { parent: "Mock Tests", parentHref: "/admin/mock-tests", title: "Edit Configuration" };
    }
    return { parent: "Mock Tests", parentHref: "/admin/mock-tests", title: "Mock Test Workspace" };
  }

  if (pathname.startsWith("/admin/questions/") && pathname.endsWith("/edit")) {
    return { parent: "Question Bank", parentHref: "/admin/questions", title: "Edit Question" };
  }

  if (pathname.startsWith("/admin/subjects/") && pathname.endsWith("/edit")) {
    return { parent: "Subjects", parentHref: "/admin/subjects", title: "Edit Subject" };
  }

  if (pathname.startsWith("/admin/access/") && pathname.endsWith("/edit")) {
    return { parent: "Exam Series", parentHref: "/admin/access", title: "Edit Access Series" };
  }

  if (pathname.startsWith("/admin/exams/") && pathname.endsWith("/edit")) {
    return { parent: "Exam Catalogue", parentHref: "/admin/exams", title: "Edit Category" };
  }

  if (pathname.startsWith("/admin/groups/") && pathname.endsWith("/edit")) {
    return { parent: "Curriculum", parentHref: "/admin/groups", title: "Edit Exam & Papers" };
  }

  if (pathname.startsWith("/admin/papers/") && pathname.endsWith("/edit")) {
    return { parent: "Curriculum", parentHref: "/admin/groups", title: "Edit Paper" };
  }

  if (pathname.startsWith("/admin/specializations/") && pathname.endsWith("/edit")) {
    return { parent: "Curriculum", parentHref: "/admin/groups", title: "Edit Specialization" };
  }

  if (pathname.startsWith("/admin/surveys/")) {
    return { parent: "Feedback", parentHref: "/admin/surveys", title: "Survey Editor & Responses" };
  }

  return { title: "Administration" };
}

export function AdminHeader({
  collapsed,
  onToggleSidebar,
  userEmail,
  adminName = "Administrator",
}: {
  collapsed: boolean;
  onToggleSidebar: () => void;
  userEmail?: string;
  adminName?: string;
}) {
  const pathname = usePathname();
  const breadcrumb = getBreadcrumb(pathname);

  const identity = resolveStudentDisplayInfo({
    fullName: adminName && adminName !== "Administrator" ? adminName : undefined,
    email: userEmail,
  });

  // Initials for avatar
  const initials = identity.displayName
    .split(/\s+/)
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase() || identity.avatarLetter;

  return (
    <header className="sticky top-0 z-20 hidden min-h-16 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/95 px-5 py-3 backdrop-blur-xl md:flex sm:px-8">
      {/* Left: Sidebar Toggle (when collapsed) + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        {collapsed && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Open navigation ( [ )"
            title="Open navigation ( [ )"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#0a2922] transition-colors hover:bg-slate-100 hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5 fill-none stroke-current"
              strokeWidth="1.9"
              strokeLinecap="round"
            >
              <path d="M4 6.75h16" />
              <path d="M4 12h11.5" />
              <path d="M4 17.25h14.5" />
            </svg>
          </button>
        )}

        {/* Dynamic Breadcrumbs */}
        <nav aria-label="Breadcrumbs" className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm min-w-0 leading-snug">
          <Link
            href="/admin"
            prefetch={false}
            className="font-medium text-slate-500 hover:text-teal-800 transition-colors shrink-0"
          >
            Admin
          </Link>

          {breadcrumb.parent && (
            <>
              <span aria-hidden="true" className="text-slate-300 select-none">›</span>
              {breadcrumb.parentHref ? (
                <Link
                  href={breadcrumb.parentHref}
                  prefetch={false}
                  className="font-medium text-slate-600 hover:text-teal-800 transition-colors break-words"
                >
                  {breadcrumb.parent}
                </Link>
              ) : (
                <span className="font-medium text-slate-500 break-words">{breadcrumb.parent}</span>
              )}
            </>
          )}

          <span aria-hidden="true" className="text-slate-300 select-none">›</span>
          <span className="font-semibold text-slate-900 break-words">{breadcrumb.title}</span>
        </nav>
      </div>

      {/* Right: Student Portal & User Profile */}
      <div className="flex min-w-0 items-center gap-3 shrink-0">

        {/* Student Portal Quick Link */}
        <Link
          href="/"
          target="_blank"
          rel="noreferrer"
          title="Open public student portal in new tab"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-teal-700/30 hover:bg-slate-50 hover:text-teal-800"
        >
          <svg className="h-3.5 w-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
          </svg>
          <span className="hidden sm:inline">Student View</span>
        </Link>

        {/* Admin User Info */}
        <div
          className="hidden min-w-0 md:flex items-center gap-2 border-l border-slate-200 pl-3 text-xs"
          title={userEmail ? `${identity.displayName} (${userEmail})` : identity.displayName}
        >
          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-teal-800 font-semibold text-white text-[11px]">
            {initials}
          </div>
          <span className="font-medium text-slate-800 whitespace-nowrap lg:hidden">
            {identity.firstName}
          </span>
          <span className="hidden lg:inline font-medium text-slate-800 max-w-44 xl:max-w-60 truncate">
            {identity.displayName}
          </span>
        </div>
      </div>
    </header>
  );
}
