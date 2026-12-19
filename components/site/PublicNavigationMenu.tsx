"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import LogoutButton from "@/components/admin/LogoutButton";
import { BrandLockup } from "@/components/brand/VaradhiBrand";
import { createClient } from "@/lib/supabase/client";
import { useBackdropTapGuard, useDrawerScrollLock } from "@/lib/ui/drawer-scroll-lock";

type NavigationIconName = "home" | "tests" | "guide" | "support" | "progress" | "admin" | "grow";

type NavigationItem = {
  href: string;
  label: string;
  icon: NavigationIconName;
};

const subscribeToClient = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function PublicNavigationMenu({ items }: { items: NavigationItem[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const mounted = useSyncExternalStore(subscribeToClient, getClientSnapshot, getServerSnapshot);
  const [authChecked, setAuthChecked] = useState(false);
  const [hasUser, setHasUser] = useState(false);
  const [hasAdminRole, setHasAdminRole] = useState(false);
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const accountItems: NavigationItem[] = [
    ...(hasUser ? [{ href: "/dashboard", label: "My progress", icon: "progress" as const }] : []),
    ...(hasAdminRole ? [{ href: "/admin", label: "Admin workspace", icon: "admin" as const }] : []),
  ];

  const closeMenu = useCallback(() => {
    setOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
  }, []);

  useDrawerScrollLock(open, navRef);
  const backdropProps = useBackdropTapGuard(closeMenu);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    const updateAccount = async (userId?: string) => {
      if (!active) return;
      setHasUser(Boolean(userId));
      setAuthChecked(true);
      if (!userId) {
        setHasAdminRole(false);
        return;
      }
      try {
        router.prefetch("/dashboard");
      } catch {}
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();
      if (active) setHasAdminRole(profile?.role === "admin");
    };
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user.id) {
        try {
          router.prefetch("/dashboard");
        } catch {}
      }
      void updateAccount(data.session?.user.id);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user.id) {
        try {
          router.prefetch("/dashboard");
        } catch {}
      }
      void updateAccount(session?.user.id);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (!open) return;

    closeButtonRef.current?.focus({ preventScroll: true });
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [closeMenu, open]);

  const renderNavLink = (item: NavigationItem) => {
    const isCurrentPage = item.href === "/"
      ? pathname === "/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

    return (
      <li key={item.href}>
        <Link
          href={item.href}
          prefetch={true}
          onClick={() => setOpen(false)}
          aria-current={isCurrentPage ? "page" : undefined}
          className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
            isCurrentPage
              ? "bg-teal-800 font-semibold text-white shadow-xs forced-colors:border-2"
              : "font-medium text-slate-700 hover:bg-slate-100/80 hover:text-slate-950"
          }`}
        >
          <span className={`shrink-0 transition-colors ${isCurrentPage ? "text-white" : "text-slate-500 group-hover:text-teal-800"}`}>
            <NavigationIcon name={item.icon} />
          </span>
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {isCurrentPage && (
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-white/90" />
          )}
        </Link>
      </li>
    );
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={() => {
          if (hasUser) {
            try { router.prefetch("/dashboard"); } catch {}
          }
        }}
        onTouchStart={() => {
          if (hasUser) {
            try { router.prefetch("/dashboard"); } catch {}
          }
        }}
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Open navigation menu"
        className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-lg text-[#0a2922] transition-colors hover:bg-slate-100 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5 fill-none stroke-current"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </svg>
      </button>

      {mounted && createPortal(<div className={`fixed inset-0 z-[100] overflow-hidden overscroll-none ${open ? "pointer-events-auto" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
        <button
          type="button"
          aria-label="Close navigation menu"
          {...backdropProps}
          className={`absolute inset-0 h-full w-full overflow-hidden overscroll-none touch-none bg-[#0a2922]/35 backdrop-blur-[1px] transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
          tabIndex={open ? 0 : -1}
        />
        <aside
          id={menuId}
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          inert={!open}
          className={`absolute left-0 top-0 flex h-dvh w-[min(19.5rem,85dvw)] flex-col overscroll-contain touch-none border-r border-slate-200/90 bg-white text-slate-900 shadow-2xl shadow-slate-900/12 transition-transform duration-300 ease-out motion-reduce:transition-none ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-5">
            <Link href="/" onClick={closeMenu} className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
              <BrandLockup context="public" markClassName="h-9 w-9 shrink-0" hideTagline />
            </Link>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={closeMenu}
              aria-label="Close navigation menu"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              ×
            </button>
          </div>

          <nav ref={navRef} className="font-sans flex-1 overflow-y-auto overscroll-contain px-3.5 py-4" aria-label="Sidebar">
            <ul className="space-y-1">
              {items.map(renderNavLink)}
            </ul>

            {accountItems.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <ul className="space-y-1">
                  {accountItems.map(renderNavLink)}
                </ul>
              </div>
            )}
          </nav>

          <div className="shrink-0 space-y-2.5 border-t border-slate-100 bg-white px-4 py-4">
            {hasUser ? (
              <LogoutButton
                allowMultipleDevices={hasAdminRole}
                className="inline-flex h-10 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50/80 hover:text-rose-700 disabled:opacity-50"
              />
            ) : authChecked ? (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setOpen(false)}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-teal-800 px-3 text-xs font-semibold text-white transition hover:bg-teal-900"
                >
                  Create account
                </Link>
              </div>
            ) : null}
            <p className="text-center text-xs leading-5 text-slate-500">
              Need help?{" "}
              <a href="mailto:support@varadhiprep.in" className="font-semibold text-teal-800 hover:underline">
                support@varadhiprep.in
              </a>
            </p>
          </div>
        </aside>
      </div>, document.body)}
    </>
  );
}

function NavigationIcon({ name }: { name: NavigationIconName }) {
  const stroke = {
    className: "h-[19px] w-[19px] fill-none stroke-current stroke-[1.65]",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (name === "home") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" {...stroke}>
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z" />
      </svg>
    );
  }
  if (name === "tests") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" {...stroke}>
        <rect x="5" y="4" width="14" height="17" rx="2.5" />
        <path d="M9 4V2.5h6V4M9 9.5h6M9 14l2 2 4-4" />
      </svg>
    );
  }
  if (name === "guide") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" {...stroke}>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 21.5v-16Z" />
        <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5a2.5 2.5 0 0 1 2.5 1.5v-16Z" />
      </svg>
    );
  }
  if (name === "support") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" {...stroke}>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="m14.5 9.5 3.8-3.8M9.5 14.5l-3.8 3.8M14.5 14.5l3.8 3.8M9.5 9.5 5.7 5.7" />
      </svg>
    );
  }
  if (name === "admin") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" {...stroke}>
        <path d="M4 7h8M16 7h4M4 17h4M12 17h8M4 12h16" />
        <circle cx="14" cy="7" r="2" />
        <circle cx="10" cy="17" r="2" />
      </svg>
    );
  }
  if (name === "grow") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" {...stroke}>
        <path d="M12 20v-9" />
        <path d="M12 11c0-4 3-6.5 7-6.5 0 4-2.5 6.5-7 6.5Z" />
        <path d="M12 14c0-3.2-2.5-5.2-5.8-5.2 0 3.2 2 5.2 5.8 5.2Z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" {...stroke}>
      <path d="M4 19h16" />
      <rect x="6" y="12" width="3" height="7" rx="1" />
      <rect x="10.5" y="8" width="3" height="11" rx="1" />
      <rect x="15" y="4" width="3" height="15" rx="1" />
    </svg>
  );
}