"use client";

import { Activity, Pause, Play, Radio } from "lucide-react";
import type { PremierMatch } from "@/server/sports/types";
import { MatchCard } from "@/components/sports/MatchCard";

export function EPLLiveMatchCenter({
  liveMatches,
  todayFixtures,
  autoRefresh,
  onToggleAutoRefresh,
  onSelectMatch,
  vsLabel,
  emptyLabel,
}: {
  liveMatches: PremierMatch[];
  todayFixtures: PremierMatch[];
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onSelectMatch: (match: PremierMatch) => void;
  vsLabel: string;
  emptyLabel: string;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-white/10 bg-[#0b1326] p-4 text-white shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gvn-red/20 text-gvn-red">
            <Radio className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white sm:text-base">
                Live Match Center
              </h3>
              {liveMatches.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gvn-red px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  {liveMatches.length} LIVE
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-400">
              {autoRefresh
                ? liveMatches.length > 0
                  ? "Auto-refreshing every 30s"
                  : "Monitoring live scores every 2m"
                : "Auto-refresh paused"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleAutoRefresh}
          aria-pressed={!autoRefresh}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/15"
        >
          {autoRefresh ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden />
              Pause Live
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden />
              Resume Live
            </>
          )}
        </button>
      </div>

      {liveMatches.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {liveMatches.map((m) => (
            <MatchCard
              key={m.id}
              match={m}
              onSelect={onSelectMatch}
              vsLabel={vsLabel}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <Activity className="h-4 w-4 text-slate-400" aria-hidden />
            <span>{emptyLabel}</span>
          </div>
          {todayFixtures.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Today&apos;s Scheduled Matches
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {todayFixtures.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    onSelect={onSelectMatch}
                    vsLabel={vsLabel}
                    compact
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
