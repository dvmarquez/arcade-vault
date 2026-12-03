# SPEC 06 — Catálogo y leaderboard en Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 04, SPEC 05
> **Fecha:** 2026-12-03
> **Objetivo:** Crear las tablas `games` (solo con ROCAS por ahora) y `scores` en Supabase, y mostrar rankings reales en el Salón de la Fama, el detalle, la Biblioteca y el modal de fin de partida.

## Por qué existe esta spec

Hoy todo lo que la app muestra sobre juegos y puntuaciones es falso o local:

- El catálogo es la constante `GAMES` de `lib/games.ts`, con `best` y `plays` escritos a mano.
- Los rankings del Salón y del detalle salen de `seededScores`, un generador determinista.
- `GUARDAR PUNTUACIÓN` escribe en `av_scores` (localStorage) y nadie más lo ve.

SPEC 04 dejó montada la infraestructura de Supabase sin tablas. Esta spec crea las dos primeras (`games` y `scores`) y conecta con ellas todas las pantallas que hoy usan los datos falsos.

Auth sigue simulada (`av_user`). Por eso las puntuaciones se guardan como anónimas: cualquiera puede insertar con cualquier nombre dentro de unos límites. Se asume hasta la spec de Auth.

El catálogo publicado se reduce a los juegos realmente jugables. Hoy solo ROCAS tiene motor real (SPEC 05), así que `games` arranca con una única fila: `rocas`. Los otros 7 juegos de `GAMES` (simulados) desaparecen de la app. Cada juego futuro entra con su propia spec, que añade su fila a `games` con una migración nueva y su pantalla en `GAME_SCREENS`.

Con `cacheComponents`, `generateStaticParams` de `/juegos/[id]` debe devolver al menos un id. Como los ids pasan a vivir en Supabase, el build tiene que leer la base de datos. Esto retira el criterio de SPEC 04 «`npm run build` funciona sin `.env.local`».

## Alcance

**Entra:**

- Migración `supabase/migrations/<timestamp>_games_scores.sql` (creada con `npx supabase migration new games_scores`, aplicada con `npx supabase db push`):
  - Tabla `games` con una sola fila inicial: `rocas`, con los mismos textos, categoría, cover y color que tiene hoy en `GAMES` y `sort_order = 1`. No se insertan los otros 7 juegos.
  - Tabla `scores` (una fila por puntuación guardada).
  - Vista `leaderboard`: mejor marca de cada jugador por juego, con posición.
  - Vista `game_catalog`: `games` + `best` (máxima puntuación) + `plays` (número de filas en `scores`).
  - RLS activado en ambas tablas: lectura pública de `games` y `scores`, inserción pública en `scores` solo de `game_id`, `player` y `score`.
  - Datos de demo solo para `rocas`: 12 puntuaciones con nombres de la lista actual `PLAYERS`, sin repetir jugador, generadas con semilla fija.
- Tipos regenerados con `npm run supabase:types`.
- Cliente público sin cookies `lib/supabase/public.ts`, para lecturas cacheadas y para el insert de la Server Action.
- Capa de consultas `lib/queries.ts` (`server-only`) con `"use cache"` y `cacheTag`: `getGames`, `getGame`, `getLeaderboard`, `getLeaderboards`.
- `lib/games.ts` pasa a contener solo tipos, `CATS` y `formatDate`. Se eliminan `GAMES`, `PLAYERS`, `getGame` y `seededScores`.
- Catálogo desde Supabase en: Home (contador de juegos y hasta 6 tarjetas), Biblioteca (`/juegos`), detalle (`/juegos/[id]`) y reproductor (`/juegos/[id]/jugar`), incluidos sus `generateStaticParams` y `generateMetadata`.
- Leaderboard real en:
  - Salón de la Fama (`/salon`): pestañas por juego, podio y top 12, y «TU MEJOR MARCA» del nombre de sesión.
  - Detalle (`/juegos/[id]`): aside «MEJORES PUNTUACIONES» top 10, y «Mejor global» y «Partidas» reales.
  - Tarjetas de la Biblioteca: «mejor» real.
  - Modal `FIN DEL JUEGO`: tras guardar muestra la posición de la mejor marca del jugador.
- Guardado de puntuaciones con la Server Action `saveScore` en `app/juegos/[id]/jugar/actions.ts`, con validación propia y `updateTag("scores")`.
- Estados del modal al guardar: `GUARDANDO…`, guardado con posición, y error con reintento.
- `lib/session.tsx` deja de gestionar puntuaciones: se eliminan `scores`, `saveScore`, `SavedScore` y la clave `av_scores`.
- Mocks del ticker «ÚLTIMAS PUNTUACIONES» en `lib/home.ts`: sus 7 filas pasan a `gameId: "rocas"` (mismos jugadores y puntuaciones), para que no apunten a juegos que ya no existen.
- `README.md`: el build requiere las variables de Supabase, cómo aplicar la migración y la sección «Añadir un juego» (migración nueva con el `insert` en `games` + entrada en `GAME_SCREENS`).

**Fuera de alcance (para specs futuras):**

- Los otros 7 juegos del catálogo actual (BLOQUE BUSTER, CAÍDA, SERPENTINA, GLOTÓN, INVASORES, RANARIA, DUELO PIXEL). Cada uno entra con su propia spec cuando tenga motor real.
- Quitar el modo simulación de `GamePlayer`. Se queda en el código, aunque ningún juego publicado lo use.
- Quitar las clases `cover-*` de los juegos no publicados en `app/globals.css`. Se reutilizarán.
- Auth real y vincular puntuaciones a usuarios.
- Rate limiting o protección anti-trampas más allá de los límites de validación.
- «ÚLTIMAS PUNTUACIONES» y «TOP JUGADORES · HOY» de la Home con datos reales: siguen siendo mocks de `lib/home.ts`.
- Contar partidas no guardadas (`plays` solo cuenta puntuaciones guardadas).
- Respaldo en localStorage si falla el guardado.
- Migrar las puntuaciones antiguas de `av_scores` a Supabase.
- Página de error propia (`app/error.tsx`) para Supabase caído.
- Paginación del ranking o ver más allá del top 12.
- Panel de administración del catálogo.
- Realtime (actualización en vivo del ranking).
- Tests automatizados.

## Modelo de datos

```sql
-- supabase/migrations/<timestamp>_games_scores.sql (forma, no el SQL final)

create table public.games (
  id          text primary key check (id ~ '^[a-z0-9-]+$'),
  title       text not null,
  short       text not null,
  long        text not null,
  cat         text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover       text not null,
  color       text not null check (color in ('cyan','magenta','yellow','green')),
  sort_order  int  not null unique
);

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games(id),
  player      text not null check (player ~ '^[A-Z0-9_]{1,10}$'),
  score       int  not null check (score between 0 and 9999999),
  created_at  timestamptz not null default now()
);
create index scores_game_score_idx on public.scores (game_id, score desc, created_at);

-- leaderboard (security_invoker = true):
--   una fila por (game_id, player) con su mejor score;
--   empate en score → cuenta la marca más antigua;
--   rank = row_number() over (partition by game_id order by score desc, created_at asc)
--   columnas: game_id, player, score, created_at, rank

-- game_catalog (security_invoker = true):
--   games.* + coalesce(max(scores.score), 0) as best + count(scores.id) as plays
```

Permisos:

- RLS activado en `games` y `scores`.
- `games`: política `select` para `anon` y `authenticated`. Sin políticas de escritura.
- `scores`: políticas `select` e `insert` para `anon` y `authenticated`. Sin `update` ni `delete`.
- `grant insert (game_id, player, score) on public.scores to anon, authenticated`. El cliente no puede fijar `id` ni `created_at`.

```ts
// lib/games.ts — solo tipos y utilidades compartidas (servidor y cliente)
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type NeonColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: NeonColor;
  best: number;   // 0 si no hay puntuaciones
  plays: number;  // antes string ("12.4K"); ahora número de puntuaciones guardadas
}

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string;   // dd/mm/aaaa, vía formatDate
}

export const CATS = ["TODOS", "ARCADE", "PUZZLE", "SHOOTER", "VERSUS"] as const;
export function formatDate(iso: string): string; // es-ES, dd/mm/aaaa, timeZone "UTC"
```

```ts
// lib/supabase/public.ts
export function createPublicClient(): SupabaseClient<Database>;
// createClient de @supabase/supabase-js con getSupabaseEnv(), persistSession: false, sin cookies.

// lib/queries.ts — import "server-only"; cada función con "use cache"
export async function getGames(): Promise<Game[]>;                         // cacheTag("games", "scores"); orden sort_order
export async function getGame(id: string): Promise<Game | undefined>;      // cacheTag("games", "scores")
export async function getLeaderboard(gameId: string, limit: number): Promise<ScoreRow[]>; // cacheTag("scores")
export async function getLeaderboards(limit: number): Promise<Record<string, ScoreRow[]>>; // cacheTag("scores"); una sola consulta (rank <= limit)
```

```ts
// app/juegos/[id]/jugar/actions.ts — "use server"
export type SaveScoreResult =
  | { status: "saved"; rank: number }   // posición de la mejor marca del jugador tras guardar
  | { status: "error"; message: string };

export async function saveScore(input: { gameId: string; name: string; score: number }): Promise<SaveScoreResult>;
```

Convenciones:

- Las lecturas cacheadas usan `createPublicClient`, nunca `lib/supabase/server.ts` (lee cookies y no puede ir dentro de `"use cache"`).
- La única escritura es `saveScore`. Tras un insert correcto llama a `updateTag("scores")`. Como todas las escrituras pasan por ahí, no hace falta `cacheLife` específico.
- `saveScore` valida de nuevo todo aunque el cliente ya lo haga: nombre `trim().toUpperCase()` contra `^[A-Z0-9_]{1,10}$`, score entero en `0..9999999`, `gameId` existente vía `getGame`. El detalle del error va a `console.error`; al cliente solo llegan los mensajes fijos.
- Mensajes de error: `✖ NOMBRE INVÁLIDO: 1-10 LETRAS, NÚMEROS O _.` y `✖ NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO.`.
- Mapeo snake_case → camelCase solo dentro de `lib/queries.ts`. Ningún componente importa tipos de `database.types.ts`.
- «TU MEJOR MARCA» del Salón se consulta desde el navegador con `lib/supabase/client.ts` sobre `leaderboard` filtrando `game_id` y `player = user.name`. No es identidad real hasta Auth.
- `best` igual a 0 y `plays` igual a 0 se muestran como `—`. `plays` se formatea con `Intl.NumberFormat("es-ES", { notation: "compact" })`.
- Una fila en `games` significa «juego publicado y jugable». Añadir un juego = migración nueva (`npx supabase migration new add_game_<id>`) con su `insert` y el siguiente `sort_order` libre, más su entrada en `GAME_SCREENS`. No hace falta tocar `lib/queries.ts` ni las páginas.
- Los datos de demo se generan en la migración con `setseed` para que sean reproducibles: nombres de `PLAYERS`, puntuaciones entre 5.000 y 300.000, fechas en los 60 días anteriores a la migración.
- Las lecturas de `params` siguen dentro de `<Suspense>`, como hoy, por `partialPrefetching`.

## Plan de implementación

1. **Migración.** Crear la migración con `npx supabase migration new games_scores`: tablas, índice, RLS, políticas, grants por columna, vistas `leaderboard` y `game_catalog` con `security_invoker`, la fila de `rocas` y sus datos de demo. Aplicarla con `npx supabase db push` y ejecutar `npm run supabase:types`. La app no cambia. Verificación: `get_advisors` de seguridad sin avisos sobre estas tablas o vistas; `select count(*)` da 1 juego (`rocas`) y 12 puntuaciones; un insert anónimo con `player = 'abc'` falla por el CHECK.
2. **Capa de datos.** Revisar en `node_modules/next/dist/docs/01-app/` `use cache`, `cacheTag` y `updateTag`. Crear `lib/supabase/public.ts` y `lib/queries.ts`. Cambiar `Game.plays` a `number` en `lib/games.ts` y añadir `formatDate`, sin quitar todavía `GAMES`. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
3. **Biblioteca y Home.** `app/juegos/page.tsx` llama a `getGames()` y pasa `games` a `Library` como prop. `app/page.tsx` usa `getGames()` para el contador y las tarjetas (`slice(0, 6)`), y resuelve los títulos del ticker mock con esa lista. Cambiar los `gameId` de `RECENT_SCORES` a `"rocas"`. `game-card` muestra `—` si `best` es 0. Verificación: `/` y `/juegos` muestran solo ROCAS con «mejor» igual a la máxima puntuación de demo.
4. **Detalle y reproductor.** En `app/juegos/[id]/page.tsx` y `app/juegos/[id]/jugar/page.tsx`: `generateStaticParams` desde `getGames()`, metadatos y contenido desde `getGame()`, aside con `getLeaderboard(id, 10)`, y «Partidas» / «Mejor global» reales. Verificación: `/juegos/rocas` muestra 10 filas de Supabase; `/juegos/caida` y `/juegos/no-existe` dan 404.
5. **Salón de la Fama.** `app/salon/page.tsx` carga `getGames()` y `getLeaderboards(12)` y los pasa a `HallOfFame`. `HallOfFame` deja de usar `seededScores`. «TU MEJOR MARCA» se consulta con el cliente de navegador al cambiar de pestaña o de usuario. Podio con huecos vacíos si hay menos de 3 filas. Eliminar `GAMES`, `PLAYERS`, `getGame` y `seededScores` de `lib/games.ts`. Verificación: `/salon` muestra una sola pestaña (ROCAS) con los datos de demo y `grep seededScores` no encuentra nada.
6. **Guardar puntuación.** Crear `app/juegos/[id]/jugar/actions.ts` con `saveScore`. En `GamePlayer`, `GUARDAR PUNTUACIÓN` llama a la acción en una transición: `GUARDANDO…` con botón deshabilitado, luego `GUARDADO · TU MEJOR MARCA: PUESTO #NN` o el mensaje de error con el botón activo para reintentar. `JUGAR DE NUEVO` limpia ese estado. Quitar `scores`, `saveScore`, `SavedScore` y `av_scores` de `lib/session.tsx`. Verificación: guardar una partida de ROCAS y verla en `/salon` y `/juegos/rocas` sin recargar el servidor.
7. **Documentación.** Actualizar `README.md`: el build requiere `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; cómo aplicar migraciones (`npx supabase db push`) y regenerar tipos; sección «Añadir un juego» con los pasos de la convención. Verificación: los pasos se pueden seguir desde un clon nuevo.

## Criterios de aceptación

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores con `.env.local` válido y prerenderiza `/juegos/rocas` a partir de `games`.
- [ ] La migración está versionada en `supabase/migrations/` y `npx supabase migration list --linked` la muestra aplicada en remoto.
- [ ] `lib/supabase/database.types.ts` incluye `games`, `scores`, `leaderboard` y `game_catalog`.
- [ ] Los advisors de seguridad de Supabase no reportan RLS desactivado ni vistas `security definer` en estas tablas o vistas.
- [ ] Con la publishable key, un `update` o `delete` sobre `scores` no modifica ninguna fila.
- [ ] Con la publishable key, un insert con `created_at` explícito es rechazado.
- [ ] Un insert con `player = 'abc'`, con `score = -1` o con `game_id` inexistente es rechazado por la base de datos.
- [ ] `lib/games.ts` no exporta `GAMES`, `PLAYERS`, `getGame` ni `seededScores`, y ningún archivo los importa.
- [ ] `lib/session.tsx` no contiene `av_scores`, `scores` ni `saveScore`.
- [ ] `games` contiene una sola fila, `rocas`, y `scores` solo tiene puntuaciones de demo de `rocas`.
- [ ] `/juegos` muestra solo ROCAS; la búsqueda funciona y los filtros de categoría sin juegos muestran el estado vacío actual.
- [ ] La Home muestra «1 JUEGOS» y una sola tarjeta desde Supabase; el ticker sigue mostrando los mocks, todos con el título ROCAS.
- [ ] `/juegos/caida`, `/juegos/caida/jugar` y el resto de ids no publicados dan 404.
- [ ] Insertar con una migración nueva una fila de prueba en `games` (por ejemplo, `caida`) la hace aparecer en Home, Biblioteca, Salón y detalle sin cambios de código, jugando en modo simulación. La fila se borra después con otra migración.
  > **Verificado (2026-12-03, SPEC 07):** la migración `add_game_caida` de SPEC 07 publicó `caida` en `games` y apareció en Home, Biblioteca (también con el filtro `PUZZLE`), Salón y detalle sin cambios en consultas ni páginas. No se usó una fila de prueba: la fila es la definitiva y no se borra. Las listas cacheadas con `"use cache"` muestran la fila nueva cuando caduca su caché (15 min) o tras un build sin caché previa, porque la migración no invalida la etiqueta `games`.
- [ ] El «mejor» de cada tarjeta y el «Mejor global» del detalle coinciden con `max(score)` del juego en `scores`.
- [ ] «Partidas» en el detalle coincide con el número de filas del juego en `scores`.
- [ ] El aside del detalle muestra como mucho 10 filas, ordenadas por puntuación, sin jugadores repetidos.
- [ ] El Salón muestra podio y top 12 por pestaña, sin jugadores repetidos dentro de un juego.
- [ ] Con dos marcas empatadas, aparece primero la más antigua.
- [ ] Con sesión `PX_KAI`, «TU MEJOR MARCA» en el Salón muestra la mejor puntuación y posición de `PX_KAI` en ese juego; sin sesión, el bloque no aparece.
- [ ] Guardar una puntuación muestra `GUARDANDO…`, después `GUARDADO · TU MEJOR MARCA: PUESTO #NN`, y añade una fila en `scores`.
- [ ] Tras guardar, `/salon`, `/juegos/[id]` y `/juegos` reflejan la nueva puntuación como muy tarde en la segunda petición a cada página.
  > **Cambio (2026-12-03):** antes decía «en la siguiente navegación». En producción con Next 16.4.6, tras `updateTag("scores")` la primera petición a una página prerenderizada sirve la versión en caché y la regenera en segundo plano; la siguiente ya muestra la puntuación. La documentación de `updateTag` promete datos nuevos en la siguiente petición, así que se trata como un problema de Next (informe preparado para su equipo). En desarrollo se ve en la siguiente navegación.
- [ ] Guardar con el nombre `hola mundo` muestra `✖ NOMBRE INVÁLIDO: 1-10 LETRAS, NÚMEROS O _.` y no inserta nada.
- [ ] Guardar con Supabase inaccesible (por ejemplo, URL incorrecta en el servidor) muestra `✖ NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO.`, el botón vuelve a estar activo y el servidor registra el motivo.
- [ ] Una llamada forzada a `saveScore` con `score: 1.5` o `score: 10000000` devuelve `status: "error"` y no inserta nada.
- [ ] El nombre `invitado` se guarda como `INVITADO`.
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` siguen dando 404.
- [ ] ROCAS se sigue jugando igual que en SPEC 05.
- [ ] `README.md` indica que el build requiere las variables de Supabase, cómo aplicar la migración y cómo añadir un juego.

## Decisiones

- **Sí:** catálogo en una tabla `games` como única fuente de verdad. Evita mantener `GAMES` y la tabla sincronizadas.
- **Sí:** publicar solo ROCAS. Es el único juego con motor real; los otros 7 eran simulaciones.
- **No:** insertar los 8 juegos con un flag `enabled`. Un juego entra en `games` cuando es jugable; no hace falta un estado intermedio.
- **Sí:** cada juego futuro añade su fila con una migración propia en su spec. Queda versionado y revisado en PR, sin cambios en páginas ni consultas.
- **Sí:** los textos de los 7 juegos no publicados se recuperan del historial de git o de `references/templates/data.jsx` cuando llegue su spec.
- **Sí:** reapuntar el ticker mock de la Home a `rocas`. Evita títulos vacíos sin adelantar la spec de actividad real.
- **Sí:** mantener la simulación de `GamePlayer`. Es inofensiva y sirve para probar un juego nuevo antes de tener su motor.
- **No:** `games` solo como referencia para la FK manteniendo `GAMES` en código. Dos fuentes que acaban divergiendo.
- **Sí:** el build lee Supabase. `cacheComponents` exige al menos un id en `generateStaticParams` y los ids viven en la base de datos.
- **No:** id fijo en código para satisfacer `generateStaticParams`. Un id hardcodeado es una segunda fuente de verdad encubierta.
- **Sí:** se retira el criterio de SPEC 04 «build sin `.env.local`». Consecuencia directa de la decisión anterior; se documenta en `README.md`.
- **Sí:** insert anónimo vía Server Action con la publishable key, RLS y CHECKs. Permite rankings reales sin esperar a Auth.
- **No:** secret key y cliente admin. SPEC 04 los descartó y no compensan mientras no haya identidad real.
- **No:** dejar la escritura para la spec de Auth. Los rankings seguirían siendo falsos hasta entonces.
- **Sí:** grant de `insert` solo en `game_id`, `player` y `score`. El cliente no puede falsear la fecha.
- **Sí:** validación duplicada en la Server Action y en la tabla. La acción da mensajes claros; la tabla protege frente a llamadas directas a la API REST con la publishable key.
- **No:** rate limiting. Requiere almacenamiento extra; se aborda con Auth o en su propia spec.
- **Sí:** ranking por mejor marca de cada jugador, con empates resueltos por antigüedad. Es lo que muestra hoy la UI (nombres únicos) y premia a quien llegó primero.
- **No:** listar todas las entradas sin agrupar. Un jugador podría ocupar todo el top.
- **Sí:** `best` y `plays` calculados en la vista `game_catalog`. Siempre coinciden con `scores`.
- **No:** `best` y `plays` como columnas fijas en `games`. Serían números de marketing que nunca cambian.
- **Sí:** `plays` = puntuaciones guardadas. Simple y sin escrituras extra.
- **No:** registrar cada fin de partida. Más escrituras anónimas y más alcance.
- **Sí:** datos de demo en la propia migración, con semilla fija. Sin stack local (SPEC 04), `supabase/seed.sql` no se ejecuta contra el remoto.
- **Sí:** quitar `av_scores` y consultar «TU MEJOR MARCA» en Supabase por nombre. Una sola fuente de puntuaciones.
- **No:** migrar `av_scores` antiguos a Supabase. Son datos de prueba de un solo navegador.
- **Sí:** cliente público sin cookies para lecturas cacheadas. `"use cache"` no admite `cookies()`.
- **Sí:** `cacheTag` + `updateTag("scores")` en la acción. Lectura de las propias escrituras sin depender de tiempos de caducidad.
- **No:** Realtime para refrescar rankings en vivo. Otra spec si hace falta.
- **Sí:** `lib/games.ts` con tipos compartidos y `lib/queries.ts` con `server-only`. Los componentes cliente importan tipos sin arrastrar código de servidor.
- **Sí:** mensaje de error con reintento al fallar el guardado. Sin respaldo local, el jugador sabe que no se guardó.
- **No:** respaldo en localStorage con reintento diferido. Complejidad que no compensa ahora.
- **No:** conectar el ticker y el top del día de la Home. Necesitan consultas propias (recientes, agregados por día) y van en otra spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Cualquiera puede insertar puntuaciones falsas o con el nombre de otro jugador | CHECKs de nombre y rango; sin `update` ni `delete`. Se acepta hasta la spec de Auth y queda documentado. |
| Spam de inserts anónimos que llena `scores` | Sin rate limiting en esta spec. Se vigila el tamaño de la tabla; mitigación real con Auth o spec propia. |
| El build falla sin red o sin variables de Supabase | Documentado en `README.md`. `getSupabaseEnv` da un error claro con el nombre de la variable. |
| Supabase caído en una petición sin caché | Las páginas cacheadas siguen sirviéndose. Una petición sin caché cae en la página de error por defecto de Next; la página propia queda fuera de alcance. |
| Vista con `security definer` que salta RLS | Vistas creadas con `security_invoker = true`; los advisors lo verifican en el paso 1. |
| `"use cache"`, `cacheTag` o `updateTag` se comportan distinto de lo esperado en Next 16.4 | Consultar `node_modules/next/dist/docs/01-app/` en el paso 2. Un criterio comprueba que el ranking se actualiza tras guardar. |
| Nombres de sesión que no cumplen el formato (por ejemplo, con `Ñ` o espacios) | `saveScore` muestra el error de nombre y el jugador puede editarlo en el modal. «TU MEJOR MARCA» simplemente no encuentra filas. |
| Se publica un juego en `games` sin `cover-*` en CSS o sin motor real | La sección «Añadir un juego» del README lista ambos requisitos; sin entrada en `GAME_SCREENS` el juego cae en la simulación, no rompe. |
| Desajuste de fechas entre servidor y cliente | `formatDate` usa siempre `timeZone: "UTC"`. |

## Lo que **no** está en esta spec

- Los otros 7 juegos del catálogo actual.
- Quitar la simulación de `GamePlayer`.
- Auth real y puntuaciones vinculadas a usuarios.
- Rate limiting y anti-trampas.
- Ticker «ÚLTIMAS PUNTUACIONES» y «TOP JUGADORES · HOY» reales en la Home.
- Contar partidas no guardadas.
- Respaldo local y migración de `av_scores`.
- Página de error propia.
- Paginación del ranking.
- Administración del catálogo.
- Realtime.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
