import Link from "next/link";
import { BrandLockup } from "@/components/brand/VaradhiBrand";
import { PublicAccountActions } from "@/components/site/PublicAccountActions";
import { PublicNavigationMenu } from "@/components/site/PublicNavigationMenu";

type PublicHeaderProps = {
  compact?: boolean;
};

export function PublicHeader({ compact = false }: PublicHeaderProps) {
  const navigation = [
    { href: "/", label: "Home", icon: "home" as const },
    { href: "/mock-tests", label: "Mock Tests", icon: "tests" as const },
    { href: "/help-us-to-grow", label: "Help Us to Grow", icon: "grow" as const },
    { href: "/support", label: "Support", icon: "support" as const },
  ];
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white">
      <div
        className={`grid w-full grid-cols-[auto_1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center gap-2 pl-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.5rem,env(safe-area-inset-right,0px))] sm:gap-4 sm:px-4 ${
          compact ? "min-h-14 py-1.5 sm:min-h-[3.75rem]" : "min-h-14 py-2 sm:min-h-16"
        }`}
      >
        <div className="justify-self-start">
          <PublicNavigationMenu items={navigation} />
        </div>

        <Link
          href="/"
          className="group justify-self-center flex min-w-0 items-center justify-center rounded-lg px-1 py-0.5 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          aria-label="Varadhi Prep home"
        >
          <BrandLockup
            hideTagline
            className="gap-2.5"
            markClassName="h-8 w-8 shrink-0 rounded-lg sm:h-9 sm:w-9"
            titleClassName="text-[clamp(1.04rem,0.92rem+0.5vw,1.34rem)] tracking-[-0.025em]"
          />
        </Link>

        <div className="justify-self-end min-w-0">
          <PublicAccountActions />
        </div>
      </div>
    </header>
  );
}