# SPEC 08 — Juego BLOQUE BUSTER: port de `04-arkanoid`

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-03
> **Objetivo:** Portar `references/started-games/04-arkanoid/` a TypeScript y publicarlo como **BLOQUE BUSTER** (`id: "bloque-buster"`) jugable en `/juegos/bloque-buster/jugar`, integrado en el Reproductor y con leaderboard en Supabase.

## Por qué existe esta spec

BLOQUE BUSTER es el tercer juego real de Arcade Vault. Es un juego de paleta y pelota que rompe muros de bloques, y recupera el catálogo que ya tenía antes de SPEC 06.

SPEC 05 fijó cómo se conecta un motor a la plataforma (`lib/game-engine.ts`, `GAME_SCREENS`) y SPEC 06 cómo se publica (`games` en Supabase con su leaderboard). SPEC 07 extrajo la pantalla canvas común (`components/game-canvas.tsx`). Esta spec aplica ese camino a BLOQUE BUSTER:

- motor en `lib/bloque-buster/`;
- pantalla en `components/bloque-buster-screen.tsx`, envoltorio de `GameCanvas`;
- entrada en `GAME_SCREENS`;
- migración `add_game_bloque_buster` con la fila del catálogo y puntuaciones de demo.

Las páginas, las consultas y la acción de guardado no cambian.

El original es un `game.js` de ~475 líneas, más `levels.js` y `assets/spritesheet.js`, pensado para una página suelta. Tiene estas características:

- Usa globales (`state`, `input`, `LEVELS`, `BLOCK_CHARS`, `SPRITES`) y `document.getElementById('game')`.
- Sus listeners en `window`, `document` y el canvas nunca se quitan.
- Dibuja su propio HUD en una franja superior de 32 px (`PUNTOS`, `NIVEL`, `VIDAS` con iconos).
- Tiene una máquina de modos (`start`, `playing`, `paused`, `levelComplete`, `won`, `lost`) con overlays y reinicio por ESPACIO.
- Permite elegir el nivel inicial con ←/→ y pausa con `P`.
- Se pausa solo al perder el foco o al ocultar la pestaña.
- Carga el spritesheet en un canvas creado con `document.createElement`.
- Reproduce dos sonidos mp3.

Por eso se porta a un módulo con ciclo de vida explícito, igual que ROCAS y CAÍDA.

## Alcance

**Entra:**

- Motor en `lib/bloque-buster/` en TypeScript estricto, sin variables globales ni acceso al DOM fuera del canvas:
  - Mismas reglas, física y constantes que el original:
    - 14 columnas de bloques de 32×16 px; la primera fila del muro en y = 64.
    - 10 puntos por bloque y 3 vidas.
    - Paleta de 96×12 en y = 472 a 420 px/s; pelota de 12×12.
    - Velocidad de la pelota fija por nivel: 300, 330, 360, 390 y 420 px/s.
    - Rebote en la paleta según el punto de impacto, hasta 60° respecto a la vertical, manteniendo la velocidad del nivel.
    - Colisión AABB con como máximo un bloque por actualización, rebotando por el eje de menor solapamiento.
    - Paredes laterales en x = 0 y x = 448, y techo en y = 32.
    - La pelota empieza pegada al centro de la paleta y se lanza recta hacia arriba.
    - Explosión de 4 frames en 150 ms al romper un bloque.
  - Los 5 niveles de `levels.js` sin cambios: muro completo, pirámide, tablero de ajedrez, marcos concéntricos y muro compacto con canal central.
  - Nivel: empieza siempre en el 1 (índice 0) y sube al romper todos los bloques del muro. El muro siguiente se carga al instante, con la paleta centrada, la pelota pegada a la paleta y sin overlay.
  - Vida perdida: la pelota pasa de y = 512 (coordenadas del original), se resta una vida y la pelota vuelve pegada a la paleta.
  - Fin de partida en dos casos, ambos con `onGameOver(score)`:
    - con 0 vidas;
    - al romper el último bloque del nivel 5.
  - Mundo lógico fijo de 640×480 (4:3 exacto):
    - el campo de juego de 448×480 se dibuja en x = 96;
    - la franja de HUD de 32 px del original se recorta, así que la y = 32 del original (el techo) es la y = 0 del mundo;
    - el motor conserva las coordenadas del original y dibuja el campo con un desplazamiento de (96, −32).
  - El canvas sigue dibujando:
    - el fondo negro del campo;
    - los bloques, las explosiones, la paleta y la pelota con los sprites del original;
    - las bandas laterales de 96 px con una línea de borde junto al campo (las paredes);
    - el texto `ESPACIO PARA LANZAR` bajo la paleta mientras la pelota está pegada.
  - El canvas deja de dibujar:
    - la franja de HUD (`PUNTOS`, `NIVEL`, `VIDAS` e iconos);
    - todos los overlays: inicio, selector de nivel, pausa, `NIVEL N COMPLETADO`, `¡HAS GANADO!` y `FIN DE LA PARTIDA`.
  - Sin reinicio por ESPACIO. La partida empieza jugando al montarse, en el nivel 1 con la pelota pegada.
  - Estilo: el original (sprites del spritesheet, fondo `#000` y `monospace`).
- Input:
  - teclado en `window`: `ArrowLeft`/`KeyA` y `ArrowRight`/`KeyD` mantenidas mueven la paleta, y `Space` lanza la pelota;
  - ratón en el canvas, como el original: `mousemove` centra la paleta en el cursor y `mousedown` lanza la pelota;
  - la X del ratón se convierte al mundo con `getBoundingClientRect` y se le resta el desplazamiento del campo;
  - el teclado y el ratón se ignoran en pausa y tras el fin de partida.
- `createBloqueBusterGame(canvas, callbacks: GameCallbacks): GameInstance` con `pause` / `resume` (`dt = 0`) / `destroy`, `onStats` solo al cambiar y `onGameOver` una vez. `onStats` informa `score`, `level` y `lives`.
- Componente cliente `components/bloque-buster-screen.tsx`, envoltorio de `GameCanvas` (`components/game-canvas.tsx`) con `createBloqueBusterGame`, `W`, `H` y `label="BLOQUE BUSTER"`.
- Entrada `"bloque-buster": { Screen: BloqueBusterScreen, controls: BLOQUE_BUSTER_CONTROLS }` en `GAME_SCREENS`. Texto: `← → A D RATÓN MOVER · ESPACIO CLIC LANZAR · P PAUSA`.
- Assets: `assets/spritesheet-breakout.png` copiado a `public/juegos/bloque-buster/spritesheet-breakout.png` y cargado con `new Image()` dentro de `createBloqueBusterGame`.
- Portada: reutiliza `cover-bricks`, que ya existe en `app/globals.css`.
- Migración `supabase/migrations/<timestamp>_add_game_bloque_buster.sql`, creada con `npx supabase migration new add_game_bloque_buster`. Contiene la fila de `bloque-buster` en `games` con `sort_order = 3`. Añade 12 puntuaciones de demo de jugadores distintos de `PLAYERS`, entre 200 y 3.400, con `setseed(0.08)`.
- Aplicación de la migración con `npx supabase db push` **previa confirmación explícita del usuario** y regeneración de tipos con `npm run supabase:types`.

**Fuera de alcance (para specs futuras):**

- Controles táctiles y jugabilidad en móvil.
- Sonido: `ball-bounce.mp3` y `break-sound.mp3` no se copian.
- Estadísticas extra en el HUD React (bloques restantes, racha).
- Selector de nivel inicial.
- Bucle infinito de niveles o aceleración tras el nivel 5.
- Power-ups, bloques duros o cualquier mecánica que no esté en el original.
- Utilidades compartidas de bucle e input entre motores.
- Cambios en `lib/game-engine.ts`, `lib/queries.ts`, `lib/games.ts`, `lib/session.tsx`, `components/game-canvas.tsx`, la acción `saveScore` y las páginas.
- Rankings por nivel o por modo.
- Tests automatizados.

## Modelo de datos

```ts
// lib/bloque-buster/engine.ts
export function createBloqueBusterGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance;
// BLOQUE BUSTER informa score (0 al empezar), level (1 al empezar) y lives (3 al empezar).

// lib/bloque-buster/constants.ts
export const W = 640;
export const H = 480;
export const BLOQUE_BUSTER_CONTROLS = "← → A D RATÓN MOVER · ESPACIO CLIC LANZAR · P PAUSA";
```

```tsx
// components/bloque-buster-screen.tsx
export function BloqueBusterScreen(props: GameScreenProps) {
  return <GameCanvas {...props} create={createBloqueBusterGame} width={W} height={H} label="BLOQUE BUSTER" />;
}
```

```ts
// components/game-player.tsx — nueva entrada
const GAME_SCREENS: Partial<Record<string, GameScreenEntry>> = {
  rocas: { Screen: RocasScreen, controls: ROCAS_CONTROLS },
  caida: { Screen: CaidaScreen, controls: CAIDA_CONTROLS },
  "bloque-buster": { Screen: BloqueBusterScreen, controls: BLOQUE_BUSTER_CONTROLS },
};
```

```sql
-- supabase/migrations/<timestamp>_add_game_bloque_buster.sql (forma, no el SQL final)
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'bloque-buster',
  'BLOQUE BUSTER',
  'Rebota la pelota y destruye muros de neón.',
  'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?',
  'ARCADE', 'cover-bricks', 'cyan', 3
);
-- + 12 filas de demo en scores con setseed(0.08), puntuaciones 200 + floor(random() * 3201),
--   como en 20261203144433_games_scores.sql
```

```ts
// lib/bloque-buster/engine.ts — estado de la partida (dentro del cierre), coordenadas del original
type BlockColor = "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";
interface Block { x: number; y: number; color: BlockColor; alive: boolean }
interface Explosion { x: number; y: number; color: BlockColor; elapsed: number } // elapsed en ms

let levelIndex = 0;                    // índice en LEVELS; el HUD recibe levelIndex + 1
let score = 0; let lives = START_LIVES;
const paddle = { x: (WIDTH - PADDLE_W) / 2 };
const ball = { x: 0, y: 0, vx: 0, vy: 0, stuck: true };
let blocks: Block[]; let explosions: Explosion[];
const input = { left: false, right: false, mouseX: null as number | null };
let state: "playing" | "over" = "playing";
```

```ts
// lib/bloque-buster/levels.ts
export const BLOCK_CHARS: Readonly<Record<string, BlockColor>>; // r y c m h g
export const LEVELS: readonly { speed: number; rows: readonly string[] }[]; // 5 niveles, filas de 14 caracteres
```

Organización de `lib/bloque-buster/`:

- `lib/bloque-buster/constants.ts`: contiene lo siguiente.
  - `W`, `H` y `BLOQUE_BUSTER_CONTROLS`.
  - Las constantes del original: `WIDTH`, `HEIGHT`, `HUD_HEIGHT`, `BLOCK_W`, `BLOCK_H`, `WALL_TOP`, `COLS`, `BLOCK_POINTS`, `START_LIVES`, las de la paleta (`PADDLE_*`), `BALL_SIZE`, `MAX_BOUNCE_ANGLE` y `MAX_DT`.
  - El desplazamiento del campo: `FIELD_X`, `FIELD_Y`.
  - Los colores de fondo, bandas, borde y texto.
- `lib/bloque-buster/levels.ts`: `BLOCK_CHARS` y `LEVELS`, copiados sin cambios de `levels.js`.
- `lib/bloque-buster/sprites.ts`: rectángulos de `SPRITES` y `EXPLOSION_FRAMES`, `EXPLOSION_DURATION` y la ruta `SPRITESHEET_SRC = "/juegos/bloque-buster/spritesheet-breakout.png"`. Se copian de `assets/spritesheet.js`, sin su cargador.
- `lib/bloque-buster/engine.ts`: estado, carga del spritesheet, input, `update` (paleta, pelota, colisiones, explosiones), dibujo, bucle y `createBloqueBusterGame`.

Constantes del juego:

| Constante | Valor | Unidad | Origen |
| --- | --- | --- | --- |
| `WIDTH` × `HEIGHT` | 448 × 512 | px | original, línea 1 (coordenadas internas del motor) |
| `HUD_HEIGHT` | 32 | px | original, línea 2 (techo de la pelota; la franja ya no se dibuja) |
| `BLOCK_W` × `BLOCK_H` | 32 × 16 | px | original, línea 3 |
| `WALL_TOP` | 64 | px | original, línea 4 |
| `COLS` | 14 | columnas | original, línea 5 |
| `BLOCK_POINTS` | 10 | puntos por bloque | original, línea 6 |
| `START_LIVES` | 3 | vidas | original, línea 7 |
| `PADDLE_W` × `PADDLE_H` | 96 × 12 | px | original, línea 8 |
| `PADDLE_Y` | 472 | px | original, línea 8 |
| `PADDLE_SPEED` | 420 | px/s | original, línea 8 |
| `BALL_SIZE` | 12 | px | original, línea 9 |
| `MAX_BOUNCE_ANGLE` | π/3 | rad | original, línea 10 |
| `MAX_DT` | 1/30 | s | original, línea 11 |
| `LEVELS[i].speed` | 300, 330, 360, 390, 420 | px/s | `levels.js` |
| `EXPLOSION_DURATION` | 150 | ms (4 frames) | `assets/spritesheet.js` |
| `W` × `H` | 640 × 480 | px | diseño (4:3 del CRT) |
| `FIELD_X`, `FIELD_Y` | 96, −32 | px | diseño (campo centrado, franja de HUD recortada) |
| `BG` | `#000` | color | original (`drawBackground`) |
| `BAND_BG`, `BORDER` | `#0a0a12`, `#2a2a3a` | color | diseño (borde igual que CAÍDA) |
| `HINT_FONT`, `HINT_COLOR` | `12px monospace`, `rgba(255,255,255,0.6)` | — | diseño (tipografía `monospace` del original) |
| `HINT_Y` | 496 | px (coordenadas del original) | diseño (bajo la paleta, y = 464 del mundo) |

Convenciones (contrato de SPEC 05, sin cambios):

- Estado en un cierre dentro de `createBloqueBusterGame`; dos instancias no comparten nada.
- `dt` en segundos, limitado a 1/30 como el original. Las explosiones acumulan `dt × 1000` en milisegundos, como el original.
- Dibujo:
  - primero, el fondo del mundo y las bandas en coordenadas del mundo;
  - después, `ctx.translate(FIELD_X, FIELD_Y)` con un recorte al campo, para dibujar bloques, explosiones, paleta, pelota y texto de lanzar en coordenadas del original;
  - por último, `ctx.restore()`.
- Input:
  - `keydown`/`keyup` en `window` y `mousemove`/`mousedown` en el canvas, todos quitados en `destroy`;
  - se ignoran los eventos que vienen de `input`, `textarea` o `contentEditable`;
  - `preventDefault` de `ArrowLeft`, `ArrowRight` y `Space` solo sin pausa y con la partida en curso;
  - `blur` de `window` suelta las teclas (sin pausar: la pausa es de `GamePlayer`), y también se quita en `destroy`.
- `pause()` suelta las teclas y descarta la X de ratón pendiente.
- `P` y `Escape` son de `GamePlayer`. La pausa propia del original (`P`, `blur`, `visibilitychange`) desaparece.
- `onStats({ score, level, lives })` se emite al empezar y después solo si cambia algún valor: bloque roto, vida perdida y nivel nuevo.
- Sprites: `new Image()` con `SPRITESHEET_SRC` y dibujo directo desde la imagen, sin canvas intermedio. El bucle rAF arranca en `onload`. Hasta entonces el canvas queda en negro. Si `destroy` llega antes de la carga, `onload` no arranca nada.
- Reinicio por `key={runId}`; el motor no tiene `reset`.
- La app no importa desde `references/`.

## Plan de implementación

1. **Constantes, niveles y sprites.** Crear `lib/bloque-buster/constants.ts` (incluido `BLOQUE_BUSTER_CONTROLS`), `lib/bloque-buster/levels.ts` y `lib/bloque-buster/sprites.ts`, copiando los valores del original sin cambios. Copiar `spritesheet-breakout.png` a `public/juegos/bloque-buster/`. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
2. **Lógica del juego.** En `lib/bloque-buster/engine.ts`, añadir `createBloqueBusterGame` con:
   - carga de nivel y creación de bloques;
   - paleta, pelota pegada y lanzamiento;
   - paredes y techo;
   - colisión con bloques y rebote en la paleta;
   - explosiones, vidas, avance de nivel y fin de partida;
   - `pause`/`resume`/`destroy` y los callbacks.

   Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
3. **Input y dibujo.** Completar el motor con teclado, ratón y `blur`, con limpieza de listeners. Cargar el spritesheet y dibujar fondo, bandas, bordes, campo desplazado, bloques, explosiones, paleta, pelota y `ESPACIO PARA LANZAR`. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
4. **Pantalla y registro.** Crear `components/bloque-buster-screen.tsx` y añadir la entrada en `GAME_SCREENS`. Verificación:
   - `npm run build` sin errores;
   - en `npm run dev`, `/juegos/rocas/jugar` y `/juegos/caida/jugar` siguen igual;
   - `/juegos/bloque-buster/jugar` todavía da 404 porque BLOQUE BUSTER aún no está en `games` (esperado).
5. **Publicación.** Crear la migración `add_game_bloque_buster`. **Pedir confirmación al usuario** y aplicarla con `npx supabase db push`; después, `npm run supabase:types`. Verificación: `select count(*) from scores where game_id = 'bloque-buster'` da 12 y `npx supabase migration list --linked` muestra la migración aplicada.

## Criterios de aceptación

Base (contrato de plataforma):

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores y prerenderiza `/juegos/bloque-buster`.
- [ ] Ningún archivo de `app/`, `components/` o `lib/` importa desde `references/`.
- [ ] `createBloqueBusterGame` está tipado como `(canvas, callbacks: GameCallbacks) => GameInstance` y `lib/game-engine.ts` no cambia.
- [ ] `/juegos/bloque-buster/jugar` muestra el juego en el CRT sin errores en consola, y la página no hace scroll con flechas ni ESPACIO.
- [ ] El HUD de la plataforma muestra puntuación, nivel y vidas desde `onStats`.
- [ ] El canvas no dibuja puntuación, nivel, vidas, GAME OVER, pantalla de inicio, selector de nivel, menú de pausa ni pantalla de reinicio.
- [ ] Al perder se abre `FIN DEL JUEGO` con la puntuación final, y el juego deja de reaccionar al teclado y al ratón.
- [ ] Escribir iniciales en el modal no mueve la paleta ni lanza la pelota.
- [ ] `FIN` durante la partida congela el juego y abre el modal con la puntuación actual.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego y muestran `EN PAUSA`. Repetir la acción lo reanuda sin que la pelota salte.
- [ ] Cambiar de pestaña y volver deja la partida en pausa.
- [ ] En pausa, mover el ratón o hacer clic sobre el canvas no mueve la paleta ni lanza la pelota.
- [ ] `JUGAR DE NUEVO` empieza con puntuación 0, nivel 01, 3 vidas, el muro del nivel 1 completo y la pelota pegada a la paleta.
- [ ] Salir con `SALIR` y volver a entrar no duplica listeners: mantener `→` mueve la paleta a la misma velocidad y un clic lanza una sola pelota.
- [ ] El canvas se ve nítido con `devicePixelRatio` 2 y mantiene la proporción 4:3 al cambiar el ancho de la ventana.
- [ ] La línea de controles sale de `BLOQUE_BUSTER_CONTROLS` vía `GAME_SCREENS` y aparece bajo el CRT.

Publicación y leaderboard:

- [ ] La migración `add_game_bloque_buster` está versionada y `npx supabase migration list --linked` la muestra aplicada en remoto.
- [ ] `games` contiene la fila `bloque-buster` con `sort_order = 3`, título `BLOQUE BUSTER`, `ARCADE`, `cover-bricks` y `cyan`.
- [ ] `scores` tiene 12 puntuaciones de demo de `bloque-buster`, entre 200 y 3.400, con jugadores distintos.
- [ ] Sin cambios en `lib/queries.ts` ni en las páginas, BLOQUE BUSTER aparece en estos sitios (las listas con `"use cache"` lo muestran cuando caduca su caché o tras un build sin caché previa, como verificó SPEC 07):
  - la Home;
  - la Biblioteca, también con el filtro `ARCADE`;
  - `/juegos/bloque-buster`, con top 10, «Mejor global» y «Partidas»;
  - `/salon`, con una pestaña BLOQUE BUSTER con podio y top 12.
- [ ] `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y luego `GUARDADO · TU MEJOR MARCA: PUESTO #NN`, y añade una fila en `scores` con `game_id = 'bloque-buster'`.
- [ ] Tras guardar, `/salon` y `/juegos/bloque-buster` reflejan la puntuación como muy tarde en la segunda petición a cada página.
- [ ] ROCAS y CAÍDA se siguen jugando igual.

Propios de BLOQUE BUSTER:

- [ ] Al cargar se ve el campo centrado entre dos bandas con borde, con el muro del nivel 1 (6 filas de 14 bloques: rojo, amarillo, cian, magenta, rosa y verde). Se ven también la paleta centrada, la pelota pegada encima y `ESPACIO PARA LANZAR` bajo la paleta.
- [ ] `←`/`→` y `A`/`D` mantenidas mueven la paleta, que no sale del campo. Con la pelota pegada, la pelota la acompaña.
- [ ] Mover el ratón sobre el canvas centra la paleta en el cursor, también con el CRT escalado.
- [ ] `ESPACIO` o un clic sobre el canvas lanzan la pelota recta hacia arriba y el texto `ESPACIO PARA LANZAR` desaparece.
- [ ] La pelota rebota en las paredes laterales y en el borde superior del campo.
- [ ] En la paleta, la pelota rebota con un ángulo que depende del punto de impacto: recta en el centro y hasta 60° en los bordes.
- [ ] Romper un bloque suma exactamente 10 puntos en el HUD y muestra su explosión.
- [ ] Si la pelota sale por abajo, el HUD resta una vida y la pelota vuelve pegada a la paleta.
- [ ] Con la tercera pelota perdida se abre `FIN DEL JUEGO`.
- [ ] Al romper el último bloque del nivel 1, el HUD muestra nivel 02. Aparece el muro en pirámide, con la pelota pegada a la paleta y sin overlay. Tras lanzarla, la pelota va más rápida (330 px/s frente a 300).
- [ ] Los 5 muros del original aparecen en orden: completo, pirámide, ajedrez, marcos y compacto con canal.
- [ ] Al romper el último bloque del nivel 5 se abre `FIN DEL JUEGO` con la puntuación final (3.640 si no se perdió ningún bloque por el camino).
- [ ] No se reproduce ningún sonido ni se piden archivos `.mp3`.

## Decisiones

- **Sí:** contrato de SPEC 05 (`GameCallbacks` → `GameInstance`) y publicación de SPEC 06 (fila en `games` por migración). El juego hereda HUD, pausa, modal, guardado y leaderboard sin tocar la plataforma.
- **Sí:** 12 puntuaciones de demo con semilla fija, como ROCAS y CAÍDA. El Salón y el detalle no salen vacíos.
- **Sí:** confirmación explícita antes de `npx supabase db push`. Es una escritura en producción.
- **Sí:** publicar como BLOQUE BUSTER con los textos, la categoría, la portada y el color de `references/templates/data.jsx` retirados en SPEC 06. Ya describen este juego y evitan usar una marca registrada.
- **No:** «Arkanoid» como título. Es una marca registrada.
- **Sí:** `sort_order = 3` y `setseed(0.08)`. Son los siguientes libres (ROCAS 1 y 0.06, CAÍDA 2 y 0.07).
- **Sí:** migración `add_game_bloque_buster`, con guion bajo. El nombre de la migración sigue el estilo snake_case de las existentes, aunque el `id` lleve guion.
- **Sí:** mundo 640×480 recortando la franja de HUD de 32 px. El campo de 448×480 cabe sin escalar en un 4:3 exacto, y la física no cambia: el motor trabaja en coordenadas del original y solo el dibujo se desplaza.
- **No:** mundo 704×528 con el original entero. Dejaría una franja vacía de 32 px sobre el campo.
- **No:** 448×512 con CSS propio. Rompe el patrón de `.game-canvas` y obliga a estilos nuevos.
- **Sí:** vidas en el HUD de la plataforma (3 al empezar). El original las tiene.
- **Sí:** nivel = índice del muro + 1, de 1 a 5, siempre empezando en 1. Todas las partidas del ranking empiezan igual.
- **No:** selector de nivel inicial. Haría incomparables las puntuaciones y necesita una pantalla de inicio, que es de la plataforma.
- **Sí:** al limpiar el nivel 5 la partida termina con `onGameOver`. Es fiel al `¡HAS GANADO!` del original, y el modal `FIN DEL JUEGO` permite guardar la puntuación.
- **No:** repetir los niveles tras el 5, con o sin aceleración. Cambia el juego original y añade constantes nuevas.
- **Sí:** el siguiente nivel se carga al instante con la pelota pegada. La pelota pegada ya da una pausa natural, y el overlay `NIVEL N COMPLETADO` es una pantalla que el contrato retira del canvas.
- **No:** aviso temporal `NIVEL N` en el canvas. El HUD ya muestra el nivel y añadiría un temporizador sin valor de juego.
- **Sí:** ratón como el original (`mousemove` y `mousedown` en el canvas). Es un control propio del juego, y los listeners en el canvas se quitan en `destroy` igual que los de `window`.
- **Sí:** bandas laterales con borde y el texto `ESPACIO PARA LANZAR` con la pelota pegada. El texto es información de juego en tiempo real (qué hacer ahora), no HUD ni pantalla de inicio.
- **No:** panel `BLOQUES` restantes en una banda. No está en el original.
- **Sí:** `MAX_DT = 1/30`, el del original. El checklist de port copia las constantes sin cambios, y el contrato solo exige que `dt` esté limitado.
- **Sí:** `blur` suelta las teclas sin pausar. Evita una paleta que se mueve sola si el `keyup` se pierde. La pausa sigue siendo solo de `GamePlayer`.
- **Sí:** spritesheet en `public/juegos/bloque-buster/` y dibujo directo desde la `Image`. El canvas intermedio del original (`document.createElement('canvas')`) no aporta nada y el contrato prohíbe nodos del DOM fuera del canvas.
- **No:** `validateLevels` del original. Los niveles son constantes copiadas sin cambios y no se editan en ejecución.
- **No:** sonido. Queda fuera como en SPEC 05 y SPEC 07; los `.mp3` no se copian.
- **Sí:** reutilizar `GameCanvas` (SPEC 07). `BloqueBusterScreen` es un envoltorio de una línea.
- **Sí:** puntuaciones de demo entre 200 y 3.400. Van de partidas que no pasan del nivel 1 a casi completar el juego, sin llegar al máximo teórico de 3.640.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Listeners o rAF que sobreviven al desmontar | `destroy` cancela el rAF y quita todos los listeners: `window` (teclado y `blur`) y canvas (ratón). Hay un criterio de entrar y salir, y Strict Mode lo pone a prueba en desarrollo. |
| Salto de tiempo al reanudar | `resume()` fuerza `dt = 0` y `dt` está limitado a 1/30. La pelota no atraviesa bloques ni la paleta al volver. |
| La migración se aplica en producción con datos erróneos | Revisión del SQL y confirmación antes de `db push`. Las restricciones de `games` y `scores` rechazan valores fuera de formato. |
| Divergencia de comportamiento respecto al original | Constantes y niveles copiados sin cambios; el motor trabaja en las coordenadas del original. Hay criterios propios de puntos, rebote, vidas y velocidad por nivel. |
| X del ratón mal convertida con el CRT escalado o el desplazamiento del campo | Conversión con `getBoundingClientRect` del canvas y `W / rect.width`, menos `FIELD_X`. Hay un criterio con el CRT escalado. |
| El spritesheet tarda o falla en cargar | El bucle arranca en `onload` y el canvas queda en negro hasta entonces. Un fallo de carga se registra en consola y se detecta en la verificación (`/juegos/bloque-buster/spritesheet-breakout.png` debe responder 200). |
| `destroy` antes de que cargue el spritesheet | `onload` comprueba que la instancia sigue viva antes de arrancar el bucle. |
| Pelota rápida que atraviesa un bloque en un frame | A 420 px/s y `dt ≤ 1/30` avanza 14 px como máximo, menos que el alto de un bloque (16 px). Es el mismo límite que el original. |
| La fila nueva no aparece en listas cacheadas justo tras `db push` | Es el comportamiento conocido de `"use cache"` documentado en SPEC 06/07. La verificación espera a que caduque la caché o usa un build limpio. |

## Lo que **no** está en esta spec

- Controles táctiles y móvil.
- Sonido.
- Estadísticas extra en el HUD (bloques restantes, racha).
- Selector de nivel inicial.
- Niveles infinitos o aceleración tras el nivel 5.
- Power-ups o mecánicas nuevas.
- Bucle e input compartidos entre motores.
- Cambios en la plataforma (contrato, consultas, páginas, guardado, `GameCanvas`).
- Rankings por nivel o modo.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
