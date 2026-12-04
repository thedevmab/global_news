"use client";

import {
  Activity,
  Award,
  CalendarDays,
  CheckCircle2,
  LayoutDashboard,
  Newspaper,
  Table2,
  Trophy,
} from "lucide-react";
import type { SportsTabKey } from "@/server/sports/types";
import { cn } from "@/lib/utils";

export type SportsTabItem = {
  key: SportsTabKey;
  label: string;
  badge?: number;
  live?: boolean;
};

const TAB_ICONS: Record<SportsTabKey, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  live: Activity,
  "premier-league": Trophy,
  fixtures: CalendarDays,
  results: CheckCircle2,
  standings: Table2,
  statistics: Award,
  news: Newspaper,
};

export function SportsNavigationTabs({
  activeTab,
  onSelect,
  tabs,
}: {
  activeTab: SportsTabKey;
  onSelect: (tab: SportsTabKey) => void;
  tabs: SportsTabItem[];
}) {
  return (
    <div
      role="tablist"
      aria-label="Sports dashboard sections"
      className="flex w-full min-w-0 items-center gap-1.5 overflow-x-auto rounded-xl border border-border bg-[#0b1326] p-1.5 text-white shadow-sm [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const Icon = TAB_ICONS[tab.key];
        const active = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(tab.key)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gvn-red sm:text-[13px]",
              active
                ? "bg-gvn-red text-white shadow-sm"
                : "text-slate-300 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{tab.label}</span>
            {tab.live && (tab.badge ?? 0) > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                {tab.badge}
              </span>
            ) : tab.badge != null && tab.badge > 0 ? (
              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-slate-200">
                {tab.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
