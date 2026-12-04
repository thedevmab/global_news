"use client";

import { useMemo, useState } from "react";
import { Filter } from "lucide-react";
import type { PremierMatch } from "@/server/sports/types";
import { MatchCard } from "@/components/sports/MatchCard";

function dateKey(iso: string | null): string {
  if (!iso) return "unknown";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "unknown";
  return d.toISOString().slice(0, 10);
}

function formatDayHeading(key: string): string {
  if (key === "unknown") return "Completed Matches";
  const d = new Date(`${key}T12:00:00Z`);
  return d.toLocaleDateString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function EPLResultsSection({
  results,
  selectedClub,
  onSelectClub,
  onSelectMatch,
  title = "Last Week's Premier League Results",
  emptyLabel,
  vsLabel,
  limit,
}: {
  results: PremierMatch[];
  selectedClub: string | null;
  onSelectClub: (club: string | null) => void;
  onSelectMatch: (match: PremierMatch) => void;
  title?: string;
  emptyLabel: string;
  vsLabel: string;
  limit?: number;
}) {
  const [rangeFilter, setRangeFilter] = useState<"all" | "last-week">("all");
  const [dateFilter, setDateFilter] = useState<string>("");
  const [mwFilter, setMwFilter] = useState<string>("");

  const clubs = useMemo(() => {
    const s = new Set<string>();
    for (const r of results) {
      s.add(r.home);
      s.add(r.away);
    }
    return [...s].sort();
  }, [results]);

  const matchweeks = useMemo(() => {
    const s = new Set<number>();
    for (const r of results) {
      if (r.matchweek) s.add(r.matchweek);
    }
    return [...s].sort((a, b) => b - a);
  }, [results]);

  const dates = useMemo(() => {
    const s = new Set<string>();
    for (const r of results) {
      const k = dateKey(r.kickoff);
      if (k !== "unknown") s.add(k);
    }
    return [...s].sort().reverse();
  }, [results]);

  const filtered = useMemo(() => {
    const sevenDaysAgo = Date.now() - 8 * 86400 * 1000;
    let list = results.filter((m) => {
      if (selectedClub && m.home !== selectedClub && m.away !== selectedClub) {
        return false;
      }
      if (
        rangeFilter === "last-week" &&
        m.kickoff &&
        new Date(m.kickoff).getTime() < sevenDaysAgo
      ) {
        return false;
      }
      if (dateFilter && dateKey(m.kickoff) !== dateFilter) return false;
      if (mwFilter && String(m.matchweek ?? "") !== mwFilter) return false;
      return true;
    });
    if (limit) list = list.slice(0, limit);
    return list;
  }, [results, selectedClub, rangeFilter, dateFilter, mwFilter, limit]);

  const grouped = useMemo(() => {
    const map = new Map<string, PremierMatch[]>();
    for (const m of filtered) {
      const k = dateKey(m.kickoff);
      const arr = map.get(k) ?? [];
      arr.push(m);
      map.set(k, arr);
    }
    return [...map.entries()];
  }, [filtered]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold uppercase tracking-wider text-foreground sm:text-lg">
            {title}
          </h3>
          <p className="text-xs text-muted-foreground">
            Click any completed match to inspect goal scorers, cards, lineups & stats
          </p>
        </div>

        {!limit ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Filter className="h-3.5 w-3.5" aria-hidden />
            </span>
            <select
              aria-label="Results timeframe filter"
              value={rangeFilter}
              onChange={(e) => setRangeFilter(e.target.value as "all" | "last-week")}
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium"
            >
              <option value="all">All recent results</option>
              <option value="last-week">Previous 7 days</option>
            </select>

            <select
              aria-label="Filter results by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium"
            >
              <option value="">All dates</option>
              {dates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter results by club"
              value={selectedClub ?? ""}
              onChange={(e) => onSelectClub(e.target.value || null)}
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium"
            >
              <option value="">All clubs</option>
              {clubs.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {matchweeks.length > 0 ? (
              <select
                aria-label="Filter results by matchweek"
                value={mwFilter}
                onChange={(e) => setMwFilter(e.target.value)}
                className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium"
              >
                <option value="">All matchweeks</option>
                {matchweeks.map((mw) => (
                  <option key={mw} value={String(mw)}>
                    Matchweek {mw}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        ) : null}
      </div>

      {grouped.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        <div className="space-y-5">
          {grouped.map(([day, matches]) => (
            <div key={day} className="space-y-2.5">
              <h4 className="border-b border-border/70 pb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {formatDayHeading(day)}
              </h4>
              <div className="grid gap-3 md:grid-cols-2">
                {matches.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    onSelect={onSelectMatch}
                    vsLabel={vsLabel}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
