"use client";

import { useEffect, useState } from "react";
import { MapPin, Users, X } from "lucide-react";
import type { MatchDetailsData, PremierMatch } from "@/server/sports/types";
import { fetchMatchDetailsAction } from "@/server/sports/actions";
import { TeamBadge } from "@/components/sports/TeamBadge";
import { MatchTimeline } from "@/components/sports/MatchTimeline";
import { MatchStatistics } from "@/components/sports/MatchStatistics";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type DetailTab = "overview" | "timeline" | "statistics" | "lineups" | "commentary";

const DETAIL_TABS: Array<{ key: DetailTab; label: string }> = [
  { key: "overview", label: "Overview" },
  { key: "timeline", label: "Timeline" },
  { key: "statistics", label: "Statistics" },
  { key: "lineups", label: "Lineups" },
  { key: "commentary", label: "Commentary" },
];

function FormDots({ form }: { form: string | null }) {
  if (!form) return null;
  return (
    <div className="mt-1.5 flex items-center gap-1">
      {form.split("").map((ch, i) => (
        <span
          key={i}
          className={cn(
            "inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold text-white",
            ch === "W" ? "bg-emerald-600" : ch === "D" ? "bg-amber-500" : "bg-rose-600",
          )}
        >
          {ch}
        </span>
      ))}
    </div>
  );
}

export function MatchDetailsPanel({
  match,
  onClose,
}: {
  match: PremierMatch | null;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<DetailTab>("overview");
  const [loading, setLoading] = useState(false);
  const [details, setDetails] = useState<MatchDetailsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!match) return;
    let active = true;
    setTab("overview");
    setLoading(true);
    setError(null);
    setDetails(null);

    fetchMatchDetailsAction(match.id).then((res) => {
      if (!active) return;
      if (res.ok) {
        setDetails(res.data);
      } else {
        setError(res.error);
      }
      setLoading(false);
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      active = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [match, onClose]);

  if (!match) return null;

  const homeName = details?.homeName ?? match.home;
  const awayName = details?.awayName ?? match.away;
  const homeBadge = details?.homeBadge ?? match.homeBadge;
  const awayBadge = details?.awayBadge ?? match.awayBadge;
  const homeScore = details?.homeScore ?? match.homeScore;
  const awayScore = details?.awayScore ?? match.awayScore;
  const timeline = details?.timeline ?? match.events;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${homeName} vs ${awayName}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
    >
      <div
        aria-hidden
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
      />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-background shadow-2xl">
        {/* Match Header */}
        <div className="bg-gradient-to-br from-[#0b152c] via-[#111e3d] to-[#171923] px-4 py-5 text-white sm:px-6">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
            <span className="font-semibold uppercase tracking-wider text-gvn-red">
              {match.competition}
              {match.matchweek ? ` · Matchweek ${match.matchweek}` : ""}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close match details"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
            <div className="flex flex-col items-center text-center">
              <TeamBadge src={homeBadge} name={homeName} size="lg" />
              <p className="mt-2 text-sm font-bold sm:text-base">{homeName}</p>
              <FormDots form={details?.homeForm ?? null} />
            </div>

            <div className="flex flex-col items-center text-center">
              {homeScore != null && awayScore != null ? (
                <div className="rounded-xl bg-white/10 px-4 py-2 font-mono text-2xl font-bold tracking-wider sm:text-3xl">
                  {homeScore} - {awayScore}
                </div>
              ) : (
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-bold uppercase tracking-widest">
                  VS
                </div>
              )}
              <span className="mt-2 text-xs font-semibold text-slate-300">
                {details?.status ?? match.status}
              </span>
            </div>

            <div className="flex flex-col items-center text-center">
              <TeamBadge src={awayBadge} name={awayName} size="lg" />
              <p className="mt-2 text-sm font-bold sm:text-base">{awayName}</p>
              <FormDots form={details?.awayForm ?? null} />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
            {details?.venue || match.venue ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden />
                {details?.venue || match.venue}
              </span>
            ) : null}
            {details?.attendance ? (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" aria-hidden />
                Attendance: {details.attendance.toLocaleString()}
              </span>
            ) : null}
            {details?.referee ? <span>Ref: {details.referee}</span> : null}
          </div>
        </div>

        {/* Sub-tabs */}
        <div
          role="tablist"
          aria-label="Match center sections"
          className="flex gap-1 overflow-x-auto border-b border-border bg-muted/40 px-4 pt-2"
        >
          {DETAIL_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "shrink-0 border-b-2 px-3 pb-2.5 pt-1 text-xs font-semibold transition-colors sm:text-sm",
                tab === t.key
                  ? "border-gvn-red text-gvn-red"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : error && !details ? (
            <p className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
              {error}
            </p>
          ) : tab === "overview" ? (
            <div className="space-y-6">
              <div>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Key Events
                </h3>
                <MatchTimeline events={timeline} />
              </div>
              {details?.statistics.length ? (
                <div>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Team Comparison
                  </h3>
                  <MatchStatistics
                    stats={details.statistics.slice(0, 5)}
                    homeName={homeName}
                    awayName={awayName}
                  />
                </div>
              ) : null}
            </div>
          ) : tab === "timeline" ? (
            <MatchTimeline events={timeline} />
          ) : tab === "statistics" ? (
            <MatchStatistics
              stats={details?.statistics ?? []}
              homeName={homeName}
              awayName={awayName}
            />
          ) : tab === "lineups" ? (
            details?.lineups.length ? (
              <div className="grid gap-6 md:grid-cols-2">
                {details.lineups.map((team) => (
                  <div
                    key={team.teamName}
                    className="rounded-xl border border-border bg-muted/20 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                      <div className="flex items-center gap-2">
                        <TeamBadge src={team.teamBadge} name={team.teamName} size="sm" />
                        <span className="font-semibold text-foreground">
                          {team.teamName}
                        </span>
                      </div>
                      {team.formation ? (
                        <span className="rounded bg-gvn-navy px-2 py-0.5 font-mono text-xs font-bold text-white">
                          {team.formation}
                        </span>
                      ) : null}
                    </div>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Starting XI ({team.starters.length})
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {team.starters.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between rounded bg-background px-2.5 py-1.5"
                        >
                          <span className="font-medium text-foreground">
                            {p.jersey ? `#${p.jersey} ` : ""}
                            {p.name}
                          </span>
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            {p.goals > 0 ? <span>⚽×{p.goals}</span> : null}
                            {p.yellowCards > 0 ? <span>🟨</span> : null}
                            {p.redCards > 0 ? <span>🟥</span> : null}
                            <span>{p.position}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                    {team.substitutes.length > 0 ? (
                      <>
                        <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Substitutes
                        </p>
                        <ul className="space-y-1 text-xs text-muted-foreground">
                          {team.substitutes.map((p) => (
                            <li key={p.id} className="flex justify-between px-1">
                              <span>
                                {p.jersey ? `#${p.jersey} ` : ""}
                                {p.name}
                                {p.subbedIn ? " ↑" : ""}
                              </span>
                              <span>{p.position}</span>
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Lineups have not been announced yet for this fixture.
              </p>
            )
          ) : details?.commentary.length ? (
            <ul className="space-y-2.5">
              {details.commentary.map((c) => (
                <li
                  key={c.sequence}
                  className={cn(
                    "flex gap-3 rounded-lg border p-3 text-sm",
                    c.isScoring
                      ? "border-emerald-500/40 bg-emerald-500/10"
                      : "border-border/60 bg-muted/20",
                  )}
                >
                  <span className="w-11 shrink-0 font-mono text-xs font-bold text-foreground">
                    {c.minute || "—"}
                  </span>
                  <p className="text-foreground/90">{c.text}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Play-by-play commentary is unavailable for this fixture.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
