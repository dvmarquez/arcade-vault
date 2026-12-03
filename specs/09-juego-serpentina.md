# SPEC 09 — Juego SERPENTINA: juego original de serpiente en grilla

> **Estado:** Implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-03
> **Objetivo:** Crear un juego original de serpiente en grilla y publicarlo como **SERPENTINA** (`id: "serpentina"`) jugable en `/juegos/serpentina/jugar`, integrado en el Reproductor y con leaderboard en Supabase.

## Por qué existe esta spec

SERPENTINA es el cuarto juego real de Arcade Vault. Es un juego del género «serpiente»: una serpiente de luz recorre una grilla comiendo núcleos, crece con cada bocado y acelera al subir de nivel. Recupera la ficha de catálogo que SPEC 06 retiró (`references/templates/data.jsx`).

SPEC 05 fijó cómo se conecta un motor a la plataforma (`lib/game-engine.ts`, `GAME_SCREENS`) y SPEC 06 cómo se publica (`games` en Supabase con su leaderboard). SPEC 07 extrajo la pantalla canvas común (`components/game-canvas.tsx`). Esta spec aplica ese camino a SERPENTINA:

- motor en `lib/serpentina/`;
- pantalla en `components/serpentina-screen.tsx`, envoltorio de `GameCanvas`;
- entrada en `GAME_SCREENS`;
- migración `add_game_serpentina` con la fila del catálogo y puntuaciones de demo.

Las páginas, las consultas y la acción de guardado no cambian.

No hay código de referencia: mecánica, constantes y progresión se definen en esta spec. La petición traía `references/source-assets/snake-assets/` (`fruits.png` y `sprites.js`). Según el propio `sprites.js`, esa hoja procede del *Google Snake Game* (spriters-resource): es arte de un juego comercial concreto. Por eso **no se usa**: la comida se dibuja con formas propias en el canvas (ver Decisiones).

## Alcance

**Entra:**

- Motor en `lib/serpentina/` en TypeScript estricto, sin variables globales ni acceso al DOM fuera del canvas:
  - Mecánica: la serpiente avanza una celda por paso en la dirección actual dentro de una grilla de 32×24 celdas de 20 px. Al entrar en la celda de la comida crece 1 celda y aparece una comida nueva en una celda libre al azar.
  - Puntuación: cada comida suma `10 × nivel` (el nivel que había al comerla).
  - Nivel: `1 + floor(comidas / 5)`. Cada nivel sube la velocidad 1 celda/s: 8 celdas/s en el nivel 1, con tope de 20 celdas/s a partir del nivel 13. El nivel no tiene techo.
  - Derrota: la cabeza choca con el borde de la grilla o con su propio cuerpo. La partida termina con `onGameOver(score)`.
  - Grilla llena: si tras comer no queda ninguna celda libre para la comida, la partida termina con `onGameOver(score)`.
  - Arranque: serpiente de 3 celdas en el centro, mirando a la derecha y quieta, con la primera comida ya colocada. Empieza a moverse con la primera flecha o WASD válida (`←`/`A` se ignora porque sería un giro de 180°).
  - Mundo lógico fijo de 640×480 (4:3 exacto, la grilla lo llena sin bandas).
  - El canvas sigue dibujando:
    - el fondo y la grilla tenue;
    - la serpiente (cuerpo y cabeza con ojos orientados a la dirección);
    - la comida, un núcleo magenta con brillo pulsante;
    - el aviso `PULSA UNA FLECHA` mientras la serpiente espera el primer giro.
  - El canvas deja de dibujar: puntuación, nivel, GAME OVER y pantallas de inicio o reinicio (no existen en este juego).
  - Estilo: neón de la portada `cover-snake` (fondo `#0a0a18`, verde `#00ff88`, magenta `#ff006e`, tipografía `monospace`).
- Input en `window`: `ArrowUp`/`KeyW`, `ArrowDown`/`KeyS`, `ArrowLeft`/`KeyA`, `ArrowRight`/`KeyD` giran la serpiente, con una cola de hasta 2 giros pendientes. Se ignora en pausa y tras el fin de partida.
- `createSerpentinaGame(canvas, callbacks: GameCallbacks): GameInstance` con `pause` / `resume` (`dt = 0`) / `destroy`, `onStats` solo al cambiar y `onGameOver` una vez. Sin vidas: `onStats` no envía `lives` y el HUD oculta el bloque `Vidas`.
- Componente cliente `components/serpentina-screen.tsx`, envoltorio de `GameCanvas` (`components/game-canvas.tsx`) con `createSerpentinaGame`, `W`, `H` y `label="SERPENTINA"`.
- Entrada `serpentina: { Screen: SerpentinaScreen, controls: SERPENTINA_CONTROLS }` en `GAME_SCREENS`. Texto: `← ↑ → ↓ W A S D GIRAR · P PAUSA`.
- Assets: ninguno. No se copia nada a `public/juegos/serpentina/`.
- Portada: reutiliza `cover-snake`, que ya existe en `app/globals.css`.
- Migración `supabase/migrations/<timestamp>_add_game_serpentina.sql`, creada con `npx supabase migration new add_game_serpentina`. Contiene la fila de `serpentina` en `games` con `sort_order = 4`. Añade 12 puntuaciones de demo de jugadores distintos de `PLAYERS`, entre 100 y 3.000, con `setseed(0.09)`.
- Aplicación de la migración con `npx supabase db push` **previa confirmación explícita del usuario** y regeneración de tipos con `npm run supabase:types`.

**Fuera de alcance (para specs futuras):**

- Controles táctiles y jugabilidad en móvil.
- Sonido.
- Estadísticas extra en el HUD React (longitud, comidas).
- Uso de `references/source-assets/snake-assets/fruits.png` o de cualquier arte de terceros.
- Comidas especiales, power-ups, obstáculos o laberintos por nivel.
- Paredes atravesables o modos alternativos.
- Utilidades compartidas de bucle e input entre motores.
- Cambios en `lib/game-engine.ts`, `lib/queries.ts`, `lib/games.ts`, `lib/session.tsx`, `components/game-canvas.tsx`, la acción `saveScore` y las páginas.
- Rankings por nivel o por modo.
- Tests automatizados.

## Modelo de datos

```ts
// lib/serpentina/engine.ts
export function createSerpentinaGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance;
// SERPENTINA informa score (0 al empezar) y level (1 al empezar). No informa lives.

// lib/serpentina/constants.ts
export const W = 640;
export const H = 480;
export const SERPENTINA_CONTROLS = "← ↑ → ↓ W A S D GIRAR · P PAUSA";
```

```tsx
// components/serpentina-screen.tsx
export function SerpentinaScreen(props: GameScreenProps) {
  return <GameCanvas {...props} create={createSerpentinaGame} width={W} height={H} label="SERPENTINA" />;
}
```

```ts
// components/game-player.tsx — nueva entrada
const GAME_SCREENS: Partial<Record<string, GameScreenEntry>> = {
  rocas: { Screen: RocasScreen, controls: ROCAS_CONTROLS },
  caida: { Screen: CaidaScreen, controls: CAIDA_CONTROLS },
  "bloque-buster": { Screen: BloqueBusterScreen, controls: BLOQUE_BUSTER_CONTROLS },
  serpentina: { Screen: SerpentinaScreen, controls: SERPENTINA_CONTROLS },
};
```

```sql
-- supabase/migrations/<timestamp>_add_game_serpentina.sql (forma, no el SQL final)
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values (
  'serpentina',
  'SERPENTINA',
  'Crece sin morder tu propia cola.',
  'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
  'ARCADE', 'cover-snake', 'green', 4
);
-- + 12 filas de demo en scores con setseed(0.09), puntuaciones 100 + floor(random() * 2901),
--   como en 20261203144433_games_scores.sql
```

```ts
// lib/serpentina/engine.ts — estado de la partida (dentro del cierre), en celdas
type Dir = "up" | "down" | "left" | "right";
interface Cell { x: number; y: number }   // 0 ≤ x < COLS, 0 ≤ y < ROWS

let snake: Cell[];          // snake[0] es la cabeza; empieza [(16,12), (15,12), (14,12)]
let dir: Dir = "right";
const turns: Dir[] = [];    // cola de giros pendientes, como máximo TURN_QUEUE
let food: Cell;
let eaten = 0;              // comidas; level = 1 + floor(eaten / FOODS_PER_LEVEL)
let score = 0;
let stepAcc = 0;            // s acumulados hacia el siguiente paso
let time = 0;               // s de juego (para el pulso de la comida; se congela en pausa)
let state: "waiting" | "playing" | "over" = "waiting";
```

Organización de `lib/serpentina/`:

- `lib/serpentina/constants.ts`: `W`, `H`, `SERPENTINA_CONTROLS`, las constantes de la tabla siguiente (grilla, velocidad, puntuación, cola de giros, `MAX_DT`) y los colores y tipografía de dibujo.
- `lib/serpentina/engine.ts`: estado, input, paso de la serpiente, colisiones, comida, dibujo, bucle y `createSerpentinaGame`.

No hay `entities.ts`: la serpiente y la comida son datos simples dentro del cierre.

Constantes del juego:

| Constante | Valor | Unidad | Origen |
| --- | --- | --- | --- |
| `W` × `H` | 640 × 480 | px | diseño (4:3 del CRT) |
| `CELL` | 20 | px | diseño |
| `COLS` × `ROWS` | 32 × 24 | celdas | diseño (`W / CELL` × `H / CELL`) |
| `START_LENGTH` | 3 | celdas | diseño |
| `START_HEAD` | (16, 12) | celda | diseño (centro de la grilla) |
| `START_DIR` | `right` | — | diseño |
| `BASE_SPEED` | 8 | celdas/s | diseño (nivel 1) |
| `SPEED_PER_LEVEL` | 1 | celdas/s por nivel | diseño |
| `MAX_SPEED` | 20 | celdas/s | diseño (se alcanza en el nivel 13) |
| `FOODS_PER_LEVEL` | 5 | comidas | diseño |
| `FOOD_POINTS` | 10 | puntos × nivel | diseño |
| `GROW_PER_FOOD` | 1 | celdas | diseño |
| `TURN_QUEUE` | 2 | giros | diseño |
| `MAX_DT` | 0,05 | s | contrato (igual que ROCAS y CAÍDA) |
| `BG` | `#0a0a18` | color | diseño (`cover-snake`) |
| `GRID_COLOR` | `rgba(0,255,136,0.06)` | color | diseño |
| `SNAKE_COLOR`, `HEAD_COLOR` | `#00ff88`, `#b4ffd9` | color | diseño (`--green` y variante clara) |
| `SNAKE_GLOW` | 8 | px de `shadowBlur` | diseño |
| `FOOD_COLOR` | `#ff006e` | color | diseño (`--magenta`) |
| `FOOD_RADIUS`, `FOOD_PULSE` | 6, 1,5 | px | diseño (radio `6 + 1,5·sin(time·6)`) |
| `HINT_TEXT`, `HINT_FONT`, `HINT_COLOR` | `PULSA UNA FLECHA`, `14px monospace`, `rgba(255,255,255,0.6)` | — | diseño (mismo tono que el aviso de BLOQUE BUSTER) |
| `HINT_Y` | 300 | px | diseño (dos celdas bajo la serpiente inicial) |

Reglas del paso (cada `1 / velocidad` segundos de juego):

- Velocidad del nivel: `min(BASE_SPEED + (level − 1) × SPEED_PER_LEVEL, MAX_SPEED)`.
- Se saca el primer giro de la cola, si lo hay, y pasa a ser `dir`.
- Nueva cabeza = cabeza + `dir`. Si sale de la grilla, o cae sobre el cuerpo, la partida termina. La celda de la cola que se libera en ese mismo paso cuenta como libre, salvo que la serpiente esté comiendo.
- Si la nueva cabeza está en la comida: crece `GROW_PER_FOOD`, suma `FOOD_POINTS × level`, incrementa `eaten`, recalcula `level` y coloca comida nueva en una celda libre al azar (o termina la partida si no queda ninguna).
- El acumulador puede dar más de un paso en un frame; se ejecutan todos, en orden, hasta que la partida termine.

Cola de giros:

- Un giro se compara con el último de la cola (o con `dir` si está vacía). Se ignora si es la misma dirección o la opuesta, o si la cola ya tiene `TURN_QUEUE` giros.
- En `waiting`, la primera flecha válida (cualquiera salvo `←`/`A`) entra en la cola y pasa el estado a `playing`. El primer paso llega `1 / velocidad` segundos después.

Convenciones (contrato de SPEC 05, sin cambios):

- Estado en un cierre dentro de `createSerpentinaGame`; dos instancias no comparten nada.
- `dt` en segundos, limitado a 0,05. El movimiento es por pasos con acumulador de tiempo, no por frames.
- Input:
  - `keydown`/`keyup` en `window`, quitados en `destroy`;
  - se ignoran los eventos que vienen de `input`, `textarea` o `contentEditable`;
  - `preventDefault` de `ArrowUp`, `ArrowDown`, `ArrowLeft` y `ArrowRight` solo sin pausa y con la partida sin terminar.
- `pause()` vacía la cola de giros pendientes y limpia el mapa de teclas, como pide el contrato.
- `P` y `Escape` son de `GamePlayer`. El juego no los usa.
- `onStats({ score, level })` se emite al empezar y después solo al comer (cambia la puntuación y, cada 5 comidas, el nivel).
- Tras chocar, el canvas queda congelado en el último frame válido (la cabeza no entra en la pared ni en el cuerpo).
- Reinicio por `key={runId}`; el motor no tiene `reset`.
- La app no importa desde `references/`.

## Plan de implementación

1. **Constantes.** Crear `lib/serpentina/constants.ts` con la tabla de constantes y `SERPENTINA_CONTROLS`. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
2. **Lógica del juego.** En `lib/serpentina/engine.ts`, añadir `createSerpentinaGame` con:
   - estado inicial (serpiente, comida, `waiting`);
   - cola de giros y arranque con la primera flecha válida;
   - paso por acumulador, colisiones con borde y cuerpo, comida, crecimiento, puntuación, nivel, velocidad y grilla llena;
   - bucle rAF con `dt` limitado, `pause`/`resume`/`destroy` y los callbacks.

   Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
3. **Input y dibujo.** Completar el motor con los listeners de teclado (con limpieza) y el dibujo: fondo, grilla, serpiente con brillo y ojos, comida pulsante y `PULSA UNA FLECHA` en `waiting`. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
4. **Pantalla y registro.** Crear `components/serpentina-screen.tsx` y añadir la entrada en `GAME_SCREENS`. Verificación:
   - `npm run build` sin errores;
   - en `npm run dev`, `/juegos/rocas/jugar`, `/juegos/caida/jugar` y `/juegos/bloque-buster/jugar` siguen igual;
   - `/juegos/serpentina/jugar` todavía da 404 porque SERPENTINA aún no está en `games` (esperado).
5. **Publicación.** Crear la migración `add_game_serpentina`. **Pedir confirmación al usuario** y aplicarla con `npx supabase db push`; después, `npm run supabase:types`. Verificación: `select count(*) from scores where game_id = 'serpentina'` da 12 y `npx supabase migration list --linked` muestra la migración aplicada.

## Criterios de aceptación

Base (contrato de plataforma):

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores y prerenderiza `/juegos/serpentina`.
- [ ] Ningún archivo de `app/`, `components/` o `lib/` importa desde `references/`.
- [ ] `createSerpentinaGame` está tipado como `(canvas, callbacks: GameCallbacks) => GameInstance` y `lib/game-engine.ts` no cambia.
- [ ] `/juegos/serpentina/jugar` muestra el juego en el CRT sin errores en consola, y la página no hace scroll con las flechas.
- [ ] El HUD de la plataforma muestra puntuación y nivel desde `onStats`; el bloque `Vidas` no aparece.
- [ ] El canvas no dibuja puntuación, nivel, vidas, GAME OVER ni pantalla de reinicio.
- [ ] Al perder se abre `FIN DEL JUEGO` con la puntuación final y el juego deja de reaccionar al teclado.
- [ ] Escribir iniciales en el modal (incluidas `W`, `A`, `S`, `D`) no gira la serpiente.
- [ ] `FIN` durante la partida congela el juego y abre el modal con la puntuación actual.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego y muestran `EN PAUSA`. Repetir la acción lo reanuda sin que la serpiente avance varias celdas de golpe.
- [ ] Cambiar de pestaña y volver deja la partida en pausa.
- [ ] `JUGAR DE NUEVO` empieza con puntuación 0, nivel 01, la serpiente de 3 celdas quieta en el centro y `PULSA UNA FLECHA` visible.
- [ ] Salir con `SALIR` y volver a entrar no duplica listeners: una pulsación de flecha produce un solo giro y la velocidad del nivel 1 sigue siendo 8 celdas/s.
- [ ] El canvas se ve nítido con `devicePixelRatio` 2 y mantiene la proporción 4:3 al cambiar el ancho de la ventana.
- [ ] La línea de controles sale de `SERPENTINA_CONTROLS` vía `GAME_SCREENS` y aparece bajo el CRT.

Publicación y leaderboard:

- [ ] La migración `add_game_serpentina` está versionada y `npx supabase migration list --linked` la muestra aplicada en remoto.
- [ ] `games` contiene la fila `serpentina` con `sort_order = 4`, título `SERPENTINA`, `ARCADE`, `cover-snake` y `green`.
- [ ] `scores` tiene 12 puntuaciones de demo de `serpentina`, entre 100 y 3.000, con jugadores distintos.
- [ ] Sin cambios en `lib/queries.ts` ni en las páginas, SERPENTINA aparece en estos sitios (las listas con `"use cache"` lo muestran cuando caduca su caché o tras un build sin caché previa, como verificó SPEC 07):
  - la Home;
  - la Biblioteca, también con el filtro `ARCADE`;
  - `/juegos/serpentina`, con top 10, «Mejor global» y «Partidas»;
  - `/salon`, con una pestaña SERPENTINA con podio y top 12.
- [ ] `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y luego `GUARDADO · TU MEJOR MARCA: PUESTO #NN`, y añade una fila en `scores` con `game_id = 'serpentina'`.
- [ ] Tras guardar, `/salon` y `/juegos/serpentina` reflejan la puntuación como muy tarde en la segunda petición a cada página.
- [ ] ROCAS, CAÍDA y BLOQUE BUSTER se siguen jugando igual.

Propios de SERPENTINA:

- [ ] Al cargar se ve la grilla de 32×24 sobre fondo `#0a0a18`, la serpiente verde de 3 celdas quieta en el centro mirando a la derecha, una comida magenta pulsante en una celda libre y `PULSA UNA FLECHA` bajo la serpiente.
- [ ] En espera, `←`/`A` no hace nada; `↑`, `↓`, `→` (o `W`, `S`, `D`) arrancan el movimiento en esa dirección y el aviso desaparece.
- [ ] En el nivel 1 la serpiente avanza 8 celdas por segundo.
- [ ] Pulsar la dirección opuesta a la actual no hace nada (la serpiente no se muerde por girar 180°).
- [ ] Con la serpiente yendo a la derecha, pulsar `↑` y `←` rápido dentro del mismo paso hace un giro en U: sube una celda y luego va a la izquierda.
- [ ] Comer una comida alarga la serpiente 1 celda, suma exactamente 10 × nivel en el HUD y hace aparecer otra comida en una celda que no ocupa la serpiente.
- [ ] Tras la 5.ª comida el HUD muestra nivel 02 y 50 puntos; la serpiente avanza a 9 celdas/s y la siguiente comida suma 20.
- [ ] La velocidad deja de subir en 20 celdas/s (nivel 13); el nivel sigue subiendo cada 5 comidas.
- [ ] Chocar con cualquiera de los cuatro bordes abre `FIN DEL JUEGO`.
- [ ] Chocar con el propio cuerpo abre `FIN DEL JUEGO`; avanzar a la celda que deja libre la cola en ese paso no cuenta como choque.
- [ ] Tras el choque, el canvas queda congelado mostrando la serpiente completa dentro de la grilla.
- [ ] El juego no pide imágenes: no hay peticiones a `/juegos/serpentina/` en la pestaña de red.

## Decisiones

- **Sí:** contrato de SPEC 05 (`GameCallbacks` → `GameInstance`) y publicación de SPEC 06 (fila en `games` por migración). El juego hereda HUD, pausa, modal, guardado y leaderboard sin tocar la plataforma.
- **Sí:** 12 puntuaciones de demo con semilla fija, como ROCAS, CAÍDA y BLOQUE BUSTER. El Salón y el detalle no salen vacíos.
- **Sí:** confirmación explícita antes de `npx supabase db push`. Es una escritura en producción.
- **Sí:** comida dibujada por el motor (núcleo magenta con brillo). Juego original sin arte de terceros, sin assets que cargar y coherente con el texto «núcleos magenta» del catálogo.
- **No:** `references/source-assets/snake-assets/fruits.png`. Según `sprites.js` procede del *Google Snake Game*: es arte de un juego comercial concreto. Además, sus etiquetas no coinciden con la imagen (`banana` en x = 34 es la manzana).
- **No:** frutas pixel-art propias. Más trabajo de dibujo sin valor de juego, y contradice los «núcleos magenta» de la ficha.
- **Sí:** ficha de `references/templates/data.jsx` tal cual (`serpentina`, SERPENTINA, textos, `ARCADE`, `cover-snake`, `green`). Ya describe este juego, la portada existe y evita el nombre genérico «Snake».
- **Sí:** `sort_order = 4` y `setseed(0.09)`. Son los siguientes libres (ROCAS 1/0.06, CAÍDA 2/0.07, BLOQUE BUSTER 3/0.08).
- **Sí:** sin vidas. Un choque termina la partida, como en el género. El HUD oculta `Vidas`.
- **No:** 3 vidas con reaparición. Complica el estado (reinicio de serpiente) y alarga partidas sin añadir decisión de juego.
- **Sí:** el borde mata. Más tensión y ranking más comparable.
- **No:** paredes atravesables. Juego más fácil; quedaría como modo aparte en otra spec.
- **Sí:** mundo 640×480 con celdas de 20 px (32×24). 4:3 exacto: la grilla llena el CRT sin bandas ni desplazamientos.
- **No:** celdas de 32 px (20×15) o de 16 px (40×30). Poco espacio para crecer o serpiente demasiado fina.
- **Sí:** `10 × nivel` por comida, nivel cada 5 comidas, velocidad 8 + 1 por nivel hasta 20 celdas/s. Premia aguantar a velocidad alta y fija una curva clara.
- **No:** 10 puntos fijos. No recompensa el riesgo de la velocidad.
- **No:** comida especial temporal. Mecánica extra; puede llegar en otra spec.
- **Sí:** la serpiente espera la primera flecha con `PULSA UNA FLECHA`. Da tiempo a orientarse tras montar o `JUGAR DE NUEVO`; es un aviso de juego en tiempo real, como `ESPACIO PARA LANZAR` en BLOQUE BUSTER, no una pantalla de inicio.
- **No:** arrancar moviéndose al montar. Las primeras celdas se pierden mientras el jugador localiza la serpiente.
- **Sí:** flechas y WASD con cola de 2 giros. Permite giros en U rápidos sin perder pulsaciones; se ignora el giro de 180°.
- **No:** un giro por paso sin cola. Pierde pulsaciones a velocidad alta.
- **Sí:** grilla llena = fin de partida con `onGameOver`. Caso casi imposible (765 comidas), pero evita buscar celda libre para siempre.
- **Sí:** movimiento por pasos con acumulador y `dt` limitado a 0,05. Incluso a 20 celdas/s (un paso cada 0,05 s), un frame limitado da como mucho dos pasos con el resto acumulado, y cada uno se comprueba por separado. La velocidad no depende de la tasa de refresco.
- **Sí:** pausa vacía la cola de giros. Un giro pulsado justo antes de pausar no se aplica de sorpresa al reanudar.
- **Sí:** reutilizar `GameCanvas` (SPEC 07). `SerpentinaScreen` es un envoltorio de una línea.
- **Sí:** puntuaciones de demo entre 100 y 3.000. Van de partidas cortas en los primeros niveles a unas 50 comidas (nivel 10 completo = 2.750).
- **No:** sonido. Queda fuera como en SPEC 05, 07 y 08.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Listeners o rAF que sobreviven al desmontar | `destroy` cancela el rAF y quita los listeners de teclado de `window`. Hay un criterio de entrar y salir, y Strict Mode lo pone a prueba en desarrollo. |
| Salto de tiempo al reanudar | `resume()` fuerza `dt = 0` y `dt` está limitado a 0,05. La serpiente no avanza varias celdas de golpe. |
| La migración se aplica en producción con datos erróneos | Revisión del SQL y confirmación antes de `db push`. Las restricciones de `games` y `scores` rechazan valores fuera de formato. |
| Choque falso con la cola al seguirla de cerca | Regla explícita: la celda que libera la cola en ese paso cuenta como libre salvo al comer. Hay un criterio propio. |
| Giros rápidos que provocan un giro de 180° en un solo paso | Cada giro se valida contra el último de la cola, no contra `dir`. La cola procesa un giro por paso. |
| Comida colocada sobre la serpiente | Se elige al azar entre las celdas libres calculadas en ese momento; con 0 libres termina la partida. |
| `W`/`A`/`S`/`D` del modal de iniciales mueven la serpiente | Los eventos de `input` se ignoran, y tras el fin de partida el motor ya no reacciona. |
| La fila nueva no aparece en listas cacheadas justo tras `db push` | Es el comportamiento conocido de `"use cache"` documentado en SPEC 06/07. La verificación espera a que caduque la caché o usa un build limpio. |

## Lo que **no** está en esta spec

- Controles táctiles y móvil.
- Sonido.
- Estadísticas extra en el HUD (longitud, comidas).
- Arte de terceros, incluido `fruits.png`.
- Comidas especiales, power-ups, obstáculos o laberintos.
- Paredes atravesables o modos alternativos.
- Bucle e input compartidos entre motores.
- Cambios en la plataforma (contrato, consultas, páginas, guardado, `GameCanvas`).
- Rankings por nivel o modo.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
