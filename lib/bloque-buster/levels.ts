// Niveles de BLOQUE BUSTER, copiados sin cambios de references/started-games/04-arkanoid/levels.js.
//
// Cada fila de `rows` es un string de 14 caracteres (uno por columna).
// Cada letra es un color de bloque y '.' es un hueco.

export type BlockColor = "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";

export interface Level {
  /** Velocidad de la pelota, px/s. */
  speed: number;
  rows: readonly string[];
}

export const BLOCK_CHARS: Readonly<Record<string, BlockColor>> = {
  r: "red",
  y: "yellow",
  c: "cyan",
  m: "magenta",
  h: "hotpink",
  g: "green",
};

export const LEVELS: readonly Level[] = [
  {
    speed: 300,
    rows: [
      "rrrrrrrrrrrrrr",
      "yyyyyyyyyyyyyy",
      "cccccccccccccc",
      "mmmmmmmmmmmmmm",
      "hhhhhhhhhhhhhh",
      "gggggggggggggg",
    ],
  },
  {
    speed: 330, // pirámide
    rows: [
      "......rr......",
      ".....yyyy.....",
      "....cccccc....",
      "...mmmmmmmm...",
      "..hhhhhhhhhh..",
      ".gggggggggggg.",
    ],
  },
  {
    speed: 360, // tablero de ajedrez
    rows: [
      "rr..rr..rr..rr",
      "rr..rr..rr..rr",
      "..yy..yy..yy..",
      "..yy..yy..yy..",
      "cc..cc..cc..cc",
      "cc..cc..cc..cc",
      "..gg..gg..gg..",
      "..gg..gg..gg..",
    ],
  },
  {
    speed: 390, // marcos concéntricos
    rows: [
      "mmmmmmmmmmmmmm",
      "m............m",
      "m..cccccccc..m",
      "m..c......c..m",
      "m..c..rr..c..m",
      "m..c......c..m",
      "m..cccccccc..m",
      "mmmmmmmmmmmmmm",
    ],
  },
  {
    speed: 420, // muro compacto con canal central
    rows: [
      "hhhhhh..hhhhhh",
      "gggggg..gggggg",
      "rrrrrrrrrrrrrr",
      "yyyyyyyyyyyyyy",
      "cccccc..cccccc",
      "mmmmmm..mmmmmm",
      "hhhhhhhhhhhhhh",
      "gggggggggggggg",
    ],
  },
];
