"use client";

import { GameCanvas } from "@/components/game-canvas";
import type { GameScreenProps } from "@/components/game-player";
import { H, W } from "@/lib/rocas/constants";
import { createRocasGame } from "@/lib/rocas/engine";

export function RocasScreen(props: GameScreenProps) {
  return <GameCanvas {...props} create={createRocasGame} width={W} height={H} label="ROCAS" />;
}
