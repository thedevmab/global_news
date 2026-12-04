"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { PremierMatch } from "@/server/sports/types";
import { MatchCard } from "@/components/sports/MatchCard";
import { cn } from "@/lib/utils";

function dayBucket(iso: string | null): "today" | "tomorrow" | "this-week" | "next-week" | "later" {
  if (!iso) return "later";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "later";
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const diffDays = Math.floor((d.getTime() - startOfToday.getTime()) / 86400000);
  if (diffDays <= 0) return "today";
  if (diffDays === 1) return "tomorrow";
  if (diffDays <= 7) return "this-week";
  if (diffDays <= 14) return "next-week";
  return "later";
}

function isoDateOnly(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

export function EPLFixturesSection({
  fixtures,
  selectedClub,
  onSelectClub,
  onSelectMatch,
  title = "Upcoming Fixtures",
  emptyLabel,
  vsLabel,
  limit,
}: {
  fixtures: PremierMatch[];
  selectedClub: string | null;
  onSelectClub: (club: string | null) => void;
  onSelectMatch: (match: PremierMatch) => void;
  title?: string;
  emptyLabel: string;
  vsLabel: string;
  limit?: number;
}) {
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [bucketFilter, setBucketFilter] = useState<
    "all" | "today" | "tomorrow" | "this-week" | "next-week"
  >("all");
  const [mwOffset, setMwOffset] = useState(0);

  const uniqueDates = useMemo(() => {
    const s = new Set<string>();
    for (const f of fixtures) {
      const k = isoDateOnly(f.kickoff);
      if (k) s.add(k);
    }
    return [...s].sort();
  }, [fixtures]);

  const clubs = useMemo(() => {
    const s = new Set<string>();
    for (const f of fixtures) {
      s.add(f.home);
      s.add(f.away);
    }
    return [...s].sort();
  }, [fixtures]);

  const matchweeks = useMemo(() => {
    const s = new Set<number>();
    for (const f of fixtures) {
      if (f.matchweek) s.add(f.matchweek);
    }
    return [...s].sort((a, b) => a - b);
  }, [fixtures]);

  const activeMw =
    mwOffset > 0 && matchweeks[mwOffset - 1] != null
      ? matchweeks[mwOffset - 1]
      : null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = fixtures.filter((f) => {
      if (selectedClub && f.home !== selectedClub && f.away !== selectedClub) {
        return false;
      }
      if (
        q &&
        !f.home.toLowerCase().includes(q) &&
        !f.away.toLowerCase().includes(q) &&
        !(f.venue || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      if (selectedDate && isoDateOnly(f.kickoff) !== selectedDate) return false;
      if (bucketFilter !== "all" && dayBucket(f.kickoff) !== bucketFilter) {
        return false;
      }
      if (activeMw != null && f.matchweek !== activeMw) return false;
      return true;
    });
    if (limit) list = list.slice(0, limit);
    return list;
  }, [
    fixtures,
    selectedClub,
    search,
    selectedDate,
    bucketFilter,
    activeMw,
    limit,
  ]);

  const sections = useMemo(() => {
    const order: Array<{ key: ReturnType<typeof dayBucket>; label: string }> = [
      { key: "today", label: "Today's Fixtures" },
      { key: "tomorrow", label: "Tomorrow's Fixtures" },
      { key: "this-week", label: "This Week's Fixtures" },
      { key: "next-week", label: "Next Week's Fixtures" },
      { key: "later", label: "Upcoming Matches" },
    ];
    return order
      .map((sec) => ({
        ...sec,
        items: filtered.filter((f) => dayBucket(f.kickoff) === sec.key),
      }))
      .filter((s) => s.items.length > 0);
  }, [filtered]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold uppercase tracking-wider text-foreground sm:text-lg">
            {title}
          </h3>
          <p className="text-xs text-muted-foreground">
            Kickoff times shown in your local timezone · Click any fixture for preview & lineups
          </p>
        </div>

        {!limit && matchweeks.length > 1 ? (
          <div className="flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 p-1 text-xs">
            <button
              type="button"
              onClick={() => setMwOffset((o) => Math.max(0, o - 1))}
              disabled={mwOffset === 0}
              aria-label="Previous matchweek"
              className="rounded p-1 hover:bg-background disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-semibold">
              {activeMw ? `Matchweek ${activeMw}` : "All Matchweeks"}
            </span>
            <button
              type="button"
              onClick={() =>
                setMwOffset((o) => Math.min(matchweeks.length, o + 1))
              }
              disabled={mwOffset >= matchweeks.length}
              aria-label="Next matchweek"
              className="rounded p-1 hover:bg-background disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </div>

      {!limit ? (
        <div className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4 dark:bg-[#0e172a]">
          {/* Horizontal Date Selector */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setSelectedDate("")}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                selectedDate === ""
                  ? "bg-gvn-red text-white"
                  : "bg-muted text-muted-foreground hover:text-foreground",
              )}
            >
              All dates
            </button>
            {uniqueDates.map((d) => {
              const label = new Date(`${d}T12:00:00Z`).toLocaleDateString([], {
                weekday: "short",
                month: "short",
                day: "numeric",
              });
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(selectedDate === d ? "" : d)}
                  className={cn(
                    "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    selectedDate === d
                      ? "bg-gvn-red text-white"
                      : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search club or stadium…"
                aria-label="Search clubs or stadiums"
                className="h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs outline-none focus:border-gvn-red"
              />
            </div>

            <select
              aria-label="Filter fixtures by timeframe"
              value={bucketFilter}
              onChange={(e) =>
                setBucketFilter(
                  e.target.value as
                    | "all"
                    | "today"
                    | "tomorrow"
                    | "this-week"
                    | "next-week",
                )
              }
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium"
            >
              <option value="all">All upcoming</option>
              <option value="today">Today</option>
              <option value="tomorrow">Tomorrow</option>
              <option value="this-week">This week</option>
              <option value="next-week">Next week</option>
            </select>

            <select
              aria-label="Filter fixtures by club"
              value={selectedClub ?? ""}
              onChange={(e) => onSelectClub(e.target.value || null)}
              className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-medium"
            >
              <option value="">All Premier League clubs</option>
              {clubs.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="relative flex items-center">
              <CalendarDays
                className="pointer-events-none absolute left-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden
              />
              <input
                type="date"
                aria-label="Pick fixture calendar date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background pl-8 pr-2.5 text-xs"
              />
            </div>
          </div>
        </div>
      ) : null}

      {sections.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        <div className="space-y-5">
          {sections.map((sec) => (
            <div key={sec.key} className="space-y-2.5">
              <h4 className="border-b border-border/70 pb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {sec.label} ({sec.items.length})
              </h4>
              <div className="grid gap-3 md:grid-cols-2">
                {sec.items.map((m) => (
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
