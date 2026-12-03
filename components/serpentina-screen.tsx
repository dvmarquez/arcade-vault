"use client";

import { GameCanvas } from "@/components/game-canvas";
import type { GameScreenProps } from "@/components/game-player";
import { H, W } from "@/lib/serpentina/constants";
import { createSerpentinaGame } from "@/lib/serpentina/engine";

export function SerpentinaScreen(props: GameScreenProps) {
  return <GameCanvas {...props} create={createSerpentinaGame} width={W} height={H} label="SERPENTINA" />;
}
