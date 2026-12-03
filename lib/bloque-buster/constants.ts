// Constantes de BLOQUE BUSTER, copiadas sin cambios de references/started-games/04-arkanoid/game.js
// (líneas 1–11). El mundo 4:3, el desplazamiento del campo y los colores de bandas y ayuda son del
// diseño de SPEC 08.

/** Mundo lógico fijo (4:3); el canvas se escala con CSS. */
export const W = 640;
export const H = 480;

// ---------- Original (coordenadas internas del motor) ----------

/** Mundo del original; el motor trabaja en estas coordenadas. */
export const WIDTH = 448;
export const HEIGHT = 512;
/** Franja de HUD del original: ya no se dibuja, pero su borde inferior es el techo de la pelota. */
export const HUD_HEIGHT = 32;
export const BLOCK_W = 32;
export const BLOCK_H = 16;
/** y de la primera fila de bloques. */
export const WALL_TOP = 64;
export const COLS = 14;
export const BLOCK_POINTS = 10;
export const START_LIVES = 3;
export const PADDLE_W = 96;
export const PADDLE_H = 12;
export const PADDLE_Y = 472;
export const PADDLE_SPEED = 420; // px/s
/** La velocidad de la pelota depende del nivel (LEVELS[i].speed, px/s). */
export const BALL_SIZE = 12;
/** 60° respecto a la vertical. */
export const MAX_BOUNCE_ANGLE = Math.PI / 3;
export const MAX_DT = 1 / 30; // s

// ---------- Diseño (SPEC 08) ----------

/**
 * Desplazamiento del campo en el mundo: centrado en x y con la franja de HUD recortada,
 * así que la y = HUD_HEIGHT del original es la y = 0 del mundo.
 */
export const FIELD_X = (W - WIDTH) / 2; // 96
export const FIELD_Y = -HUD_HEIGHT; // -32

/** Colores: fondo del campo del original; bandas y borde del diseño (borde igual que CAÍDA). */
export const BG = "#000";
export const BAND_BG = "#0a0a12";
export const BORDER = "#2a2a3a";

/** Ayuda con la pelota pegada, bajo la paleta (coordenadas del original; y = 464 del mundo). */
export const HINT_TEXT = "ESPACIO PARA LANZAR";
export const HINT_FONT = "12px monospace";
export const HINT_COLOR = "rgba(255,255,255,0.6)";
export const HINT_Y = 496;

export const BLOQUE_BUSTER_CONTROLS = "← → A D RATÓN MOVER · ESPACIO CLIC LANZAR · P PAUSA";
