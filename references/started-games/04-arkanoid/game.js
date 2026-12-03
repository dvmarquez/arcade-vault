const WIDTH = 448, HEIGHT = 512;
const HUD_HEIGHT = 32;                  // franja superior para puntuación y vidas
const BLOCK_W = 32, BLOCK_H = 16;
const WALL_TOP = 64;                    // y de la primera fila de bloques
const COLS = 14;
const BLOCK_POINTS = 10;
const START_LIVES = 3;
const PADDLE_W = 96, PADDLE_H = 12, PADDLE_Y = 472, PADDLE_SPEED = 420; // px/s
const BALL_SIZE = 12;                   // la velocidad depende del nivel (LEVELS[i].speed, px/s)
const MAX_BOUNCE_ANGLE = Math.PI / 3;   // 60° respecto a la vertical
const MAX_DT = 1 / 30;                  // s

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const sounds = {
  bounce: new Audio('assets/sounds/ball-bounce.mp3'),
  break: new Audio('assets/sounds/break-sound.mp3'),
};

// Si el navegador bloquea o no puede reproducir el audio, se ignora y el juego sigue.
function playSound(sound)
{
  try
  {
    sound.currentTime = 0;
    sound.play().catch(() => {});
  } catch (err)
  {
    // Algunos navegadores lanzan de forma síncrona en lugar de rechazar la promesa.
  }
}

const state = {
  mode: 'start',        // 'start' | 'playing' | 'paused' | 'levelComplete' | 'won' | 'lost'
  level: 0,             // índice en LEVELS (el HUD muestra level + 1)
  startLevel: 0,        // último nivel elegido en 'start'; índice en LEVELS
  score: 0,
  lives: START_LIVES,
  paddle: { x: 176 },   // esquina superior izquierda; y fija en PADDLE_Y
  ball: { x: 0, y: 0, vx: 0, vy: 0, stuck: true },
  blocks: [],           // { x, y, color, alive }
  explosions: [],       // { x, y, color, elapsed }  (elapsed en ms)
};

const input = { left: false, right: false, mouseX: null };

const KEY_LEFT = ['ArrowLeft', 'KeyA'];
const KEY_RIGHT = ['ArrowRight', 'KeyD'];

function setKey(e, pressed)
{
  if (KEY_LEFT.includes(e.code)) input.left = pressed;
  else if (KEY_RIGHT.includes(e.code)) input.right = pressed;
  else return;
  e.preventDefault();
}

window.addEventListener('keydown', (e) =>
{
  if (e.code === 'Space')
  {
    e.preventDefault();
    onSpace();
    return;
  }
  if (e.code === 'KeyP')
  {
    togglePause();
    return;
  }
  if (KEY_LEFT.includes(e.code)) selectLevel(-1);
  else if (KEY_RIGHT.includes(e.code)) selectLevel(1);
  setKey(e, true);
});
window.addEventListener('keyup', (e) => setKey(e, false));
canvas.addEventListener('mousedown', () =>
{
  if (state.mode === 'playing') launchBall();
});

// Espacio: en 'start' empieza, en 'playing' lanza la pelota, en 'levelComplete' carga el
// siguiente nivel y en 'won'/'lost' reinicia y vuelve a 'start' con el último nivel elegido.
function onSpace()
{
  switch (state.mode)
  {
    case 'start':
      state.mode = 'playing';
      break;
    case 'playing':
      launchBall();
      break;
    case 'levelComplete':
      loadLevel(state.level + 1);
      state.mode = 'playing';
      break;
    case 'won':
    case 'lost':
      resetGame();
      state.mode = 'start';
      break;
  }
}

function togglePause()
{
  if (state.mode === 'playing') state.mode = 'paused';
  else if (state.mode === 'paused') state.mode = 'playing';
}

// Pausa automática al ocultar la pestaña o perder el foco. Se sueltan las teclas porque
// el keyup puede perderse mientras la ventana no tiene el foco.
function autoPause()
{
  input.left = false;
  input.right = false;
  if (state.mode === 'playing') state.mode = 'paused';
}

document.addEventListener('visibilitychange', () =>
{
  if (document.hidden) autoPause();
});
window.addEventListener('blur', autoPause);

function resetGame()
{
  state.score = 0;
  state.lives = START_LIVES;
  loadLevel(state.startLevel);
}

// En 'start', cambia el nivel elegido en delta (±1) sin salirse de LEVELS y carga su muro
// como vista previa.
function selectLevel(delta)
{
  if (state.mode !== 'start') return;
  const index = Math.min(Math.max(state.startLevel + delta, 0), LEVELS.length - 1);
  if (index === state.startLevel) return;
  state.startLevel = index;
  loadLevel(index);
}

// Carga un nivel: genera su muro, vacía las explosiones, centra la paleta y pega la pelota.
function loadLevel(index)
{
  state.level = index;
  state.blocks = createBlocks(LEVELS[index].rows);
  state.explosions = [];
  state.paddle.x = (WIDTH - PADDLE_W) / 2;
  stickBall();
}

// Convierte la X del cursor del tamaño mostrado (escalado por CSS) al espacio lógico.
canvas.addEventListener('mousemove', (e) =>
{
  const rect = canvas.getBoundingClientRect();
  input.mouseX = (e.clientX - rect.left) * (WIDTH / rect.width);
});

// Genera los bloques a partir de las filas ASCII de un nivel ('.' = hueco).
function createBlocks(rows)
{
  const blocks = [];
  rows.forEach((line, row) =>
  {
    for (let col = 0; col < COLS; col++)
    {
      const color = BLOCK_CHARS[line[col]];
      if (color) blocks.push({ x: col * BLOCK_W, y: WALL_TOP + row * BLOCK_H, color, alive: true });
    }
  });
  return blocks;
}

// Comprueba los layouts de LEVELS y registra cada problema con console.error.
function validateLevels()
{
  LEVELS.forEach((level, i) =>
  {
    const name = 'Nivel ' + (i + 1);
    let blockCount = 0;
    level.rows.forEach((line, row) =>
    {
      if (line.length !== COLS)
      {
        console.error(`${name}, fila ${row + 1}: tiene ${line.length} caracteres en lugar de ${COLS}.`);
      }
      for (const ch of line)
      {
        if (BLOCK_CHARS[ch]) blockCount++;
        else if (ch !== '.') console.error(`${name}, fila ${row + 1}: carácter desconocido '${ch}'.`);
      }
    });
    if (blockCount === 0) console.error(`${name}: no tiene ningún bloque.`);
  });
}

function updatePaddle(dt)
{
  const paddle = state.paddle;
  // El ratón coloca la paleta centrada en el cursor; se consume para que el teclado siga funcionando.
  if (input.mouseX !== null)
  {
    paddle.x = input.mouseX - PADDLE_W / 2;
    input.mouseX = null;
  }
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  paddle.x += dir * PADDLE_SPEED * dt;
  paddle.x = Math.max(0, Math.min(WIDTH - PADDLE_W, paddle.x));
}

function placeBallOnPaddle()
{
  const ball = state.ball;
  ball.x = state.paddle.x + PADDLE_W / 2 - BALL_SIZE / 2;
  ball.y = PADDLE_Y - BALL_SIZE;
}

function stickBall()
{
  const ball = state.ball;
  ball.stuck = true;
  ball.vx = 0;
  ball.vy = 0;
  placeBallOnPaddle();
}

function loseLife()
{
  state.lives--;
  stickBall();
  if (state.lives === 0) state.mode = 'lost';
}

function launchBall()
{
  const ball = state.ball;
  if (!ball.stuck) return;
  ball.stuck = false;
  ball.vx = 0;
  ball.vy = -LEVELS[state.level].speed;
}

function updateBall(dt)
{
  const ball = state.ball;
  if (ball.stuck)
  {
    placeBallOnPaddle();
    return;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Paredes: se recoloca la pelota dentro y se fuerza el signo de la velocidad.
  if (ball.x < 0)
  {
    ball.x = 0;
    ball.vx = Math.abs(ball.vx);
    playSound(sounds.bounce);
  } else if (ball.x + BALL_SIZE > WIDTH)
  {
    ball.x = WIDTH - BALL_SIZE;
    ball.vx = -Math.abs(ball.vx);
    playSound(sounds.bounce);
  }
  if (ball.y < HUD_HEIGHT)
  {
    ball.y = HUD_HEIGHT;
    ball.vy = Math.abs(ball.vy);
    playSound(sounds.bounce);
  }

  collideBlocks();
  if (!state.blocks.some((b) => b.alive))
  {
    state.mode = state.level < LEVELS.length - 1 ? 'levelComplete' : 'won';
    return;
  }
  bounceOnPaddle();

  if (ball.y > HEIGHT) loseLife();
}

// Colisión AABB con los bloques vivos: se resuelve como máximo uno por actualización
// y se rebota por el eje de menor solapamiento.
function collideBlocks()
{
  const ball = state.ball;
  const block = state.blocks.find((b) =>
    b.alive &&
    ball.x < b.x + BLOCK_W && ball.x + BALL_SIZE > b.x &&
    ball.y < b.y + BLOCK_H && ball.y + BALL_SIZE > b.y);
  if (!block) return;

  const overlapX = Math.min(ball.x + BALL_SIZE - block.x, block.x + BLOCK_W - ball.x);
  const overlapY = Math.min(ball.y + BALL_SIZE - block.y, block.y + BLOCK_H - ball.y);
  const fromLeft = ball.x + BALL_SIZE / 2 < block.x + BLOCK_W / 2;
  const fromAbove = ball.y + BALL_SIZE / 2 < block.y + BLOCK_H / 2;

  if (overlapX < overlapY)
  {
    ball.x = fromLeft ? block.x - BALL_SIZE : block.x + BLOCK_W;
    ball.vx = fromLeft ? -Math.abs(ball.vx) : Math.abs(ball.vx);
  } else
  {
    ball.y = fromAbove ? block.y - BALL_SIZE : block.y + BLOCK_H;
    ball.vy = fromAbove ? -Math.abs(ball.vy) : Math.abs(ball.vy);
  }

  block.alive = false;
  state.score += BLOCK_POINTS;
  state.explosions.push({ x: block.x, y: block.y, color: block.color, elapsed: 0 });
  playSound(sounds.break);
}

// Rebote en la paleta: el ángulo depende del punto de impacto (-1 borde izquierdo, +1 borde derecho)
// y la velocidad se mantiene en la del nivel actual.
function bounceOnPaddle()
{
  const ball = state.ball;
  const paddle = state.paddle;
  if (ball.vy <= 0) return;
  const overlaps =
    ball.x < paddle.x + PADDLE_W && ball.x + BALL_SIZE > paddle.x &&
    ball.y < PADDLE_Y + PADDLE_H && ball.y + BALL_SIZE > PADDLE_Y;
  if (!overlaps) return;

  const offset = (ball.x + BALL_SIZE / 2) - (paddle.x + PADDLE_W / 2);
  const hit = Math.max(-1, Math.min(1, offset / (PADDLE_W / 2)));
  const angle = hit * MAX_BOUNCE_ANGLE;
  const speed = LEVELS[state.level].speed;
  ball.vx = speed * Math.sin(angle);
  ball.vy = -speed * Math.cos(angle);
  ball.y = PADDLE_Y - BALL_SIZE;
  playSound(sounds.bounce);
}

function updateExplosions(dt)
{
  for (const ex of state.explosions) ex.elapsed += dt * 1000;
  state.explosions = state.explosions.filter((ex) => ex.elapsed < EXPLOSION_DURATION);
}

function update(dt)
{
  if (state.mode === 'paused') return;
  // Las explosiones terminan aunque la partida acabe (p. ej. la del último bloque en 'won').
  updateExplosions(dt);
  if (state.mode !== 'playing') return;
  updatePaddle(dt);
  updateBall(dt);
}

function drawBackground()
{
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawBlocks()
{
  for (const b of state.blocks)
  {
    if (b.alive) drawSprite(ctx, 'block_' + b.color, b.x, b.y, BLOCK_W, BLOCK_H);
  }
}

function drawExplosions()
{
  const frameTime = EXPLOSION_DURATION / 4;
  for (const ex of state.explosions)
  {
    const frames = EXPLOSION_FRAMES[ex.color];
    const index = Math.min(frames.length - 1, Math.floor(ex.elapsed / frameTime));
    drawFrame(ctx, frames[index], ex.x, ex.y, BLOCK_W, BLOCK_H);
  }
}

function drawPaddle()
{
  drawSprite(ctx, 'paddle', state.paddle.x, PADDLE_Y, PADDLE_W, PADDLE_H);
}

function drawBall()
{
  drawSprite(ctx, 'ball', state.ball.x, state.ball.y, BALL_SIZE, BALL_SIZE);
}

function drawHud()
{
  ctx.fillStyle = '#fff';
  ctx.font = '16px monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('PUNTOS ' + state.score, 12, HUD_HEIGHT / 2);
  ctx.textAlign = 'center';
  ctx.fillText('NIVEL ' + (state.level + 1), WIDTH / 2, HUD_HEIGHT / 2);
  // Una bola por vida, alineadas a la derecha; la etiqueta queda a su izquierda.
  const gap = 4;
  const iconsW = Math.max(0, state.lives * (BALL_SIZE + gap) - gap);
  const iconsX = WIDTH - 12 - iconsW;
  for (let i = 0; i < state.lives; i++)
  {
    drawSprite(ctx, 'ball', iconsX + i * (BALL_SIZE + gap), (HUD_HEIGHT - BALL_SIZE) / 2, BALL_SIZE, BALL_SIZE);
  }
  ctx.textAlign = 'right';
  ctx.fillText('VIDAS', iconsX - 8, HUD_HEIGHT / 2);
}

// Líneas del overlay de cada modo: la primera es el título y el resto van en letra pequeña.
function overlayTexts()
{
  const level = 'NIVEL ' + (state.level + 1);
  switch (state.mode)
  {
    case 'start':
    {
      // '<' y '>' solo aparecen si se puede bajar o subir de nivel.
      const prev = state.level > 0 ? '< ' : '  ';
      const next = state.level < LEVELS.length - 1 ? ' >' : '  ';
      return ['ARKANOID', prev + level + next, '←/→ para elegir nivel', 'Pulsa ESPACIO para empezar'];
    }
    case 'paused': return ['PAUSA', 'Pulsa P para continuar'];
    case 'levelComplete': return [level + ' COMPLETADO', 'Pulsa ESPACIO para continuar'];
    case 'won': return ['¡HAS GANADO!', 'Pulsa ESPACIO para jugar otra vez'];
    case 'lost': return ['FIN DE LA PARTIDA', 'Pulsa ESPACIO para jugar otra vez'];
    default: return null;
  }
}

function drawOverlay()
{
  const texts = overlayTexts();
  if (!texts) return;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(0, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 32px monospace';
  ctx.fillText(texts[0], WIDTH / 2, HEIGHT / 2 - 20);
  ctx.font = '16px monospace';
  texts.slice(1).forEach((line, i) => ctx.fillText(line, WIDTH / 2, HEIGHT / 2 + 20 + i * 24));
}

function render()
{
  drawBackground();
  drawBlocks();
  drawExplosions();
  drawPaddle();
  drawBall();
  drawHud();
  drawOverlay();
}

let lastTime = null;

function frame(time)
{
  const dt = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, MAX_DT);
  lastTime = time;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

validateLevels();

loadSpritesheet(() =>
{
  resetGame();
  requestAnimationFrame(frame);
});
