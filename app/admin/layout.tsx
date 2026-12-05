import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { requireAdminSession } from "@/lib/admin/session";

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireAdminSession();

  return (
    <div className="admin-workspace min-h-screen bg-[#f6faf8] text-slate-900 select-text">
      {/* Desktop header is rendered inside AdminHeader with hidden min-h-18 md:flex */}
      <AdminShell
        userEmail={user.email ?? ""}
        adminName={profile.full_name ?? "Administrator"}
      >
        {children}
      </AdminShell>
    </div>
  );
}
