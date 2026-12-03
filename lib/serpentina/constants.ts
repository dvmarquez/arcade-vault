// Constantes de SERPENTINA. Juego original sin código de referencia: todos los valores son del
// diseño de SPEC 09 (salvo MAX_DT, que es el del contrato, igual que ROCAS y CAÍDA).

/** Mundo lógico fijo (4:3); el canvas se escala con CSS. La grilla lo llena sin bandas. */
export const W = 640;
export const H = 480;

// ---------- Grilla ----------

/** Lado de una celda, en px. */
export const CELL = 20;
/** Celdas por fila y por columna: W / CELL × H / CELL = 32 × 24. */
export const COLS = W / CELL;
export const ROWS = H / CELL;

// ---------- Serpiente ----------

/** Celdas de la serpiente al empezar. */
export const START_LENGTH = 3;
/** Celda de la cabeza al empezar (centro de la grilla); el cuerpo se extiende hacia la izquierda. */
export const START_HEAD = { x: 16, y: 12 } as const;
export const START_DIR = "right";
/** Celdas que crece por comida. */
export const GROW_PER_FOOD = 1;
/** Giros pendientes como máximo. */
export const TURN_QUEUE = 2;

// ---------- Progresión ----------

/** Velocidad en el nivel 1, en celdas/s. */
export const BASE_SPEED = 8;
/** Celdas/s que suma cada nivel. */
export const SPEED_PER_LEVEL = 1;
/** Tope de velocidad, en celdas/s (se alcanza en el nivel 13). */
export const MAX_SPEED = 20;
/** Comidas por nivel: level = 1 + floor(eaten / FOODS_PER_LEVEL). */
export const FOODS_PER_LEVEL = 5;
/** Puntos por comida, multiplicados por el nivel al comerla. */
export const FOOD_POINTS = 10;

/** dt máximo por frame, en s. */
export const MAX_DT = 0.05;

// ---------- Dibujo (estilo de la portada cover-snake) ----------

export const BG = "#0a0a18";
export const GRID_COLOR = "rgba(0,255,136,0.06)";
export const SNAKE_COLOR = "#00ff88";
export const HEAD_COLOR = "#b4ffd9";
/** shadowBlur del brillo de la serpiente, en px. */
export const SNAKE_GLOW = 8;
export const FOOD_COLOR = "#ff006e";
/** Radio de la comida: FOOD_RADIUS + FOOD_PULSE · sin(time · 6), en px. */
export const FOOD_RADIUS = 6;
export const FOOD_PULSE = 1.5;

/** Aviso mientras la serpiente espera el primer giro (dos celdas bajo la serpiente inicial). */
export const HINT_TEXT = "PULSA UNA FLECHA";
export const HINT_FONT = "14px monospace";
export const HINT_COLOR = "rgba(255,255,255,0.6)";
export const HINT_Y = 300;

export const SERPENTINA_CONTROLS = "← ↑ → ↓ W A S D GIRAR · P PAUSA";
