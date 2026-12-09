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
    <header className="sticky top-0 z-40 border-b border-[#e4ece8] bg-white/95 shadow-[0_4px_20px_rgba(10,41,34,0.04)] backdrop-blur-xl">
      <div
        className={`mx-auto grid w-full max-w-[90rem] grid-cols-[auto_1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center gap-2 pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] sm:gap-4 sm:px-6 lg:px-8 ${
          compact ? "py-2.5 sm:py-3" : "py-2.5 sm:py-3.5"
        }`}
      >
        <div className="justify-self-start">
          <PublicNavigationMenu items={navigation} />
        </div>

        <Link
          href="/"
          className="group justify-self-center flex min-w-0 items-center justify-center"
          aria-label="Varadhi Prep home"
        >
          <BrandLockup hideTagline markClassName="h-8 w-8 sm:h-10 sm:w-10 shrink-0" />
        </Link>

        <div className="justify-self-end">
          <PublicAccountActions />
        </div>
      </div>
    </header>
  );
}
