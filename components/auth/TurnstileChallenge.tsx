"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

const DEVELOPMENT_SITE_KEY = "1x00000000000000000000AA";
const PRODUCTION_SITE_KEY = "0x4AAAAAAEM7znlSiOllBU-j";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme: "auto";
      size: "flexible";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": (errorCode: string) => boolean;
      "refresh-expired"?: "auto" | "manual" | "never";
    },
  ) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function TurnstileChallenge({
  onToken,
  resetKey = 0,
}: {
  onToken: (token: string | null) => void;
  resetKey?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  const [ready, setReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.turnstile),
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const rawSiteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ||
    (process.env.NODE_ENV === "development" ? DEVELOPMENT_SITE_KEY : PRODUCTION_SITE_KEY);
  const siteKey = rawSiteKey.trim();

  useEffect(() => {
    if (typeof window !== "undefined" && window.turnstile && !ready) {
      setReady(true);
    }
  }, [ready]);

  useEffect(() => {
    if (!ready || !siteKey || !containerRef.current || !window.turnstile) return;

    if (widgetIdRef.current) {
      window.turnstile.remove(widgetIdRef.current);
      widgetIdRef.current = null;
    }

    onTokenRef.current(null);
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      theme: "auto",
      size: "flexible",
      "refresh-expired": "auto",
      callback: (token) => {
        setErrorMessage(null);
        onTokenRef.current(token);
      },
      "expired-callback": () => onTokenRef.current(null),
      "error-callback": (errorCode) => {
        onTokenRef.current(null);
        if (errorCode === "110200") {
          console.warn(
            `Turnstile hostname (${typeof window !== "undefined" ? window.location.hostname : "unknown"}) is not authorized for this site key.`,
          );
        }
        setErrorMessage(
          errorCode === "110200"
            ? "Security verification is unavailable on this local address. You can continue with Google sign-in above."
            : "Security verification could not load. Refresh the page and try again.",
        );
        return true;
      },
    });

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [ready, resetKey, siteKey]);

  if (!siteKey) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
        Security verification is not configured. Please try again later.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 px-1 py-2 sm:p-3">
      <link rel="preconnect" href="https://challenges.cloudflare.com" crossOrigin="anonymous" />
      <link rel="dns-prefetch" href="https://challenges.cloudflare.com" />
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      <div className="w-full max-w-full overflow-x-auto">
        <div ref={containerRef} className="mx-auto flex min-h-16 min-w-0 justify-center" role="region" aria-label="Security verification" />
      </div>
      {!ready && (
        <div className="flex items-center justify-center gap-2 py-2 text-xs font-medium text-slate-500" aria-live="polite">
          <progress aria-label="Loading security check" className="loading-spinner loading-spinner-sm" />
          <span>Loading security check…</span>
        </div>
      )}
      {errorMessage && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{errorMessage}</p>}
      <p className="mt-2 text-center text-[11px] text-slate-500">
        Security check by Cloudflare Turnstile
      </p>
    </div>
  );
}
