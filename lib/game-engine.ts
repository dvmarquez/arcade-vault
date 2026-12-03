// Contrato común entre los motores de juego (canvas) y la plataforma (React).
// Solo tipos: cada juego real implementa `createXGame(canvas, callbacks) => GameInstance`.

export interface GameStats {
  score: number;
  level: number;
  /** Ausente = el juego no tiene vidas y el HUD oculta el bloque. */
  lives?: number;
}

export interface GameCallbacks {
  /** Solo cuando algún valor cambia, nunca cada frame. */
  onStats: (stats: GameStats) => void;
  /** Una vez, al terminar la partida. */
  onGameOver: (finalScore: number) => void;
}

export interface GameInstance {
  /** Detiene el bucle y limpia las teclas pulsadas. */
  pause(): void;
  /** Reanuda con dt = 0 en el primer frame. */
  resume(): void;
  /** Cancela el bucle y quita todos los listeners. */
  destroy(): void;
}
