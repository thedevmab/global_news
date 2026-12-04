"use server";

import { z } from "zod";
import {
  getMatchDetails,
  getPremierLeagueBoard,
  type MatchDetailsData,
  type PremierLeagueBoard,
} from "@/lib/premier-league";

const seasonSchema = z.number().int().min(2000).max(2100).optional();
const eventIdSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{3,32}$/);

export async function refreshSportsBoardAction(
  seasonYear?: number,
): Promise<{ ok: true; data: PremierLeagueBoard } | { ok: false; error: string }> {
  try {
    const validSeason = seasonSchema.parse(seasonYear);
    const data = await getPremierLeagueBoard(validSeason);
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Unable to refresh Premier League data right now." };
  }
}

export async function fetchMatchDetailsAction(
  eventId: string,
): Promise<{ ok: true; data: MatchDetailsData } | { ok: false; error: string }> {
  try {
    const cleanId = eventIdSchema.parse(eventId);
    const data = await getMatchDetails(cleanId);
    if (!data) {
      return {
        ok: false,
        error: "Detailed match statistics are not yet available for this fixture.",
      };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Unable to load match details." };
  }
}
