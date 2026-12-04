"use client";

import type { MatchStatComparison } from "@/server/sports/types";

export function MatchStatistics({
  stats,
  homeName,
  awayName,
}: {
  stats: MatchStatComparison[];
  homeName: string;
  awayName: string;
}) {
  if (stats.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Official match statistics are not yet published for this fixture.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
        <span className="truncate">{homeName}</span>
        <span className="truncate">{awayName}</span>
      </div>
      <ul className="space-y-3.5">
        {stats.map((st) => {
          const total = st.homeNumeric + st.awayNumeric;
          const homePct = total > 0 ? Math.round((st.homeNumeric / total) * 100) : 50;
          const awayPct = total > 0 ? 100 - homePct : 50;
          return (
            <li key={st.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="font-mono text-foreground">{st.homeValue}</span>
                <span className="text-muted-foreground">{st.label}</span>
                <span className="font-mono text-foreground">{st.awayValue}</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="bg-gvn-navy transition-all dark:bg-sky-500"
                  style={{ width: `${homePct}%` }}
                />
                <div
                  className="bg-gvn-red transition-all"
                  style={{ width: `${awayPct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
