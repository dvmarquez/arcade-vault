import "server-only";

import { cacheTag } from "next/cache";

import { formatDate, type Category, type Game, type NeonColor, type ScoreRow } from "@/lib/games";
import type { Database } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";

// Cached reads. They use the cookie-less public client: "use cache" cannot read
// cookies. saveScore calls updateTag("scores") after every insert, which expires
// every entry tagged "scores" (catalog stats included).

type CatalogRow = Database["public"]["Views"]["game_catalog"]["Row"];
type LeaderboardRow = Database["public"]["Views"]["leaderboard"]["Row"];

const CATALOG_COLUMNS = "id, title, short, long, cat, cover, color, best, plays";
const LEADERBOARD_COLUMNS = "game_id, player, score, created_at, rank";

// cat and color are constrained by CHECKs in the games table.
function toGame(row: Omit<CatalogRow, "sort_order">): Game {
  return {
    id: row.id,
    title: row.title,
    short: row.short,
    long: row.long,
    cat: row.cat as Category,
    cover: row.cover,
    color: row.color as NeonColor,
    best: row.best ?? 0,
    plays: row.plays ?? 0,
  };
}

function toScoreRow(row: LeaderboardRow): ScoreRow {
  return {
    rank: row.rank ?? 0,
    name: row.player,
    score: row.score,
    date: formatDate(row.created_at),
  };
}

export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games", "scores");

  const { data, error } = await createPublicClient()
    .from("game_catalog")
    .select(CATALOG_COLUMNS)
    .order("sort_order");
  if (error) throw new Error(`getGames: ${error.message}`);
  return data.map(toGame);
}

export async function getGame(id: string): Promise<Game | undefined> {
  "use cache";
  cacheTag("games", "scores");

  const { data, error } = await createPublicClient()
    .from("game_catalog")
    .select(CATALOG_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getGame(${id}): ${error.message}`);
  return data ? toGame(data) : undefined;
}

export async function getLeaderboard(gameId: string, limit: number): Promise<ScoreRow[]> {
  "use cache";
  cacheTag("scores");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select(LEADERBOARD_COLUMNS)
    .eq("game_id", gameId)
    .order("rank")
    .limit(limit);
  if (error) throw new Error(`getLeaderboard(${gameId}): ${error.message}`);
  return data.map(toScoreRow);
}

/** Top `limit` of every game in a single query, keyed by game id. */
export async function getLeaderboards(limit: number): Promise<Record<string, ScoreRow[]>> {
  "use cache";
  cacheTag("scores");

  const { data, error } = await createPublicClient()
    .from("leaderboard")
    .select(LEADERBOARD_COLUMNS)
    .lte("rank", limit)
    .order("game_id")
    .order("rank");
  if (error) throw new Error(`getLeaderboards: ${error.message}`);

  const boards: Record<string, ScoreRow[]> = {};
  for (const row of data) {
    (boards[row.game_id] ??= []).push(toScoreRow(row));
  }
  return boards;
}
