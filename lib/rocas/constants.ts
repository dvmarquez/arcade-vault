// Constantes de ROCAS, copiadas sin cambios de references/started-games/02-asteroids/game.js.

/** Mundo lógico fijo; el canvas se escala con CSS. */
export const W = 800;
export const H = 600;

export const TRIPLE_DURATION = 10; // segundos de disparo triple
export const TRIPLE_SPREAD = 0.2; // rad entre balas del abanico
export const SHIELD_DURATION = 5; // segundos de escudo (o hasta absorber un golpe)
export const SHIELD_RADIUS = 22;
export const SLOW_DURATION = 6; // segundos de cámara lenta para los asteroides
export const SLOW_FACTOR = 0.5; // multiplicador de velocidad de los asteroides
export const POWERUP_MIN_KILLS = 3; // asteroides destruidos antes de que pueda aparecer
export const POWERUP_MAX_KILLS = 10; // ...y límite para garantizar que aparezca en el nivel
export const HYPER_DURATION = 8; // segundos de hiperpropulsión
export const HYPER_FACTOR = 2.5; // multiplicador de empuje (sube aceleración y velocidad máxima)
export const NOVA_FX_DURATION = 0.9; // segundos del destello y la onda expansiva
export const NOVA_CHANCE = 0.9; // probabilidad de que la bomba nova aparezca en un nivel

export type PowerUpType = "triple" | "shield" | "slow" | "hyper" | "nova";

export const POWERUP_STYLE: Record<PowerUpType, { label: string; color: string }> = {
  triple: { label: "3", color: "#ffb000" },
  shield: { label: "E", color: "#40e0d0" },
  slow: { label: "S", color: "#5aa0ff" },
  hyper: { label: "H", color: "#ff4fd8" },
  nova: { label: "B", color: "#ff4040" },
};

export const POWERUP_TYPES = Object.keys(POWERUP_STYLE) as PowerUpType[];

/** Tamaño de asteroide: 3 grande, 2 mediano, 1 pequeño. */
export type AsteroidSize = 1 | 2 | 3;

export const RADII = [0, 16, 30, 50]; // por tamaño 1, 2, 3
export const SPEEDS = [0, 85, 55, 32]; // velocidad base por tamaño
export const POINTS = [0, 100, 50, 20]; // puntos por tamaño

export const START_LIVES = 3;
export const START_ASTEROIDS = 4;

export const ROCAS_CONTROLS = "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · B BOMBA NOVA · P PAUSA";
