"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { ExternalLink, Newspaper } from "lucide-react";
import type { FootballNewsItem } from "@/server/sports/types";
import { cn } from "@/lib/utils";

function formatPublished(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export function FootballNewsSection({
  feedItems,
  gvnEditorialNode,
  title = "Latest Football & Sports News",
  limit,
}: {
  feedItems: FootballNewsItem[];
  gvnEditorialNode: ReactNode;
  title?: string;
  limit?: number;
}) {
  const [filter, setFilter] = useState<"all" | "gvn" | "pl" | "video">("all");

  const visibleFeed = feedItems
    .filter((item) => {
      if (filter === "video") return item.kind === "video";
      if (filter === "pl") return item.kind === "story";
      return true;
    })
    .slice(0, limit ?? 12);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Newspaper className="h-4 w-4 text-gvn-red" aria-hidden />
          <div>
            <h3 className="text-base font-bold uppercase tracking-wider text-foreground sm:text-lg">
              {title}
            </h3>
            <p className="text-xs text-muted-foreground">
              GVN Sports Desk coverage alongside live Premier League headlines
            </p>
          </div>
        </div>

        {!limit ? (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "All News"],
                ["gvn", "GVN Newsroom"],
                ["pl", "Premier League Wire"],
                ["video", "Analysis & Clips"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  filter === k
                    ? "bg-gvn-red text-white"
                    : "bg-muted text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {filter === "all" || filter === "gvn" ? (
        <div className="space-y-4">
          <h4 className="border-b border-border pb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            GVN Sports Coverage
          </h4>
          {gvnEditorialNode}
        </div>
      ) : null}

      {filter !== "gvn" && visibleFeed.length > 0 ? (
        <div className="space-y-4">
          <h4 className="border-b border-border pb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Live Football Wire (ESPN FC)
          </h4>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleFeed.map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:border-gvn-red/60 hover:shadow-md dark:bg-[#0e172a]"
              >
                {item.image ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
                    <Image
                      src={item.image}
                      alt={item.headline}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      unoptimized
                    />
                  </div>
                ) : null}
                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span className="truncate font-semibold text-gvn-red">
                      {item.source}
                    </span>
                    {item.published ? (
                      <time dateTime={item.published} className="shrink-0">
                        {formatPublished(item.published)}
                      </time>
                    ) : null}
                  </div>
                  <h5 className="line-clamp-2 font-serif text-base font-bold leading-snug text-foreground group-hover:text-gvn-red">
                    {item.headline}
                  </h5>
                  {item.description ? (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  ) : null}
                  <div className="mt-auto flex items-center justify-between pt-3 text-xs font-semibold text-foreground/80 group-hover:text-gvn-red">
                    <span>Read article</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
