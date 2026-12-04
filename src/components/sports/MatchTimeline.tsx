"use client";

import type { MatchEventSummary } from "@/server/sports/types";
import { cn } from "@/lib/utils";

function eventBadge(type: MatchEventSummary["type"]): {
  symbol: string;
  tone: string;
} {
  switch (type) {
    case "goal":
      return { symbol: "⚽", tone: "bg-emerald-500/15 text-emerald-500" };
    case "own-goal":
      return { symbol: "⚽ OG", tone: "bg-rose-500/15 text-rose-500" };
    case "penalty":
      return { symbol: "⚽ P", tone: "bg-emerald-500/15 text-emerald-500" };
    case "yellow-card":
      return { symbol: "🟨", tone: "bg-amber-500/15 text-amber-500" };
    case "red-card":
      return { symbol: "🟥", tone: "bg-red-500/15 text-red-500" };
    case "substitution":
      return { symbol: "🔁", tone: "bg-sky-500/15 text-sky-500" };
    default:
      return { symbol: "•", tone: "bg-muted text-muted-foreground" };
  }
}

export function MatchTimeline({ events }: { events: MatchEventSummary[] }) {
  if (events.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        No match timeline events available for this fixture yet.
      </p>
    );
  }

  return (
    <ol className="space-y-2.5">
      {events.map((ev) => {
        const badge = eventBadge(ev.type);
        return (
          <li
            key={ev.id}
            className="flex items-start gap-3 rounded-lg border border-border/70 bg-muted/20 p-3 text-sm"
          >
            <span className="w-12 shrink-0 font-mono text-xs font-bold text-foreground">
              {ev.minute || "—"}
            </span>
            <span
              className={cn(
                "shrink-0 rounded px-2 py-0.5 text-xs font-semibold",
                badge.tone,
              )}
            >
              {badge.symbol}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="font-semibold text-foreground">
                  {ev.playerName || ev.typeLabel}
                </span>
                {ev.teamName ? (
                  <span className="text-xs text-muted-foreground">
                    ({ev.teamName})
                  </span>
                ) : null}
              </div>
              {ev.assistName ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Assist: {ev.assistName}
                </p>
              ) : null}
              {ev.text ? (
                <p className="mt-1 text-xs text-muted-foreground">{ev.text}</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
