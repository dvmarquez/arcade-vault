"use server";

import { updateTag } from "next/cache";

import { getGame } from "@/lib/queries";
import { createPublicClient } from "@/lib/supabase/public";

export type SaveScoreResult =
  | { status: "saved"; rank: number } // posición de la mejor marca del jugador tras guardar
  | { status: "error"; message: string };

const NAME_RE = /^[A-Z0-9_]{1,10}$/;
const MAX_SCORE = 9_999_999;

const INVALID_NAME = "✖ NOMBRE INVÁLIDO: 1-10 LETRAS, NÚMEROS O _.";
const SAVE_FAILED = "✖ NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO.";

// Anonymous write with the publishable key until the Auth spec: RLS and the
// table CHECKs are the real barrier; this validation gives clear messages.
export async function saveScore(input: { gameId: string; name: string; score: number }): Promise<SaveScoreResult> {
  const { gameId, name, score } = input ?? {};

  const player = typeof name === "string" ? name.trim().toUpperCase() : "";
  if (!NAME_RE.test(player)) return { status: "error", message: INVALID_NAME };

  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) {
    console.error("saveScore: puntuación fuera de rango", { gameId, score });
    return { status: "error", message: SAVE_FAILED };
  }

  try {
    if (typeof gameId !== "string" || !(await getGame(gameId))) {
      console.error("saveScore: juego inexistente", { gameId });
      return { status: "error", message: SAVE_FAILED };
    }

    const supabase = createPublicClient();
    const { error: insertError } = await supabase.from("scores").insert({ game_id: gameId, player, score });
    if (insertError) throw new Error(`insert: ${insertError.message}`);

    updateTag("scores");

    const { data, error: rankError } = await supabase
      .from("leaderboard")
      .select("rank")
      .eq("game_id", gameId)
      .eq("player", player)
      .single();
    if (rankError) throw new Error(`rank: ${rankError.message}`);

    return { status: "saved", rank: data.rank ?? 0 };
  } catch (err) {
    console.error("saveScore:", err);
    return { status: "error", message: SAVE_FAILED };
  }
}
