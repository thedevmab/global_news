"use client";

import { RefreshCw, ShieldCheck, Trophy } from "lucide-react";
import type { CompetitionMeta } from "@/server/sports/types";
import { TeamBadge } from "@/components/sports/TeamBadge";
import { cn } from "@/lib/utils";

export function PremierLeagueHeader({
  competition,
  selectedSeason,
  onSeasonChange,
  onRefresh,
  refreshing,
  fetchedAt,
  sourceName,
  updatedLabel,
  refreshLabel,
}: {
  competition: CompetitionMeta;
  selectedSeason: number;
  onSeasonChange: (seasonYear: number) => void;
  onRefresh: () => void;
  refreshing: boolean;
  fetchedAt: string;
  sourceName: string;
  updatedLabel: string;
  refreshLabel: string;
}) {
  const formattedSync = (() => {
    const d = new Date(fetchedAt);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  })();

  const seasons = competition.availableSeasons.length
    ? competition.availableSeasons
    : [selectedSeason];

  return (
    <section
      aria-label={competition.name}
      className="relative overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#0b152c] via-[#101e3c] to-[#151822] p-4 text-white shadow-lg sm:p-6"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gvn-red/15 blur-3xl"
      />
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white p-2 shadow-sm ring-1 ring-white/20 sm:h-16 sm:w-16">
            <TeamBadge
              src={competition.logo}
              name={competition.name}
              size="xl"
              className="h-full w-full"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-gvn-red px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
                <Trophy className="h-3 w-3" aria-hidden />
                Official Match Center
              </span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  competition.status === "In Progress"
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
                    : "bg-white/10 text-white/80",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    competition.status === "In Progress"
                      ? "bg-emerald-400"
                      : "bg-slate-400",
                  )}
                />
                {competition.status}
              </span>
            </div>
            <h2 className="mt-1.5 truncate font-sans text-xl font-bold tracking-tight text-white sm:text-2xl">
              {competition.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
              <span>{competition.seasonLabel}</span>
              {competition.currentMatchweek ? (
                <>
                  <span aria-hidden>•</span>
                  <span className="font-semibold text-white">
                    Matchweek {competition.currentMatchweek}
                  </span>
                </>
              ) : null}
              <span aria-hidden>•</span>
              <span>{competition.totalTeams} Clubs</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="epl-season-select"
              className="text-xs font-medium text-slate-300"
            >
              Season
            </label>
            <select
              id="epl-season-select"
              value={selectedSeason}
              onChange={(e) => onSeasonChange(Number(e.target.value))}
              className="h-9 rounded-lg border border-white/15 bg-[#0a1224] px-3 text-xs font-semibold text-white outline-none transition-colors hover:border-white/30 focus-visible:ring-2 focus-visible:ring-gvn-red"
            >
              {seasons.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}-{String((yr + 1) % 100).padStart(2, "0")}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gvn-red"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              aria-hidden
            />
            <span>{refreshing ? "Updating…" : refreshLabel}</span>
          </button>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
            <span>
              {sourceName}
              {formattedSync ? ` · ${updatedLabel} ${formattedSync}` : ""}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
