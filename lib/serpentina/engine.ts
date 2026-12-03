// Motor de SERPENTINA, juego original diseñado en SPEC 09.
// Todo el estado vive en el cierre de createSerpentinaGame: dos instancias no comparten nada.
// La serpiente avanza por pasos discretos: el tiempo se acumula y cada 1 / velocidad s se da un paso.

import type { GameCallbacks, GameInstance, GameStats } from "@/lib/game-engine";
import {
  BASE_SPEED,
  BG,
  COLS,
  FOOD_POINTS,
  FOODS_PER_LEVEL,
  GROW_PER_FOOD,
  H,
  MAX_DT,
  MAX_SPEED,
  ROWS,
  SPEED_PER_LEVEL,
  START_DIR,
  START_HEAD,
  START_LENGTH,
  TURN_QUEUE,
  W,
} from "@/lib/serpentina/constants";

type Dir = "up" | "down" | "left" | "right";
/** 0 ≤ x < COLS, 0 ≤ y < ROWS. */
interface Cell {
  x: number;
  y: number;
}

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };

/** Velocidad del nivel, en celdas/s. */
function speed(level: number): number {
  return Math.min(BASE_SPEED + (level - 1) * SPEED_PER_LEVEL, MAX_SPEED);
}

export function createSerpentinaGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = ctxOrNull;

  // ── Estado de la partida ────────────────────────────────────────────────────
  /** snake[0] es la cabeza; el cuerpo se extiende hacia la izquierda. */
  const snake: Cell[] = Array.from({ length: START_LENGTH }, (_, i) => ({ x: START_HEAD.x - i, y: START_HEAD.y }));
  let dir: Dir = START_DIR;
  /** Giros pendientes, como máximo TURN_QUEUE. */
  const turns: Dir[] = [];
  /** Celdas que aún tiene que crecer: mientras sea > 0 la cola no avanza. */
  let grow = 0;
  let food: Cell = { x: 0, y: 0 };
  let eaten = 0;
  let level = 1;
  let score = 0;
  let stepAcc = 0; // s acumulados hacia el siguiente paso
  let time = 0; // s de juego (para el pulso de la comida; se congela en pausa)
  let state: "waiting" | "playing" | "over" = "waiting";

  /** Coloca la comida en una celda libre al azar; devuelve false si no queda ninguna. */
  function placeFood(): boolean {
    const occupied = new Set(snake.map((c) => c.y * COLS + c.x));
    const free: Cell[] = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!occupied.has(y * COLS + x)) free.push({ x, y });
    if (free.length === 0) return false;
    food = free[Math.floor(Math.random() * free.length)];
    return true;
  }

  /**
   * Encola un giro validándolo contra el último giro pendiente (o contra dir si no hay ninguno).
   * En espera, el primer giro válido pone la serpiente en marcha.
   */
  function queueTurn(next: Dir) {
    if (state === "over" || turns.length >= TURN_QUEUE) return;
    const last = turns.length > 0 ? turns[turns.length - 1] : dir;
    if (next === last || next === OPPOSITE[last]) return;
    turns.push(next);
    if (state === "waiting") {
      state = "playing";
      stepAcc = 0; // el primer paso llega 1 / velocidad s después
    }
  }

  /** Un paso: gira, avanza la cabeza una celda y resuelve colisiones y comida. */
  function step() {
    const turn = turns.shift();
    if (turn) dir = turn;

    const head = snake[0];
    const next: Cell = { x: head.x + DELTA[dir].x, y: head.y + DELTA[dir].y };
    if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
      endGame();
      return;
    }

    const eating = next.x === food.x && next.y === food.y;
    if (eating) grow += GROW_PER_FOOD;
    // La celda que libera la cola en este paso cuenta como libre, salvo que la serpiente esté creciendo.
    const tailMoves = grow === 0;
    const body = tailMoves ? snake.length - 1 : snake.length;
    for (let i = 0; i < body; i++) {
      if (snake[i].x === next.x && snake[i].y === next.y) {
        endGame();
        return;
      }
    }

    snake.unshift(next);
    if (tailMoves) snake.pop();
    else grow--;

    if (eating) {
      score += FOOD_POINTS * level;
      eaten++;
      level = 1 + Math.floor(eaten / FOODS_PER_LEVEL);
      emitStats();
      if (!placeFood()) endGame();
    }
  }

  function update(dt: number) {
    time += dt;
    if (state !== "playing") return;
    stepAcc += dt;
    // El acumulador puede dar varios pasos en un frame: se ejecutan en orden hasta que la partida termine.
    while (state === "playing" && stepAcc >= 1 / speed(level)) {
      stepAcc -= 1 / speed(level);
      step();
    }
  }

  // ── Callbacks ───────────────────────────────────────────────────────────────
  let lastStats: GameStats | null = null;

  function emitStats() {
    if (lastStats && lastStats.score === score && lastStats.level === level) return;
    lastStats = { score, level };
    callbacks.onStats(lastStats);
  }

  function endGame() {
    if (state === "over") return;
    state = "over";
    emitStats();
    callbacks.onGameOver(score);
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  // Provisional: el dibujo completo llega en el paso 3.
  function draw() {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
  }

  // ── Bucle y ciclo de vida ───────────────────────────────────────────────────
  let running = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime: number | null = null;

  function loop(ts: number) {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    update(dt);
    draw();
    if (running && state !== "over") rafId = requestAnimationFrame(loop);
  }

  function resume() {
    if (running || destroyed || state === "over") return;
    running = true;
    lastTime = null; // primer frame con dt = 0: sin salto de tiempo
    rafId = requestAnimationFrame(loop);
  }

  function pause() {
    running = false;
    cancelAnimationFrame(rafId);
    turns.length = 0; // un giro pulsado justo antes de pausar no se aplica al reanudar
  }

  function destroy() {
    pause();
    destroyed = true;
  }

  placeFood();
  emitStats();
  draw();
  resume();

  return { pause, resume, destroy };
}
