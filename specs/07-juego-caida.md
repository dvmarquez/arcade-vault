# SPEC 07 — Juego CAÍDA: port de `03-tetris`

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-03
> **Objetivo:** Portar `references/started-games/03-tetris/` a TypeScript y publicarlo como **CAÍDA** (`id: "caida"`) jugable en `/juegos/caida/jugar`, integrado en el Reproductor y con leaderboard en Supabase.

## Por qué existe esta spec

CAÍDA es el segundo juego real de Arcade Vault: un juego de piezas que caen y completan líneas, con el catálogo que ya tenía antes de SPEC 06.

SPEC 05 fijó cómo se conecta un motor a la plataforma (`lib/game-engine.ts`, `GAME_SCREENS`) y SPEC 06 cómo se publica (`games` en Supabase con su leaderboard). Esta spec aplica ese camino a CAÍDA: motor en `lib/caida/`, pantalla en `components/caida-screen.tsx`, entrada en `GAME_SCREENS` y migración `add_game_caida` con la fila del catálogo y puntuaciones de demo. Las páginas, las consultas y la acción de guardado no cambian.

El original es un `game.js` de ~620 líneas pensado para una página suelta. Usa variables globales y más de 25 `getElementById`. Su HUD (`SCORE`, `LINES`, `LEVEL`, `NEXT`) es un panel HTML. Tiene overlay de inicio y de GAME OVER con botón de reinicio, y un menú de pausa `<dialog>` abierto con `P`/`Escape`. Guarda récords, nivel inicial, skin y tema en localStorage, y ofrece 4 skins y tema claro. Por eso se porta a un módulo con ciclo de vida explícito, igual que ROCAS.

Al ser el segundo juego real, se extrae la pantalla canvas común que SPEC 05 dejó prevista para este momento.

## Alcance

**Entra:**

- Motor en `lib/caida/` en TypeScript estricto, sin variables globales ni acceso al DOM fuera del canvas:
  - Mismas reglas que el original:
    - Tablero de 10×20 celdas de 30 px.
    - 9 piezas: I, O, T, S, Z, J, L, la tuerca N (3×3 con hueco) y la U.
    - Rotación horaria con *wall kicks* `[0, -1, 1, -2, 2]`.
    - Pieza fantasma con `alpha 0.2`.
    - Soft drop (+1 punto por fila) y hard drop (+2 por celda).
    - Puntos por líneas `[0, 100, 300, 500, 800] × nivel`.
  - Nivel: empieza siempre en 1 y es `1 + floor(líneas / 10)`. Intervalo de caída `max(0,1 s; 1 s − (nivel − 1) × 0,09 s)`.
  - Fin de partida: la pieza nueva colisiona al aparecer.
  - Mundo lógico fijo de 800×600: tablero de 300×600 centrado (x = 250).
  - El canvas sigue dibujando:
    - el tablero con rejilla, borde, bloques fijados, pieza fantasma y pieza actual;
    - a la derecha, `SIGUIENTE` con la pieza siguiente en una caja de 120×120;
    - a la izquierda, `LÍNEAS` con el número de líneas completadas.
  - El canvas deja de dibujar: puntuación, nivel, GAME OVER, la pantalla de inicio, el menú de pausa, la tabla de récords y el reinicio. La partida empieza jugando al montarse.
  - Estilo: solo la skin `neon` del original:
    - colores `[null, '#00f0ff', '#fff200', '#d400ff', '#39ff14', '#ff1744', '#2979ff', '#ff9100', '#e0e0ff', '#ff2ec4']`;
    - fondo `#000` y rejilla `#0c1420`;
    - celdas con contorno, glow y relleno al 35 %.
  - Textos con la tipografía y los colores del tema oscuro del original: etiqueta `#555570`, valor `#7aa2f7`, `'Courier New', monospace`.
- `createCaidaGame(canvas, callbacks: GameCallbacks): GameInstance` con `pause` / `resume` (`dt = 0`) / `destroy`, `onStats` solo al cambiar y `onGameOver` una vez. CAÍDA no tiene vidas: `onStats` no envía `lives` y el HUD oculta el bloque `Vidas`.
- Pantalla canvas genérica `components/game-canvas.tsx`, extraída de `components/rocas-screen.tsx`. Recibe el motor, el tamaño del mundo y la etiqueta accesible.
- `components/rocas-screen.tsx` pasa a ser un envoltorio de `GameCanvas`, sin cambio de comportamiento.
- Componente cliente `components/caida-screen.tsx`, envoltorio de `GameCanvas`.
- Entrada `caida: { Screen: CaidaScreen, controls: CAIDA_CONTROLS }` en `GAME_SCREENS`. Texto: `← → MOVER · ↑ X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA`.
- Portada: reutiliza `cover-tetro`, que ya existe en `app/globals.css`.
- Migración `supabase/migrations/<timestamp>_add_game_caida.sql`, creada con `npx supabase migration new add_game_caida`. Contiene la fila de `caida` en `games` con `sort_order = 2`. Añade 12 puntuaciones de demo de jugadores distintos de `PLAYERS`, entre 2.000 y 180.000, con `setseed(0.07)`.
- Aplicación de la migración con `npx supabase db push` **previa confirmación explícita del usuario** y regeneración de tipos con `npm run supabase:types`.
- Actualización de la nota del criterio pendiente de SPEC 06 en `specs/06-leaderboard-y-tabla-juegos.md`.

**Fuera de alcance (para specs futuras):**

- Controles táctiles y jugabilidad en móvil.
- Sonido.
- Estadísticas extra en el HUD React (líneas, combo). Las líneas solo se dibujan en el canvas.
- Combo y combo máximo del original.
- Selector de nivel inicial.
- Skins `retro`, `pastel` y `pixel`, selector de skin y tema claro.
- Récords locales (`tetris-records`) y cualquier clave de localStorage del original.
- Utilidades compartidas de bucle e input entre motores: CAÍDA funciona por eventos de tecla y ROCAS por teclas mantenidas.
- Repetición de movimiento propia (DAS/ARR); se usa la autorrepetición del teclado, como el original.
- Cambios en `lib/game-engine.ts`, `lib/queries.ts`, `lib/games.ts`, `lib/session.tsx`, la acción `saveScore` y las páginas.
- Rankings por nivel o por modo.
- Tests automatizados.

## Modelo de datos

```ts
// lib/caida/engine.ts
export function createCaidaGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance;
// CAÍDA informa score (0 al empezar) y level (1 al empezar). Nunca lives.

// lib/caida/constants.ts
export const W = 800;
export const H = 600;
export const CAIDA_CONTROLS = "← → MOVER · ↑ X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA";
```

```tsx
// components/game-canvas.tsx — pantalla canvas común (extraída de RocasScreen)
interface GameCanvasProps extends GameScreenProps {
  create: (canvas: HTMLCanvasElement, callbacks: GameCallbacks) => GameInstance; // función de módulo, estable
  width: number;  // ancho del mundo lógico
  height: number; // alto del mundo lógico
  label: string;  // aria-label del canvas
}
export function GameCanvas(props: GameCanvasProps): JSX.Element;

// components/rocas-screen.tsx
export function RocasScreen(props: GameScreenProps) {
  return <GameCanvas {...props} create={createRocasGame} width={W} height={H} label="ROCAS" />;
}
// components/caida-screen.tsx: igual, con createCaidaGame y label="CAÍDA"
```

```ts
// components/game-player.tsx — nueva entrada
const GAME_SCREENS: Partial<Record<string, GameScreenEntry>> = {
  rocas: { Screen: RocasScreen, controls: ROCAS_CONTROLS },
  caida: { Screen: CaidaScreen, controls: CAIDA_CONTROLS },
};
```

```sql
-- supabase/migrations/<timestamp>_add_game_caida.sql (forma, no el SQL final)
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'caida',
  'CAÍDA',
  'Encaja las piezas antes de que el techo te aplaste.',
  'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
  'PUZZLE', 'cover-tetro', 'magenta', 2
);
-- + 12 filas de demo en scores con setseed(0.07), puntuaciones 2000 + floor(random() * 178001),
--   como en 20261203144433_games_scores.sql
```

```ts
// lib/caida/engine.ts — estado de la partida (dentro del cierre)
type Cell = number;                    // 0 = vacía; 1..9 = índice de pieza/color
type Shape = Cell[][];
interface Piece { type: number; shape: Shape; x: number; y: number }

let board: Cell[][];                   // ROWS × COLS
let current: Piece; let next: Piece;
let score = 0; let lines = 0; let level = 1;
let dropAccum = 0;                     // segundos acumulados hacia la siguiente caída
let state: "playing" | "over" = "playing";
```

Organización de `lib/caida/`:

- `lib/caida/constants.ts`: `W`, `H`, `COLS`, `ROWS`, `BLOCK`, posiciones del tablero y paneles, `PIECES`, `COLORS` (skin neón), `LINE_SCORES`, `KICKS`, constantes de caída, colores de rejilla, fondo y texto, y `CAIDA_CONTROLS`.
- `lib/caida/engine.ts`: tablero, piezas, colisión, rotación, bloqueo, limpieza de líneas, input, bucle, dibujo y `createCaidaGame`.

Constantes del juego:

| Constante | Valor | Unidad | Origen |
| --- | --- | --- | --- |
| `COLS` × `ROWS` | 10 × 20 | celdas | original, líneas 3–4 |
| `BLOCK` | 30 | px | original, línea 5 |
| `BOARD_X`, `BOARD_Y` | 250, 0 | px | diseño (tablero centrado en 800×600) |
| `NEXT_X`, `NEXT_Y`, `NEXT_SIZE` | 615, 60, 120 | px | diseño (caja de 120×120 del original, centrada en el hueco derecho) |
| `LINES_X`, `LINES_Y` | 125, 60 | px | diseño (centro del hueco izquierdo) |
| `LINE_SCORES` | `[0, 100, 300, 500, 800]` | puntos × nivel | original, línea 34 |
| `SOFT_DROP_POINTS` | 1 | puntos por fila | original, línea 236 |
| `HARD_DROP_POINTS` | 2 | puntos por celda | original, línea 228 |
| `LINES_PER_LEVEL` | 10 | líneas | original, línea 215 |
| `DROP_BASE` | 1 | s | original, línea 260 (1000 ms) |
| `DROP_STEP` | 0,09 | s por nivel | original, línea 260 (90 ms) |
| `DROP_MIN` | 0,1 | s | original, línea 260 (100 ms) |
| `KICKS` | `[0, -1, 1, -2, 2]` | columnas | original, línea 182 |
| `GHOST_ALPHA` | 0,2 | — | original, línea 315 |
| `MAX_DT` | 0,05 | s | SPEC 05 |
| `BG`, `GRID`, `BORDER` | `#000`, `#0c1420`, `#2a2a3a` | color | skin neón y `--border` del original |
| `LABEL_COLOR`, `VALUE_COLOR` | `#555570`, `#7aa2f7` | color | `--label` y `--accent` del original |

Convenciones (contrato de SPEC 05, sin cambios):

- Estado en un cierre dentro de `createCaidaGame`; dos instancias no comparten nada.
- `dt` en segundos, limitado a 0,05. La caída acumula `dt` en `dropAccum` y baja una fila al superar el intervalo del nivel, como el original con milisegundos.
- Input en `window` con `keydown`, quitado en `destroy`. Cada `keydown` ejecuta una acción, incluidas las autorrepeticiones, como el original. Teclas: `ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp`, `KeyX` y `Space`.
- Se ignoran los eventos que vienen de `input`, `textarea` o `contentEditable`. `preventDefault` de flechas y `Space` solo sin pausa y con la partida en curso.
- `P` y `Escape` son de `GamePlayer`. El menú de pausa del original desaparece.
- `onStats({ score, level })` se emite al empezar y después solo si cambia `score` o `level`: soft drop, hard drop y limpieza de líneas.
- Reinicio por `key={runId}`; el motor no tiene `reset`.
- `GameCanvas` sigue el patrón de `RocasScreen`: backing store `width·dpr × height·dpr` con `setTransform`, `create` en un `useEffect` con `destroy` en el cleanup, callbacks con `useEffectEvent`, y `pause`/`resume` según `paused`.
- La app no importa desde `references/`.

## Plan de implementación

1. **Pantalla canvas común.** Crear `components/game-canvas.tsx` moviendo la lógica de `components/rocas-screen.tsx`, y dejar `RocasScreen` como envoltorio. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores. En `npm run dev`, `/juegos/rocas/jugar` se juega igual, con pausa, `FIN` y `JUGAR DE NUEVO`.
2. **Constantes.** Crear `lib/caida/constants.ts` (incluido `CAIDA_CONTROLS`) copiando del original sin cambios las piezas, los colores de la skin neón y los valores de puntuación y caída. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
3. **Lógica del tablero.** En `lib/caida/engine.ts`, añadir `createCaidaGame` con tablero, piezas aleatorias, colisión, rotación con kicks, bloqueo, limpieza de líneas, puntuación, nivel y caída por `dt`. Añadir también `pause`/`resume`/`destroy` y los callbacks. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
4. **Input y dibujo.** Completar el motor con input y limpieza de listeners. Dibujar fondo, rejilla, borde, bloques, fantasma, pieza actual, `SIGUIENTE` y `LÍNEAS`. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
5. **Pantalla y registro.** Crear `components/caida-screen.tsx` y añadir la entrada en `GAME_SCREENS`. Verificación: `npm run build` sin errores. En `npm run dev`, `/juegos/rocas/jugar` sigue igual y `/juegos/caida/jugar` todavía da 404 porque CAÍDA aún no está en `games` (esperado).
6. **Publicación.** Crear la migración `add_game_caida`. **Pedir confirmación al usuario** y aplicarla con `npx supabase db push`; después, `npm run supabase:types`. Verificación: `select count(*) from scores where game_id = 'caida'` da 12 y `npx supabase migration list --linked` muestra la migración aplicada.
7. **Cierre de SPEC 06.** Actualizar la nota «Pendiente» del criterio de la fila nueva en `specs/06-leaderboard-y-tabla-juegos.md`: queda verificado con la publicación de CAÍDA. Verificación: la nota indica la fecha y esta spec.

## Criterios de aceptación

Base (contrato de plataforma):

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores y prerenderiza `/juegos/caida`.
- [ ] Ningún archivo de `app/`, `components/` o `lib/` importa desde `references/`.
- [ ] `createCaidaGame` está tipado como `(canvas, callbacks: GameCallbacks) => GameInstance` y `lib/game-engine.ts` no cambia.
- [ ] `/juegos/caida/jugar` muestra el juego en el CRT sin errores en consola, y la página no hace scroll con flechas ni ESPACIO.
- [ ] El HUD de la plataforma muestra puntuación y nivel desde `onStats`, y el bloque `Vidas` no aparece.
- [ ] El canvas no dibuja puntuación, nivel, vidas, GAME OVER, pantalla de inicio, menú de pausa ni tabla de récords.
- [ ] Al perder se abre `FIN DEL JUEGO` con la puntuación final y el juego deja de reaccionar al teclado.
- [ ] Escribir iniciales en el modal no mueve, rota ni suelta piezas.
- [ ] `FIN` durante la partida congela el juego y abre el modal con la puntuación actual.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego y muestran `EN PAUSA`. Repetir la acción lo reanuda sin que la pieza baje de golpe.
- [ ] Cambiar de pestaña y volver deja la partida en pausa.
- [ ] `JUGAR DE NUEVO` empieza con puntuación 0, nivel 01, tablero vacío y `LÍNEAS 0`.
- [ ] Salir con `SALIR` y volver a entrar no duplica listeners: una pulsación de `→` mueve la pieza una sola columna.
- [ ] El canvas se ve nítido con `devicePixelRatio` 2 y mantiene la proporción 4:3 al cambiar el ancho de la ventana.
- [ ] La línea de controles sale de `CAIDA_CONTROLS` vía `GAME_SCREENS` y aparece bajo el CRT.

Pantalla común:

- [ ] `components/game-canvas.tsx` existe y es el único sitio que crea el backing store y llama a `create`, `pause`, `resume` y `destroy`.
- [ ] `RocasScreen` y `CaidaScreen` solo renderizan `GameCanvas` con su motor, su tamaño y su etiqueta.
- [ ] ROCAS se sigue jugando igual que en SPEC 05: puntuación, vidas, nivel, power-ups, pausa y reinicio.

Publicación y leaderboard:

- [ ] La migración `add_game_caida` está versionada y `npx supabase migration list --linked` la muestra aplicada en remoto.
- [ ] `games` contiene la fila `caida` con `sort_order = 2`, título `CAÍDA`, `PUZZLE`, `cover-tetro` y `magenta`.
- [ ] `scores` tiene 12 puntuaciones de demo de `caida`, entre 2.000 y 180.000, con jugadores distintos.
- [ ] Sin cambios en `lib/queries.ts` ni en las páginas, CAÍDA aparece en:
  - la Home;
  - la Biblioteca, también con el filtro `PUZZLE`;
  - `/juegos/caida`, con top 10, «Mejor global» y «Partidas»;
  - `/salon`, con una pestaña CAÍDA con podio y top 12.
- [ ] `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y luego `GUARDADO · TU MEJOR MARCA: PUESTO #NN`, y añade una fila en `scores` con `game_id = 'caida'`.
- [ ] Tras guardar, `/salon` y `/juegos/caida` reflejan la puntuación como muy tarde en la segunda petición a cada página.
- [ ] La nota del criterio pendiente de SPEC 06 (una fila nueva en `games` aparece sin cambios de código) queda actualizada como verificada.

Propios de CAÍDA:

- [ ] Al cargar se ve el tablero vacío centrado con una pieza arriba, `SIGUIENTE` con otra pieza a la derecha y `LÍNEAS 0` a la izquierda.
- [ ] `←`/`→` mueven la pieza una columna sin atravesar paredes ni bloques. `↑` y `X` la rotan en sentido horario, desplazándola hasta 2 columnas si choca con la pared.
- [ ] `↓` baja la pieza una fila y suma 1 punto en el HUD.
- [ ] `ESPACIO` la deja caer donde marca la fantasma, suma 2 puntos por celda recorrida y la fija.
- [ ] Completar 1, 2, 3 o 4 líneas a la vez en el nivel 1 suma 100, 300, 500 u 800 puntos. En el nivel 2 suma el doble.
- [ ] Las líneas completas desaparecen, las de encima bajan y `LÍNEAS` aumenta en la cantidad limpiada.
- [ ] Al llegar a 10 líneas el HUD muestra nivel 02 y la caída automática es más rápida (0,91 s por fila en vez de 1 s).
- [ ] La pieza fantasma se dibuja translúcida en la posición de aterrizaje.
- [ ] Aparecen las 9 piezas del original, incluidas la tuerca (3×3 con hueco) y la U.
- [ ] Las piezas se dibujan con los colores y el glow de la skin neón sobre fondo negro.
- [ ] Cuando una pieza nueva no cabe al aparecer, se abre `FIN DEL JUEGO`.
- [ ] El juego no lee ni escribe ninguna clave `tetris-*` en localStorage.

## Decisiones

- **Sí:** contrato de SPEC 05 (`GameCallbacks` → `GameInstance`) y publicación de SPEC 06 (fila en `games` por migración). El juego hereda HUD, pausa, modal, guardado y leaderboard sin tocar la plataforma.
- **Sí:** 12 puntuaciones de demo con semilla fija, como ROCAS. El Salón y el detalle no salen vacíos.
- **Sí:** confirmación explícita antes de `npx supabase db push`. Es una escritura en producción.
- **Sí:** publicar como CAÍDA con los textos, la categoría, la portada y el color retirados en SPEC 06. Ya describen este juego y evitan usar una marca registrada.
- **No:** nombre nuevo o «Tetris». El primero obliga a escribir textos y portada nuevos; el segundo es una marca registrada.
- **Sí:** solo la skin neón. Es del propio original, así que no es un restyle, y encaja con el CRT neón de la plataforma.
- **No:** las 4 skins con selector, ni el tema claro. Necesitan UI fuera del canvas y persistencia propia.
- **Sí:** mundo 800×600 con el tablero de 300×600 centrado. Cabe sin escalar en el 4:3 del CRT, y los huecos laterales alojan `SIGUIENTE` y `LÍNEAS`.
- **Sí:** `LÍNEAS` dibujado en el canvas. Es información de juego en tiempo real (cuánto falta para subir de nivel) y no hay que cambiar `GameStats`.
- **No:** líneas o combo en el HUD React. SPEC 05 dejó las estadísticas extra del HUD para la spec que cambie `GameStats`.
- **No:** combo y combo máximo. Solo alimentaban la tabla de récords local, que desaparece.
- **Sí:** nivel inicial fijo en 1. Todas las partidas del ranking empiezan igual y el menú de pausa del original desaparece.
- **No:** selector de nivel inicial. Necesitaría UI nueva y haría incomparables las puntuaciones.
- **Sí:** puntuaciones de demo entre 2.000 y 180.000. Cubre partidas cortas y muy buenas, con un tope cercano al 184.220 que el catálogo mock daba a CAÍDA.
- **Sí:** extraer solo la pantalla canvas (`components/game-canvas.tsx`). Es idéntica en los dos juegos salvo motor, tamaño y etiqueta.
- **No:** compartir ya bucle e input. CAÍDA actúa por evento de tecla y ROCAS por teclas mantenidas; no hay una abstracción común clara.
- **No:** duplicar `RocasScreen`. Serían dos copias del manejo de DPR y ciclo de vida que acabarían divergiendo.
- **Sí:** mantener `RocasScreen` y `CaidaScreen` como envoltorios. `GAME_SCREENS` sigue recibiendo un `ComponentType<GameScreenProps>` y su tipo no cambia.
- **Sí:** autorrepetición del teclado y una acción por `keydown`, como el original. Mantiene la sensación del juego sin añadir DAS/ARR.
- **Sí:** caída por `dt` acumulado en segundos con el mismo intervalo que el original en milisegundos. Encaja con `pause`/`resume` y `dt = 0` del contrato.
- **Sí:** `X` como tecla alternativa de rotación, como en el original. No choca con ninguna tecla de la plataforma.
- **No:** récords locales del original. El leaderboard de Supabase es la única fuente de puntuaciones (SPEC 06).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Listeners o rAF que sobreviven al desmontar | `destroy` cancela el rAF y quita todos los listeners. Hay un criterio de entrar y salir, y Strict Mode lo pone a prueba en desarrollo. |
| Salto de tiempo al reanudar | `resume()` fuerza `dt = 0` y `dt` está limitado. La pieza no baja varias filas de golpe. |
| La migración se aplica en producción con datos erróneos | Revisión del SQL y confirmación antes de `db push`. Las restricciones de `games` y `scores` rechazan valores fuera de formato. |
| Divergencia de comportamiento respecto al original | Constantes copiadas sin cambios y criterios propios de puntuación, nivel y velocidad. |
| Regresión de ROCAS al extraer `GameCanvas` | El paso 1 es solo la extracción y se verifica jugando ROCAS antes de tocar CAÍDA. Hay un criterio de que ROCAS se juega igual. |
| `create` inestable que recree el motor en cada render | `create` es una función de módulo (`createRocasGame`, `createCaidaGame`). El efecto de `GameCanvas` se ejecuta una vez por montaje. |
| El glow (`shadowBlur`) de la skin neón penaliza el rendimiento con el tablero lleno | El dibujo es de 200 celdas como máximo y `shadowBlur` se restablece tras cada celda, como en el original. Si se nota en la verificación, se dibuja el glow solo en la pieza actual. |
| Autorrepetición distinta según sistema operativo | Es el comportamiento del original. El DAS/ARR propio queda fuera de alcance. |

## Lo que **no** está en esta spec

- Controles táctiles y móvil.
- Sonido.
- Líneas o combo en el HUD React, y el combo en general.
- Selector de nivel inicial.
- Otras skins, selector de skin y tema claro.
- Récords locales del original.
- Bucle e input compartidos entre motores.
- DAS/ARR propio.
- Cambios en la plataforma (contrato, consultas, páginas, guardado).
- Rankings por nivel o modo.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
