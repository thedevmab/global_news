"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { PremierStanding } from "@/server/sports/types";
import { TeamBadge } from "@/components/sports/TeamBadge";
import { cn } from "@/lib/utils";

type SortKey =
  | "rank"
  | "played"
  | "won"
  | "drawn"
  | "lost"
  | "goalsFor"
  | "goalsAgainst"
  | "goalDiff"
  | "points";

export function EPLStandingsTable({
  standings,
  selectedClub,
  onSelectClub,
  labels,
  emptyLabel,
  title = "Premier League Standings",
}: {
  standings: PremierStanding[];
  selectedClub: string | null;
  onSelectClub: (clubName: string | null) => void;
  labels: {
    pos: string;
    team: string;
    played: string;
    won: string;
    drawn: string;
    lost: string;
    goalsFor: string;
    goalsAgainst: string;
    goalDiff: string;
    points: string;
  };
  emptyLabel: string;
  title?: string;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "rank" ? "asc" : "desc");
    }
  }

  const sorted = useMemo(() => {
    const copy = [...standings];
    copy.sort((a, b) => {
      const av =
        sortKey === "goalDiff" ? Number(a.goalDiff) || 0 : a[sortKey];
      const bv =
        sortKey === "goalDiff" ? Number(b.goalDiff) || 0 : b[sortKey];
      return sortDir === "asc" ? av - bv : bv - av;
    });
    return copy;
  }, [standings, sortKey, sortDir]);

  const activeTeam = useMemo(
    () => standings.find((s) => s.team === selectedClub) ?? null,
    [standings, selectedClub],
  );

  const SortButton = ({ k, label }: { k: SortKey; label: string }) => (
    <button
      type="button"
      onClick={() => toggleSort(k)}
      className="inline-flex items-center gap-0.5 font-semibold hover:text-foreground"
    >
      <span>{label}</span>
      <ArrowUpDown className="h-3 w-3 opacity-60" aria-hidden />
    </button>
  );

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-xs dark:bg-[#0e172a]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-foreground sm:text-base">
            {title}
          </h3>
          <p className="text-xs text-muted-foreground">
            Click any column to sort · Click a club to filter matches
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Champions League
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
            Europa League
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Relegation
          </span>
        </div>
      </div>

      {activeTeam ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-gvn-navy/10 px-4 py-2.5 text-xs dark:bg-white/5">
          <div className="flex items-center gap-2">
            <TeamBadge src={activeTeam.badge} name={activeTeam.team} size="sm" />
            <span className="font-bold text-foreground">{activeTeam.team}</span>
            <span className="text-muted-foreground">
              Pos #{activeTeam.rank} · {activeTeam.points} pts · GD {activeTeam.goalDiff}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectClub(null)}
            className="font-semibold text-gvn-red hover:underline"
          >
            Clear club filter
          </button>
        </div>
      ) : null}

      {sorted.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">
          {emptyLabel}
        </p>
      ) : (
        <div className="w-full min-w-0 overflow-x-auto">
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left text-[10px] uppercase tracking-wide text-muted-foreground sm:text-xs">
                <th className="sticky left-0 z-10 bg-muted/95 px-2.5 py-2.5 sm:static sm:bg-transparent sm:px-3">
                  <SortButton k="rank" label={labels.pos} />
                </th>
                <th className="sticky left-9 z-10 min-w-[140px] bg-muted/95 px-2 py-2.5 font-semibold sm:static sm:bg-transparent sm:px-3">
                  {labels.team}
                </th>
                <th className="px-2 py-2.5 text-center">
                  <SortButton k="played" label={labels.played} />
                </th>
                <th className="px-2 py-2.5 text-center">
                  <SortButton k="won" label={labels.won} />
                </th>
                <th className="px-2 py-2.5 text-center">
                  <SortButton k="drawn" label={labels.drawn} />
                </th>
                <th className="px-2 py-2.5 text-center">
                  <SortButton k="lost" label={labels.lost} />
                </th>
                <th className="hidden px-2 py-2.5 text-center md:table-cell">
                  <SortButton k="goalsFor" label={labels.goalsFor} />
                </th>
                <th className="hidden px-2 py-2.5 text-center md:table-cell">
                  <SortButton k="goalsAgainst" label={labels.goalsAgainst} />
                </th>
                <th className="px-2 py-2.5 text-center">
                  <SortButton k="goalDiff" label={labels.goalDiff} />
                </th>
                <th className="px-2.5 py-2.5 text-center font-bold">
                  <SortButton k="points" label={labels.points} />
                </th>
                <th className="hidden px-3 py-2.5 text-right font-semibold lg:table-cell">
                  Form
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => {
                const isSelected = selectedClub === row.team;
                const zoneBar =
                  row.zone === "UCL"
                    ? "border-l-4 border-l-emerald-500"
                    : row.zone === "UEL"
                      ? "border-l-4 border-l-sky-500"
                      : row.zone === "REL"
                        ? "border-l-4 border-l-rose-500"
                        : "border-l-4 border-l-transparent";

                return (
                  <tr
                    key={`${row.rank}-${row.team}`}
                    className={cn(
                      "border-b border-border/70 transition-colors last:border-0 hover:bg-muted/40",
                      zoneBar,
                      isSelected && "bg-gvn-red/10",
                    )}
                  >
                    <td className="sticky left-0 z-10 bg-card px-2 py-2.5 font-mono text-xs sm:static sm:bg-transparent sm:px-3">
                      <div className="flex items-center gap-1">
                        <span className="font-bold text-foreground">{row.rank}</span>
                        {row.rankChange > 0 ? (
                          <ArrowUp
                            className="h-3 w-3 text-emerald-500"
                            aria-label={`Up ${row.rankChange}`}
                          />
                        ) : row.rankChange < 0 ? (
                          <ArrowDown
                            className="h-3 w-3 text-rose-500"
                            aria-label={`Down ${Math.abs(row.rankChange)}`}
                          />
                        ) : null}
                      </div>
                    </td>
                    <td className="sticky left-9 z-10 bg-card px-2 py-2.5 sm:static sm:bg-transparent sm:px-3">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectClub(isSelected ? null : row.team)
                        }
                        className="flex min-w-0 items-center gap-2 text-left hover:text-gvn-red"
                      >
                        <TeamBadge src={row.badge} name={row.team} size="sm" />
                        <span className="truncate font-semibold text-foreground">
                          {row.team}
                        </span>
                      </button>
                    </td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.played}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.won}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.drawn}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{row.lost}</td>
                    <td className="hidden px-2 py-2.5 text-center tabular-nums md:table-cell">
                      {row.goalsFor}
                    </td>
                    <td className="hidden px-2 py-2.5 text-center tabular-nums md:table-cell">
                      {row.goalsAgainst}
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                      {row.goalDiff}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono font-bold tabular-nums text-foreground">
                      {row.points}
                    </td>
                    <td className="hidden px-3 py-2.5 lg:table-cell">
                      {row.form ? (
                        <div className="flex justify-end gap-1">
                          {row.form.split("").map((ch, idx) => (
                            <span
                              key={idx}
                              title={ch === "W" ? "Win" : ch === "D" ? "Draw" : "Loss"}
                              className={cn(
                                "inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold text-white",
                                ch === "W"
                                  ? "bg-emerald-600"
                                  : ch === "D"
                                    ? "bg-amber-500"
                                    : "bg-rose-600",
                              )}
                            >
                              {ch}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="block text-right text-xs text-muted-foreground">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
