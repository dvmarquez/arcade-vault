# Plantilla — Spec de juego nuevo

Rellena todos los `<…>`. Las líneas marcadas `[solo port]` o `[solo desde cero]` se borran si no aplican y, si aplican, se quita la marca. Las partes sin huecos se copian tal cual: son el contrato de `integration-contract.md`. Todo lo que hay a partir de la línea `---` es la spec.

---

# SPEC <NN> — Juego <TÍTULO>: <port de <carpeta de referencia> | juego original de <género>>

> **Estado:** Borrador
> **Depende de:** SPEC 05, SPEC 06<, SPEC NN si aplica>
> **Fecha:** <fecha del contexto de sesión>
> **Objetivo:** <Portar `references/started-games/<carpeta>/` a TypeScript | Crear un juego original de <género>> y publicarlo como **<TÍTULO>** (`id: "<id>"`) jugable en `/juegos/<id>/jugar`, integrado en el Reproductor y con leaderboard en Supabase.

## Por qué existe esta spec

<Una o dos frases: qué juego es y por qué entra ahora.>

SPEC 05 fijó cómo se conecta un motor a la plataforma (`lib/game-engine.ts`, `GAME_SCREENS`) y SPEC 06 cómo se publica (`games` en Supabase con su leaderboard). Esta spec aplica ese camino a <TÍTULO>: motor en `lib/<id>/`, pantalla en `components/<id>-screen.tsx`, entrada en `GAME_SCREENS` y migración `add_game_<id>` con la fila del catálogo y puntuaciones de demo. Las páginas, las consultas y la acción de guardado no cambian.

[solo port] El original es un `game.js` de ~<N> líneas pensado para una página suelta: <resumen del inventario: globales, listeners sin quitar, HUD propio, GAME OVER con reinicio por <tecla>, <otros>>. Por eso se porta a un módulo con ciclo de vida explícito, igual que ROCAS.
[solo desde cero] No hay código de referencia: mecánica, constantes y progresión se definen en esta spec.

## Alcance

**Entra:**

- Motor en `lib/<id>/` en TypeScript estricto, sin variables globales ni acceso al DOM fuera del canvas:
  - [solo port] Misma física, constantes, puntuación (<reglas>), progresión (<qué es un nivel>) y <mecánicas> que el original.
  - [solo desde cero] Mecánica: <descripción>. Puntuación: <reglas>. Nivel: <qué lo sube y qué cambia>. Derrota: <condición>.
  - Mundo lógico fijo de <W>×<H>.
  - El canvas sigue dibujando: <lista>.
  - El canvas deja de dibujar: puntuación, nivel, <vidas,> GAME OVER y <pantalla de inicio / reinicio con TECLA>.
  - <Recolocación de elementos que quedan, si aplica.>
  - Estilo: <original | otro>.
- `create<Id>Game(canvas, callbacks: GameCallbacks): GameInstance` con `pause` / `resume` (`dt = 0`) / `destroy`, `onStats` solo al cambiar y `onGameOver` una vez. <Sin vidas: `onStats` no envía `lives` y el HUD oculta el bloque `Vidas`.>
- Componente cliente `components/<id>-screen.tsx` <con el patrón de `components/rocas-screen.tsx` | con la pantalla canvas genérica `<ruta>`>.
- Entrada `<id>: { Screen: <Id>Screen, controls: <ID>_CONTROLS }` en `GAME_SCREENS`. Texto: `<texto de controles>`.
- <Assets: sprites copiados a `public/juegos/<id>/`.>
- <Portada: reutiliza `cover-<…>` | nueva clase `cover-<id>` en `app/globals.css` diseñada con `/frontend-design`.>
- Migración `supabase/migrations/<timestamp>_add_game_<id>.sql` (con `npx supabase migration new add_game_<id>`): fila de `<id>` en `games` con `sort_order = <n>` y 12 puntuaciones de demo de jugadores distintos de `PLAYERS`, entre <mín> y <máx>, con `setseed(<semilla>)`.
- Aplicación de la migración con `npx supabase db push` **previa confirmación explícita del usuario** y regeneración de tipos con `npm run supabase:types`.
- <Extracción de código compartido, si se decidió.>

**Fuera de alcance (para specs futuras):**

- Controles táctiles y jugabilidad en móvil.
- Sonido.
- Estadísticas extra en el HUD (<p. ej. líneas, combos>).
- Cambios en `lib/game-engine.ts`, `lib/queries.ts`, `lib/games.ts`, `lib/session.tsx`, la acción `saveScore` y las páginas.
- Rankings por nivel o por modo.
- Tests automatizados.
- <Otros descartados en las preguntas.>

## Modelo de datos

```ts
// lib/<id>/engine.ts
export function create<Id>Game(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance;
// <TÍTULO> informa score (0 al empezar), level (1 al empezar)<, lives (<n> al empezar)>.

// lib/<id>/constants.ts
export const W = <W>;
export const H = <H>;
export const <ID>_CONTROLS = "<texto de controles>";
```

```ts
// components/game-player.tsx — nueva entrada
const GAME_SCREENS: Partial<Record<string, GameScreenEntry>> = {
  rocas: { Screen: RocasScreen, controls: ROCAS_CONTROLS },
  <id>: { Screen: <Id>Screen, controls: <ID>_CONTROLS },
};
```

```sql
-- supabase/migrations/<timestamp>_add_game_<id>.sql (forma, no el SQL final)
insert into public.games (id, title, short, long, cat, cover, color, sort_order)
values ('<id>', '<TÍTULO>', '<short>', '<long>', '<CAT>', 'cover-<…>', '<color>', <n>);
-- + 12 filas de demo en scores con setseed(<semilla>), como en 20261203144433_games_scores.sql
```

Organización de `lib/<id>/`:

- `lib/<id>/constants.ts`: <contenido>.
- `lib/<id>/entities.ts`: <clases, si aplica>.
- `lib/<id>/engine.ts`: estado, input, `update`, dibujo, bucle y `create<Id>Game`.
- <Otros archivos (niveles, sprites).>

Constantes del juego:

| Constante | Valor | Unidad | Origen |
| --- | --- | --- | --- |
| <…> | <…> | <…> | <original línea N | diseño> |

Convenciones (contrato de SPEC 05, sin cambios):

- Estado en un cierre dentro de `create<Id>Game`; dos instancias no comparten nada.
- `dt` en segundos, limitado a <0,05>.
- Input en `window`, quitado en `destroy`; ignora `input`/`textarea`/`contentEditable`; `preventDefault` de <teclas> solo sin pausa.
- `P` y `Escape` son de `GamePlayer`. <Reasignación si el original los usaba.>
- Reinicio por `key={runId}`; el motor no tiene `reset`.
- La app no importa desde `references/`.

## Plan de implementación

1. **Constantes y entidades.** Crear `lib/<id>/constants.ts` (incluido `<ID>_CONTROLS`) <y `lib/<id>/entities.ts`> [solo port] copiando valores del original sin cambios. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
2. **Motor.** Crear `lib/<id>/engine.ts` con `create<Id>Game`: estado, input con limpieza, `update`, dibujo sin HUD de puntuación/nivel/vidas ni GAME OVER, bucle rAF, `pause`/`resume`/`destroy` y callbacks. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
3. **Pantalla<, assets> y portada.** Crear `components/<id>-screen.tsx`<, copiar assets a `public/juegos/<id>/`><, crear `cover-<id>` con `/frontend-design`>. Verificación: `npm run build` sin errores.
4. **Registro.** Añadir la entrada en `GAME_SCREENS`. Verificación: en `npm run dev`, `/juegos/rocas/jugar` sigue igual; `/juegos/<id>/jugar` todavía da 404 porque el juego no está en `games` (esperado).
5. **Publicación.** Crear la migración `add_game_<id>`. **Pedir confirmación al usuario** y aplicar con `npx supabase db push`; después `npm run supabase:types`. Verificación: `select count(*) from scores where game_id = '<id>'` da 12; `npx supabase migration list --linked` la muestra aplicada.
6. **Verificación integral.** En `npm run dev` y después con `npm run build && npm run start`: jugar <TÍTULO> completo, guardar puntuación y comprobar Home, Biblioteca, detalle y Salón. Recorrer los criterios de aceptación.

## Criterios de aceptación

Base (contrato de plataforma):

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores y prerenderiza `/juegos/<id>`.
- [ ] Ningún archivo de `app/`, `components/` o `lib/` importa desde `references/`.
- [ ] `create<Id>Game` está tipado como `(canvas, callbacks: GameCallbacks) => GameInstance` y `lib/game-engine.ts` no cambia.
- [ ] `/juegos/<id>/jugar` muestra el juego en el CRT sin errores en consola y la página no hace scroll con las teclas del juego.
- [ ] El HUD de la plataforma muestra puntuación y nivel desde `onStats`<; el bloque `Vidas` no aparece | y las vidas>.
- [ ] El canvas no dibuja puntuación, nivel, vidas, GAME OVER ni pantalla de reinicio.
- [ ] Al perder se abre `FIN DEL JUEGO` con la puntuación final y el juego deja de reaccionar al teclado.
- [ ] Escribir iniciales en el modal no afecta al juego.
- [ ] `FIN` durante la partida congela el juego y abre el modal con la puntuación actual.
- [ ] `PAUSA`, `P` y `Escape` congelan el juego y muestran `EN PAUSA`; repetir la acción lo reanuda sin salto.
- [ ] Cambiar de pestaña y volver deja la partida en pausa.
- [ ] `JUGAR DE NUEVO` empieza con puntuación 0, nivel 01<, <n> vidas> y <estado inicial del juego>.
- [ ] Salir con `SALIR` y volver a entrar no duplica listeners (<acción> ocurre una sola vez por pulsación).
- [ ] El canvas se ve nítido con `devicePixelRatio` 2 y mantiene su proporción al cambiar el ancho de la ventana.
- [ ] La línea de controles sale de `<ID>_CONTROLS` vía `GAME_SCREENS` y aparece bajo el CRT.

Publicación y leaderboard:

- [ ] La migración `add_game_<id>` está versionada y `npx supabase migration list --linked` la muestra aplicada en remoto.
- [ ] `games` contiene la fila `<id>` con `sort_order = <n>` y `scores` 12 puntuaciones de demo de `<id>` con jugadores distintos.
- [ ] Home, Biblioteca (filtro `<CAT>`), `/juegos/<id>` (top 10, «Mejor global», «Partidas») y `/salon` (pestaña <TÍTULO> con podio y top 12) muestran el juego sin cambios en `lib/queries.ts` ni en las páginas.
- [ ] `GUARDAR PUNTUACIÓN` muestra `GUARDANDO…` y luego `GUARDADO · TU MEJOR MARCA: PUESTO #NN`, y añade una fila en `scores` con `game_id = '<id>'`.
- [ ] Tras guardar, `/salon` y `/juegos/<id>` reflejan la puntuación como muy tarde en la segunda petición a cada página.
- [ ] ROCAS<, y el resto de juegos publicados,> se sigue jugando igual.
- [ ] <Si sigue abierto: queda verificado el criterio pendiente de SPEC 06 (una fila nueva en `games` aparece sin cambios de código) y se actualiza su nota en `specs/06-leaderboard-y-tabla-juegos.md`.>

Propios de <TÍTULO>:

- [ ] <Estado inicial al cargar: …>
- [ ] <Cada acción puntuable suma lo indicado en el HUD: …>
- [ ] <Subida de nivel: cuándo ocurre y qué cambia.>
- [ ] <Condición de derrota.>
- [ ] <Elementos en tiempo real que el canvas sí dibuja.>

## Decisiones

- **Sí:** contrato de SPEC 05 (`GameCallbacks` → `GameInstance`) y publicación de SPEC 06 (fila en `games` por migración). El juego hereda HUD, pausa, modal, guardado y leaderboard sin tocar la plataforma.
- **Sí:** 12 puntuaciones de demo con semilla fija, como ROCAS. El Salón y el detalle no salen vacíos.
- **Sí:** confirmación explícita antes de `npx supabase db push`. Es una escritura en producción.
- <Decisiones de la Fase 2 con su porqué: vidas, nivel, qué dibuja el canvas, mundo, portada, assets, código compartido…>
- **No:** <alternativas descartadas con su porqué.>

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Listeners o rAF que sobreviven al desmontar | `destroy` cancela el rAF y quita todos los listeners; criterio de entrar y salir; Strict Mode lo pone a prueba en desarrollo. |
| Salto de tiempo al reanudar | `resume()` fuerza `dt = 0`; `dt` limitado. |
| La migración se aplica en producción con datos erróneos | Revisión del SQL y confirmación antes de `db push`; las restricciones de `games` y `scores` rechazan valores fuera de formato. |
| [solo port] Divergencia de comportamiento respecto al original | Constantes copiadas sin cambios y criterios propios de puntuación y progresión. |
| <Riesgos propios del juego (proporción no 4:3, carga de sprites, velocidad dependiente de frames en el original…)> | <…> |

## Lo que **no** está en esta spec

- Controles táctiles y móvil.
- Sonido.
- Estadísticas extra en el HUD.
- Cambios en la plataforma (contrato, consultas, páginas, guardado).
- Rankings por nivel o modo.
- Tests automatizados.
- <Otros.>

Cada uno de estos, si llega, va en su propia spec.
