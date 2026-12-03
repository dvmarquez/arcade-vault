"use client";

import { GameCanvas } from "@/components/game-canvas";
import type { GameScreenProps } from "@/components/game-player";
import { H, W } from "@/lib/bloque-buster/constants";
import { createBloqueBusterGame } from "@/lib/bloque-buster/engine";

export function BloqueBusterScreen(props: GameScreenProps) {
  return <GameCanvas {...props} create={createBloqueBusterGame} width={W} height={H} label="BLOQUE BUSTER" />;
}
