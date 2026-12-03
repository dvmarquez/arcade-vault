// Motor de BLOQUE BUSTER: port de references/started-games/04-arkanoid/game.js (SPEC 08).
// Trabaja en las coordenadas del original (448×512); el dibujo desplaza el campo al mundo 640×480.

import {
  BALL_SIZE,
  BAND_BG,
  BG,
  BLOCK_H,
  BLOCK_POINTS,
  BLOCK_W,
  BORDER,
  COLS,
  FIELD_X,
  FIELD_Y,
  H,
  HEIGHT,
  HINT_COLOR,
  HINT_FONT,
  HINT_TEXT,
  HINT_Y,
  HUD_HEIGHT,
  MAX_BOUNCE_ANGLE,
  MAX_DT,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_W,
  PADDLE_Y,
  START_LIVES,
  W,
  WALL_TOP,
  WIDTH,
} from "@/lib/bloque-buster/constants";
import { BLOCK_CHARS, LEVELS, type BlockColor } from "@/lib/bloque-buster/levels";
import {
  EXPLOSION_DURATION,
  EXPLOSION_FRAMES,
  SPRITES,
  SPRITESHEET_SRC,
  type SpriteRect,
} from "@/lib/bloque-buster/sprites";
import type { GameCallbacks, GameInstance, GameStats } from "@/lib/game-engine";

interface Block {
  x: number;
  y: number;
  color: BlockColor;
  alive: boolean;
}

interface Explosion {
  x: number;
  y: number;
  color: BlockColor;
  /** ms */
  elapsed: number;
}

const KEY_LEFT = new Set(["ArrowLeft", "KeyA"]);
const KEY_RIGHT = new Set(["ArrowRight", "KeyD"]);
/** Teclas que hacen scroll: preventDefault solo sin pausa y con la partida en curso. */
const NO_SCROLL_KEYS = new Set(["ArrowLeft", "ArrowRight", "Space"]);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
}

/** Genera los bloques a partir de las filas ASCII de un nivel ('.' = hueco). */
function createBlocks(rows: readonly string[]): Block[] {
  const blocks: Block[] = [];
  rows.forEach((line, row) => {
    for (let col = 0; col < COLS; col++) {
      const color = BLOCK_CHARS[line[col]];
      if (color) blocks.push({ x: col * BLOCK_W, y: WALL_TOP + row * BLOCK_H, color, alive: true });
    }
  });
  return blocks;
}

export function createBloqueBusterGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = ctxOrNull;

  // ── Estado de la partida ────────────────────────────────────────────────────
  let levelIndex = 0; // índice en LEVELS; el HUD recibe levelIndex + 1
  let score = 0;
  let lives = START_LIVES;
  const paddle = { x: (WIDTH - PADDLE_W) / 2 }; // esquina superior izquierda; y fija en PADDLE_Y
  const ball = { x: 0, y: 0, vx: 0, vy: 0, stuck: true };
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  const input = { left: false, right: false, mouseX: null as number | null };
  let state: "playing" | "over" = "playing";

  // ── Lógica (misma que el original) ──────────────────────────────────────────
  /** Carga un nivel: genera su muro, vacía las explosiones, centra la paleta y pega la pelota. */
  function loadLevel(index: number) {
    levelIndex = index;
    blocks = createBlocks(LEVELS[index].rows);
    explosions = [];
    paddle.x = (WIDTH - PADDLE_W) / 2;
    stickBall();
  }

  function updatePaddle(dt: number) {
    // El ratón coloca la paleta centrada en el cursor; se consume para que el teclado siga funcionando.
    if (input.mouseX !== null) {
      paddle.x = input.mouseX - PADDLE_W / 2;
      input.mouseX = null;
    }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    paddle.x += dir * PADDLE_SPEED * dt;
    paddle.x = Math.max(0, Math.min(WIDTH - PADDLE_W, paddle.x));
  }

  function placeBallOnPaddle() {
    ball.x = paddle.x + PADDLE_W / 2 - BALL_SIZE / 2;
    ball.y = PADDLE_Y - BALL_SIZE;
  }

  function stickBall() {
    ball.stuck = true;
    ball.vx = 0;
    ball.vy = 0;
    placeBallOnPaddle();
  }

  function loseLife() {
    lives--;
    stickBall();
    if (lives === 0) endGame();
  }

  function launchBall() {
    if (!ball.stuck) return;
    ball.stuck = false;
    ball.vx = 0;
    ball.vy = -LEVELS[levelIndex].speed;
  }

  function updateBall(dt: number) {
    if (ball.stuck) {
      placeBallOnPaddle();
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Paredes: se recoloca la pelota dentro y se fuerza el signo de la velocidad.
    if (ball.x < 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + BALL_SIZE > WIDTH) {
      ball.x = WIDTH - BALL_SIZE;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y < HUD_HEIGHT) {
      ball.y = HUD_HEIGHT;
      ball.vy = Math.abs(ball.vy);
    }

    collideBlocks();
    if (!blocks.some((b) => b.alive)) {
      // Nivel limpio: el siguiente se carga al instante; tras el último, fin de partida.
      if (levelIndex < LEVELS.length - 1) loadLevel(levelIndex + 1);
      else endGame();
      return;
    }
    bounceOnPaddle();

    if (ball.y > HEIGHT) loseLife();
  }

  /** Colisión AABB: como máximo un bloque por actualización, rebote por el eje de menor solapamiento. */
  function collideBlocks() {
    const block = blocks.find(
      (b) =>
        b.alive &&
        ball.x < b.x + BLOCK_W &&
        ball.x + BALL_SIZE > b.x &&
        ball.y < b.y + BLOCK_H &&
        ball.y + BALL_SIZE > b.y,
    );
    if (!block) return;

    const overlapX = Math.min(ball.x + BALL_SIZE - block.x, block.x + BLOCK_W - ball.x);
    const overlapY = Math.min(ball.y + BALL_SIZE - block.y, block.y + BLOCK_H - ball.y);
    const fromLeft = ball.x + BALL_SIZE / 2 < block.x + BLOCK_W / 2;
    const fromAbove = ball.y + BALL_SIZE / 2 < block.y + BLOCK_H / 2;

    if (overlapX < overlapY) {
      ball.x = fromLeft ? block.x - BALL_SIZE : block.x + BLOCK_W;
      ball.vx = fromLeft ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    } else {
      ball.y = fromAbove ? block.y - BALL_SIZE : block.y + BLOCK_H;
      ball.vy = fromAbove ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    }

    block.alive = false;
    score += BLOCK_POINTS;
    explosions.push({ x: block.x, y: block.y, color: block.color, elapsed: 0 });
  }

  /** Rebote en la paleta: ángulo según el punto de impacto (-1 izquierda, +1 derecha), velocidad del nivel. */
  function bounceOnPaddle() {
    if (ball.vy <= 0) return;
    const overlaps =
      ball.x < paddle.x + PADDLE_W &&
      ball.x + BALL_SIZE > paddle.x &&
      ball.y < PADDLE_Y + PADDLE_H &&
      ball.y + BALL_SIZE > PADDLE_Y;
    if (!overlaps) return;

    const offset = ball.x + BALL_SIZE / 2 - (paddle.x + PADDLE_W / 2);
    const hit = Math.max(-1, Math.min(1, offset / (PADDLE_W / 2)));
    const angle = hit * MAX_BOUNCE_ANGLE;
    const speed = LEVELS[levelIndex].speed;
    ball.vx = speed * Math.sin(angle);
    ball.vy = -speed * Math.cos(angle);
    ball.y = PADDLE_Y - BALL_SIZE;
  }

  function updateExplosions(dt: number) {
    for (const ex of explosions) ex.elapsed += dt * 1000;
    explosions = explosions.filter((ex) => ex.elapsed < EXPLOSION_DURATION);
  }

  function update(dt: number) {
    updateExplosions(dt);
    if (state !== "playing") return;
    updatePaddle(dt);
    updateBall(dt);
  }

  // ── Callbacks ───────────────────────────────────────────────────────────────
  let lastStats: GameStats | null = null;

  function emitStats() {
    const level = levelIndex + 1;
    if (lastStats && lastStats.score === score && lastStats.level === level && lastStats.lives === lives) return;
    lastStats = { score, level, lives };
    callbacks.onStats(lastStats);
  }

  function endGame() {
    if (state === "over") return;
    state = "over";
    emitStats();
    callbacks.onGameOver(score);
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  /** Solo se reacciona jugando y sin pausa. */
  function accepting() {
    return running && state === "playing";
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!accepting() || isTypingTarget(e.target)) return;
    if (e.code === "Space") launchBall();
    else if (KEY_LEFT.has(e.code)) input.left = true;
    else if (KEY_RIGHT.has(e.code)) input.right = true;
    if (NO_SCROLL_KEYS.has(e.code)) e.preventDefault();
  }

  // Soltar una tecla siempre es seguro: así no queda pegada si el keyup llega en pausa.
  function onKeyUp(e: KeyboardEvent) {
    if (KEY_LEFT.has(e.code)) input.left = false;
    else if (KEY_RIGHT.has(e.code)) input.right = false;
  }

  /** El keyup puede perderse sin foco: se sueltan las teclas (la pausa es de GamePlayer). */
  function onBlur() {
    input.left = false;
    input.right = false;
  }

  /** X del cursor: del tamaño mostrado (escalado por CSS) al mundo, y del mundo al campo. */
  function onMouseMove(e: MouseEvent) {
    if (!accepting()) return;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (W / rect.width) - FIELD_X;
  }

  function onMouseDown() {
    if (accepting()) launchBall();
  }

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  // Sin canvas intermedio: se dibuja directamente desde la imagen cargada.
  const sheet = new Image();
  let sheetLoaded = false;

  function drawRect(rect: SpriteRect, x: number, y: number, w: number, h: number) {
    ctx.drawImage(sheet, rect.sx, rect.sy, rect.sw, rect.sh, x, y, w, h);
  }

  /** Bandas laterales y borde junto al campo (las paredes), en coordenadas del mundo. */
  function drawFrame() {
    ctx.fillStyle = BAND_BG;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = BG;
    ctx.fillRect(FIELD_X, 0, WIDTH, H);
    ctx.strokeStyle = BORDER;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(FIELD_X - 1, 0);
    ctx.lineTo(FIELD_X - 1, H);
    ctx.moveTo(FIELD_X + WIDTH + 1, 0);
    ctx.lineTo(FIELD_X + WIDTH + 1, H);
    ctx.stroke();
  }

  /** Campo en coordenadas del original: bloques, explosiones, paleta, pelota y ayuda de lanzamiento. */
  function drawField() {
    for (const b of blocks) {
      if (b.alive) drawRect(SPRITES.blocks[b.color], b.x, b.y, BLOCK_W, BLOCK_H);
    }
    const frameTime = EXPLOSION_DURATION / 4;
    for (const ex of explosions) {
      const frames = EXPLOSION_FRAMES[ex.color];
      const index = Math.min(frames.length - 1, Math.floor(ex.elapsed / frameTime));
      drawRect(frames[index], ex.x, ex.y, BLOCK_W, BLOCK_H);
    }
    drawRect(SPRITES.paddle, paddle.x, PADDLE_Y, PADDLE_W, PADDLE_H);
    drawRect(SPRITES.ball, ball.x, ball.y, BALL_SIZE, BALL_SIZE);

    if (ball.stuck && state === "playing") {
      ctx.fillStyle = HINT_COLOR;
      ctx.font = HINT_FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(HINT_TEXT, WIDTH / 2, HINT_Y);
    }
  }

  function draw() {
    drawFrame();
    ctx.save();
    ctx.beginPath();
    ctx.rect(FIELD_X, 0, WIDTH, H);
    ctx.clip();
    ctx.translate(FIELD_X, FIELD_Y);
    drawField();
    ctx.restore();
  }

  // ── Bucle y ciclo de vida ───────────────────────────────────────────────────
  let wanted = false; // la plataforma quiere el juego en marcha (resume sin pause posterior)
  let running = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime: number | null = null;

  /** Suelta las teclas y descarta la X de ratón pendiente. */
  function clearInput() {
    input.left = false;
    input.right = false;
    input.mouseX = null;
  }

  function loop(ts: number) {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, MAX_DT);
    lastTime = ts;
    update(dt);
    emitStats();
    draw();
    if (running && state === "playing") rafId = requestAnimationFrame(loop);
  }

  /** El bucle solo corre con el spritesheet cargado. */
  function start() {
    if (running || destroyed || !wanted || !sheetLoaded || state !== "playing") return;
    running = true;
    lastTime = null; // primer frame con dt = 0: sin salto de tiempo
    rafId = requestAnimationFrame(loop);
  }

  function resume() {
    wanted = true;
    start();
  }

  function pause() {
    wanted = false;
    running = false;
    cancelAnimationFrame(rafId);
    clearInput();
  }

  function destroy() {
    pause();
    destroyed = true;
    sheet.onload = null;
    sheet.onerror = null;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    canvas.removeEventListener("mousemove", onMouseMove);
    canvas.removeEventListener("mousedown", onMouseDown);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mousedown", onMouseDown);

  sheet.onload = () => {
    if (destroyed) return;
    sheetLoaded = true;
    draw();
    start();
  };
  sheet.onerror = () => console.error(`No se pudo cargar el spritesheet: ${SPRITESHEET_SRC}`);
  sheet.src = SPRITESHEET_SRC;

  loadLevel(0);
  emitStats();
  resume();

  return { pause, resume, destroy };
}
