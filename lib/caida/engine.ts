// Motor de CAÍDA, portado de references/started-games/03-tetris/game.js.
// Todo el estado vive en el cierre de createCaidaGame: dos instancias no comparten nada.

import type { GameCallbacks, GameInstance, GameStats } from "@/lib/game-engine";
import {
  BG,
  BLOCK,
  BOARD_X,
  BOARD_Y,
  BORDER,
  COLORS,
  COLS,
  DROP_BASE,
  DROP_MIN,
  DROP_STEP,
  FONT,
  GHOST_ALPHA,
  GRID,
  H,
  HARD_DROP_POINTS,
  KICKS,
  LABEL_COLOR,
  LINE_SCORES,
  LINES_PER_LEVEL,
  LINES_X,
  LINES_Y,
  MAX_DT,
  NEON_FILL_ALPHA,
  NEON_GLOW,
  NEON_INSET,
  NEON_LINE,
  NEXT_SIZE,
  NEXT_X,
  NEXT_Y,
  PIECES,
  ROWS,
  SOFT_DROP_POINTS,
  VALUE_COLOR,
  W,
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

const NO_SCROLL_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"]);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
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
    emitStats();
    callbacks.onGameOver(score);
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  // Una acción por keydown, incluidas las autorrepeticiones del teclado (como el original).
  function onKeyDown(e: KeyboardEvent) {
    if (!running || state !== "playing" || isTypingTarget(e.target)) return;
    switch (e.code) {
      case "ArrowLeft":
        move(-1);
        break;
      case "ArrowRight":
        move(1);
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        hardDrop();
        break;
      default:
        return;
    }
    if (NO_SCROLL_KEYS.has(e.code)) e.preventDefault();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  /** Celda de la skin neón: contorno con glow y relleno translúcido. */
  function drawCell(px: number, py: number, type: Cell, alpha = 1) {
    const color = COLORS[type];
    if (!color) return;
    const s = BLOCK - NEON_INSET * 2;
    ctx.globalAlpha = alpha;
    ctx.shadowColor = color;
    ctx.shadowBlur = NEON_GLOW;
    ctx.strokeStyle = color;
    ctx.lineWidth = NEON_LINE;
    ctx.strokeRect(px + NEON_INSET, py + NEON_INSET, s, s);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * NEON_FILL_ALPHA;
    ctx.fillRect(px + NEON_INSET, py + NEON_INSET, s, s);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  function drawShape(shape: Shape, ox: number, oy: number, alpha = 1) {
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c]) drawCell(ox + c * BLOCK, oy + r * BLOCK, shape[r][c], alpha);
  }

  function drawBoard() {
    const bw = COLS * BLOCK;
    const bh = ROWS * BLOCK;

    ctx.strokeStyle = GRID;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK, BOARD_Y + bh);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK);
      ctx.lineTo(BOARD_X + bw, BOARD_Y + r * BLOCK);
    }
    ctx.stroke();

    ctx.strokeStyle = BORDER;
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X - 1, BOARD_Y - 1, bw + 2, bh + 2);

    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) drawCell(BOARD_X + c * BLOCK, BOARD_Y + r * BLOCK, board[r][c]);

    const px = BOARD_X + current.x * BLOCK;
    drawShape(current.shape, px, BOARD_Y + ghostY() * BLOCK, GHOST_ALPHA);
    drawShape(current.shape, px, BOARD_Y + current.y * BLOCK);
  }

  function drawLabel(text: string, x: number, y: number) {
    ctx.fillStyle = LABEL_COLOR;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(text, x, y);
  }

  function drawNext() {
    drawLabel("SIGUIENTE", NEXT_X, NEXT_Y - 10);
    const left = NEXT_X - NEXT_SIZE / 2;
    ctx.strokeStyle = BORDER;
    ctx.lineWidth = 2;
    ctx.strokeRect(left, NEXT_Y, NEXT_SIZE, NEXT_SIZE);
    // Centrada en una caja de 4×4 celdas, como el original.
    const shape = next.shape;
    const offX = Math.floor((4 - shape[0].length) / 2);
    const offY = Math.floor((4 - shape.length) / 2);
    drawShape(shape, left + offX * BLOCK, NEXT_Y + offY * BLOCK);
  }

  function drawLines() {
    drawLabel("LÍNEAS", LINES_X, LINES_Y - 10);
    ctx.fillStyle = VALUE_COLOR;
    ctx.font = `bold 32px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(String(lines), LINES_X, LINES_Y);
  }

  function draw() {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    drawBoard();
    drawNext();
    drawLines();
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
    window.removeEventListener("keydown", onKeyDown);
  }

  window.addEventListener("keydown", onKeyDown);

  emitStats();
  draw();
  resume();

  return { pause, resume, destroy };
}
