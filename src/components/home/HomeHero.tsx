import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { ArrowRight } from "lucide-react";
import { articlePath, getDictionary, localePath, type Locale } from "@/i18n";
import { editorial } from "@/lib/editorial-images";
import { pickVariantKey } from "@/lib/media-url";
import type { ArticleCardData } from "@/server/articles/public";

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

export function HomeHero({
  article,
  locale,
}: {
  article: ArticleCardData;
  locale: Locale;
}) {
  const dict = getDictionary(locale);
  const href = articlePath(article);
  const catHref = localePath(locale, `/${article.category.slug}`);
  const image = pickVariantKey(article.featuredMedia, 1600);
  const alt = article.featuredMedia?.altText || article.headline;
  const when = article.publishedAt
    ? format(article.publishedAt, "d MMM yyyy")
    : null;
  const cat = categoryName(locale, article.category);

  return (
    <article aria-label="Featured" className="group flex flex-col">
      <Link
        href={href}
        className="gvn-media relative block aspect-[16/9] w-full overflow-hidden rounded-sm bg-gvn-deep-navy shadow-sm"
      >
        <Image
          src={image || editorial.skyline}
          alt=""
          aria-hidden="true"
          fill
          quality={35}
          className="scale-110 object-cover opacity-35 blur-xl"
          sizes="(max-width: 1024px) 100vw, 65vw"
        />
        <Image
          src={image || editorial.skyline}
          alt={image ? alt : ""}
          fill
          priority
          fetchPriority="high"
          quality={80}
          className="relative object-contain object-center transition-transform duration-700 group-hover:scale-[1.02]"
          sizes="(max-width: 1024px) 100vw, 65vw"
        />
      </Link>

      <div className="mt-5">
        <Link
          href={catHref}
          className="inline-flex min-h-[24px] items-center text-[11px] font-bold uppercase tracking-[0.18em] text-[#c9202e] hover:underline dark:text-[#ff6b76]"
        >
          {cat}
        </Link>

        <h2 className="mt-2 font-serif text-[1.75rem] font-bold leading-[1.14] tracking-tight text-gvn-deep-navy dark:text-white sm:text-4xl lg:text-[2.65rem]">
          <Link
            href={href}
            className="transition-colors hover:text-gvn-red dark:hover:text-gvn-red"
          >
            {article.headline}
          </Link>
        </h2>

        {article.summary ? (
          <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-muted-foreground sm:text-[17px]">
            {article.summary}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border/70 pt-4">
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground sm:text-[13px]">
            <span className="font-medium text-foreground">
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

          <Link
            href={href}
            className="inline-flex h-10 items-center gap-2 rounded-sm bg-gvn-deep-navy px-4 text-xs font-semibold tracking-wide text-white transition-colors hover:bg-gvn-red dark:bg-white dark:text-gvn-deep-navy dark:hover:bg-gvn-red dark:hover:text-white"
          >
            <span>{dict.home.readStory}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
