// Constantes de CAÍDA, copiadas sin cambios de references/started-games/03-tetris/game.js
// (skin neón y tema oscuro). Las posiciones del tablero y los paneles son del diseño de SPEC 07.

/** Mundo lógico fijo; el canvas se escala con CSS. */
export const W = 800;
export const H = 600;

export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 30; // px por celda

/** Tablero de 300×600 centrado en el mundo. */
export const BOARD_X = 250;
export const BOARD_Y = 0;

/** Panel SIGUIENTE (derecha): caja de 120×120 centrada en el hueco derecho. */
export const NEXT_X = 615;
export const NEXT_Y = 60;
export const NEXT_SIZE = 120;

/** Panel LÍNEAS (izquierda): centro del hueco izquierdo. */
export const LINES_X = 125;
export const LINES_Y = 60;

/** Índice = tipo de pieza (1..9); 0 = celda vacía. Mismo orden que COLORS. */
export const PIECES: readonly (readonly (readonly number[])[] | null)[] = [
  null,
  [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
  [[2, 2], [2, 2]], // O
  [[0, 3, 0], [3, 3, 3], [0, 0, 0]], // T
  [[0, 4, 4], [4, 4, 0], [0, 0, 0]], // S
  [[5, 5, 0], [0, 5, 5], [0, 0, 0]], // Z
  [[6, 0, 0], [6, 6, 6], [0, 0, 0]], // J
  [[0, 0, 7], [7, 7, 7], [0, 0, 0]], // L
  [[8, 8, 8], [8, 0, 8], [8, 8, 8]], // N (tuerca)
  [[9, 0, 9], [9, 9, 9], [0, 0, 0]], // U
];

/** Skin neón: mismo orden que PIECES. */
export const COLORS: readonly (string | null)[] = [
  null,
  "#00f0ff", // I
  "#fff200", // O
  "#d400ff", // T
  "#39ff14", // S
  "#ff1744", // Z
  "#2979ff", // J
  "#ff9100", // L
  "#e0e0ff", // N
  "#ff2ec4", // U
];

export const LINE_SCORES = [0, 100, 300, 500, 800]; // × nivel
export const SOFT_DROP_POINTS = 1; // por fila
export const HARD_DROP_POINTS = 2; // por celda
export const LINES_PER_LEVEL = 10;

/** Intervalo de caída: max(DROP_MIN, DROP_BASE − (nivel − 1) × DROP_STEP), en segundos. */
export const DROP_BASE = 1;
export const DROP_STEP = 0.09;
export const DROP_MIN = 0.1;

/** Desplazamientos horizontales probados al rotar (wall kicks). */
export const KICKS = [0, -1, 1, -2, 2];

export const GHOST_ALPHA = 0.2;
export const MAX_DT = 0.05; // s, límite de paso (SPEC 05)

/** Dibujo de celda de la skin neón. */
export const NEON_GLOW = 12; // shadowBlur
export const NEON_LINE = 2; // grosor del contorno
export const NEON_INSET = 3; // margen dentro de la celda
export const NEON_FILL_ALPHA = 0.35;

/** Colores: skin neón y tema oscuro del original (--border, --label, --accent). */
export const BG = "#000";
export const GRID = "#0c1420";
export const BORDER = "#2a2a3a";
export const LABEL_COLOR = "#555570";
export const VALUE_COLOR = "#7aa2f7";
export const FONT = "'Courier New', monospace";

export const CAIDA_CONTROLS = "← → MOVER · ↑ X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA";
