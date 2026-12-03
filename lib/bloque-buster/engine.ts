// Motor de BLOQUE BUSTER: port de references/started-games/04-arkanoid/game.js (SPEC 08).
// Trabaja en las coordenadas del original (448×512); el dibujo desplaza el campo al mundo 640×480.

import {
  BALL_SIZE,
  BLOCK_H,
  BLOCK_POINTS,
  BLOCK_W,
  COLS,
  HEIGHT,
  HUD_HEIGHT,
  MAX_BOUNCE_ANGLE,
  MAX_DT,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_W,
  PADDLE_Y,
  START_LIVES,
  WALL_TOP,
  WIDTH,
} from "@/lib/bloque-buster/constants";
import { BLOCK_CHARS, LEVELS, type BlockColor } from "@/lib/bloque-buster/levels";
import { EXPLOSION_DURATION } from "@/lib/bloque-buster/sprites";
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

  // ── Bucle y ciclo de vida ───────────────────────────────────────────────────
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
    clearInput();
  }

  function destroy() {
    pause();
    destroyed = true;
  }

  // Pendiente del paso 3: input (teclado, ratón, blur), carga del spritesheet y dibujo.
  void canvas;
  void launchBall;

  loadLevel(0);
  emitStats();
  resume();

  return { pause, resume, destroy };
}
