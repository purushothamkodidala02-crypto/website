import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/site/PublicHeader";
import { createClient } from "@/lib/supabase/server";
import { clearActiveSessionToken, verifyActiveSession } from "@/lib/auth/single-session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Student Login",
  robots: { index: false, follow: true },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string | string[];
    confirmed?: string | string[];
    reset?: string | string[];
    oauth_error?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const requestedPath = typeof params.next === "string" ? params.next : undefined;
  const nextPath =
    requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
      ? requestedPath
      : "/";

  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));

  if (hasAuthCookie && params.confirmed !== "1" && params.reset !== "1") {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const activeCheck = await verifyActiveSession(supabase, user.id);
      if (!activeCheck.valid) {
        // Displaced session from another device: clear stale session token so login form renders immediately
        await clearActiveSessionToken();
      } else {
        if (activeCheck.role === "admin") {
          const { data: assurance } =
            await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          redirect(assurance?.currentLevel === "aal2" ? "/admin" : "/admin-mfa");
        }
        redirect(nextPath);
      }
    }
  }
  const initialMessage =
    params.reset === "1"
      ? "Password updated. Sign in with your new password below."
      : params.confirmed === "1"
      ? "Email confirmed. Sign in below to continue to your mock test."
      : undefined;
  const initialError = params.oauth_error === "1"
    ? "Google sign-in could not be completed. Use email sign-in below or try again."
    : undefined;

  return (
    <main className="student-page flex min-h-screen w-full max-w-full flex-col overflow-x-hidden bg-[#f6faf8]">
      <link rel="preconnect" href="https://accounts.google.com" />
      <link rel="dns-prefetch" href="https://accounts.google.com" />
      <link rel="preconnect" href="https://challenges.cloudflare.com" crossOrigin="anonymous" />
      <link rel="dns-prefetch" href="https://challenges.cloudflare.com" />
      <link rel="preconnect" href="https://eauomwkwaxqpvzogdltq.supabase.co" crossOrigin="anonymous" />
      <link rel="dns-prefetch" href="https://eauomwkwaxqpvzogdltq.supabase.co" />
      <PublicHeader compact />
      <div className="mx-auto flex w-full max-w-[448px] flex-1 flex-col justify-center py-5 pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:px-6 sm:py-10">
        <LoginForm
          nextPath={nextPath}
          initialMessage={initialMessage}
          initialError={initialError}
        />
        <p className="mt-5 text-center text-xs font-semibold text-slate-500">
          <Link href="/mock-tests" className="text-[#0f766e] hover:underline">
            Browse mock tests →
          </Link>
        </p>
      </div>
    </main>
  );
}
