"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { GameScreenProps } from "@/components/game-player";
import type { GameInstance, GameStats } from "@/lib/game-engine";
import { H, W } from "@/lib/rocas/constants";
import { createRocasGame } from "@/lib/rocas/engine";

export function RocasScreen({ paused, onStats, onGameOver }: GameScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameInstance | null>(null);

  // El motor vive todo el montaje; estas funciones siempre ven las props más recientes.
  const handleStats = useEffectEvent((stats: GameStats) => onStats(stats));
  const handleGameOver = useEffectEvent((finalScore: number) => onGameOver(finalScore));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Backing store a resolución de dispositivo; el motor dibuja en coordenadas lógicas 800×600.
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);

    const game = createRocasGame(canvas, { onStats: handleStats, onGameOver: handleGameOver });
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (paused) gameRef.current?.pause();
    else gameRef.current?.resume();
  }, [paused]);

  return <canvas ref={canvasRef} className="game-canvas" width={W} height={H} aria-label="ROCAS" />;
}
