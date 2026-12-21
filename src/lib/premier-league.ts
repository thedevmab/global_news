import { cachedQuery, tags } from "@/server/cache";
import type {
  CompetitionMeta,
  FootballNewsItem,
  MatchCommentaryItem,
  MatchDetailsData,
  MatchEventSummary,
  MatchStatComparison,
  PremierLeagueBoard,
  PremierMatch,
  PremierPlayer,
  PremierStanding,
  QualificationZone,
  RosterPlayer,
  TeamLineup,
} from "@/server/sports/types";

export type {
  CompetitionMeta,
  FootballNewsItem,
  MatchCommentaryItem,
  MatchDetailsData,
  MatchEventSummary,
  MatchStatComparison,
  PremierLeagueBoard,
  PremierMatch,
  PremierPlayer,
  PremierStanding,
  QualificationZone,
  RosterPlayer,
  SportsTabKey,
  TeamLineup,
} from "@/server/sports/types";

const LEAGUE = "eng.1";
const SITE = "https://site.api.espn.com/apis";
const CORE = "https://sports.core.api.espn.com/v2";
const SPORTSDB = "https://www.thesportsdb.com/api/v1/json/123";
const SPORTSDB_LEAGUE = "4328";
const FOOTBALL_DATA_API = "https://api.football-data.org/v4";
const REVALIDATE_BOARD = 300;
const REVALIDATE_LIVE = 30;
const REVALIDATE_DETAIL = 120;

const FETCH_HEADERS = {
  accept: "application/json, text/plain, */*",
  "accept-language": "en-US,en;q=0.9",
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  referer: "https://www.espn.com/soccer/table/_/league/eng.1",
  origin: "https://www.espn.com",
};

type EspnDetail = {
  type?: { id?: string; text?: string };
  clock?: { value?: number; displayValue?: string };
  team?: { id?: string; displayName?: string };
  scoringPlay?: boolean;
  redCard?: boolean;
  yellowCard?: boolean;
  penaltyKick?: boolean;
  ownGoal?: boolean;
  athletesInvolved?: Array<{ id?: string; displayName?: string }>;
};

type EspnEvent = {
  id?: string;
  date?: string;
  week?: { number?: number };
  status?: {
    clock?: number;
    displayClock?: string;
    type?: {
      name?: string;
      state?: string;
      detail?: string;
      shortDetail?: string;
    };
  };
  competitions?: Array<{
    venue?: { fullName?: string };
    details?: EspnDetail[];
    competitors?: Array<{
      id?: string;
      homeAway?: string;
      score?: string;
      linescores?: Array<{ value?: number }>;
      team?: {
        id?: string;
        displayName?: string;
        shortDisplayName?: string;
        abbreviation?: string;
        logo?: string;
        logos?: Array<{ href?: string }>;
      };
    }>;
  }>;
};

type SportsDbEvent = {
  idEvent?: string;
  strHomeTeam?: string;
  strAwayTeam?: string;
  intHomeScore?: string | null;
  intAwayScore?: string | null;
  strTimestamp?: string | null;
  dateEvent?: string | null;
  strTime?: string | null;
  strStatus?: string | null;
  strVenue?: string | null;
  intRound?: string | null;
  strHomeTeamBadge?: string | null;
  strAwayTeamBadge?: string | null;
  idLeague?: string | null;
  strProgress?: string | null;
};

function statValue(
  stats:
    | Array<{
        name?: string;
        abbreviation?: string;
        displayValue?: string;
        value?: number | string;
      }>
    | undefined,
  name: string,
): string {
  const found = stats?.find((s) => s.name === name || s.abbreviation === name);
  if (!found) return "";
  if (found.displayValue != null && found.displayValue !== "") {
    return String(found.displayValue);
  }
  if (found.value != null) return String(found.value);
  return "";
}

function toInt(value: string | number | null | undefined): number {
  if (value == null || value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function toNullableInt(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function fetchJson<T>(
  url: string,
  revalidate = REVALIDATE_BOARD,
  extraHeaders?: Record<string, string>,
): Promise<T | null> {
  try {
    const response = await fetch(url, {
      next: { revalidate },
      signal: AbortSignal.timeout(4500),
      headers: extraHeaders ? { ...FETCH_HEADERS, ...extraHeaders } : FETCH_HEADERS,
    });
    if (!response.ok) return null;
    const type = response.headers.get("content-type") || "";
    if (!type.includes("json")) {
      const text = await response.text();
      if (text.trimStart().startsWith("<")) return null;
      try {
        return JSON.parse(text) as T;
      } catch {
        return null;
      }
    }
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function classifyDetail(d: EspnDetail): MatchEventSummary["type"] {
  if (d.ownGoal) return "own-goal";
  if (d.penaltyKick) return "penalty";
  if (d.redCard) return "red-card";
  if (d.yellowCard) return "yellow-card";
  const label = (d.type?.text || "").toLowerCase();
  if (d.scoringPlay || label.includes("goal")) return "goal";
  if (label.includes("sub")) return "substitution";
  return "other";
}

function mapEventDetails(
  details: EspnDetail[] | undefined,
  teamNameById: Map<string, string>,
): MatchEventSummary[] {
  if (!details?.length) return [];
  return details
    .filter((d) => d.scoringPlay || d.yellowCard || d.redCard || d.ownGoal || d.penaltyKick)
    .map((d, idx) => {
      const teamId = d.team?.id ?? null;
      return {
        id: `${teamId ?? "ev"}-${idx}-${d.clock?.displayValue ?? ""}`,
        type: classifyDetail(d),
        typeLabel: d.type?.text || "Event",
        minute: d.clock?.displayValue || "",
        teamId,
        teamName: (teamId ? teamNameById.get(teamId) : null) || d.team?.displayName || null,
        playerName: d.athletesInvolved?.[0]?.displayName || null,
        assistName: d.athletesInvolved?.[1]?.displayName || null,
        text: null,
      };
    });
}

function mapEspnEvent(event: EspnEvent): PremierMatch | null {
  const competition = event.competitions?.[0];
  const competitors = competition?.competitors ?? [];
  const home = competitors.find((c) => c.homeAway === "home");
  const away = competitors.find((c) => c.homeAway === "away");
  if (!event.id || !home?.team?.displayName || !away?.team?.displayName) {
    return null;
  }

  const rawState = event.status?.type?.state || "pre";
  const shortStatus =
    event.status?.type?.shortDetail ||
    event.status?.type?.detail ||
    event.status?.type?.name ||
    "Scheduled";
  const isPostponed = /postpon|cancel|abandon/i.test(shortStatus);
  const state: PremierMatch["state"] = isPostponed
    ? "postponed"
    : rawState === "in"
      ? "in"
      : rawState === "post"
        ? "post"
        : "pre";
  const live = state === "in";
  const finished = state === "post";

  const teamNameById = new Map<string, string>();
  const homeId = home.team.id || home.id || null;
  const awayId = away.team.id || away.id || null;
  if (homeId) teamNameById.set(homeId, home.team.displayName);
  if (awayId) teamNameById.set(awayId, away.team.displayName);

  const homeHt = toNullableInt(home.linescores?.[0]?.value);
  const awayHt = toNullableInt(away.linescores?.[0]?.value);

  return {
    id: event.id,
    homeId,
    awayId,
    home: home.team.displayName,
    away: away.team.displayName,
    homeShort: home.team.shortDisplayName || home.team.abbreviation || null,
    awayShort: away.team.shortDisplayName || away.team.abbreviation || null,
    homeScore: finished || live ? toInt(home.score) : null,
    awayScore: finished || live ? toInt(away.score) : null,
    homeHalfTimeScore: finished || live ? homeHt : null,
    awayHalfTimeScore: finished || live ? awayHt : null,
    kickoff: event.date || null,
    status: shortStatus,
    state,
    clock: event.status?.displayClock || null,
    venue: competition?.venue?.fullName || null,
    competition: "Premier League",
    matchweek: event.week?.number ?? null,
    homeBadge: home.team.logo || home.team.logos?.[0]?.href || null,
    awayBadge: away.team.logo || away.team.logos?.[0]?.href || null,
    live,
    events: mapEventDetails(competition?.details, teamNameById),
  };
}

function sportsDbKickoff(event: SportsDbEvent): string | null {
  if (event.strTimestamp) {
    const d = new Date(event.strTimestamp);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  if (event.dateEvent) {
    const time =
      event.strTime && event.strTime !== "00:00:00"
        ? event.strTime
        : "12:00:00";
    const d = new Date(`${event.dateEvent}T${time}Z`);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return null;
}

function mapSportsDbEvent(
  event: SportsDbEvent,
  live = false,
): PremierMatch | null {
  if (!event.idEvent || !event.strHomeTeam || !event.strAwayTeam) return null;
  const status = (event.strStatus || "").trim() || (live ? "LIVE" : "NS");
  const finished =
    /^(FT|AET|PEN)$/i.test(status) || /finished/i.test(status);
  const postponed = /postpon|cancel/i.test(status);
  const homeScore =
    finished || live ? toNullableInt(event.intHomeScore) : null;
  const awayScore =
    finished || live ? toNullableInt(event.intAwayScore) : null;
  return {
    id: event.idEvent,
    homeId: null,
    awayId: null,
    home: event.strHomeTeam,
    away: event.strAwayTeam,
    homeShort: null,
    awayShort: null,
    homeScore,
    awayScore,
    homeHalfTimeScore: null,
    awayHalfTimeScore: null,
    kickoff: sportsDbKickoff(event),
    status: event.strProgress?.trim() || status,
    state: postponed ? "postponed" : live ? "in" : finished ? "post" : "pre",
    clock: event.strProgress?.trim() || null,
    venue: event.strVenue?.trim() || null,
    competition: "Premier League",
    matchweek: toNullableInt(event.intRound),
    homeBadge: event.strHomeTeamBadge || null,
    awayBadge: event.strAwayTeamBadge || null,
    live,
    events: [],
  };
}

function yyyymmdd(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

async function fetchScoreboard(dates?: string, revalidate = REVALIDATE_BOARD) {
  const query = dates ? `?dates=${dates}&limit=50` : "?limit=50";
  return fetchJson<{
    events?: EspnEvent[];
    leagues?: Array<{
      name?: string;
      season?: { year?: number; displayName?: string };
      logos?: Array<{ href?: string; rel?: string[] }>;
      calendar?: string[];
    }>;
  }>(`${SITE}/site/v2/sports/soccer/${LEAGUE}/scoreboard${query}`, revalidate);
}

async function resolveAthlete(
  seasonYear: number,
  ref: string,
): Promise<{ id: string; name: string; headshot: string | null } | null> {
  const match = /athletes\/(\d+)/.exec(ref);
  if (!match) return null;
  const id = match[1];
  const data = await fetchJson<{
    id?: string;
    displayName?: string;
    fullName?: string;
    headshot?: { href?: string };
  }>(
    `${CORE}/sports/soccer/leagues/${LEAGUE}/seasons/${seasonYear}/athletes/${id}?lang=en&region=us`,
  );
  if (!data) return null;
  return {
    id,
    name: data.displayName || data.fullName || `Player ${id}`,
    headshot: data.headshot?.href ?? null,
  };
}

async function resolveTeam(
  seasonYear: number,
  ref: string,
): Promise<{ name: string; badge: string | null } | null> {
  const match = /teams\/(\d+)/.exec(ref);
  if (!match) return null;
  const id = match[1];
  const data = await fetchJson<{
    displayName?: string;
    name?: string;
    logos?: Array<{ href?: string }>;
  }>(
    `${CORE}/sports/soccer/leagues/${LEAGUE}/seasons/${seasonYear}/teams/${id}?lang=en&region=us`,
  );
  if (!data) return null;
  return {
    name: data.displayName || data.name || `Team ${id}`,
    badge:
      data.logos?.[0]?.href ||
      `https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`,
  };
}

function parseLeaderDisplay(display: string | undefined): {
  goals: number;
  assists: number;
  matches: number;
} {
  const text = display || "";
  const goals = Number(/Goals?:\s*(\d+)/i.exec(text)?.[1] ?? NaN);
  const assists = Number(/A(?:ssists?)?:\s*(\d+)/i.exec(text)?.[1] ?? NaN);
  const matches = Number(
    /Matches?:\s*(\d+)/i.exec(text)?.[1] ??
      /M:\s*(\d+)/i.exec(text)?.[1] ??
      NaN,
  );
  return {
    goals: Number.isFinite(goals) ? goals : 0,
    assists: Number.isFinite(assists) ? assists : 0,
    matches: Number.isFinite(matches) ? matches : 0,
  };
}

function mapZone(
  noteDesc: string | undefined,
  rank: number,
): { zone: QualificationZone; zoneLabel: string | null } {
  const text = (noteDesc || "").toLowerCase();
  if (text.includes("champions league") || (!noteDesc && rank <= 4)) {
    return { zone: "UCL", zoneLabel: noteDesc || "UEFA Champions League" };
  }
  if (text.includes("europa") || text.includes("conference")) {
    return { zone: "UEL", zoneLabel: noteDesc || "UEFA Europa League" };
  }
  if (text.includes("relegat") || (!noteDesc && rank >= 18)) {
    return { zone: "REL", zoneLabel: noteDesc || "Relegation Zone" };
  }
  return { zone: null, zoneLabel: null };
}

function buildTeamFormMap(results: PremierMatch[]): Map<string, string> {
  const history = new Map<string, string[]>();
  const sorted = [...results].sort((a, b) => {
    const at = a.kickoff ? new Date(a.kickoff).getTime() : 0;
    const bt = b.kickoff ? new Date(b.kickoff).getTime() : 0;
    return bt - at;
  });

  const addResult = (team: string, code: "W" | "D" | "L") => {
    const arr = history.get(team) ?? [];
    if (arr.length < 5) {
      arr.push(code);
      history.set(team, arr);
    }
  };

  for (const m of sorted) {
    if (m.homeScore == null || m.awayScore == null) continue;
    if (m.homeScore > m.awayScore) {
      addResult(m.home, "W");
      addResult(m.away, "L");
    } else if (m.homeScore < m.awayScore) {
      addResult(m.home, "L");
      addResult(m.away, "W");
    } else {
      addResult(m.home, "D");
      addResult(m.away, "D");
    }
  }

  const out = new Map<string, string>();
  for (const [team, codes] of history.entries()) {
    out.set(team, codes.reverse().join(""));
  }
  return out;
}

async function fetchFootballNews(): Promise<FootballNewsItem[]> {
  const data = await fetchJson<{
    articles?: Array<{
      id?: number;
      type?: string;
      headline?: string;
      description?: string;
      published?: string;
      byline?: string;
      images?: Array<{ url?: string }>;
      links?: { web?: { href?: string } };
      categories?: Array<{ description?: string }>;
    }>;
  }>(`${SITE}/site/v2/sports/soccer/${LEAGUE}/news?limit=15`, REVALIDATE_BOARD);

  return (data?.articles ?? [])
    .filter((a) => a.headline && a.links?.web?.href)
    .map((a, idx) => ({
      id: String(a.id ?? idx),
      headline: a.headline!,
      description: a.description ?? null,
      published: a.published ?? null,
      image: a.images?.[0]?.url ?? null,
      url: a.links!.web!.href!,
      source: a.byline ? `ESPN · ${a.byline}` : "ESPN FC",
      tags: (a.categories ?? [])
        .map((c) => c.description)
        .filter((t): t is string => Boolean(t && t.toLowerCase() !== "news"))
        .slice(0, 3),
      kind: a.type === "Media" ? "video" : "story",
    }));
}

async function resolveLeaderCategory(
  seasonYear: number,
  leaders: Array<{
    displayValue?: string;
    value?: number;
    athlete?: { $ref?: string };
    team?: { $ref?: string };
  }>,
  category: PremierPlayer["category"],
  limit = 10,
): Promise<PremierPlayer[]> {
  const rows = await Promise.all(
    leaders.slice(0, limit).map(async (leader) => {
      const [athlete, team] = await Promise.all([
        leader.athlete?.$ref ? resolveAthlete(seasonYear, leader.athlete.$ref) : null,
        leader.team?.$ref ? resolveTeam(seasonYear, leader.team.$ref) : null,
      ]);
      if (!athlete) return null;
      const parsed = parseLeaderDisplay(leader.displayValue);
      const val = Number(leader.value ?? 0) || 0;
      const row: PremierPlayer = {
        id: `${category}-${athlete.id}`,
        name: athlete.name,
        team: team?.name || "—",
        teamBadge: team?.badge || null,
        headshot: athlete.headshot,
        goals: category === "goals" ? val || parsed.goals : parsed.goals,
        assists: category === "assists" ? val || parsed.assists : parsed.assists,
        matches: parsed.matches,
        saves: category === "saves" ? val : 0,
        cleanSheets: 0,
        shotsOnTarget: category === "shots" ? val : 0,
        yellowCards: category === "discipline" ? val : 0,
        redCards: 0,
        category,
      };
      return row;
    }),
  );
  return rows.filter((p): p is PremierPlayer => Boolean(p));
}

async function fetchFootballDataOrgSupplement(): Promise<{
  standings?: PremierStanding[];
} | null> {
  const token = process.env.FOOTBALL_DATA_API_KEY?.trim();
  if (!token) return null;
  const data = await fetchJson<{
    standings?: Array<{
      type?: string;
      table?: Array<{
        position: number;
        team: { id: number; name: string; shortName?: string; crest?: string };
        playedGames: number;
        won: number;
        draw: number;
        lost: number;
        goalsFor: number;
        goalsAgainst: number;
        goalDifference: number;
        points: number;
        form?: string;
      }>;
    }>;
  }>(`${FOOTBALL_DATA_API}/competitions/PL/standings`, REVALIDATE_BOARD, {
    "X-Auth-Token": token,
  });

  const totalTable = data?.standings?.find((s) => s.type === "TOTAL")?.table;
  if (!totalTable?.length) return null;

  return {
    standings: totalTable.map((row) => {
      const z = mapZone(undefined, row.position);
      return {
        rank: row.position,
        rankChange: 0,
        teamId: String(row.team.id),
        team: row.team.name,
        shortName: row.team.shortName || null,
        badge: row.team.crest || null,
        played: row.playedGames,
        won: row.won,
        drawn: row.draw,
        lost: row.lost,
        goalsFor: row.goalsFor,
        goalsAgainst: row.goalsAgainst,
        goalDiff:
          row.goalDifference > 0
            ? `+${row.goalDifference}`
            : String(row.goalDifference),
        points: row.points,
        form: row.form ? row.form.replaceAll(",", "") : null,
        zone: z.zone,
        zoneLabel: z.zoneLabel,
      };
    }),
  };
}

async function loadSportsDbFallback(): Promise<{
  standings: PremierStanding[];
  fixtures: PremierMatch[];
  results: PremierMatch[];
  live: PremierMatch[];
}> {
  const [tableData, nextData, pastData, liveData] = await Promise.all([
    fetchJson<{
      table?: Array<{
        intRank?: string;
        strTeam?: string;
        strBadge?: string;
        intPlayed?: string;
        intWin?: string;
        intDraw?: string;
        intLoss?: string;
        intGoalsFor?: string;
        intGoalsAgainst?: string;
        intGoalDifference?: string;
        intPoints?: string;
        strForm?: string;
      }>;
    }>(`${SPORTSDB}/lookuptable.php?l=${SPORTSDB_LEAGUE}`),
    fetchJson<{ events: SportsDbEvent[] | null }>(
      `${SPORTSDB}/eventsnextleague.php?id=${SPORTSDB_LEAGUE}`,
    ),
    fetchJson<{ events: SportsDbEvent[] | null }>(
      `${SPORTSDB}/eventspastleague.php?id=${SPORTSDB_LEAGUE}`,
    ),
    fetchJson<{ events: SportsDbEvent[] | null }>(
      `${SPORTSDB}/livescore.php?s=Soccer`,
      REVALIDATE_LIVE,
    ),
  ]);

  const standings: PremierStanding[] = (tableData?.table ?? []).map(
    (row, index) => {
      const rank = toInt(row.intRank) || index + 1;
      const z = mapZone(undefined, rank);
      return {
        rank,
        rankChange: 0,
        teamId: null,
        team: row.strTeam || "Unknown",
        shortName: null,
        badge: row.strBadge || null,
        played: toInt(row.intPlayed),
        won: toInt(row.intWin),
        drawn: toInt(row.intDraw),
        lost: toInt(row.intLoss),
        goalsFor: toInt(row.intGoalsFor),
        goalsAgainst: toInt(row.intGoalsAgainst),
        goalDiff:
          row.intGoalDifference != null
            ? Number(row.intGoalDifference) > 0
              ? `+${row.intGoalDifference}`
              : String(row.intGoalDifference)
            : "0",
        points: toInt(row.intPoints),
        form: row.strForm || null,
        zone: z.zone,
        zoneLabel: z.zoneLabel,
      };
    },
  );

  const fixtures = (nextData?.events ?? [])
    .map((event) => mapSportsDbEvent(event))
    .filter((match): match is PremierMatch => Boolean(match));

  const results = (pastData?.events ?? [])
    .map((event) => mapSportsDbEvent(event))
    .filter((match): match is PremierMatch => Boolean(match))
    .filter((match) => match.homeScore != null && match.awayScore != null);

  const live = (liveData?.events ?? [])
    .filter((event) => String(event.idLeague) === SPORTSDB_LEAGUE)
    .map((event) => mapSportsDbEvent(event, true))
    .filter((match): match is PremierMatch => Boolean(match));

  return { standings, fixtures, results, live };
}

async function getPremierLeagueBoardUncached(
  requestedSeason?: number,
): Promise<PremierLeagueBoard> {
  const defaultBoard = await fetchScoreboard(undefined, REVALIDATE_LIVE);
  const currentSeasonYear = defaultBoard?.leagues?.[0]?.season?.year ?? 2026;
  const seasonYear =
    requestedSeason && Number.isFinite(requestedSeason)
      ? requestedSeason
      : currentSeasonYear;

  const standingsQuery = requestedSeason
    ? `?season=${seasonYear}`
    : `?season=${currentSeasonYear}`;

  const [standingsData, footballDataSupp, news, leadersData] = await Promise.all([
    fetchJson<{
      seasons?: Array<{ year?: number }>;
      children?: Array<{
        name?: string;
        standings?: {
          entries?: Array<{
            note?: { description?: string; rank?: number; color?: string };
            team?: {
              id?: string;
              displayName?: string;
              shortDisplayName?: string;
              logos?: Array<{ href?: string }>;
            };
            stats?: Array<{
              name?: string;
              abbreviation?: string;
              displayValue?: string;
              value?: number | string;
            }>;
          }>;
        };
      }>;
    }>(`${SITE}/v2/sports/soccer/${LEAGUE}/standings${standingsQuery}`),
    requestedSeason && requestedSeason !== currentSeasonYear
      ? Promise.resolve(null)
      : fetchFootballDataOrgSupplement(),
    fetchFootballNews(),
    fetchJson<{
      categories?: Array<{
        name?: string;
        leaders?: Array<{
          displayValue?: string;
          value?: number;
          athlete?: { $ref?: string };
          team?: { $ref?: string };
        }>;
      }>;
    }>(
      `${CORE}/sports/soccer/leagues/${LEAGUE}/seasons/${seasonYear}/types/1/leaders?limit=10`,
    ),
  ]);

  const leagueInfo = defaultBoard?.leagues?.[0];
  const seasonLabel =
    seasonYear === currentSeasonYear
      ? leagueInfo?.season?.displayName ||
        standingsData?.children?.[0]?.name ||
        `${seasonYear}-${String((seasonYear + 1) % 100).padStart(2, "0")} English Premier League`
      : `${seasonYear}-${String((seasonYear + 1) % 100).padStart(2, "0")} English Premier League`;

  const availableSeasons =
    standingsData?.seasons
      ?.map((s) => s.year)
      .filter((y): y is number => typeof y === "number")
      .slice(0, 6) ?? [currentSeasonYear, currentSeasonYear - 1, currentSeasonYear - 2];

  const calendar = (leagueInfo?.calendar ?? [])
    .map((iso) => new Date(iso))
    .filter((d) => !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  const now = Date.now();
  const pastDates = calendar
    .filter((d) => d.getTime() <= now)
    .slice(-8)
    .map(yyyymmdd);
  const futureDates = calendar
    .filter((d) => d.getTime() >= now - 12 * 60 * 60 * 1000)
    .slice(0, 10)
    .map(yyyymmdd);
  const uniqueDates = [
    ...new Set([...pastDates, ...futureDates, yyyymmdd(new Date())]),
  ];

  // Fetch matchdays in small parallel batches to respect ESPN rate limits.
  const dayBoards: Array<Awaited<ReturnType<typeof fetchScoreboard>>> = [];
  for (let i = 0; i < uniqueDates.length; i += 3) {
    const chunk = uniqueDates.slice(i, i + 3);
    const part = await Promise.all(
      chunk.map((d) => fetchScoreboard(d, REVALIDATE_BOARD)),
    );
    dayBoards.push(...part);
  }

  const allEvents = new Map<string, PremierMatch>();
  for (const board of [defaultBoard, ...dayBoards]) {
    for (const event of board?.events ?? []) {
      const match = mapEspnEvent(event);
      if (match) allEvents.set(match.id, match);
    }
  }

  const matches = [...allEvents.values()].sort((a, b) => {
    const at = a.kickoff ? new Date(a.kickoff).getTime() : 0;
    const bt = b.kickoff ? new Date(b.kickoff).getTime() : 0;
    return at - bt;
  });

  let live = matches.filter((m) => m.live);
  let results = matches
    .filter((m) => m.state === "post" && m.homeScore != null && m.awayScore != null)
    .sort((a, b) => {
      const at = a.kickoff ? new Date(a.kickoff).getTime() : 0;
      const bt = b.kickoff ? new Date(b.kickoff).getTime() : 0;
      return bt - at;
    });

  let fixtures = matches
    .filter((m) => m.state === "pre" || m.state === "postponed")
    .filter((m) => {
      if (!m.kickoff || m.state === "postponed") return true;
      return new Date(m.kickoff).getTime() >= now - 3 * 60 * 60 * 1000;
    });

  const formMap = buildTeamFormMap(results);

  let standings: PremierStanding[] = (
    standingsData?.children?.[0]?.standings?.entries ?? []
  ).map((entry, index) => {
    const stats = entry.stats;
    const rank = toInt(statValue(stats, "rank")) || index + 1;
    const rankChange = toInt(statValue(stats, "rankChange"));
    const teamName = entry.team?.displayName || "Unknown";
    const zone = mapZone(entry.note?.description, rank);
    return {
      rank,
      rankChange,
      teamId: entry.team?.id ?? null,
      team: teamName,
      shortName: entry.team?.shortDisplayName || null,
      badge: entry.team?.logos?.[0]?.href || null,
      played: toInt(statValue(stats, "gamesPlayed")),
      won: toInt(statValue(stats, "wins")),
      drawn: toInt(statValue(stats, "ties")),
      lost: toInt(statValue(stats, "losses")),
      goalsFor: toInt(statValue(stats, "pointsFor")),
      goalsAgainst: toInt(statValue(stats, "pointsAgainst")),
      goalDiff: statValue(stats, "pointDifferential") || "0",
      points: toInt(statValue(stats, "points")),
      form: formMap.get(teamName) ?? null,
      zone: zone.zone,
      zoneLabel: zone.zoneLabel,
    };
  });

  if (standings.length === 0 && footballDataSupp?.standings?.length) {
    standings = footballDataSupp.standings;
  }

  if (
    standings.length === 0 ||
    (fixtures.length === 0 && results.length === 0)
  ) {
    const fallback = await loadSportsDbFallback();
    if (standings.length === 0) standings = fallback.standings;
    if (fixtures.length === 0) fixtures = fallback.fixtures;
    if (results.length === 0) results = fallback.results;
    if (live.length === 0) live = fallback.live;
  }

  const maxPlayed = standings.reduce((acc, s) => Math.max(acc, s.played), 0);
  const currentMatchweek =
    maxPlayed > 0
      ? Math.min(38, fixtures.length > 0 ? maxPlayed + 1 : maxPlayed)
      : null;

  // Enrich missing matchweek labels for upcoming/recent matches proportionally
  results = results.map((m) => ({
    ...m,
    matchweek: m.matchweek ?? (maxPlayed > 0 ? maxPlayed : null),
  }));
  fixtures = fixtures.map((m) => ({
    ...m,
    matchweek: m.matchweek ?? currentMatchweek,
  }));

  const categories = leadersData?.categories ?? [];
  const findLeaders = (name: string) =>
    categories.find((c) => c.name === name)?.leaders ?? [];

  const [players, assistLeaders, keeperLeaders, shotLeaders, cardLeaders] =
    await Promise.all([
      resolveLeaderCategory(seasonYear, findLeaders("goalsLeaders"), "goals", 10),
      resolveLeaderCategory(seasonYear, findLeaders("assistsLeaders"), "assists", 10),
      resolveLeaderCategory(seasonYear, findLeaders("saves"), "saves", 8),
      resolveLeaderCategory(seasonYear, findLeaders("shotsOnTarget"), "shots", 8),
      resolveLeaderCategory(seasonYear, findLeaders("yellowCards"), "discipline", 8),
    ]);

  const logo =
    leagueInfo?.logos?.find((l) => !l.rel?.includes("dark"))?.href ||
    "https://a.espncdn.com/i/leaguelogos/soccer/500/23.png";
  const logoDark =
    leagueInfo?.logos?.find((l) => l.rel?.includes("dark"))?.href ||
    "https://a.espncdn.com/i/leaguelogos/soccer/500-dark/23.png";

  const competition: CompetitionMeta = {
    name: "English Premier League",
    logo,
    logoDark,
    seasonYear,
    seasonLabel,
    availableSeasons,
    currentMatchweek,
    totalTeams: standings.length || 20,
    status:
      seasonYear < currentSeasonYear || maxPlayed >= 38
        ? "Completed"
        : "In Progress",
  };

  const failed =
    standings.length === 0 &&
    players.length === 0 &&
    live.length === 0 &&
    results.length === 0 &&
    fixtures.length === 0;

  return {
    competition,
    seasonLabel,
    standings,
    players,
    assistLeaders,
    keeperLeaders,
    shotLeaders,
    cardLeaders,
    live,
    results,
    fixtures,
    news,
    fetchedAt: new Date().toISOString(),
    sourceName: process.env.FOOTBALL_DATA_API_KEY
      ? "ESPN & football-data.org"
      : "ESPN & TheSportsDB",
    isLiveConfigured: true,
    failed,
  };
}

const cachedPremierLeagueBoard = cachedQuery(
  async (seasonKey: string) =>
    getPremierLeagueBoardUncached(
      seasonKey === "current" ? undefined : Number(seasonKey),
    ),
  ["getPremierLeagueBoard"],
  { tags: [tags.sports], revalidate: 60 },
);

export async function getPremierLeagueBoard(
  requestedSeason?: number,
): Promise<PremierLeagueBoard> {
  const key =
    requestedSeason && Number.isFinite(requestedSeason)
      ? String(requestedSeason)
      : "current";
  return cachedPremierLeagueBoard(key);
}

export async function getMatchDetails(
  eventId: string,
): Promise<MatchDetailsData | null> {
  if (!/^[a-zA-Z0-9_-]{3,32}$/.test(eventId)) return null;

  const summary = await fetchJson<{
    gameInfo?: {
      venue?: { fullName?: string };
      attendance?: number;
      officials?: Array<{ displayName?: string; position?: { name?: string } }>;
    };
    header?: {
      competitions?: Array<{
        date?: string;
        details?: EspnDetail[];
        status?: { type?: { state?: string; shortDetail?: string; detail?: string } };
        competitors?: Array<{
          id?: string;
          homeAway?: string;
          score?: string;
          team?: { id?: string; displayName?: string; logos?: Array<{ href?: string }> };
        }>;
      }>;
    };
    lastFiveGames?: Array<{
      team?: { id?: string };
      events?: Array<{ gameResult?: string }>;
    }>;
    boxscore?: {
      teams?: Array<{
        homeAway?: string;
        team?: { id?: string; displayName?: string };
        statistics?: Array<{
          name?: string;
          label?: string;
          displayValue?: string;
        }>;
      }>;
    };
    rosters?: Array<{
      homeAway?: string;
      formation?: string;
      team?: { displayName?: string; logos?: Array<{ href?: string }> };
      roster?: Array<{
        starter?: boolean;
        subbedIn?: boolean;
        subbedOut?: boolean;
        jersey?: string;
        position?: { abbreviation?: string };
        athlete?: { id?: string; displayName?: string };
        stats?: Array<{ name?: string; value?: number }>;
      }>;
    }>;
    keyEvents?: Array<{
      type?: { text?: string };
      clock?: { displayValue?: string };
      text?: string;
      team?: { id?: string; displayName?: string };
      scoringPlay?: boolean;
      yellowCard?: boolean;
      redCard?: boolean;
      penaltyKick?: boolean;
      ownGoal?: boolean;
      participants?: Array<{ athlete?: { displayName?: string } }>;
    }>;
    commentary?: Array<{
      sequence?: number;
      time?: { displayValue?: string };
      text?: string;
      play?: { scoringPlay?: boolean };
    }>;
  }>(
    `${SITE}/site/v2/sports/soccer/${LEAGUE}/summary?event=${encodeURIComponent(eventId)}`,
    REVALIDATE_DETAIL,
  );

  const comp = summary?.header?.competitions?.[0];
  const competitors = comp?.competitors ?? [];
  const home = competitors.find((c) => c.homeAway === "home");
  const away = competitors.find((c) => c.homeAway === "away");
  if (!home || !away) return null;

  const homeId = home.team?.id || home.id || "";
  const awayId = away.team?.id || away.id || "";
  const teamNameById = new Map<string, string>();
  if (homeId && home.team?.displayName) teamNameById.set(homeId, home.team.displayName);
  if (awayId && away.team?.displayName) teamNameById.set(awayId, away.team.displayName);

  const rawState = comp?.status?.type?.state || "pre";
  const statusText =
    comp?.status?.type?.shortDetail || comp?.status?.type?.detail || "Scheduled";
  const state: MatchDetailsData["state"] = /postpon|cancel/i.test(statusText)
    ? "postponed"
    : rawState === "in"
      ? "in"
      : rawState === "post"
        ? "post"
        : "pre";

  const boxTeams = summary?.boxscore?.teams ?? [];
  const homeBox =
    boxTeams.find((t) => t.team?.id === homeId) ??
    boxTeams.find((t) => t.homeAway === "home") ??
    boxTeams[0];
  const awayBox =
    boxTeams.find((t) => t.team?.id === awayId) ??
    boxTeams.find((t) => t.homeAway === "away") ??
    boxTeams[1];

  const WANTED_STATS: Array<{ key: string; label: string }> = [
    { key: "possessionPct", label: "Possession %" },
    { key: "totalShots", label: "Total Shots" },
    { key: "shotsOnTarget", label: "Shots on Target" },
    { key: "wonCorners", label: "Corners" },
    { key: "foulsCommitted", label: "Fouls" },
    { key: "offsides", label: "Offsides" },
    { key: "totalPasses", label: "Total Passes" },
    { key: "accuratePasses", label: "Accurate Passes" },
    { key: "totalTackles", label: "Tackles" },
    { key: "saves", label: "Goalkeeper Saves" },
    { key: "yellowCards", label: "Yellow Cards" },
    { key: "redCards", label: "Red Cards" },
  ];

  const statistics: MatchStatComparison[] = [];
  if (homeBox?.statistics && awayBox?.statistics) {
    const hMap = new Map(homeBox.statistics.map((s) => [s.name, s.displayValue ?? "0"]));
    const aMap = new Map(awayBox.statistics.map((s) => [s.name, s.displayValue ?? "0"]));
    for (const st of WANTED_STATS) {
      const hv = hMap.get(st.key);
      const av = aMap.get(st.key);
      if (hv == null && av == null) continue;
      const hVal = hv ?? "0";
      const aVal = av ?? "0";
      statistics.push({
        key: st.key,
        label: st.label,
        homeValue: st.key === "possessionPct" && !hVal.includes("%") ? `${hVal}%` : hVal,
        awayValue: st.key === "possessionPct" && !aVal.includes("%") ? `${aVal}%` : aVal,
        homeNumeric: Number(parseFloat(hVal)) || 0,
        awayNumeric: Number(parseFloat(aVal)) || 0,
      });
    }
  }

  const timeline: MatchEventSummary[] = (summary?.keyEvents ?? [])
    .filter((k) => {
      const t = (k.type?.text || "").toLowerCase();
      return (
        k.scoringPlay ||
        k.yellowCard ||
        k.redCard ||
        k.ownGoal ||
        k.penaltyKick ||
        t.includes("goal") ||
        t.includes("card") ||
        t.includes("substitution") ||
        t.includes("halftime") ||
        t.includes("end")
      );
    })
    .map((k, idx) => {
      const typeLabel = k.type?.text || "Event";
      const lower = typeLabel.toLowerCase();
      const evType: MatchEventSummary["type"] = k.ownGoal
        ? "own-goal"
        : k.penaltyKick
          ? "penalty"
          : k.redCard || lower.includes("red")
            ? "red-card"
            : k.yellowCard || lower.includes("yellow")
              ? "yellow-card"
              : k.scoringPlay || lower.includes("goal")
                ? "goal"
                : lower.includes("sub")
                  ? "substitution"
                  : "other";
      const tid = k.team?.id ?? null;
      return {
        id: `tl-${idx}`,
        type: evType,
        typeLabel,
        minute: k.clock?.displayValue || "",
        teamId: tid,
        teamName: (tid ? teamNameById.get(tid) : null) || k.team?.displayName || null,
        playerName: k.participants?.[0]?.athlete?.displayName || null,
        assistName: k.participants?.[1]?.athlete?.displayName || null,
        text: k.text ?? null,
      };
    });

  const finalTimeline =
    timeline.length > 0
      ? timeline
      : mapEventDetails(comp?.details, teamNameById);

  const lineups: TeamLineup[] = (summary?.rosters ?? []).map((r) => {
    const mapped: RosterPlayer[] = (r.roster ?? []).map((p, i) => {
      const statVal = (n: string) =>
        p.stats?.find((s) => s.name === n)?.value ?? 0;
      return {
        id: p.athlete?.id || `p-${i}`,
        name: p.athlete?.displayName || "Player",
        jersey: p.jersey ?? null,
        position: p.position?.abbreviation ?? null,
        starter: Boolean(p.starter),
        subbedIn: Boolean(p.subbedIn),
        subbedOut: Boolean(p.subbedOut),
        goals: statVal("totalGoals"),
        yellowCards: statVal("yellowCards"),
        redCards: statVal("redCards"),
      };
    });
    return {
      teamName: r.team?.displayName || "Team",
      teamBadge: r.team?.logos?.[0]?.href ?? null,
      formation: r.formation ?? null,
      starters: mapped.filter((p) => p.starter),
      substitutes: mapped.filter((p) => !p.starter),
    };
  });

  const commentary: MatchCommentaryItem[] = (summary?.commentary ?? [])
    .filter((c) => Boolean(c.text))
    .slice()
    .reverse()
    .slice(0, 40)
    .map((c, idx) => ({
      sequence: c.sequence ?? idx,
      minute: c.time?.displayValue || "",
      text: c.text!,
      isScoring: Boolean(c.play?.scoringPlay),
    }));

  const formForTeam = (id: string) => {
    const entry = summary?.lastFiveGames?.find((g) => g.team?.id === id);
    if (!entry?.events?.length) return null;
    return entry.events
      .slice(0, 5)
      .map((e) => (e.gameResult || "").slice(0, 1).toUpperCase())
      .filter(Boolean)
      .reverse()
      .join("");
  };

  return {
    id: eventId,
    competition: "English Premier League",
    venue: summary?.gameInfo?.venue?.fullName ?? null,
    attendance: summary?.gameInfo?.attendance ?? null,
    referee: summary?.gameInfo?.officials?.[0]?.displayName ?? null,
    kickoff: comp?.date ?? null,
    status: statusText,
    state,
    homeName: home.team?.displayName || "Home",
    awayName: away.team?.displayName || "Away",
    homeBadge: home.team?.logos?.[0]?.href ?? null,
    awayBadge: away.team?.logos?.[0]?.href ?? null,
    homeScore: state === "pre" ? null : toNullableInt(home.score),
    awayScore: state === "pre" ? null : toNullableInt(away.score),
    homeForm: formForTeam(homeId),
    awayForm: formForTeam(awayId),
    timeline: finalTimeline,
    statistics,
    lineups,
    commentary,
    fetchedAt: new Date().toISOString(),
  };
}
