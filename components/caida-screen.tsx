"use client";

import { GameCanvas } from "@/components/game-canvas";
import type { GameScreenProps } from "@/components/game-player";
import { H, W } from "@/lib/caida/constants";
import { createCaidaGame } from "@/lib/caida/engine";

export function CaidaScreen(props: GameScreenProps) {
  return <GameCanvas {...props} create={createCaidaGame} width={W} height={H} label="CAÍDA" />;
}
