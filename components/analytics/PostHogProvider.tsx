"use client";

import { useEffect, useState, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { PostHog } from "posthog-js";
import type { Session } from "@supabase/supabase-js";

declare global {
  interface Window {
    posthog?: PostHog;
  }
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const [client, setClient] = useState<PostHog | null>(null);

  useEffect(() => {
    const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    if (!posthogKey) return;
    if (localStorage.getItem("varadhi_disable_tracking") === "true") return;

    let active = true;
    let unsubscribe: (() => void) | undefined;
    let idleId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    const init = () => {
      Promise.all([
        import("posthog-js"),
        import("@/lib/supabase/client"),
      ]).then(([{ default: posthog }, { createClient }]) => {
        if (!active) return;

        posthog.init(posthogKey, {
          api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
          person_profiles: "identified_only",
          capture_pageview: false,
          disable_session_recording: true,
        });
        window.posthog = posthog;

        const supabase = createClient();
        const updateIdentity = async (session: Session | null) => {
          if (session?.user) {
            posthog.identify(session.user.id, { email: session.user.email });
          } else {
            posthog.reset();
          }
        };

        supabase.auth.getSession().then(({ data }) => updateIdentity(data.session));
        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
          updateIdentity(session);
        });
        unsubscribe = () => listener.subscription.unsubscribe();

        setClient(posthog);
      });
    };

    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(init, { timeout: 2000 });
    } else {
      timerId = setTimeout(init, 1500);
    }

    return () => {
      active = false;
      if (idleId !== undefined && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== undefined) {
        clearTimeout(timerId);
      }
      if (unsubscribe) unsubscribe();
    };
  }, []);

  return (
    <>
      {children}
      {client ? (
        <Suspense fallback={null}>
          <PostHogPageView client={client} />
        </Suspense>
      ) : null}
    </>
  );
}

function PostHogPageView({ client }: { client: PostHog }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (pathname && client) {
      let url = window.origin + pathname;
      if (searchParams.toString()) {
        url = `${url}?${searchParams.toString()}`;
      }
      client.capture("$pageview", {
        $current_url: url,
      });
    }
  }, [client, pathname, searchParams]);

  return null;
}
