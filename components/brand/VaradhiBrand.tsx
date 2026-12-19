import Image from "next/image";

type BrandMarkProps = {
  className?: string;
  preload?: boolean;
};

export function BrandMark({ className = "h-11 w-11", preload = false }: BrandMarkProps) {
  return (
    <Image
      src="/varadhi-v-logo.png"
      alt=""
      aria-hidden="true"
      width={48}
      height={48}
      sizes="48px"
      preload={preload}
      className={className}
    />
  );
}

type BrandLockupProps = {
  context?: "public" | "admin";
  className?: string;
  markClassName?: string;
  titleClassName?: string;
  showTagline?: boolean;
  hideTagline?: boolean;
  tagline?: string;
};

export function BrandLockup({
  context = "public",
  className,
  markClassName,
  titleClassName,
  showTagline = false,
  hideTagline = false,
  tagline,
}: BrandLockupProps) {
  const admin = context === "admin";
  const resolvedTagline = tagline ?? (admin ? "Admin workspace" : "TG & AP Competitive Exams Mock Tests");

  return (
    <span className={`flex min-w-0 items-center ${className ?? "gap-2.5 sm:gap-3"}`}>
      <BrandMark preload className={markClassName ?? "h-9 w-9 sm:h-10 sm:w-10 shrink-0"} />
      <span className="min-w-0 leading-none">
        <span
          className={`font-brand block whitespace-nowrap font-bold tracking-[-0.025em] text-[#0a2922] ${
            titleClassName ?? "text-[1.06rem] sm:text-[1.22rem]"
          }`}
        >
          Varadhi Prep
        </span>
        {!hideTagline && (
          <span
            className={`mt-1 truncate whitespace-nowrap text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#047857] ${
              showTagline ? "block" : admin ? "hidden sm:block" : "hidden xl:block"
            }`}
          >
            {resolvedTagline}
          </span>
        )}
      </span>
    </span>
  );
}