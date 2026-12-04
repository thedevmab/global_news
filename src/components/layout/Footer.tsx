import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { getDictionary, localePath, type Locale } from "@/i18n";
import { parseSiteSettings } from "@/lib/site-settings";
import {
  getActiveCategories,
  getNavigationItems,
  getSiteSettingsRow,
} from "@/server/articles/public";
import { SocialLinks } from "@/components/media/SocialLinks";

function categoryLabel(
  locale: Locale,
  cat: { nameEn: string; nameAm: string | null },
) {
  return locale === "am" && cat.nameAm ? cat.nameAm : cat.nameEn;
}

export async function Footer({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const [categories, footerNav, settingsRow] = await Promise.all([
    getActiveCategories(),
    getNavigationItems("footer"),
    getSiteSettingsRow(),
  ]);
  const settings = parseSiteSettings(settingsRow?.data);
  const year = new Date().getFullYear();

  const hasContact = footerNav.some(
    (item) => item.href === "/contact" || item.href.endsWith("/contact"),
  );

  return (
    <footer className="mt-auto border-t border-white/10 bg-gvn-deep-navy pb-24 text-white md:pb-0">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-9 md:gap-10 md:py-12 lg:grid-cols-[1.35fr_0.8fr_0.9fr_1.15fr]">
        {/* Brand column */}
        <div className="col-span-2 space-y-4 lg:col-span-1">
          <Link
            href={localePath(locale, "/")}
            className="inline-flex items-center gap-3"
            aria-label={dict.siteName}
          >
            <BrandLogo
              width={44}
              height={44}
              className="rounded-xl ring-white/20"
              imageClassName="h-11 w-11"
            />
            <div>
              <span className="block font-sans text-lg font-bold leading-tight tracking-tight text-white">
                {dict.siteName}
              </span>
              <span className="block text-[11px] text-white/60">
                {locale === "am"
                  ? "ከአዲስ አበባ ለዓለም"
                  : settings.tagline || "Independent journalism from Addis Ababa"}
              </span>
            </div>
          </Link>
          <p className="max-w-md text-[13px] leading-relaxed text-white/70 lg:max-w-xs">
            {dict.footer.blurb}
          </p>
          <SocialLinks
            links={settings.socialLinks}
            tone="onDark"
            size="sm"
          />
        </div>

        {/* Sections column */}
        <div className="min-w-0">
          <h2
            id="footer-categories"
            className="mb-3 scroll-mt-24 text-[11px] font-bold uppercase tracking-[0.18em] text-white/55"
          >
            {dict.footer.categories}
          </h2>
          <ul className="space-y-2 text-sm text-white/75">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={localePath(locale, `/${c.slug}`)}
                  className="transition-colors hover:text-white"
                >
                  {categoryLabel(locale, c)}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href={localePath(locale, "/videos")}
                className="transition-colors hover:text-white"
              >
                {dict.nav.videos}
              </Link>
            </li>
            <li>
              <Link
                href={localePath(locale, "/podcasts")}
                className="transition-colors hover:text-white"
              >
                {dict.nav.podcasts}
              </Link>
            </li>
          </ul>
        </div>

        {/* Quick Links column */}
        <div className="min-w-0">
          <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">
            {dict.footer.quickLinks}
          </h2>
          <ul className="space-y-2 text-sm text-white/75">
            {footerNav.map((item) => (
              <li key={item.id}>
                {item.isExternal ? (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-white"
                  >
                    {locale === "am" && item.labelAm
                      ? item.labelAm
                      : item.labelEn}
                  </a>
                ) : (
                  <Link
                    href={localePath(locale, item.href)}
                    className="transition-colors hover:text-white"
                  >
                    {locale === "am" && item.labelAm
                      ? item.labelAm
                      : item.labelEn}
                  </Link>
                )}
              </li>
            ))}
            {hasContact ? null : (
              <li>
                <Link
                  href={localePath(locale, "/contact")}
                  className="transition-colors hover:text-white"
                >
                  {dict.nav.contact}
                </Link>
              </li>
            )}
            <li>
              <Link
                href={localePath(locale, "/calendar")}
                className="transition-colors hover:text-white"
              >
                {dict.nav.calendar}
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact & Newsletter CTA column */}
        <div className="col-span-2 border-t border-white/10 pt-6 lg:col-span-1 lg:border-t-0 lg:pt-0">
          <h2 className="mb-3.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">
            {locale === "am" ? "የዜና ክፍልን ያግኙ" : "Contact the Newsroom"}
          </h2>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-start">
            <ul className="space-y-2 text-xs text-white/75">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gvn-red" aria-hidden />
                <span>{settings.address || "Bole Sub-City, Addis Ababa, Ethiopia"}</span>
              </li>
              {settings.phone ? (
                <li className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-gvn-red" aria-hidden />
                  <span>{settings.phone}</span>
                </li>
              ) : null}
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-gvn-red" aria-hidden />
                <a
                  href={`mailto:${settings.contactEmail || "contact@globalvoicenetwork.org"}`}
                  className="break-all hover:text-white"
                >
                  {settings.contactEmail || "contact@globalvoicenetwork.org"}
                </a>
              </li>
            </ul>
            <div className="shrink-0">
              <a
                href="#newsletter"
                className="inline-flex h-9 w-full items-center justify-center rounded-sm border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:border-gvn-red hover:bg-gvn-red sm:w-auto"
              >
                {dict.footer.subscribe}
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 bg-[#071122] text-white/55">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3.5 text-xs">
          <span>
            © {year} {dict.siteName}. {dict.footer.rights}
          </span>
          <div className="flex items-center gap-4">
            <Link href={localePath(locale, "/page/privacy")} className="hover:text-white">
              {locale === "am" ? "ግላዊነት" : "Privacy"}
            </Link>
            <Link href={localePath(locale, "/page/terms")} className="hover:text-white">
              {locale === "am" ? "ውሎች" : "Terms"}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
