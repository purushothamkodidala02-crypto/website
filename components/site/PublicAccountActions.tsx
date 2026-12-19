"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { resolveStudentDisplayInfo } from "@/lib/student-name";
import { createClient } from "@/lib/supabase/client";

// Module-level in-memory cache to prevent redundant DB calls across client route transitions
let cachedPaidSales: boolean | null = null;
let lastPaidSalesFetchTime = 0;

let cachedAccount: {
  userId: string;
  email: string | null;
  displayName: string;
  activePurchases: number;
  isAdmin: boolean;
  timestamp: number;
} | null = null;

export function PublicAccountActions({
  initialEmail,
  initialIsAdmin = false,
  initialDisplayName,
}: {
  initialEmail?: string | null;
  initialIsAdmin?: boolean;
  initialDisplayName?: string;
} = {}) {
  const [email, setEmail] = useState<string | null>(initialEmail ?? cachedAccount?.email ?? null);
  const [displayName, setDisplayName] = useState<string>(initialDisplayName ?? cachedAccount?.displayName ?? "");
  const [accountReady, setAccountReady] = useState(initialEmail !== undefined || cachedAccount !== null);
  const [, setIsAdmin] = useState(initialIsAdmin || (cachedAccount?.isAdmin ?? false));
  const [activePurchases, setActivePurchases] = useState(cachedAccount?.activePurchases ?? 0);
  const [paidSalesEnabled, setPaidSalesEnabled] = useState(cachedPaidSales ?? false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    // 1. Paid sales settings cache (60s TTL)
    const now = Date.now();
    if (cachedPaidSales === null || now - lastPaidSalesFetchTime >= 60000) {
      void supabase
        .from("site_settings")
        .select("enabled")
        .eq("key", "paid_sales")
        .maybeSingle()
        .then(({ data }) => {
          if (!active) return;
          const enabled = data?.enabled === true;
          cachedPaidSales = enabled;
          lastPaidSalesFetchTime = Date.now();
          setPaidSalesEnabled(enabled);
        });
    }

    const loadAccount = async (
      userEmail: string | null,
      userId?: string,
      userMetadata?: Record<string, unknown>,
    ) => {
      if (!active) return;
      const identity = resolveStudentDisplayInfo({
        fullName: userMetadata?.full_name ?? initialDisplayName,
        name: userMetadata?.name,
        email: userEmail,
      });

      setEmail(userEmail);
      setDisplayName(identity.displayName);
      setAccountReady(true);

      if (!userId) {
        cachedAccount = null;
        setActivePurchases(0);
        setIsAdmin(false);
        return;
      }

      // Check cache (30s TTL) to prevent hammering Supabase on every navigation
      const currentTime = Date.now();
      if (
        cachedAccount &&
        cachedAccount.userId === userId &&
        currentTime - cachedAccount.timestamp < 30000
      ) {
        setActivePurchases(cachedAccount.activePurchases);
        setIsAdmin(cachedAccount.isAdmin);
        return;
      }

      const nowIso = new Date().toISOString();
      const [{ count }, { data: profile }] = await Promise.all([
        supabase
          .from("student_entitlements")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .lte("starts_at", nowIso)
          .gt("expires_at", nowIso),
        supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
      ]);

      if (active) {
        const purchases = count ?? 0;
        const adminRole = profile?.role === "admin";
        cachedAccount = {
          userId,
          email: userEmail,
          displayName: identity.displayName,
          activePurchases: purchases,
          isAdmin: adminRole,
          timestamp: Date.now(),
        };
        setActivePurchases(purchases);
        setIsAdmin(adminRole);
      }
    };

    let lastLoadedId: string | undefined = cachedAccount?.userId;

    void supabase.auth.getSession()
      .then(({ data }) => {
        if (!active) return;
        lastLoadedId = data.session?.user.id;
        void loadAccount(
          data.session?.user.email ?? null,
          data.session?.user.id,
          data.session?.user.user_metadata,
        );
      })
      .catch(() => {
        if (active) setAccountReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      // Skip redundant duplicate fetch on initial session mount
      if (event === "INITIAL_SESSION" && session?.user.id === lastLoadedId) {
        return;
      }
      lastLoadedId = session?.user.id;
      void loadAccount(
        session?.user.email ?? null,
        session?.user.id,
        session?.user.user_metadata,
      );
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [initialDisplayName]);

  const accountIdentity = resolveStudentDisplayInfo({
    fullName: displayName || initialDisplayName,
    email: email ?? undefined,
  });

  return (
    <div className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2">
      {!accountReady ? (
        <div
          role="status"
          aria-label="Loading account options"
          className="h-9 w-16 sm:w-28 animate-pulse rounded-full bg-slate-100 motion-reduce:animate-none"
        />
      ) : email ? (
        <>
          {paidSalesEnabled && (
            <Link
              href="/dashboard/passes"
              prefetch={true}
              aria-label={`My purchases${activePurchases ? `, ${activePurchases} active` : ""}`}
              className="relative inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 sm:px-3.5 text-xs font-medium text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8">
                <path d="M6 8h12l-1 12H7L6 8Z" />
                <path d="M9 9V6a3 3 0 0 1 6 0v3" />
              </svg>
              <span className="hidden md:inline">Purchases</span>
              {activePurchases > 0 && (
                <span className="grid h-4 min-w-4 place-items-center rounded-full bg-teal-700 px-1 text-[10px] font-bold text-white">
                  {activePurchases}
                </span>
              )}
            </Link>
          )}
          <div
            className="hidden sm:inline-flex h-9 min-w-0 shrink items-center rounded-full border border-slate-200 bg-white px-4 text-[13px] font-medium text-slate-800"
            title={email}
          >
            <span className="truncate max-w-28 lg:max-w-36">{accountIdentity.firstName}</span>
          </div>
        </>
      ) : (
        <>
          <Link
            href="/login"
            prefetch={true}
            className="hidden sm:inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            Login
          </Link>
          <Link
            href="/register"
            prefetch={true}
            className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#0a2922] px-3.5 sm:px-4 text-xs sm:text-[13px] font-semibold text-white transition hover:bg-teal-900 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            Create account
          </Link>
        </>
      )}
    </div>
  );
}