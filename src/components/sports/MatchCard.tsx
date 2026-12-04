"use client";

import { Clock, MapPin } from "lucide-react";
import type { PremierMatch } from "@/server/sports/types";
import { TeamBadge } from "@/components/sports/TeamBadge";
import { cn } from "@/lib/utils";

function formatLocalKickoff(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: "", time: "" };
  return {
    date: d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }),
    time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
}

function countdownLabel(iso: string | null): string | null {
  if (!iso) return null;
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return null;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `In ${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `In ${hrs}h ${mins % 60}m`;
  const days = Math.floor(hrs / 24);
  if (days <= 14) return `In ${days}d`;
  return null;
}

export function MatchCard({
  match,
  onSelect,
  compact = false,
  vsLabel = "vs",
}: {
  match: PremierMatch;
  onSelect: (match: PremierMatch) => void;
  compact?: boolean;
  vsLabel?: string;
}) {
  const { date, time } = formatLocalKickoff(match.kickoff);
  const countdown = match.state === "pre" ? countdownLabel(match.kickoff) : null;
  const goals = match.events.filter(
    (e) => e.type === "goal" || e.type === "own-goal" || e.type === "penalty",
  );
  const reds = match.events.filter((e) => e.type === "red-card");

  const homeWon =
    match.state === "post" &&
    match.homeScore != null &&
    match.awayScore != null &&
    match.homeScore > match.awayScore;
  const awayWon =
    match.state === "post" &&
    match.homeScore != null &&
    match.awayScore != null &&
    match.awayScore > match.homeScore;

  return (
    <button
      type="button"
      onClick={() => onSelect(match)}
      className={cn(
        "group w-full rounded-xl border border-border bg-card text-left transition-all hover:border-gvn-red/60 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gvn-red dark:bg-[#0e172a]",
        compact ? "p-3" : "p-4",
      )}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 font-medium text-muted-foreground">
          {match.matchweek ? (
            <span className="rounded bg-muted px-1.5 py-0.5 font-semibold text-foreground dark:bg-white/10">
              MW {match.matchweek}
            </span>
          ) : null}
          {date ? <span>{date}</span> : null}
        </div>

        {match.live ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gvn-red px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            LIVE {match.clock || match.status}
          </span>
        ) : match.state === "postponed" ? (
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-500">
            Postponed
          </span>
        ) : match.state === "post" ? (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-foreground dark:bg-white/10">
            FT
            {match.homeHalfTimeScore != null && match.awayHalfTimeScore != null
              ? ` · HT ${match.homeHalfTimeScore}-${match.awayHalfTimeScore}`
              : ""}
          </span>
        ) : (
          <div className="flex items-center gap-1.5">
            {countdown ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                <Clock className="h-2.5 w-2.5" aria-hidden />
                {countdown}
              </span>
            ) : null}
            {time ? (
              <span className="font-mono text-xs font-semibold text-foreground">
                {time}
              </span>
            ) : null}
          </div>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-3">
        <div className="flex min-w-0 items-center justify-end gap-2 text-right">
          <span
            className={cn(
              "truncate text-xs sm:text-sm",
              homeWon ? "font-bold text-foreground" : "font-semibold text-foreground/90",
            )}
          >
            {match.home}
          </span>
          <TeamBadge src={match.homeBadge} name={match.home} size={compact ? "sm" : "md"} />
        </div>

        {match.homeScore != null && match.awayScore != null ? (
          <div
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-sm font-bold text-white shadow-xs sm:px-3 sm:text-base",
              match.live ? "bg-gvn-red" : "bg-[#0b152c] ring-1 ring-white/15",
            )}
          >
            <span>{match.homeScore}</span>
            <span className="text-white/50">-</span>
            <span>{match.awayScore}</span>
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground dark:bg-white/5">
            {vsLabel}
          </div>
        )}

        <div className="flex min-w-0 items-center gap-2 text-left">
          <TeamBadge src={match.awayBadge} name={match.away} size={compact ? "sm" : "md"} />
          <span
            className={cn(
              "truncate text-xs sm:text-sm",
              awayWon ? "font-bold text-foreground" : "font-semibold text-foreground/90",
            )}
          >
            {match.away}
          </span>
        </div>
      </div>

      {(goals.length > 0 || reds.length > 0) && !compact ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
          {goals.slice(0, 4).map((g) => (
            <span key={g.id} className="truncate">
              ⚽ {g.playerName || "Goal"} {g.minute}
              {g.type === "own-goal" ? " (OG)" : g.type === "penalty" ? " (P)" : ""}
            </span>
          ))}
          {reds.map((r) => (
            <span key={r.id} className="text-red-500">
              🟥 {r.playerName || "Red card"} {r.minute}
            </span>
          ))}
        </div>
      ) : null}

      {match.venue ? (
        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden />
            <span className="truncate">{match.venue}</span>
          </span>
          <span className="shrink-0 font-semibold text-gvn-red opacity-0 transition-opacity group-hover:opacity-100">
            Details →
          </span>
        </div>
      ) : null}
    </button>
  );
}
