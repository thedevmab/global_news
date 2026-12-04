"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function LanguageSwitch({
  locale,
  tone = "chrome",
}: {
  locale: "en" | "am";
  tone?: "chrome" | "onDark";
}) {
  const pathname = usePathname() || "/";
  const withoutLocale = pathname.startsWith("/am")
    ? pathname.replace(/^\/am/, "") || "/"
    : pathname;
  const enHref = withoutLocale;
  const amHref = withoutLocale === "/" ? "/am" : `/am${withoutLocale}`;

  const isOnDark = tone === "onDark";
  const activeCls = isOnDark
    ? "bg-white/15 text-white shadow-xs"
    : "bg-chrome-muted text-chrome-foreground";
  const inactiveCls = isOnDark
    ? "text-white/60 hover:text-white"
    : "text-chrome-foreground/50 hover:text-chrome-foreground";

  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md p-0.5 font-sans text-[11px] font-semibold tracking-wide",
        isOnDark
          ? "border border-white/15 bg-white/[0.06]"
          : "border border-chrome-border bg-background/60",
      )}
    >
      <Link
        href={enHref}
        hrefLang="en"
        className={cn(
          "rounded px-1.5 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          locale === "en" ? activeCls : inactiveCls,
        )}
        aria-current={locale === "en" ? "true" : undefined}
      >
        EN
      </Link>
      <Link
        href={amHref}
        hrefLang="am"
        className={cn(
          "rounded px-1.5 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          locale === "am" ? activeCls : inactiveCls,
        )}
        aria-current={locale === "am" ? "true" : undefined}
      >
        አማ
      </Link>
    </div>
  );
}
