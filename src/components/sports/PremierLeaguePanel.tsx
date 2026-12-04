import type { ReactNode } from "react";
import { getDictionary, type Locale } from "@/i18n";
import { getPremierLeagueBoard } from "@/lib/premier-league";
import type { SportsTabKey } from "@/server/sports/types";
import { SportsDashboard } from "@/components/sports/SportsDashboard";

function resolveInitialTab(rawTab?: string, page = 1): SportsTabKey {
  if (page > 1 && !rawTab) return "news";
  switch (rawTab) {
    case "live":
      return "live";
    case "epl":
    case "premier-league":
      return "premier-league";
    case "fixtures":
      return "fixtures";
    case "results":
      return "results";
    case "standings":
      return "standings";
    case "statistics":
      return "statistics";
    case "news":
      return "news";
    default:
      return "overview";
  }
}

export async function PremierLeaguePanel({
  locale,
  rawTab,
  page = 1,
  gvnEditorialNode = null,
}: {
  locale: Locale;
  rawTab?: string;
  page?: number;
  gvnEditorialNode?: ReactNode;
}) {
  const dict = getDictionary(locale);
  const board = await getPremierLeagueBoard();
  const initialTab = resolveInitialTab(rawTab, page);

  return (
    <SportsDashboard
      initialBoard={board}
      initialTab={initialTab}
      copy={dict.sportsPage}
      gvnEditorialNode={gvnEditorialNode}
    />
  );
}
