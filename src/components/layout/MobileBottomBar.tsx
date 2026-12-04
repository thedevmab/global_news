"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Info, PlayCircle } from "lucide-react";
import { getDictionary, localePath, type Locale } from "@/i18n";
import { cn } from "@/lib/utils";

function isActiveTab(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileBottomBar({ locale }: { locale: Locale }) {
  const pathname = usePathname() || "/";
  const dict = getDictionary(locale);

  const tabs = [
    {
      key: "home",
      href: localePath(locale, "/"),
      label: dict.nav.home,
      icon: Home,
      exact: true,
    },
    {
      key: "videos",
      href: localePath(locale, "/videos"),
      label: dict.nav.videos,
      icon: PlayCircle,
      exact: false,
    },
    {
      key: "about",
      href: localePath(locale, "/about"),
      label: dict.nav.about,
      icon: Info,
      exact: false,
    },
  ] as const;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
      <nav
        aria-label={locale === "am" ? "የሞባይል ዋና ዳሰሳ" : "Mobile quick navigation"}
        className="pointer-events-auto mx-auto flex max-w-sm items-center justify-between gap-1.5 rounded-2xl border border-white/15 bg-gvn-deep-navy/92 p-1.5 text-white shadow-[0_14px_38px_-10px_rgba(11,23,48,0.65),0_4px_14px_rgba(0,0,0,0.25)] ring-1 ring-white/10 backdrop-blur-xl dark:bg-[#091329]/92"
      >
        {tabs.map((tab) => {
          const active = isActiveTab(pathname, tab.href, tab.exact);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1.5 font-sans transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
                active
                  ? "bg-gradient-to-b from-white/16 to-white/[0.08] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                  : "text-white/65 hover:bg-white/[0.06] hover:text-white",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute top-1 h-[2.5px] rounded-full transition-all duration-300",
                  active
                    ? "w-7 bg-gvn-red shadow-[0_0_8px_rgba(230,57,70,0.9)] opacity-100"
                    : "w-0 bg-transparent opacity-0",
                )}
              />
              <Icon
                className={cn(
                  "mt-0.5 h-[19px] w-[19px] transition-transform duration-200 group-hover:-translate-y-0.5",
                  active ? "text-gvn-red scale-105" : "text-current",
                )}
                strokeWidth={active ? 2.35 : 1.9}
                aria-hidden
              />
              <span
                className={cn(
                  "text-[11px] leading-tight tracking-[0.015em]",
                  active ? "font-semibold text-white" : "font-medium",
                )}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
