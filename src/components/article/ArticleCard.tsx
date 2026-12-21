import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { articlePath, getDictionary, localePath, type Locale } from "@/i18n";
import { editorial } from "@/lib/editorial-images";
import { pickVariantKey } from "@/lib/media-url";
import { cn } from "@/lib/utils";
import type { ArticleCardData } from "@/server/articles/public";

export type { ArticleCardData };

const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function authorName(article: ArticleCardData) {
  return article.authorProfile?.displayName || article.author.name;
}

function categoryName(
  locale: Locale,
  category: ArticleCardData["category"],
) {
  return locale === "am" && category.nameAm
    ? category.nameAm
    : category.nameEn;
}

function dateLabel(article: ArticleCardData) {
  return article.publishedAt ? shortDateFormatter.format(article.publishedAt) : null;
}

export function ArticleCard({
  article,
  locale,
  variant = "default",
  thumb = "square",
  className,
  priority = false,
  showSummary = false,
}: {
  article: ArticleCardData;
  locale: Locale;
  variant?: "default" | "lead" | "featured" | "compact" | "horizontal";
  thumb?: "square" | "wide";
  className?: string;
  priority?: boolean;
  showSummary?: boolean;
}) {
  const dict = getDictionary(locale);
  const href = articlePath(article);
  const image = pickVariantKey(
    article.featuredMedia,
    thumb === "wide" || variant === "lead" || variant === "featured" ? 960 : 480,
  );
  const alt = article.featuredMedia?.altText || article.headline;
  const when = dateLabel(article);
  const cat = categoryName(locale, article.category);
  const catHref = localePath(locale, `/${article.category.slug}`);

  if (variant === "featured") {
    return (
      <article className={cn("group flex flex-col", className)}>
        <Link
          href={href}
          className="gvn-media relative mb-4 block aspect-[16/9] overflow-hidden rounded-sm bg-muted/50 dark:bg-gvn-navy"
        >
          <Image
            src={image || editorial.skyline}
            alt={image ? alt : ""}
            fill
            className="object-contain transition-transform duration-500 group-hover:scale-[1.03]"
            sizes="(max-width: 1024px) 100vw, 55vw"
            priority={priority}
          />
        </Link>
        <Link
          href={catHref}
          className="inline-flex min-h-[24px] items-center text-[11px] font-bold uppercase tracking-[0.16em] text-[#c9202e] hover:underline dark:text-[#ff6b76]"
        >
          {cat}
        </Link>
        <h3 className="mt-1.5 font-serif text-2xl font-bold leading-[1.2] tracking-tight text-gvn-deep-navy dark:text-white md:text-[1.75rem]">
          <Link href={href} className="transition-colors hover:text-gvn-red">
            {article.headline}
          </Link>
        </h3>
        {article.summary ? (
          <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
            {article.summary}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/85">{authorName(article)}</span>
          {when ? (
            <>
              <span aria-hidden>·</span>
              <time dateTime={article.publishedAt?.toISOString()}>{when}</time>
            </>
          ) : null}
          <span aria-hidden>·</span>
          <span>
            {article.readingTimeMinutes} {dict.article.minRead}
          </span>
        </div>
      </article>
    );
  }

  if (variant === "lead") {
    return (
      <article className={cn("group relative h-full min-h-[340px]", className)}>
        <Link href={href} className="block h-full min-h-[340px] lg:min-h-[460px]">
          <div className="gvn-media relative h-full min-h-[340px] bg-gvn-deep-navy lg:min-h-[460px]">
            <Image
              src={image || editorial.skyline}
              alt=""
              aria-hidden="true"
              fill
              quality={35}
              className="scale-110 object-cover opacity-35 blur-xl"
              sizes="(max-width: 1024px) 100vw, 62vw"
            />
            <Image
              src={image || editorial.skyline}
              alt={image ? alt : ""}
              fill
              className="relative object-contain transition-transform duration-500 group-hover:scale-[1.02]"
              sizes="(max-width: 1024px) 100vw, 62vw"
              priority={priority !== false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white md:p-7">
              <Badge variant="accent" className="mb-3">
                {cat}
              </Badge>
              <h2 className="line-clamp-4 font-serif text-[1.7rem] font-semibold leading-[1.15] md:text-4xl">
                {article.headline}
              </h2>
              {article.summary ? (
                <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-white/90 md:text-base">
                  {article.summary}
                </p>
              ) : null}
              <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/80 md:text-sm">
                <span>
                  {dict.article.by} {authorName(article)}
                </span>
                {when ? (
                  <>
                    <span aria-hidden>·</span>
                    <time dateTime={article.publishedAt?.toISOString()}>
                      {when}
                    </time>
                  </>
                ) : null}
                <span aria-hidden>·</span>
                <span>
                  {article.readingTimeMinutes} {dict.article.minRead}
                </span>
              </p>
            </div>
          </div>
        </Link>
      </article>
    );
  }

  if (variant === "horizontal") {
    return (
      <article
        className={cn(
          "group flex w-full",
          thumb === "wide"
            ? "flex-col gap-3 rounded-xl border border-border/75 bg-card p-3 shadow-xs sm:flex-row sm:items-start sm:gap-4 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
            : "items-start gap-4",
          className,
        )}
      >
        <Link
          href={href}
          className={cn(
            "gvn-media relative shrink-0 overflow-hidden bg-muted/50 dark:bg-gvn-navy",
            thumb === "wide"
              ? "aspect-[16/9] w-full rounded-lg sm:aspect-[4/3] sm:w-44 sm:rounded-sm"
              : "aspect-square w-20 rounded-sm sm:w-24",
          )}
        >
          <Image
            src={image || editorial.city}
            alt={image ? alt : ""}
            fill
            className="object-contain transition-transform duration-500 group-hover:scale-[1.04]"
            sizes={thumb === "wide" ? "(max-width: 640px) 100vw, 176px" : "96px"}
            priority={priority}
          />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            href={catHref}
            className="inline-flex min-h-[24px] items-center text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9202e] hover:underline dark:text-[#ff6b76]"
          >
            {cat}
          </Link>
          <h3 className="mt-1 font-serif text-[17px] font-semibold leading-snug text-foreground sm:text-[19px]">
            <Link href={href} className="line-clamp-3 transition-colors hover:text-gvn-red">
              {article.headline}
            </Link>
          </h3>
          {showSummary && article.summary ? (
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
              {article.summary}
            </p>
          ) : null}
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
            {showSummary ? (
              <>
                <span className="font-medium text-foreground/80">
                  {authorName(article)}
                </span>
                <span aria-hidden>·</span>
              </>
            ) : null}
            {when ? (
              <time dateTime={article.publishedAt?.toISOString()}>{when}</time>
            ) : null}
            {when ? <span aria-hidden>·</span> : null}
            <span>
              {article.readingTimeMinutes} {dict.article.minRead}
            </span>
          </p>
        </div>
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <article className={cn("group flex items-start justify-between gap-3.5", className)}>
        <div className="min-w-0 flex-1">
          <h3 className="font-serif text-[16px] font-semibold leading-snug text-foreground">
            <Link href={href} className="line-clamp-3 transition-colors hover:text-gvn-red">
              {article.headline}
            </Link>
          </h3>
          {when ? (
            <time
              dateTime={article.publishedAt?.toISOString()}
              className="mt-1.5 block text-xs text-muted-foreground"
            >
              {when}
            </time>
          ) : null}
        </div>
        <Link
          href={href}
          className="gvn-media relative h-[68px] w-24 shrink-0 overflow-hidden rounded-sm bg-muted/50 dark:bg-gvn-navy"
          tabIndex={-1}
          aria-hidden="true"
        >
          <Image
            src={image || editorial.skyline}
            alt={image ? alt : ""}
            fill
            className="object-contain transition-transform duration-500 group-hover:scale-[1.05]"
            sizes="96px"
          />
        </Link>
      </article>
    );
  }

  return (
    <article
      className={cn(
        "group flex flex-col rounded-xl border border-border/75 bg-card p-3 shadow-xs sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none",
        className,
      )}
    >
      <Link
        href={href}
        className="gvn-media relative mb-3 aspect-[16/10] overflow-hidden rounded-lg bg-muted/50 dark:bg-gvn-navy sm:rounded-sm"
      >
        <Image
          src={image || editorial.skyline}
          alt={image ? alt : ""}
          fill
          className="object-contain transition-transform duration-500 group-hover:scale-[1.03]"
          sizes="(max-width: 768px) 100vw, 25vw"
          priority={priority}
        />
      </Link>
      <Link
        href={catHref}
        className="inline-flex min-h-[24px] items-center text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9202e] hover:underline dark:text-[#ff6b76]"
      >
        {cat}
      </Link>
      <h3 className="mt-1 font-serif text-lg font-semibold leading-snug text-foreground">
        <Link href={href} className="line-clamp-3 transition-colors hover:text-gvn-red">
          {article.headline}
        </Link>
      </h3>
      {article.summary ? (
        <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
          {article.summary}
        </p>
      ) : null}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        {when ? (
          <>
            <time dateTime={article.publishedAt?.toISOString()}>{when}</time>
            <span aria-hidden>·</span>
          </>
        ) : null}
        <span>
          {article.readingTimeMinutes} {dict.article.minRead}
        </span>
      </div>
    </article>
  );
}
