"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { Dictionary } from "@/i18n/en";
import type {
  PremierLeagueBoard,
  PremierMatch,
  SportsTabKey,
} from "@/server/sports/types";
import { refreshSportsBoardAction } from "@/server/sports/actions";
import { PremierLeagueHeader } from "@/components/sports/PremierLeagueHeader";
import {
  SportsNavigationTabs,
  type SportsTabItem,
} from "@/components/sports/SportsNavigationTabs";
import { EPLLiveMatchCenter } from "@/components/sports/EPLLiveMatchCenter";
import { EPLStandingsTable } from "@/components/sports/EPLStandingsTable";
import { EPLResultsSection } from "@/components/sports/EPLResultsSection";
import { EPLFixturesSection } from "@/components/sports/EPLFixturesSection";
import { TopScorersSection } from "@/components/sports/TopScorersSection";
import { FootballNewsSection } from "@/components/sports/FootballNewsSection";
import { MatchDetailsPanel } from "@/components/sports/MatchDetailsPanel";

export function SportsDashboard({
  initialBoard,
  initialTab = "overview",
  copy,
  gvnEditorialNode,
}: {
  initialBoard: PremierLeagueBoard;
  initialTab?: SportsTabKey;
  copy: Dictionary["sportsPage"];
  gvnEditorialNode: ReactNode;
}) {
  const [board, setBoard] = useState<PremierLeagueBoard>(initialBoard);
  const [activeTab, setActiveTab] = useState<SportsTabKey>(initialTab);
  const [selectedSeason, setSelectedSeason] = useState<number>(
    initialBoard.competition.seasonYear,
  );
  const [selectedClub, setSelectedClub] = useState<string | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<PremierMatch | null>(null);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const selectTab = useCallback((next: SportsTabKey) => {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "overview") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", next);
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }, []);

  const refreshBoard = useCallback(
    async (season = selectedSeason) => {
      setRefreshing(true);
      setRefreshError(null);
      const res = await refreshSportsBoardAction(season);
      if (res.ok) {
        setBoard(res.data);
      } else {
        setRefreshError(res.error);
      }
      setRefreshing(false);
    },
    [selectedSeason],
  );

  const handleSeasonChange = useCallback(
    async (yr: number) => {
      setSelectedSeason(yr);
      await refreshBoard(yr);
    },
    [refreshBoard],
  );

  // Automatic live polling (30s during active live matches, 120s idle)
  useEffect(() => {
    if (!autoRefresh) return;
    const intervalMs = board.live.length > 0 ? 30_000 : 120_000;
    const id = window.setInterval(() => {
      void refreshBoard(selectedSeason);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [autoRefresh, board.live.length, refreshBoard, selectedSeason]);

  const todayFixtures = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = start.getTime() + 86400 * 1000;
    return board.fixtures.filter((f) => {
      if (!f.kickoff) return false;
      const t = new Date(f.kickoff).getTime();
      return t >= start.getTime() && t < end;
    });
  }, [board.fixtures]);

  const tabs: SportsTabItem[] = [
    { key: "overview", label: copy.tabs.overview },
    {
      key: "live",
      label: copy.tabs.live,
      badge: board.live.length,
      live: true,
    },
    { key: "premier-league", label: copy.tabs.premierLeague },
    {
      key: "fixtures",
      label: copy.tabs.fixtures,
      badge: board.fixtures.length,
    },
    {
      key: "results",
      label: copy.tabs.results,
      badge: board.results.length,
    },
    { key: "standings", label: copy.tabs.standings },
    { key: "statistics", label: copy.tabs.statistics },
    { key: "news", label: copy.tabs.news },
  ];

  const standingsLabels = {
    pos: copy.pos,
    team: copy.team,
    played: copy.played,
    won: copy.won,
    drawn: copy.drawn,
    lost: copy.lost,
    goalsFor: copy.goalsFor,
    goalsAgainst: copy.goalsAgainst,
    goalDiff: copy.goalDiff,
    points: copy.points,
  };

  const playerLabels = {
    player: copy.player,
    team: copy.team,
    goals: copy.goals,
    assists: copy.assists,
    matchesPlayed: copy.matchesPlayed,
  };

  return (
    <div className="w-full min-w-0 space-y-6">
      <PremierLeagueHeader
        competition={board.competition}
        selectedSeason={selectedSeason}
        onSeasonChange={handleSeasonChange}
        onRefresh={() => refreshBoard(selectedSeason)}
        refreshing={refreshing}
        fetchedAt={board.fetchedAt}
        sourceName={board.sourceName}
        updatedLabel={copy.updatedLabel}
        refreshLabel={copy.refresh}
      />

      <SportsNavigationTabs
        activeTab={activeTab}
        onSelect={selectTab}
        tabs={tabs}
      />

      {refreshError ? (
        <p
          role="alert"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-600 dark:text-amber-300"
        >
          {refreshError}
        </p>
      ) : null}

      {board.failed && board.standings.length === 0 ? (
        <div className="space-y-6">
          <p className="rounded-xl border border-border bg-muted/40 p-5 text-sm text-muted-foreground">
            {copy.unavailable}
          </p>
          <FootballNewsSection
            feedItems={board.news}
            gvnEditorialNode={gvnEditorialNode}
            title={copy.footballNews}
          />
        </div>
      ) : activeTab === "overview" ? (
        <div className="space-y-8">
          <EPLLiveMatchCenter
            liveMatches={board.live}
            todayFixtures={todayFixtures}
            autoRefresh={autoRefresh}
            onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
            onSelectMatch={setSelectedMatch}
            vsLabel={copy.vs}
            emptyLabel={copy.emptyLive}
          />

          <div className="grid min-w-0 gap-6 xl:grid-cols-[1.25fr_1fr]">
            <div className="min-w-0 space-y-3">
              <EPLStandingsTable
                standings={board.standings.slice(0, 8)}
                selectedClub={selectedClub}
                onSelectClub={setSelectedClub}
                labels={standingsLabels}
                emptyLabel={copy.emptyTable}
                title="Premier League Table (Top 8)"
              />
              <button
                type="button"
                onClick={() => selectTab("standings")}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gvn-red hover:underline"
              >
                Full 20-club standings
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>

            <div className="min-w-0 space-y-3">
              <TopScorersSection
                scorers={board.players}
                assists={board.assistLeaders}
                keepers={board.keeperLeaders}
                shots={board.shotLeaders}
                cards={board.cardLeaders}
                selectedClub={selectedClub}
                onSelectClub={setSelectedClub}
                emptyLabel={copy.emptyPlayers}
                title={copy.topScorers}
                labels={playerLabels}
                limit={6}
              />
              <button
                type="button"
                onClick={() => selectTab("statistics")}
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gvn-red hover:underline"
              >
                All player statistics
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <EPLResultsSection
              results={board.results}
              selectedClub={selectedClub}
              onSelectClub={setSelectedClub}
              onSelectMatch={setSelectedMatch}
              title={copy.lastWeekResults}
              emptyLabel={copy.emptyResults}
              vsLabel={copy.vs}
              limit={6}
            />
            <button
              type="button"
              onClick={() => selectTab("results")}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gvn-red hover:underline"
            >
              All recent results & match stats
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>

          <div className="space-y-3">
            <EPLFixturesSection
              fixtures={board.fixtures}
              selectedClub={selectedClub}
              onSelectClub={setSelectedClub}
              onSelectMatch={setSelectedMatch}
              title={copy.upcomingFixtures}
              emptyLabel={copy.emptyFixtures}
              vsLabel={copy.vs}
              limit={6}
            />
            <button
              type="button"
              onClick={() => selectTab("fixtures")}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gvn-red hover:underline"
            >
              Full fixture calendar & club filter
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>

          <div className="space-y-3">
            <FootballNewsSection
              feedItems={board.news}
              gvnEditorialNode={gvnEditorialNode}
              title={copy.footballNews}
              limit={6}
            />
            <button
              type="button"
              onClick={() => selectTab("news")}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gvn-red hover:underline"
            >
              View all football news
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </div>
      ) : activeTab === "live" ? (
        <EPLLiveMatchCenter
          liveMatches={board.live}
          todayFixtures={todayFixtures}
          autoRefresh={autoRefresh}
          onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
          onSelectMatch={setSelectedMatch}
          vsLabel={copy.vs}
          emptyLabel={copy.emptyLive}
        />
      ) : activeTab === "premier-league" ? (
        <div className="space-y-8">
          <EPLLiveMatchCenter
            liveMatches={board.live}
            todayFixtures={todayFixtures}
            autoRefresh={autoRefresh}
            onToggleAutoRefresh={() => setAutoRefresh((v) => !v)}
            onSelectMatch={setSelectedMatch}
            vsLabel={copy.vs}
            emptyLabel={copy.emptyLive}
          />
          <EPLStandingsTable
            standings={board.standings}
            selectedClub={selectedClub}
            onSelectClub={setSelectedClub}
            labels={standingsLabels}
            emptyLabel={copy.emptyTable}
          />
          <EPLResultsSection
            results={board.results}
            selectedClub={selectedClub}
            onSelectClub={setSelectedClub}
            onSelectMatch={setSelectedMatch}
            title={copy.lastWeekResults}
            emptyLabel={copy.emptyResults}
            vsLabel={copy.vs}
          />
          <EPLFixturesSection
            fixtures={board.fixtures}
            selectedClub={selectedClub}
            onSelectClub={setSelectedClub}
            onSelectMatch={setSelectedMatch}
            title={copy.upcomingFixtures}
            emptyLabel={copy.emptyFixtures}
            vsLabel={copy.vs}
          />
        </div>
      ) : activeTab === "fixtures" ? (
        <EPLFixturesSection
          fixtures={board.fixtures}
          selectedClub={selectedClub}
          onSelectClub={setSelectedClub}
          onSelectMatch={setSelectedMatch}
          title={copy.upcomingFixtures}
          emptyLabel={copy.emptyFixtures}
          vsLabel={copy.vs}
        />
      ) : activeTab === "results" ? (
        <EPLResultsSection
          results={board.results}
          selectedClub={selectedClub}
          onSelectClub={setSelectedClub}
          onSelectMatch={setSelectedMatch}
          title={copy.lastWeekResults}
          emptyLabel={copy.emptyResults}
          vsLabel={copy.vs}
        />
      ) : activeTab === "standings" ? (
        <EPLStandingsTable
          standings={board.standings}
          selectedClub={selectedClub}
          onSelectClub={setSelectedClub}
          labels={standingsLabels}
          emptyLabel={copy.emptyTable}
        />
      ) : activeTab === "statistics" ? (
        <TopScorersSection
          scorers={board.players}
          assists={board.assistLeaders}
          keepers={board.keeperLeaders}
          shots={board.shotLeaders}
          cards={board.cardLeaders}
          selectedClub={selectedClub}
          onSelectClub={setSelectedClub}
          emptyLabel={copy.emptyPlayers}
          title={copy.topScorers}
          labels={playerLabels}
        />
      ) : (
        <FootballNewsSection
          feedItems={board.news}
          gvnEditorialNode={gvnEditorialNode}
          title={copy.footballNews}
        />
      )}

      <MatchDetailsPanel
        match={selectedMatch}
        onClose={() => setSelectedMatch(null)}
      />
    </div>
  );
}
