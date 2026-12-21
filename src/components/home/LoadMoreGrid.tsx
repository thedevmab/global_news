"use client";

import { ArticleCard } from "@/components/article/ArticleCard";
import type { Locale } from "@/i18n";
import type { ArticleCardData } from "@/server/articles/public";

export default function LoadMoreGrid({
  items,
  locale,
  variant,
}: {
  items: ArticleCardData[];
  locale: Locale;
  variant: "default" | "horizontal" | "grid2";
}) {
  if (variant === "grid2") {
    return (
      <div className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:gap-y-6 md:grid-cols-2 md:gap-x-8">
        {items.map((article) => (
          <ArticleCard
            key={article.id}
            article={article}
            locale={locale}
            variant="horizontal"
            thumb="wide"
            showSummary
          />
        ))}
      </div>
    );
  }

  if (variant === "horizontal") {
    return (
      <div className="space-y-4">
        {items.map((article) => (
          <ArticleCard
            key={article.id}
            article={article}
            locale={locale}
            variant="horizontal"
            thumb="wide"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((article) => (
        <ArticleCard key={article.id} article={article} locale={locale} />
      ))}
    </div>
  );
}
