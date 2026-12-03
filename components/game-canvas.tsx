"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { GameScreenProps } from "@/components/game-player";
import type { GameCallbacks, GameInstance, GameStats } from "@/lib/game-engine";

interface GameCanvasProps extends GameScreenProps {
  /** Función de módulo (estable): el motor se crea una vez por montaje. */
  create: (canvas: HTMLCanvasElement, callbacks: GameCallbacks) => GameInstance;
  /** Ancho del mundo lógico. */
  width: number;
  /** Alto del mundo lógico. */
  height: number;
  /** aria-label del canvas. */
  label: string;
}

// Pantalla canvas común a todos los motores: backing store por DPR, ciclo de vida y pausa.
export function GameCanvas({ paused, onStats, onGameOver, create, width, height, label }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GameInstance | null>(null);

  // El motor vive todo el montaje; estas funciones siempre ven las props más recientes.
  const handleStats = useEffectEvent((stats: GameStats) => onStats(stats));
  const handleGameOver = useEffectEvent((finalScore: number) => onGameOver(finalScore));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Backing store a resolución de dispositivo; el motor dibuja en coordenadas lógicas.
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);

    const game = create(canvas, { onStats: handleStats, onGameOver: handleGameOver });
    gameRef.current = game;
    return () => {
      game.destroy();
      gameRef.current = null;
    };
  }, [create, width, height]);

  useEffect(() => {
    if (paused) gameRef.current?.pause();
    else gameRef.current?.resume();
  }, [paused]);

  return <canvas ref={canvasRef} className="game-canvas" width={width} height={height} aria-label={label} />;
}
