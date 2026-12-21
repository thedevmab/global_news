"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n";
import type { Dictionary } from "@/i18n/en";
import type { ArticleCardData } from "@/server/articles/public";

const LoadMoreGrid = dynamic(() => import("./LoadMoreGrid"), { ssr: false });

type SerializedArticle = Omit<ArticleCardData, "publishedAt"> & {
  publishedAt: string | null;
};

function revive(article: SerializedArticle): ArticleCardData {
  return {
    ...article,
    publishedAt: article.publishedAt ? new Date(article.publishedAt) : null,
  };
}

export function LoadMoreArticles({
  locale,
  dict,
  initialPage,
  excludeIds,
  initialHasMore,
  pageSize = 12,
  variant = "default",
  allLanguages = false,
}: {
  locale: Locale;
  dict: Dictionary;
  initialPage: number;
  excludeIds: string[];
  initialHasMore: boolean;
  pageSize?: number;
  variant?: "default" | "horizontal" | "grid2";
  allLanguages?: boolean;
}) {
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState<ArticleCardData[]>([]);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);

  async function loadMore() {
    setLoading(true);
    try {
      const next = page + 1;
      const params = new URLSearchParams({
        page: String(next),
        pageSize: String(pageSize),
      });
      if (!allLanguages) params.set("language", locale);
      for (const id of excludeIds) params.append("exclude", id);
      const res = await fetch(`/api/articles/latest?${params.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        items: SerializedArticle[];
        hasMore: boolean;
      };
      setItems((prev) => [...prev, ...data.items.map(revive)]);
      setHasMore(data.hasMore);
      setPage(next);
    } finally {
      setLoading(false);
    }
  }

  if (!hasMore && items.length === 0) return null;

  return (
    <div id="load-more" className="mt-6 space-y-6">
      {items.length > 0 ? (
        <LoadMoreGrid items={items} locale={locale} variant={variant} />
      ) : null}
      {hasMore ? (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadMore}
            disabled={loading}
            className="h-10 rounded-sm border-border px-6 text-xs font-semibold tracking-wide hover:border-gvn-deep-navy hover:bg-muted dark:hover:border-white"
          >
            {loading ? "…" : dict.home.loadMore}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
