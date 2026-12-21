import { Suspense } from "react";
import Link from "next/link";
import { Calendar } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { AdSlot } from "@/components/media/AdSlot";
import { SocialLinks } from "@/components/media/SocialLinks";
import { HeaderSearch } from "@/components/search/HeaderSearch";
import { getDictionary, localePath, type Locale } from "@/i18n";
import { parseSiteSettings } from "@/lib/site-settings";
import { getActiveCategories, getSiteSettingsRow } from "@/server/articles/public";
import { LanguageSwitch } from "./LanguageSwitch";
import { MobileNav } from "./MobileNav";
import { MobileCategoryBar, PrimaryNav, type NavLinkItem } from "./PrimaryNav";
import { ThemeToggle } from "./ThemeToggle";

export type NavCategory = {
  slug: string;
  nameEn: string;
  nameAm: string | null;
};

function categoryLabel(locale: Locale, cat: NavCategory) {
  return locale === "am" && cat.nameAm ? cat.nameAm : cat.nameEn;
}

const navIconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60";

export async function Header({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const [categories, settingsRow] = await Promise.all([
    getActiveCategories(),
    getSiteSettingsRow(),
  ]);
  const settings = parseSiteSettings(settingsRow?.data);

  const navCategories: NavCategory[] = categories
    .filter((c) => c.slug !== "entertainment")
    .map((c) => ({
      slug: c.slug,
      nameEn: c.nameEn,
      nameAm: c.nameAm,
    }));

  const categoryLinks: NavLinkItem[] = navCategories.map((c) => ({
    href: localePath(locale, `/${c.slug}`),
    label: categoryLabel(locale, c),
  }));

  const primary: NavLinkItem[] = [
    ...categoryLinks.slice(0, 6),
    {
      href: localePath(locale, "/videos"),
      label: dict.nav.videos,
    },
  ];
  const moreItems: NavLinkItem[] = [
    ...categoryLinks.slice(6),
    { href: localePath(locale, "/about"), label: dict.nav.about },
    { href: localePath(locale, "/contact"), label: dict.nav.contact },
    { href: localePath(locale, "/calendar"), label: dict.nav.calendar },
  ];

  const subtitle =
    locale === "am"
      ? "ከአዲስ አበባ ለዓለም የሚቀርብ ነጻ ጋዜጠኝነት"
      : settings.tagline || "Independent journalism from Addis Ababa";

  return (
    <>
      {/* Tier 1: Centered Editorial Masthead */}
      <div className="border-b border-border/80 bg-white text-card-foreground dark:bg-[#0e1b35]">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3.5 px-4 py-4 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-4 md:py-5">
          <div className="hidden md:block" aria-hidden="true" />

          <Link
            href={localePath(locale, "/")}
            className="group flex flex-col items-center gap-2.5 text-center sm:flex-row sm:gap-3.5 sm:text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandLogo
              priority
              width={60}
              height={60}
              className="rounded-xl transition-transform duration-300 group-hover:scale-[1.03] sm:rounded-2xl"
              imageClassName="h-12 w-12 sm:h-14 sm:w-14"
            />
            <div className="min-w-0">
              <span className="block font-sans text-[1.35rem] font-bold leading-none tracking-[-0.025em] text-gvn-deep-navy dark:text-white sm:text-[1.7rem] lg:text-[1.85rem]">
                {dict.siteName}
              </span>
              <span className="mt-1.5 block font-sans text-xs font-medium tracking-[0.015em] text-muted-foreground sm:text-[13px]">
                {subtitle}
              </span>
            </div>
          </Link>

          <div className="w-full max-w-md md:w-full md:max-w-[380px] lg:max-w-[440px] md:justify-self-end">
            <Suspense fallback={null}>
              <AdSlot slotKey="HEADER" variant="masthead" />
            </Suspense>
          </div>
        </div>
      </div>

      {/* Tier 2: Sticky Deep Navy Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-gvn-deep-navy/95 text-white shadow-sm backdrop-blur-md">
        <div className="mx-auto flex h-[50px] max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4">
          {/* Mobile left menu + compact crest */}
          <div className="flex items-center gap-2 lg:hidden">
            <MobileNav
              locale={locale}
              categories={navCategories}
              socialLinks={settings.socialLinks}
              buttonClassName="-ml-1.5 text-white/90 hover:bg-white/10 hover:text-white"
            />
            <Link
              href={localePath(locale, "/")}
              className="flex items-center"
              aria-label={dict.siteName}
            >
              <BrandLogo
                width={32}
                height={32}
                className="rounded-lg ring-white/20"
                imageClassName="h-8 w-8"
              />
            </Link>
          </div>

          <PrimaryNav
            home={{ href: localePath(locale, "/"), label: dict.nav.home }}
            links={primary}
            moreLabel={dict.nav.more}
            moreItems={moreItems}
          />

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <div className="hidden sm:flex items-center pr-2 mr-0.5 border-r border-white/15">
              <SocialLinks
                links={settings.socialLinks}
                tone="onDark"
                size="sm"
                className="gap-1 [&_a]:!h-7 [&_a]:!w-7 [&_a]:!rounded-md [&_a]:!border-transparent [&_a]:!bg-transparent hover:[&_a]:!bg-white/10"
              />
            </div>
            <Link
              href={localePath(locale, "/calendar")}
              className={navIconBtn}
              aria-label={dict.nav.calendar}
              title={dict.nav.calendar}
            >
              <Calendar className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-1 sm:gap-1.5">
              <LanguageSwitch locale={locale} tone="onDark" />
              <ThemeToggle className="h-8 w-8 text-white/80 hover:bg-white/10 hover:text-white" />
            </div>
            <HeaderSearch
              locale={locale}
              placeholder={dict.search.placeholder}
              label={dict.nav.search}
              buttonClassName="-mr-1.5 h-8 w-8 text-white/85 hover:bg-white/10 hover:text-white"
            />
          </div>
        </div>

        {/* Mobile & Tablet Horizontal Scrollable Section Bar */}
        <MobileCategoryBar
          home={{ href: localePath(locale, "/"), label: dict.nav.home }}
          links={primary}
        />
      </header>
    </>
  );
}
