"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Menu, Search, X, Youtube } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { SocialLinks } from "@/components/media/SocialLinks";
import { localePath, type Locale } from "@/i18n";
import { getDictionary } from "@/i18n";
import type { NavCategory } from "@/components/layout/Header";
import type { SocialLinksMap } from "@/lib/site-settings";
import { LanguageSwitch } from "./LanguageSwitch";
import { ThemeToggle } from "./ThemeToggle";

import { cn } from "@/lib/utils";

function isActiveRoute(pathname: string, href: string, exact = false) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileNav({
  locale,
  categories,
  socialLinks,
  buttonClassName,
}: {
  locale: Locale;
  categories: NavCategory[];
  socialLinks?: Partial<SocialLinksMap> | null;
  buttonClassName?: string;
}) {
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const pathname = usePathname() || "/";
  const open = openForPath === pathname;
  const dict = getDictionary(locale);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenForPath(null);
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const homeHref = localePath(locale, "/");
  const videosHref = localePath(locale, "/videos");

  const drawer =
    open && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label={dict.siteName}>
            <button
              type="button"
              className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
              aria-label="Close menu"
              onClick={() => setOpenForPath(null)}
            />
            <aside className="absolute left-0 top-0 flex h-dvh w-[min(86vw,20rem)] flex-col border-r border-white/10 bg-gvn-deep-navy text-white shadow-2xl">
              {/* Drawer Brand Header */}
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
                <Link
                  href={homeHref}
                  className="flex items-center gap-2.5"
                  onClick={() => setOpenForPath(null)}
                >
                  <BrandLogo
                    width={32}
                    height={32}
                    className="rounded-lg ring-white/20"
                    imageClassName="h-8 w-8"
                  />
                  <span className="font-sans text-sm font-bold tracking-tight text-white">
                    {dict.siteName}
                  </span>
                </Link>
                <button
                  type="button"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  onClick={() => setOpenForPath(null)}
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Navigation Links */}
              <nav className="flex-1 overflow-y-auto px-3 py-3 font-sans" aria-label="Mobile navigation">
                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                  {dict.footer.categories}
                </p>
                <div className="flex flex-col gap-0.5">
                  <Link
                    href={homeHref}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActiveRoute(pathname, homeHref, true)
                        ? "bg-white/10 font-semibold text-white border-l-2 border-gvn-red"
                        : "text-white/80 hover:bg-white/[0.06] hover:text-white",
                    )}
                    onClick={() => setOpenForPath(null)}
                  >
                    <span>{dict.nav.home}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-white/35" aria-hidden />
                  </Link>

                  {categories.map((c) => {
                    const href = localePath(locale, `/${c.slug}`);
                    const active = isActiveRoute(pathname, href);
                    return (
                      <Link
                        key={c.slug}
                        href={href}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                          active
                            ? "bg-white/10 font-semibold text-white border-l-2 border-gvn-red"
                            : "text-white/80 hover:bg-white/[0.06] hover:text-white",
                        )}
                        onClick={() => setOpenForPath(null)}
                      >
                        <span>{locale === "am" && c.nameAm ? c.nameAm : c.nameEn}</span>
                        <ChevronRight className="h-3.5 w-3.5 text-white/35" aria-hidden />
                      </Link>
                    );
                  })}

                  <Link
                    href={videosHref}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActiveRoute(pathname, videosHref)
                        ? "bg-white/10 font-semibold text-white border-l-2 border-gvn-red"
                        : "text-white/80 hover:bg-white/[0.06] hover:text-white",
                    )}
                    onClick={() => setOpenForPath(null)}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Youtube className="h-4 w-4 shrink-0 text-gvn-red" aria-hidden />
                      <span>{dict.nav.videos}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-white/35" aria-hidden />
                  </Link>
                </div>

                <div className="my-3 border-t border-white/10" />

                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                  {dict.nav.more}
                </p>
                <div className="flex flex-col gap-0.5">
                  <Link
                    href={localePath(locale, "/about")}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
                    onClick={() => setOpenForPath(null)}
                  >
                    {dict.nav.about}
                  </Link>
                  <Link
                    href={localePath(locale, "/contact")}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
                    onClick={() => setOpenForPath(null)}
                  >
                    {dict.nav.contact}
                  </Link>
                  <Link
                    href={localePath(locale, "/calendar")}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
                    onClick={() => setOpenForPath(null)}
                  >
                    {dict.nav.calendar}
                  </Link>
                  <Link
                    href={localePath(locale, "/search")}
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
                    onClick={() => setOpenForPath(null)}
                  >
                    <Search className="h-3.5 w-3.5 text-white/60" aria-hidden />
                    <span>{dict.nav.search}</span>
                  </Link>
                </div>

                <div className="my-3 border-t border-white/10" />
                <p className="mb-2 px-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                  {dict.contact.socialTitle}
                </p>
                <div className="px-2.5">
                  <SocialLinks links={socialLinks} tone="onDark" size="sm" />
                </div>
              </nav>

              {/* Drawer Footer Controls */}
              <div className="flex items-center justify-between border-t border-white/10 bg-black/20 px-4 py-3">
                <LanguageSwitch locale={locale} tone="onDark" />
                <ThemeToggle className="h-8 w-8 text-white/85 hover:bg-white/10 hover:text-white" />
              </div>
            </aside>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-label="Open menu"
        className={cn(
          "inline-flex h-8 w-8 items-center justify-center rounded-md text-chrome-foreground transition-colors hover:bg-chrome-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          buttonClassName,
        )}
        onClick={() => setOpenForPath(pathname)}
      >
        <Menu className="h-5 w-5" />
      </button>
      {drawer}
    </>
  );
}
