import Image from "next/image";
import Link from "next/link";
import { format } from "date-fns";
import { articlePath, getDictionary, localePath, type Locale } from "@/i18n";
import { editorial } from "@/lib/editorial-images";
import { pickVariantKey } from "@/lib/media-url";
import type { ArticleCardData } from "@/server/articles/public";

function categoryName(
  locale: Locale,
  category: ArticleCardData["category"],
) {
  return locale === "am" && category.nameAm
    ? category.nameAm
    : category.nameEn;
}

export function TopStoriesBand({
  articles,
  locale,
}: {
  articles: ArticleCardData[];
  locale: Locale;
}) {
  const dict = getDictionary(locale);
  if (articles.length === 0) return null;

  return (
    <aside aria-labelledby="top-stories-heading" className="flex flex-col">
      <div className="border-t-2 border-gvn-deep-navy pt-2.5 pb-3 dark:border-white">
        <h2
          id="top-stories-heading"
          className="text-xs font-bold uppercase tracking-[0.2em] text-gvn-deep-navy dark:text-white"
        >
          {dict.home.topStories}
        </h2>
      </div>
      <ol className="divide-y divide-border">
        {articles.map((article) => {
          const href = articlePath(article);
          const catHref = localePath(locale, `/${article.category.slug}`);
          const image = pickVariantKey(article.featuredMedia, 480);
          const alt = article.featuredMedia?.altText || article.headline;
          const cat = categoryName(locale, article.category);
          const when = article.publishedAt
            ? format(article.publishedAt, "d MMM yyyy")
            : null;

          return (
            <li key={article.id} className="group py-4 first:pt-1 last:pb-0">
              <div className="flex items-start justify-between gap-3.5">
                <div className="min-w-0 flex-1">
                  <Link
                    href={catHref}
                    className="inline-flex min-h-[24px] items-center text-[10px] font-bold uppercase tracking-[0.16em] text-[#c9202e] hover:underline dark:text-[#ff6b76]"
                  >
                    {cat}
                  </Link>
                  <h3 className="mt-1 font-serif text-[16px] font-semibold leading-snug text-foreground sm:text-[17px]">
                    <Link
                      href={href}
                      className="line-clamp-3 transition-colors group-hover:text-gvn-red"
                    >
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
                  className="gvn-media relative h-20 w-24 shrink-0 overflow-hidden rounded-sm bg-muted/60 dark:bg-gvn-navy sm:h-[88px] sm:w-28"
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  <Image
                    src={image || editorial.city}
                    alt={image ? alt : ""}
                    fill
                    className="object-contain transition-transform duration-500 group-hover:scale-[1.05]"
                    sizes="112px"
                  />
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
