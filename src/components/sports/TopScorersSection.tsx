"use client";

import { useMemo, useState } from "react";
import { Award } from "lucide-react";
import type { PremierPlayer } from "@/server/sports/types";
import { TeamBadge } from "@/components/sports/TeamBadge";
import { cn } from "@/lib/utils";

type StatView = "goals" | "assists" | "saves" | "shots" | "discipline";

export function TopScorersSection({
  scorers,
  assists,
  keepers,
  shots,
  cards,
  selectedClub,
  onSelectClub,
  emptyLabel,
  title = "Top Scorers & Player Statistics",
  labels,
  limit,
}: {
  scorers: PremierPlayer[];
  assists: PremierPlayer[];
  keepers: PremierPlayer[];
  shots: PremierPlayer[];
  cards: PremierPlayer[];
  selectedClub: string | null;
  onSelectClub: (club: string | null) => void;
  emptyLabel: string;
  title?: string;
  labels: {
    player: string;
    team: string;
    goals: string;
    assists: string;
    matchesPlayed: string;
  };
  limit?: number;
}) {
  const [statView, setStatView] = useState<StatView>("goals");

  const datasets: Record<StatView, { label: string; rows: PremierPlayer[]; metricLabel: string; valueOf: (p: PremierPlayer) => number }> = {
    goals: { label: "Top Scorers", rows: scorers, metricLabel: labels.goals, valueOf: (p) => p.goals },
    assists: { label: "Top Assists", rows: assists, metricLabel: labels.assists, valueOf: (p) => p.assists },
    saves: { label: "Goalkeeper Saves", rows: keepers, metricLabel: "Saves", valueOf: (p) => p.saves },
    shots: { label: "Shots on Target", rows: shots, metricLabel: "On Target", valueOf: (p) => p.shotsOnTarget },
    discipline: { label: "Yellow Cards", rows: cards, metricLabel: "Cards", valueOf: (p) => p.yellowCards },
  };

  const clubs = useMemo(() => {
    const s = new Set<string>();
    for (const p of [...scorers, ...assists, ...keepers]) {
      if (p.team && p.team !== "—") s.add(p.team);
    }
    return [...s].sort();
  }, [scorers, assists, keepers]);

  const current = datasets[statView];
  const visibleRows = useMemo(() => {
    let list = current.rows;
    if (selectedClub) {
      list = list.filter((p) => p.team === selectedClub);
    }
    if (limit) list = list.slice(0, limit);
    return list;
  }, [current.rows, selectedClub, limit]);

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs dark:bg-[#0e172a]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-gvn-red" aria-hidden />
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-foreground sm:text-base">
              {title}
            </h3>
            <p className="text-xs text-muted-foreground">
              Goals, assists, goalkeeper saves & shooting leaders
            </p>
          </div>
        </div>

        {!limit ? (
          <select
            aria-label="Filter player stats by club"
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
        ) : null}
      </div>

      {/* Category Switcher */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-border bg-muted/30 px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(Object.keys(datasets) as StatView[]).map((key) => {
          const item = datasets[key];
          if (item.rows.length === 0 && key !== "goals") return null;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatView(key)}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                statView === key
                  ? "bg-gvn-red text-white"
                  : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {visibleRows.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        <div className="w-full min-w-0 overflow-x-auto">
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left text-[10px] uppercase tracking-wide text-muted-foreground sm:text-xs">
                <th className="px-3 py-2.5 font-semibold">#</th>
                <th className="px-3 py-2.5 font-semibold">{labels.player}</th>
                <th className="hidden px-3 py-2.5 font-semibold sm:table-cell">
                  {labels.team}
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  {labels.matchesPlayed}
                </th>
                <th className="px-3 py-2.5 text-center font-bold text-foreground">
                  {current.metricLabel}
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((p, idx) => (
                <tr
                  key={p.id}
                  className="border-b border-border/70 transition-colors last:border-0 hover:bg-muted/30"
                >
                  <td className="px-3 py-2.5 font-mono text-xs font-bold text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamBadge src={p.headshot} name={p.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {p.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground sm:hidden">
                          {p.team}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-3 py-2.5 sm:table-cell">
                    <div className="flex items-center gap-2">
                      <TeamBadge src={p.teamBadge} name={p.team} size="xs" />
                      <span className="truncate text-muted-foreground">
                        {p.team}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono tabular-nums text-muted-foreground">
                    {p.matches || "—"}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-sm font-bold tabular-nums text-foreground">
                    {current.valueOf(p)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
