// Motor de ROCAS, portado de references/started-games/02-asteroids/game.js.
// Todo el estado vive en el cierre de createRocasGame: dos instancias no comparten nada.
// Puntuación, vidas, nivel y fin de partida se notifican a la plataforma por callbacks;
// el canvas solo dibuja el juego, los power-ups activos y la bomba nova.

import type { GameCallbacks, GameInstance, GameStats } from "@/lib/game-engine";
import {
  H,
  HYPER_DURATION,
  NOVA_CHANCE,
  NOVA_FX_DURATION,
  POINTS,
  POWERUP_MAX_KILLS,
  POWERUP_MIN_KILLS,
  POWERUP_STYLE,
  POWERUP_TYPES,
  SHIELD_DURATION,
  SLOW_DURATION,
  SLOW_FACTOR,
  START_ASTEROIDS,
  START_LIVES,
  TRIPLE_DURATION,
  W,
  type PowerUpType,
} from "./constants";
import { Asteroid, Bullet, Particle, PowerUp, Ship, dist, rand, randInt } from "./entities";

type State = "playing" | "dead" | "gameover";

const GAME_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyB"]);
const NO_SCROLL_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
}

export function createRocasGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance {
  const ctxOrNull = canvas.getContext("2d");
  if (!ctxOrNull) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = ctxOrNull;

  // ── Input ───────────────────────────────────────────────────────────────────
  const keys: Record<string, boolean> = {};
  const justPressed: Record<string, boolean> = {};

  function pressed(code: string): boolean {
    const val = justPressed[code];
    justPressed[code] = false;
    return !!val;
  }

  function clearKeys() {
    for (const k in keys) delete keys[k];
    for (const k in justPressed) delete justPressed[k];
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!running || !GAME_KEYS.has(e.code) || isTypingTarget(e.target)) return;
    justPressed[e.code] = !keys[e.code];
    keys[e.code] = true;
    if (NO_SCROLL_KEYS.has(e.code)) e.preventDefault();
  }

  function onKeyUp(e: KeyboardEvent) {
    keys[e.code] = false;
  }

  // ── Estado de la partida ────────────────────────────────────────────────────
  const ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUps: PowerUp[] = [];
  // Por tipo: asteroides por destruir hasta que aparezca el power-up (1 de cada tipo por nivel).
  let powerUpCountdowns: Partial<Record<PowerUpType, number>> = {};
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let state: State = "playing";
  let deadTimer = 0;
  let novaFx: { x: number; y: number; t: number } | null = null;

  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function resetPowerUps() {
    powerUps = [];
    powerUpCountdowns = {};
    for (const type of POWERUP_TYPES)
      if (type !== "nova" || Math.random() < NOVA_CHANCE)
        powerUpCountdowns[type] = randInt(POWERUP_MIN_KILLS, POWERUP_MAX_KILLS);
  }

  function nextLevel() {
    level++;
    bullets = [];
    resetPowerUps();
    ship.reset();
    spawnAsteroids(3 + level);
  }

  // dt efectivo de los asteroides (más lento con el power-up de cámara lenta)
  const asteroidDt = (dt: number) => (ship.slowTimer > 0 ? dt * SLOW_FACTOR : dt);

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    ship.nova = false;
    lives--;
    if (lives <= 0) {
      state = "gameover";
      callbacks.onGameOver(score);
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }

  // ── Stats hacia la plataforma (solo cuando cambian) ─────────────────────────
  let lastStats: GameStats | null = null;

  function emitStats() {
    const stats: GameStats = { score, lives: Math.max(lives, 0), level };
    if (
      lastStats &&
      lastStats.score === stats.score &&
      lastStats.lives === stats.lives &&
      lastStats.level === stats.level
    )
      return;
    lastStats = stats;
    callbacks.onStats(stats);
  }

  function updateParticles(dt: number) {
    particles.forEach((p) => p.update(dt));
    particles = particles.filter((p) => !p.dead);
  }

  // ── Update ──────────────────────────────────────────────────────────────────
  function update(dt: number) {
    if (novaFx && (novaFx.t -= dt) <= 0) novaFx = null;

    // Fin de partida: la plataforma muestra su modal; aquí solo terminan las partículas.
    if (state === "gameover") {
      updateParticles(dt);
      return;
    }

    if (state === "dead") {
      deadTimer -= dt;
      updateParticles(dt);
      asteroids.forEach((a) => a.update(asteroidDt(dt)));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }

    // Disparar
    if (pressed("Space")) bullets.push(...ship.tryShoot());

    // Bomba nova: destruye todos los asteroides en pantalla (sin dividirlos)
    if (pressed("KeyB") && ship.nova) {
      ship.nova = false;
      novaFx = { x: ship.x, y: ship.y, t: NOVA_FX_DURATION };
      for (const a of asteroids) {
        a.dead = true;
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5);
      }
      asteroids = asteroids.filter((a) => !a.dead);
    }

    ship.update(dt, { left: !!keys.ArrowLeft, right: !!keys.ArrowRight, thrust: !!keys.ArrowUp });
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(asteroidDt(dt)));
    powerUps.forEach((p) => p.update(dt));
    updateParticles(dt);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs power-up
    for (const p of powerUps) {
      if (dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        if (p.type === "nova") ship.nova = true;
        else if (p.type === "shield") ship.shieldTimer = SHIELD_DURATION;
        else if (p.type === "slow") ship.slowTimer = SLOW_DURATION;
        else if (p.type === "hyper") ship.hyperTimer = HYPER_DURATION;
        else ship.tripleTimer = TRIPLE_DURATION;
      }
    }
    powerUps = powerUps.filter((p) => !p.dead);

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          for (const type of POWERUP_TYPES) {
            const left = powerUpCountdowns[type];
            if (left !== undefined && left > 0) {
              powerUpCountdowns[type] = left - 1;
              if (left - 1 === 0) powerUps.push(new PowerUp(a.x, a.y, type));
            }
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          if (ship.shieldTimer > 0) {
            // El escudo absorbe el golpe; breve invulnerabilidad para no recibir otro al instante
            ship.shieldTimer = 0;
            ship.invincible = 1;
            explode(ship.x, ship.y, 8);
          } else killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (state === "playing" && asteroids.length === 0) nextLevel();
  }

  // ── Draw ────────────────────────────────────────────────────────────────────
  function drawTimerBar(label: string, timer: number, max: number, y: number, color: string) {
    const BAR_W = 120;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(`${label}  ${Math.ceil(timer)}s`, W / 2, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(W / 2 - BAR_W / 2, y + 8, BAR_W, 6);
    ctx.fillStyle = color;
    ctx.fillRect(W / 2 - BAR_W / 2, y + 8, BAR_W * (timer / max), 6);
  }

  // Solo power-ups: puntuación, nivel y vidas los muestra el HUD de la plataforma.
  function drawHUD() {
    ctx.font = "15px monospace";
    let y = 26;
    if (ship.tripleTimer > 0) {
      drawTimerBar("DISPARO TRIPLE", ship.tripleTimer, TRIPLE_DURATION, y, POWERUP_STYLE.triple.color);
      y += 34;
    }
    if (ship.shieldTimer > 0) {
      drawTimerBar("ESCUDO", ship.shieldTimer, SHIELD_DURATION, y, POWERUP_STYLE.shield.color);
      y += 34;
    }
    if (ship.slowTimer > 0) {
      drawTimerBar("CÁMARA LENTA", ship.slowTimer, SLOW_DURATION, y, POWERUP_STYLE.slow.color);
      y += 34;
    }
    if (ship.hyperTimer > 0) {
      drawTimerBar("HIPERPROPULSIÓN", ship.hyperTimer, HYPER_DURATION, y, POWERUP_STYLE.hyper.color);
      y += 34;
    }
    if (ship.nova) {
      ctx.fillStyle = POWERUP_STYLE.nova.color;
      ctx.textAlign = "center";
      ctx.fillText("BOMBA NOVA [B]", W / 2, y);
    }
  }

  function drawNovaFx(fx: { x: number; y: number; t: number }) {
    const p = 1 - fx.t / NOVA_FX_DURATION; // 0 → 1
    const fade = 1 - p;

    // Destello blanco que se disipa
    ctx.fillStyle = `rgba(255,255,255,${(fade * fade * 0.7).toFixed(2)})`;
    ctx.fillRect(0, 0, W, H);

    // Onda expansiva desde la nave
    ctx.strokeStyle = POWERUP_STYLE.nova.color;
    ctx.globalAlpha = fade;
    ctx.lineWidth = 2 + fade * 8;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, p * 1000, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = `rgba(255,255,255,${fade.toFixed(2)})`;
    ctx.font = "bold 36px monospace";
    ctx.textAlign = "center";
    ctx.fillText("¡BOMBA NOVA!", W / 2, H / 2 - 60);
  }

  function draw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx));
    asteroids.forEach((a) => a.draw(ctx));
    powerUps.forEach((p) => p.draw(ctx));
    bullets.forEach((b) => b.draw(ctx));
    ship.draw(ctx);

    drawHUD();
    if (novaFx) drawNovaFx(novaFx);
  }

  // ── Bucle y ciclo de vida ───────────────────────────────────────────────────
  let running = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime: number | null = null;

  function loop(ts: number) {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    update(dt);
    emitStats();
    draw();
    if (running) rafId = requestAnimationFrame(loop);
  }

  function resume() {
    if (running || destroyed) return;
    running = true;
    lastTime = null; // primer frame con dt = 0: sin salto de tiempo
    rafId = requestAnimationFrame(loop);
  }

  function pause() {
    running = false;
    cancelAnimationFrame(rafId);
    clearKeys();
  }

  function destroy() {
    pause();
    destroyed = true;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  resetPowerUps();
  spawnAsteroids(START_ASTEROIDS);
  emitStats();
  draw();
  resume();

  return { pause, resume, destroy };
}
