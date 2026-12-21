import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { ArticleCard } from "@/components/article/ArticleCard";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeMediaSection } from "@/components/home/HomeMediaSection";
import { LoadMoreArticles } from "@/components/home/LoadMoreArticles";
import { TopStoriesBand } from "@/components/home/TopStoriesBand";
import { AdSlot } from "@/components/media/AdSlot";
import { EmptyState } from "@/components/ui/empty-state";
import { getDictionary, localePath, type Locale } from "@/i18n";
import { categoryBlurb } from "@/lib/category-blurb";
import { parseSiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils";
import {
  getActiveCategories,
  getHomepageCategorySections,
  getHomepageLeadAndSecondary,
  getSiteSettingsRow,
  listLatestArticles,
} from "@/server/articles/public";
import type { ArticleCardData } from "@/server/articles/public";

const LATEST_PAGE_SIZE = 12;

function catName(
  locale: Locale,
  cat: { nameEn: string; nameAm: string | null },
) {
  return locale === "am" && cat.nameAm ? cat.nameAm : cat.nameEn;
}

function EditorialSectionHeader({
  id,
  title,
  subtitle,
  href,
  hrefLabel,
}: {
  id: string;
  title: string;
  subtitle?: string;
  href?: string;
  hrefLabel?: string;
}) {
  return (
    <div className="relative mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3 after:absolute after:bottom-0 after:left-0 after:h-[2px] after:w-16 after:bg-gvn-red">
      <div className="min-w-0">
        <h2
          id={id}
          className="font-sans text-[1.45rem] font-bold tracking-[-0.02em] text-gvn-deep-navy dark:text-white sm:text-[1.7rem]"
        >
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 font-sans text-xs font-medium text-muted-foreground sm:text-[13px]">
            {subtitle}
          </p>
        ) : null}
      </div>
      {href && hrefLabel ? (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gvn-deep-navy transition-colors hover:text-gvn-red dark:text-white/90 dark:hover:text-gvn-red"
        >
          <span>{hrefLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

type CategorySectionItem = {
  category: {
    id: string;
    slug: string;
    nameEn: string;
    nameAm: string | null;
    description: string | null;
    color: string | null;
  };
  articles: ArticleCardData[];
};

function CategoryEditorialBlock({
  section,
  patternIndex,
  locale,
}: {
  section: CategorySectionItem;
  patternIndex: number;
  locale: Locale;
}) {
  const dict = getDictionary(locale);
  const title = catName(locale, section.category);
  const subtitle = categoryBlurb(
    dict,
    section.category.slug,
    section.category.description,
  );
  const allHref = localePath(locale, `/${section.category.slug}`);
  const allLabel = locale === "am" ? `ሁሉም ${title}` : `All ${title}`;

  const items = section.articles;
  if (items.length === 0) return null;

  const pattern = patternIndex % 4;
  const feature = items[0];
  const stack = items.slice(1, 4);

  return (
    <section
      aria-labelledby={`cat-heading-${section.category.slug}`}
      className="mx-auto max-w-7xl px-4 py-8 md:py-10"
    >
      <EditorialSectionHeader
        id={`cat-heading-${section.category.slug}`}
        title={title}
        subtitle={subtitle}
        href={allHref}
        hrefLabel={allLabel}
      />

      {/* Pattern 0: Left Compact Stack (4 cols) + Right Featured Spotlight (8 cols) */}
      {pattern === 0 && items.length >= 2 ? (
        <div className="grid items-start gap-8 lg:grid-cols-12">
          <div className="order-2 divide-y divide-border lg:order-1 lg:col-span-4">
            {stack.map((article) => (
              <div key={article.id} className="py-4 first:pt-0 last:pb-0">
                <ArticleCard
                  article={article}
                  locale={locale}
                  variant="compact"
                />
              </div>
            ))}
          </div>
          <div className="order-1 lg:order-2 lg:col-span-8 lg:border-l lg:border-border lg:pl-8">
            <ArticleCard
              article={feature}
              locale={locale}
              variant="featured"
            />
          </div>
        </div>
      ) : null}

      {/* Pattern 1: 4-Column Editorial Card Grid */}
      {pattern === 1 || (pattern === 0 && items.length === 1) ? (
        <div
          className={cn(
            "grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6",
            items.length >= 4
              ? "lg:grid-cols-4"
              : items.length === 3
                ? "lg:grid-cols-3"
                : "lg:grid-cols-2",
          )}
        >
          {items.slice(0, 4).map((article) => (
            <ArticleCard key={article.id} article={article} locale={locale} />
          ))}
        </div>
      ) : null}

      {/* Pattern 2: Left Featured Spotlight (8 cols) + Right Compact Stack (4 cols) */}
      {pattern === 2 ? (
        items.length >= 2 ? (
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ArticleCard
                article={feature}
                locale={locale}
                variant="featured"
              />
            </div>
            <div className="divide-y divide-border lg:col-span-4 lg:border-l lg:border-border lg:pl-8">
              {stack.map((article) => (
                <div key={article.id} className="py-4 first:pt-0 last:pb-0">
                  <ArticleCard
                    article={article}
                    locale={locale}
                    variant="compact"
                  />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <ArticleCard article={feature} locale={locale} variant="featured" />
        )
      ) : null}

      {/* Pattern 3: 3-Column Feature Grid */}
      {pattern === 3 ? (
        <div
          className={cn(
            "grid grid-cols-1 gap-4 sm:gap-6",
            items.length >= 3
              ? "md:grid-cols-3"
              : items.length === 2
                ? "md:grid-cols-2"
                : "md:grid-cols-1",
          )}
        >
          {items.slice(0, 3).map((article) => (
            <ArticleCard key={article.id} article={article} locale={locale} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export async function HomePage({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const feedLang = undefined;

  const [
    latest,
    sections,
    settingsRow,
    categories,
  ] = await Promise.all([
    listLatestArticles({
      page: 1,
      pageSize: LATEST_PAGE_SIZE,
      language: feedLang,
      includeTotal: false,
    }),
    getHomepageCategorySections(feedLang, 4),
    getSiteSettingsRow(),
    getActiveCategories(),
  ]);
  const settings = parseSiteSettings(settingsRow?.data);

  // Only consult curated slots as fallback if fewer than 5 latest stories exist
  const curated =
    latest.items.length < 5
      ? await getHomepageLeadAndSecondary(feedLang)
      : { lead: null, secondary: [] };
  const { lead, secondary } = curated;

  // Always feature the most recently updated/published story in the big hero section
  const heroLead: ArticleCardData | null =
    latest.items[0] ?? lead ?? secondary[0] ?? null;
  const seenRail = new Set<string>();
  const heroRail: ArticleCardData[] = [];
  const railCandidates = [
    ...latest.items,
    ...(lead ? [lead] : []),
    ...secondary,
  ];
  for (const article of railCandidates) {
    if (article.id === heroLead?.id || seenRail.has(article.id)) continue;
    seenRail.add(article.id);
    heroRail.push(article);
    if (heroRail.length >= 4) break;
  }

  const railIds = new Set(heroRail.map((article) => article.id));
  const pool = latest.items.filter((article) => article.id !== heroLead?.id);
  const uniqueLatest = pool.filter((article) => !railIds.has(article.id));
  const latestRows =
    uniqueLatest.length >= 4 ? uniqueLatest.slice(0, 6) : pool.slice(0, 6);

  const used = new Set<string>([
    ...(heroLead ? [heroLead.id] : []),
    ...heroRail.map((article) => article.id),
    ...latestRows.map((article) => article.id),
  ]);

  const hasArticles = Boolean(heroLead || latest.items.length > 0);

  if (!hasArticles) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <h1 className="sr-only">{dict.siteName}</h1>
        <EmptyState
          title={dict.home.emptyTitle}
          description={dict.home.emptyDescription}
          className="border-solid border-gvn-navy/10 bg-card shadow-sm"
        />
        <div className="mt-10">
          <Suspense fallback={null}>
            <HomeMediaSection locale={locale} />
          </Suspense>
        </div>
      </div>
    );
  }

  const topCategories = sections.slice(0, 3);
  const bottomCategories = sections.slice(3);

  return (
    <div className="overflow-x-clip">
      <h1 className="sr-only">
        {dict.siteName} — {settings.tagline || dict.home.promoText}
      </h1>

      {/* 1. 12-Column Editorial Front-Page Hero Grid */}
      {heroLead ? (
        <section className="mx-auto max-w-7xl px-4 pb-8 pt-5 sm:pb-10 sm:pt-6 lg:pt-8">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <HomeHero article={heroLead} locale={locale} />
            </div>
            {heroRail.length > 0 ? (
              <div className="lg:col-span-4 lg:border-l lg:border-border lg:pl-7">
                <TopStoriesBand articles={heroRail} locale={locale} />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* 2. Quick Desk Filter Ribbon */}
      {categories.length > 0 ? (
        <nav
          aria-label={dict.home.featuredCategories}
          className="border-y border-border bg-surface/60"
        >
          <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2.5 text-xs font-semibold">
            <span className="shrink-0 uppercase tracking-wider text-muted-foreground">
              {locale === "am" ? "ክፍሎች:" : "Desks:"}
            </span>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={localePath(locale, `/${cat.slug}`)}
                className="shrink-0 rounded-full border border-border bg-card px-3 py-1 text-foreground/85 transition-colors hover:border-gvn-red hover:text-gvn-red"
              >
                {catName(locale, cat)}
              </Link>
            ))}
            <Link
              href={localePath(locale, "/sports?tab=epl")}
              className="shrink-0 rounded-full border border-border bg-card px-3 py-1 text-foreground/85 transition-colors hover:border-gvn-red hover:text-gvn-red"
            >
              {locale === "am" ? "ኢፒኤል ቀጥታ" : "EPL Live"}
            </Link>
            <Link
              href={localePath(locale, "/business?tab=currency")}
              className="shrink-0 rounded-full border border-border bg-card px-3 py-1 text-foreground/85 transition-colors hover:border-gvn-red hover:text-gvn-red"
            >
              {locale === "am" ? "የምንዛሬ ተመን" : "FX Rates"}
            </Link>
          </div>
        </nav>
      ) : null}

      {/* 3. Latest News 2-Column Editorial Grid */}
      {latestRows.length > 0 ? (
        <section
          aria-labelledby="latest-heading"
          className="mx-auto max-w-7xl px-4 py-10"
        >
          <EditorialSectionHeader
            id="latest-heading"
            title={dict.home.latest}
            subtitle={dict.home.latestStandfirst}
            href={localePath(locale, "/news")}
            hrefLabel={dict.home.viewAll}
          />
          <div className="grid grid-cols-1 gap-4 sm:gap-y-7 md:grid-cols-2 md:gap-x-8">
            {latestRows.map((article) => (
              <div
                key={article.id}
                className="sm:border-b sm:border-border/70 sm:pb-6 md:last:border-b-0 md:[&:nth-last-child(2)]:border-b-0"
              >
                <ArticleCard
                  article={article}
                  locale={locale}
                  variant="horizontal"
                  thumb="wide"
                  showSummary
                />
              </div>
            ))}
          </div>
          <LoadMoreArticles
            locale={locale}
            dict={dict}
            initialPage={0}
            pageSize={LATEST_PAGE_SIZE}
            excludeIds={[...used]}
            initialHasMore={latest.hasMore}
            variant="grid2"
            allLanguages
          />
        </section>
      ) : null}

      {/* 4. Full-Width Sponsored Banner Band */}
      <Suspense fallback={null}>
        <div className="border-y border-border bg-surface py-7">
          <div className="mx-auto max-w-7xl px-4">
            <AdSlot slotKey="MIDDLE" />
          </div>
        </div>
      </Suspense>

      {/* 5. First Batch of Multi-Pattern Category Sections */}
      {topCategories.map((section, idx) => (
        <div
          key={section.category.id}
          className={idx > 0 ? "border-t border-border/70" : ""}
        >
          <CategoryEditorialBlock
            section={section}
            patternIndex={idx}
            locale={locale}
          />
        </div>
      ))}

      {/* 6. Dark Navy Video & Podcast Theater */}
      <Suspense fallback={null}>
        <HomeMediaSection locale={locale} />
      </Suspense>

      {/* 7. Second Batch of Multi-Pattern Category Sections */}
      {bottomCategories.map((section, idx) => (
        <div
          key={section.category.id}
          className={idx > 0 ? "border-t border-border/70" : ""}
        >
          <CategoryEditorialBlock
            section={section}
            patternIndex={idx + 2}
            locale={locale}
          />
        </div>
      ))}

      {/* 8. Dedicated Newsletter Strip */}
      <section
        id="newsletter"
        className="scroll-mt-24 border-t border-border bg-surface py-12"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 md:flex-row md:items-center md:justify-between md:gap-12">
          <div className="max-w-lg">
            <span aria-hidden className="mb-3 block h-0.5 w-10 bg-gvn-red" />
            <h2 className="font-sans text-2xl font-bold tracking-[-0.02em] text-gvn-deep-navy dark:text-white md:text-3xl">
              {dict.home.newsletterCardTitle}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              {dict.home.newsletterCardText}
            </p>
          </div>
          <div className="w-full min-w-0 md:max-w-md md:shrink-0">
            <NewsletterForm dict={dict} variant="inline" />
          </div>
        </div>
      </section>
    </div>
  );
}
