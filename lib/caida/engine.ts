// Motor de CAÍDA, portado de references/started-games/03-tetris/game.js.
// Todo el estado vive en el cierre de createCaidaGame: dos instancias no comparten nada.

import type { GameCallbacks, GameInstance, GameStats } from "@/lib/game-engine";
import {
  COLS,
  DROP_BASE,
  DROP_MIN,
  DROP_STEP,
  HARD_DROP_POINTS,
  KICKS,
  LINE_SCORES,
  LINES_PER_LEVEL,
  MAX_DT,
  PIECES,
  ROWS,
  SOFT_DROP_POINTS,
} from "@/lib/caida/constants";

type Cell = number; // 0 = vacía; 1..9 = índice de pieza/color
type Shape = Cell[][];
interface Piece {
  type: number;
  shape: Shape;
  x: number;
  y: number;
}

function createBoard(): Cell[][] {
  return Array.from({ length: ROWS }, () => new Array<Cell>(COLS).fill(0));
}

function randomPiece(): Piece {
  const type = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
  const shape = PIECES[type]!.map((row) => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function rotateCW(shape: Shape): Shape {
  const rows = shape.length;
  const cols = shape[0].length;
  const result: Shape = Array.from({ length: cols }, () => new Array<Cell>(rows).fill(0));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}

/** Intervalo de caída automática del nivel, en segundos. */
function dropInterval(level: number): number {
  return Math.max(DROP_MIN, DROP_BASE - (level - 1) * DROP_STEP);
}

export function createCaidaGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = ctxOrNull;

  // ── Estado de la partida ────────────────────────────────────────────────────
  const board: Cell[][] = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropAccum = 0; // segundos acumulados hacia la siguiente caída
  let state: "playing" | "over" = "playing";

  function collide(shape: Shape, ox: number, oy: number): boolean {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function move(dx: number) {
    if (!collide(current.shape, current.x + dx, current.y)) current.x += dx;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of KICKS) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }

  function merge() {
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c]) board[current.y + r][current.x + c] = current.shape[r][c];
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array<Cell>(COLS).fill(0));
        cleared++;
        r++; // revisa de nuevo la fila que acaba de bajar
      }
    }
    if (cleared) {
      lines += cleared;
      score += (LINE_SCORES[cleared] ?? 0) * level;
      level = 1 + Math.floor(lines / LINES_PER_LEVEL);
    }
  }

  function ghostY(): number {
    let gy = current.y;
    while (!collide(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }

  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) endGame();
  }

  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }

  function softDrop() {
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      score += SOFT_DROP_POINTS;
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    const gy = ghostY();
    score += (gy - current.y) * HARD_DROP_POINTS;
    current.y = gy;
    lockPiece();
  }

  /** Caída automática: acumula dt y baja una fila al superar el intervalo del nivel. */
  function update(dt: number) {
    if (state !== "playing") return;
    dropAccum += dt;
    if (dropAccum >= dropInterval(level)) {
      dropAccum = 0;
      if (!collide(current.shape, current.x, current.y + 1)) current.y++;
      else lockPiece();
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
    callbacks.onGameOver(score);
  }

  // ── Dibujo (Paso 4) ─────────────────────────────────────────────────────────
  function draw() {
    void ctx;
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
    emitStats();
    draw();
    if (running && state === "playing") rafId = requestAnimationFrame(loop);
  }

  function resume() {
    if (running || destroyed || state !== "playing") return;
    running = true;
    lastTime = null; // primer frame con dt = 0: sin salto de tiempo
    rafId = requestAnimationFrame(loop);
  }

  function pause() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function destroy() {
    pause();
    destroyed = true;
  }

  // Acciones de input, conectadas en el Paso 4.
  void [move, tryRotate, softDrop, hardDrop];

  emitStats();
  draw();
  resume();

  return { pause, resume, destroy };
}
