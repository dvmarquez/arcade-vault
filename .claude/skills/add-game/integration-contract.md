# Contrato de integración de un juego en Arcade Vault

Reglas fijadas por SPEC 05 (`specs/05-juego-rocas.md`) y SPEC 06 (`specs/06-leaderboard-y-tabla-juegos.md`). Toda spec de juego nuevo las asume: van en su alcance y sus criterios, no en sus preguntas. Ejemplo de referencia completo: ROCAS (`lib/rocas/`, `components/rocas-screen.tsx`).

En este documento `<id>` es el id del juego (`tetris`), `<Id>` su forma PascalCase (`Tetris`) e `<ID>` su forma en mayúsculas (`TETRIS`).

## 1. Motor (`lib/<id>/`)

- Archivos: `lib/<id>/constants.ts` (dimensiones `W`/`H`, constantes y `<ID>_CONTROLS`), `lib/<id>/entities.ts` si hay clases de entidades (cada `draw` recibe `ctx` por parámetro), `lib/<id>/engine.ts` (estado, input, `update`, dibujo, bucle). Datos extra (niveles, sprites) en archivos propios dentro de `lib/<id>/`.
- Firma: `export function create<Id>Game(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance`, con los tipos de `lib/game-engine.ts`. `lib/game-engine.ts` no importa nada de los juegos y no se modifica.
- TypeScript estricto. Sin variables globales, sin `document.getElementById` ni otros nodos del DOM fuera del canvas. El estado vive en un cierre dentro de `create<Id>Game`: dos instancias no comparten nada.
- Mundo lógico fijo (`W × H`); el escalado es cosa de la pantalla. Coordenadas con origen arriba a la izquierda, `dt` en segundos y limitado (ROCAS: 0,05).
- Ciclo de vida (`GameInstance`):
  - `pause()`: detiene el bucle rAF y limpia el mapa de teclas pulsadas.
  - `resume()`: reanuda con `dt = 0` en el primer frame (sin salto de tiempo).
  - `destroy()`: cancela el rAF y quita **todos** los listeners.
- Callbacks (`GameCallbacks`):
  - `onStats({ score, level, lives? })`: al empezar y **solo cuando algún valor cambia**, nunca cada frame. Sin vidas en el juego → no se envía `lives` y el HUD oculta el bloque.
  - `onGameOver(finalScore)`: una vez, al terminar la partida. Después el motor no reacciona al teclado.
- Input: `keydown`/`keyup` en `window`, registrados en `create<Id>Game` y quitados en `destroy`. Ignora eventos cuyo destino es `input`, `textarea` o `contentEditable`. `preventDefault` en flechas y ESPACIO (las teclas que hacen scroll) solo mientras no está en pausa. Copia el patrón de `lib/rocas/engine.ts` (`GAME_KEYS`, `NO_SCROLL_KEYS`, `isTypingTarget`, `clearKeys`).
- `P` y `Escape` **no** los gestiona el motor: son de `GamePlayer` (pausa de un único dueño). Si el original los usa, se reasignan.
- El canvas **no** dibuja puntuación, nivel, vidas, GAME OVER ni pantallas de inicio/reinicio: eso es del HUD React y del modal `FIN DEL JUEGO`. La partida empieza jugando al montarse. Sí dibuja la información de juego en tiempo real (siguiente pieza, power-ups, avisos), recolocada si ocupaba el hueco del HUD retirado.
- Reinicio: el motor **no** tiene `reset`. `GamePlayer` incrementa `runId`, que es la `key` de la pantalla: se desmonta (`destroy`) y se monta una nueva.
- La app **nunca** importa desde `references/`. Los assets que use el juego se copian a `public/juegos/<id>/`.

### Checklist de port (juegos de `references/started-games/`)

1. Constantes, física, puntuación y progresión copiadas **sin cambios** a `constants.ts`, con un comentario que cite el archivo original.
2. Globales → variables del cierre. Funciones sueltas → funciones internas o métodos de entidades con `ctx` por parámetro.
3. Listeners del original (`window`, `document`, botones HTML) → registrados en `create<Id>Game` y quitados en `destroy`. Botones/elementos HTML del original (start, pausa, marcadores) desaparecen: los sustituye la plataforma.
4. Bucle: `requestAnimationFrame` propio con `dt` calculado y limitado; si el original usa `setInterval` o caída por contador de frames, se convierte a tiempo acumulado con `dt` manteniendo la misma velocidad.
5. HUD, GAME OVER, pantalla de inicio y reinicio por tecla eliminados del canvas; los valores salen por `onStats`/`onGameOver`.
6. Estilos del `style.css` original que afecten al canvas (fuentes, colores) → constantes de dibujo en el motor.
7. Sprites → `public/juegos/<id>/` cargados con `new Image()` dentro de `create<Id>Game`; el juego no arranca a dibujar sprites hasta que cargan.

### Juegos desde cero

Mismo contrato. Las constantes se diseñan en la spec (tabla de valores con unidades) y los criterios de aceptación fijan puntuación, progresión y derrota de forma verificable. Juego original: nada de nombres, personajes, arte o niveles de un juego comercial concreto.

## 2. Pantalla (`components/<id>-screen.tsx`)

- `"use client"`, mismo patrón que `components/rocas-screen.tsx`: `<canvas className="game-canvas" width={W} height={H} aria-label="<TÍTULO>">`, backing store `W·dpr × H·dpr` con `setTransform(dpr, 0, 0, dpr, 0, 0)`, `create<Id>Game` en un `useEffect` con `destroy` en el cleanup, callbacks envueltos en `useEffectEvent`, y `pause()`/`resume()` según la prop `paused`.
- Props: `GameScreenProps` de `components/game-player.tsx` (`paused`, `onStats`, `onGameOver`).
- `.game-canvas` ya existe en `app/globals.css` y llena el `.crt-screen` (4:3). Un mundo que no sea 4:3 se deforma: la spec decide cómo encajarlo (ajustar `W/H` a 4:3 con márgenes dibujados por el motor, o un estilo propio que conserve la proporción).
- Si ya existe una pantalla canvas genérica (extraída en una spec anterior), se usa esa en lugar de copiar `RocasScreen`.

## 3. Registro en el Reproductor

- Una entrada en `GAME_SCREENS` de `components/game-player.tsx`: `<id>: { Screen: <Id>Screen, controls: <ID>_CONTROLS }`. Es el único cambio en `GamePlayer`.
- Con eso el juego hereda: HUD React (puntuación, nivel, vidas opcionales), botón `PAUSA`/`REANUDAR`, teclas `P`/`Escape`, pausa al ocultar la pestaña, `FIN`, modal `FIN DEL JUEGO`, `GUARDAR PUNTUACIÓN` (Server Action `saveScore` de `app/juegos/[id]/jugar/actions.ts`, que valida `gameId` con `getGame`), `JUGAR DE NUEVO` y la línea de controles bajo el CRT.
- `<ID>_CONTROLS` sigue el formato `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA` (mayúsculas, separador ` · `, termina en `P PAUSA`).

## 4. Publicación y leaderboard (Supabase)

Una fila en `games` = juego publicado y jugable. Con ella el juego aparece en Home, Biblioteca, detalle, Salón de la Fama y leaderboard **sin tocar** `lib/queries.ts`, páginas ni componentes.

- Migración nueva: `npx supabase migration new add_game_<id>` → `supabase/migrations/<timestamp>_add_game_<id>.sql`:

```sql
-- SPEC NN — Publica <TÍTULO> en el catálogo con puntuaciones de demo.

insert into public.games (id, title, short, long, cat, cover, color, sort_order) values (
  '<id>',
  '<TÍTULO>',
  '<descripción corta>',
  '<descripción larga>',
  '<ARCADE|PUZZLE|SHOOTER|VERSUS>',
  'cover-<…>',
  '<cyan|magenta|yellow|green>',
  <siguiente sort_order libre>
);

-- Demo: 12 jugadores distintos de la lista PLAYERS, semilla fija para que sea reproducible.
select setseed(<semilla propia entre 0 y 1, distinta de las usadas: 0.06 es ROCAS>);

insert into public.scores (game_id, player, score, created_at)
select
  '<id>',
  p.name,
  <mínimo> + floor(random() * (<máximo> - <mínimo> + 1))::int,
  now() - random() * interval '60 days'
from (
  select name
  from unnest(array[
    'PX_KAI', 'NEONFOX', 'Z3R0COOL', 'M00NRYU', 'VAULT_07', 'GLITCHA',
    'ATARI_KID', 'CYBER_LU', 'MAGENTA88', 'SCANLINE', 'BIT_LORD', 'ARKADYA',
    'DROID_X', 'RGB_QUEEN', 'PIXEL_DAD', 'RETROVIRA', 'VECTORX', 'JOY_STK'
  ]) as name
  order by random()
  limit 12
) p;
```

- El rango de puntuaciones de demo debe ser creíble para las reglas del juego y estar dentro de `0..9999999` (CHECK de `scores`). ROCAS usó 5.000–300.000.
- Restricciones que la base ya impone: `id` `^[a-z0-9-]+$`, `cat` y `color` de la lista, `sort_order` único, `player` `^[A-Z0-9_]{1,10}$`.
- **Antes de `npx supabase db push` se pide confirmación explícita al usuario**: escribe en producción. Tras aplicarla: `npm run supabase:types` (regenera `lib/supabase/database.types.ts`; con una fila nueva no debería cambiar).
- La portada `cover-<…>` debe existir en `app/globals.css` antes de publicar. Una portada nueva se diseña con `/frontend-design` siguiendo las `cover-*` existentes.
- No se tocan: `lib/queries.ts`, `lib/games.ts`, `lib/session.tsx`, `app/juegos/[id]/jugar/actions.ts`, las páginas ni las tablas/vistas/políticas.

## 5. Criterios de aceptación base

Toda spec de juego incluye estos (adaptando `<…>`), además de los propios del juego:

- `npm run lint` y `npm run build` terminan sin errores; el build prerenderiza `/juegos/<id>`.
- Ningún archivo de `app/`, `components/` o `lib/` importa desde `references/`.
- `create<Id>Game` está tipado como `(canvas, callbacks: GameCallbacks) => GameInstance`; `lib/game-engine.ts` no cambia.
- `/juegos/<id>/jugar` muestra el juego en el CRT sin errores en consola, y la página no hace scroll con las teclas del juego.
- El HUD de la plataforma muestra puntuación y nivel desde `onStats` (y vidas, solo si el juego las tiene).
- El canvas no dibuja puntuación, nivel, vidas, GAME OVER ni pantalla de reinicio.
- Al perder se abre `FIN DEL JUEGO` con la puntuación final y el juego deja de reaccionar al teclado. Escribir iniciales en el modal no mueve nada en el juego.
- `FIN` congela el juego y abre el modal con la puntuación actual.
- `PAUSA`, `P` y `Escape` congelan y reanudan sin salto; cambiar de pestaña deja la partida en pausa.
- `JUGAR DE NUEVO` empieza desde cero (puntuación 0, nivel 1, vidas iniciales si las hay).
- Salir con `SALIR` y volver a entrar no duplica listeners.
- Canvas nítido con `devicePixelRatio` 2 y proporción correcta al cambiar el ancho de la ventana.
- La línea de controles sale de `<ID>_CONTROLS` vía `GAME_SCREENS` y aparece bajo el CRT.
- La migración `add_game_<id>` está versionada y `npx supabase migration list --linked` la muestra aplicada en remoto.
- `games` contiene la fila `<id>` y `scores` 12 puntuaciones de demo de `<id>` con jugadores distintos.
- El juego aparece en Home, Biblioteca (con su categoría en el filtro), detalle (top 10, «Mejor global», «Partidas») y Salón (pestaña propia con podio y top 12) **sin cambios** en `lib/queries.ts` ni en las páginas.
- `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y después `GUARDADO · TU MEJOR MARCA: PUESTO #NN`, añade una fila en `scores` con `game_id = '<id>'`, y la puntuación se ve en `/salon` y `/juegos/<id>` como muy tarde en la segunda petición a cada página.
- ROCAS (y cualquier otro juego ya publicado) se sigue jugando igual.

Si sigue abierto el criterio pendiente de SPEC 06 («insertar una fila nueva en `games` la hace aparecer en Home, Biblioteca, Salón y detalle sin cambios de código»), la spec lo declara cerrado por el criterio anterior y la implementación marca la nota de SPEC 06 como verificada.
