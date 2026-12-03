'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e =>
{
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code)
{
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap = (v, max) => ((v % max) + max) % max;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

const TRIPLE_DURATION = 10;    // segundos de disparo triple
const TRIPLE_SPREAD = 0.2;   // rad entre balas del abanico
const SHIELD_DURATION = 5;     // segundos de escudo (o hasta absorber un golpe)
const SHIELD_RADIUS = 22;
const SLOW_DURATION = 6;       // segundos de cámara lenta para los asteroides
const SLOW_FACTOR = 0.5;       // multiplicador de velocidad de los asteroides
const POWERUP_MIN_KILLS = 3;  // asteroides destruidos antes de que pueda aparecer
const POWERUP_MAX_KILLS = 10; // ...y límite para garantizar que aparezca en el nivel
const HYPER_DURATION = 8;      // segundos de hiperpropulsión
const HYPER_FACTOR = 2.5;      // multiplicador de empuje (sube aceleración y velocidad máxima)
const NOVA_FX_DURATION = 0.9; // segundos del destello y la onda expansiva
const NOVA_CHANCE = 0.9;     // probabilidad de que la bomba nova aparezca en un nivel (ítem escaso)
const POWERUP_STYLE = {
  triple: { label: '3', color: '#ffb000' },
  shield: { label: 'E', color: '#40e0d0' },
  slow: { label: 'S', color: '#5aa0ff' },
  hyper: { label: 'H', color: '#ff4fd8' },
  nova: { label: 'B', color: '#ff4040' },
};

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet
{
  constructor(x, y, angle)
  {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt)
  {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw()
  {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── PowerUp (disparo triple / escudo) ─────────────────────────────────────────
class PowerUp
{
  constructor(x, y, type)
  {
    this.x = x;
    this.y = y;
    this.type = type;
    const angle = rand(0, Math.PI * 2);
    this.vx = Math.cos(angle) * 20;
    this.vy = Math.sin(angle) * 20;
    this.radius = 10;
    this.ttl = 10;
    this.dead = false;
  }

  update(dt)
  {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw()
  {
    // Parpadea durante los últimos segundos
    if (this.ttl < 3 && Math.floor(this.ttl * 6) % 2 === 0) return;
    const { label, color } = POWERUP_STYLE[this.type];
    const r = this.radius + Math.sin(this.ttl * 6) * 1.2;   // pulso suave
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, this.x, this.y + 1);
    ctx.textBaseline = 'alphabetic';
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

class Asteroid
{
  constructor(x, y, size = 3)
  {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++)
    {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt)
  {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split()
  {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw()
  {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship
{
  constructor()
  {
    this.nova = false; // bomba nova guardada; sobrevive a cambios de nivel, se pierde al morir
    this.reset();
  }

  reset()
  {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = 12;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.tripleTimer = 0;
    this.shieldTimer = 0;
    this.slowTimer = 0;
    this.hyperTimer = 0;
    this.dead = false;
  }

  update(dt)
  {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleTimer > 0) this.tripleTimer -= dt;
    if (this.shieldTimer > 0) this.shieldTimer -= dt;
    if (this.slowTimer > 0) this.slowTimer -= dt;
    if (this.hyperTimer > 0) this.hyperTimer -= dt;

    const ROT = 3.5;   // rad/s
    // Con el arrastre fijo por frame, más empuje también eleva la velocidad máxima
    const THRUST = 260 * (this.hyperTimer > 0 ? HYPER_FACTOR : 1);  // px/s²
    const DRAG = 0.987;

    if (keys['ArrowLeft']) this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting)
    {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot()
  {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    const angles = this.tripleTimer > 0
      ? [this.angle - TRIPLE_SPREAD, this.angle, this.angle + TRIPLE_SPREAD]
      : [this.angle];
    return angles.map(a => new Bullet(ox, oy, a));
  }

  draw()
  {
    if (this.dead) return;

    // Escudo: parpadea durante el último segundo y medio
    if (this.shieldTimer > 0 && (this.shieldTimer > 1.5 || Math.floor(this.shieldTimer * 8) % 2))
    {
      ctx.strokeStyle = POWERUP_STYLE.shield.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, SHIELD_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo(20, 0);   // nariz
    ctx.lineTo(-12, -9);   // ala izquierda
    ctx.lineTo(-7, 0);   // muesca trasera
    ctx.lineTo(-12, 9);   // ala derecha
    ctx.closePath();
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35)
    {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      const hyper = this.hyperTimer > 0;
      ctx.lineTo(-8 - (hyper ? rand(16, 30) : rand(6, 14)), 0);
      ctx.lineTo(-8, 4);
      ctx.strokeStyle = hyper ? POWERUP_STYLE.hyper.color : 'rgba(255, 130, 0, 0.85)';
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle
{
  constructor(x, y)
  {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl = this.life;
    this.dead = false;
  }

  update(dt)
  {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw()
  {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, powerUps;
let powerUpCountdowns; // por tipo: asteroides por destruir hasta que aparezca el power-up (1 de cada tipo por nivel)
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let novaFx; // { x, y, t } efecto visual de la bomba nova; null si no hay

function spawnAsteroids(count)
{
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++)
  {
    let x, y;
    do
    {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
}

function resetPowerUps()
{
  powerUps = [];
  powerUpCountdowns = {};
  for (const type in POWERUP_STYLE)
    if (type !== 'nova' || Math.random() < NOVA_CHANCE)
      powerUpCountdowns[type] = randInt(POWERUP_MIN_KILLS, POWERUP_MAX_KILLS);
}

function initGame()
{
  ship = new Ship();
  bullets = [];
  asteroids = [];
  particles = [];
  resetPowerUps();
  novaFx = null;
  score = 0;
  lives = 3;
  level = 1;
  state = 'playing';
  spawnAsteroids(4);
}

function nextLevel()
{
  level++;
  bullets = [];
  resetPowerUps();
  ship.reset();
  spawnAsteroids(3 + level);
}

// dt efectivo de los asteroides (más lento con el power-up de slow motion)
const asteroidDt = dt => ship.slowTimer > 0 ? dt * SLOW_FACTOR : dt;

function explode(x, y, count = 8)
{
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

function killShip()
{
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  ship.nova = false;
  lives--;
  if (lives <= 0)
  {
    state = 'gameover';
  } else
  {
    state = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt)
{
  if (novaFx && (novaFx.t -= dt) <= 0) novaFx = null;

  if (state === 'gameover')
  {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead')
  {
    deadTimer -= dt;
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(asteroidDt(dt)));
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space'))
  {
    bullets.push(...ship.tryShoot());
  }

  // Bomba nova: destruye todos los asteroides en pantalla (sin dividirlos)
  if (pressed('KeyB') && ship.nova)
  {
    ship.nova = false;
    novaFx = { x: ship.x, y: ship.y, t: NOVA_FX_DURATION };
    for (const a of asteroids)
    {
      a.dead = true;
      score += POINTS[a.size];
      explode(a.x, a.y, a.size * 5);
    }
    asteroids = asteroids.filter(a => !a.dead);
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(asteroidDt(dt)));
  particles.forEach(p => p.update(dt));
  powerUps.forEach(p => p.update(dt));

  bullets = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);

  // Nave vs power-up
  for (const p of powerUps)
  {
    if (dist(ship, p) < ship.radius + p.radius)
    {
      p.dead = true;
      if (p.type === 'nova') ship.nova = true;
      else if (p.type === 'shield') ship.shieldTimer = SHIELD_DURATION;
      else if (p.type === 'slow') ship.slowTimer = SLOW_DURATION;
      else if (p.type === 'hyper') ship.hyperTimer = HYPER_DURATION;
      else ship.tripleTimer = TRIPLE_DURATION;
    }
  }
  powerUps = powerUps.filter(p => !p.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets)
  {
    for (const a of asteroids)
    {
      if (!a.dead && !b.dead && dist(b, a) < a.radius)
      {
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5);
        newAsteroids.push(...a.split());
        for (const type in powerUpCountdowns)
          if (powerUpCountdowns[type] > 0 && --powerUpCountdowns[type] === 0)
            powerUps.push(new PowerUp(a.x, a.y, type));
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets = bullets.filter(b => !b.dead);

  // Nave vs asteroide
  if (ship.invincible <= 0)
  {
    for (const a of asteroids)
    {
      if (dist(ship, a) < ship.radius + a.radius * 0.82)
      {
        if (ship.shieldTimer > 0)
        {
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
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y)
{
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD()
{
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

  // Indicadores centrados bajo el nivel, apilados: texto + barra que se vacía
  let y = 48;
  if (ship.tripleTimer > 0)
  {
    drawTimerBar('DISPARO TRIPLE', ship.tripleTimer, TRIPLE_DURATION, y, POWERUP_STYLE.triple.color);
    y += 34;
  }
  if (ship.shieldTimer > 0)
  {
    drawTimerBar('ESCUDO', ship.shieldTimer, SHIELD_DURATION, y, POWERUP_STYLE.shield.color);
    y += 34;
  }
  if (ship.slowTimer > 0)
  {
    drawTimerBar('CÁMARA LENTA', ship.slowTimer, SLOW_DURATION, y, POWERUP_STYLE.slow.color);
    y += 34;
  }
  if (ship.hyperTimer > 0)
  {
    drawTimerBar('HIPERPROPULSIÓN', ship.hyperTimer, HYPER_DURATION, y, POWERUP_STYLE.hyper.color);
    y += 34;
  }
  if (ship.nova)
  {
    ctx.fillStyle = POWERUP_STYLE.nova.color;
    ctx.textAlign = 'center';
    ctx.fillText('BOMBA NOVA [B]', W / 2, y);
  }
}

function drawTimerBar(label, timer, max, y, color)
{
  const BAR_W = 120;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(`${label}  ${Math.ceil(timer)}s`, W / 2, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(W / 2 - BAR_W / 2, y + 8, BAR_W, 6);
  ctx.fillStyle = color;
  ctx.fillRect(W / 2 - BAR_W / 2, y + 8, BAR_W * (timer / max), 6);
}

function drawOverlay(title, sub)
{
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font = '18px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function drawNovaFx()
{
  const p = 1 - novaFx.t / NOVA_FX_DURATION; // 0 → 1
  const fade = 1 - p;

  // Destello blanco que se disipa
  ctx.fillStyle = `rgba(255,255,255,${(fade * fade * 0.7).toFixed(2)})`;
  ctx.fillRect(0, 0, W, H);

  // Onda expansiva desde la nave
  ctx.strokeStyle = POWERUP_STYLE.nova.color;
  ctx.globalAlpha = fade;
  ctx.lineWidth = 2 + fade * 8;
  ctx.beginPath();
  ctx.arc(novaFx.x, novaFx.y, p * 1000, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = `rgba(255,255,255,${fade.toFixed(2)})`;
  ctx.font = 'bold 36px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('¡BOMBA NOVA!', W / 2, H / 2 - 60);
}

function draw()
{
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  powerUps.forEach(p => p.draw());
  bullets.forEach(b => b.draw());
  ship.draw();

  drawHUD();
  if (novaFx) drawNovaFx();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts)
{
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
