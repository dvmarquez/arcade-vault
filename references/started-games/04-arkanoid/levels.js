// Definición de niveles. Script clásico (no es un módulo ES): define los globales
// BLOCK_CHARS y LEVELS, y debe cargarse antes de game.js.
//
// Cada fila de `rows` es un string de 14 caracteres (uno por columna).
// Cada letra es un color de bloque y '.' es un hueco.

const BLOCK_CHARS = {
  r: 'red', y: 'yellow', c: 'cyan', m: 'magenta', h: 'hotpink', g: 'green',
};

const LEVELS = [
  {
    speed: 300, // px/s
    rows: [
      'rrrrrrrrrrrrrr',
      'yyyyyyyyyyyyyy',
      'cccccccccccccc',
      'mmmmmmmmmmmmmm',
      'hhhhhhhhhhhhhh',
      'gggggggggggggg',
    ],
  },
  {
    speed: 330, // pirámide
    rows: [
      '......rr......',
      '.....yyyy.....',
      '....cccccc....',
      '...mmmmmmmm...',
      '..hhhhhhhhhh..',
      '.gggggggggggg.',
    ],
  },
  {
    speed: 360, // tablero de ajedrez
    rows: [
      'rr..rr..rr..rr',
      'rr..rr..rr..rr',
      '..yy..yy..yy..',
      '..yy..yy..yy..',
      'cc..cc..cc..cc',
      'cc..cc..cc..cc',
      '..gg..gg..gg..',
      '..gg..gg..gg..',
    ],
  },
  {
    speed: 390, // marcos concéntricos
    rows: [
      'mmmmmmmmmmmmmm',
      'm............m',
      'm..cccccccc..m',
      'm..c......c..m',
      'm..c..rr..c..m',
      'm..c......c..m',
      'm..cccccccc..m',
      'mmmmmmmmmmmmmm',
    ],
  },
  {
    speed: 420, // muro compacto con canal central
    rows: [
      'hhhhhh..hhhhhh',
      'gggggg..gggggg',
      'rrrrrrrrrrrrrr',
      'yyyyyyyyyyyyyy',
      'cccccc..cccccc',
      'mmmmmm..mmmmmm',
      'hhhhhhhhhhhhhh',
      'gggggggggggggg',
    ],
  },
];
