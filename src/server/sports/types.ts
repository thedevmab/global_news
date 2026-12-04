export type SportsTabKey =
  | "overview"
  | "live"
  | "premier-league"
  | "fixtures"
  | "results"
  | "standings"
  | "statistics"
  | "news";

export type QualificationZone = "UCL" | "UEL" | "REL" | null;

export type MatchEventSummary = {
  id: string;
  type: "goal" | "own-goal" | "penalty" | "yellow-card" | "red-card" | "substitution" | "other";
  typeLabel: string;
  minute: string;
  teamId: string | null;
  teamName: string | null;
  playerName: string | null;
  assistName: string | null;
  text: string | null;
};

export type PremierMatch = {
  id: string;
  homeId: string | null;
  awayId: string | null;
  home: string;
  away: string;
  homeShort: string | null;
  awayShort: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homeHalfTimeScore: number | null;
  awayHalfTimeScore: number | null;
  kickoff: string | null;
  status: string;
  state: "pre" | "in" | "post" | "postponed";
  clock: string | null;
  venue: string | null;
  competition: string;
  matchweek: number | null;
  homeBadge: string | null;
  awayBadge: string | null;
  live: boolean;
  events: MatchEventSummary[];
};

export type PremierStanding = {
  rank: number;
  rankChange: number;
  teamId: string | null;
  team: string;
  shortName: string | null;
  badge: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: string;
  points: number;
  form: string | null;
  zone: QualificationZone;
  zoneLabel: string | null;
};

export type PremierPlayer = {
  id: string;
  name: string;
  team: string;
  teamBadge: string | null;
  headshot: string | null;
  goals: number;
  assists: number;
  matches: number;
  saves: number;
  cleanSheets: number;
  shotsOnTarget: number;
  yellowCards: number;
  redCards: number;
  category: "goals" | "assists" | "saves" | "discipline" | "shots";
};

export type FootballNewsItem = {
  id: string;
  headline: string;
  description: string | null;
  published: string | null;
  image: string | null;
  url: string;
  source: string;
  tags: string[];
  kind: "story" | "video" | "report";
};

export type CompetitionMeta = {
  name: string;
  logo: string | null;
  logoDark: string | null;
  seasonYear: number;
  seasonLabel: string;
  availableSeasons: number[];
  currentMatchweek: number | null;
  totalTeams: number;
  status: "In Progress" | "Completed" | "Scheduled";
};

export type PremierLeagueBoard = {
  competition: CompetitionMeta;
  seasonLabel: string | null;
  standings: PremierStanding[];
  players: PremierPlayer[];
  assistLeaders: PremierPlayer[];
  keeperLeaders: PremierPlayer[];
  shotLeaders: PremierPlayer[];
  cardLeaders: PremierPlayer[];
  live: PremierMatch[];
  results: PremierMatch[];
  fixtures: PremierMatch[];
  news: FootballNewsItem[];
  fetchedAt: string;
  sourceName: string;
  isLiveConfigured: boolean;
  failed: boolean;
};

export type MatchStatComparison = {
  key: string;
  label: string;
  homeValue: string;
  awayValue: string;
  homeNumeric: number;
  awayNumeric: number;
};

export type RosterPlayer = {
  id: string;
  name: string;
  jersey: string | null;
  position: string | null;
  starter: boolean;
  subbedIn: boolean;
  subbedOut: boolean;
  goals: number;
  yellowCards: number;
  redCards: number;
};

export type TeamLineup = {
  teamName: string;
  teamBadge: string | null;
  formation: string | null;
  starters: RosterPlayer[];
  substitutes: RosterPlayer[];
};

export type MatchCommentaryItem = {
  sequence: number;
  minute: string;
  text: string;
  isScoring: boolean;
};

export type MatchDetailsData = {
  id: string;
  competition: string;
  venue: string | null;
  attendance: number | null;
  referee: string | null;
  kickoff: string | null;
  status: string;
  state: "pre" | "in" | "post" | "postponed";
  homeName: string;
  awayName: string;
  homeBadge: string | null;
  awayBadge: string | null;
  homeScore: number | null;
  awayScore: number | null;
  homeForm: string | null;
  awayForm: string | null;
  timeline: MatchEventSummary[];
  statistics: MatchStatComparison[];
  lineups: TeamLineup[];
  commentary: MatchCommentaryItem[];
  fetchedAt: string;
};
