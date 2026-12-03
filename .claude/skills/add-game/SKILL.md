---
name: add-game
description: Diseña la spec de un juego nuevo para Arcade Vault y su integración con la plataforma (Reproductor, HUD, pausa, modal de fin) y el leaderboard de Supabase. Parte de una carpeta de references/started-games/ (port) o de una descripción (juego desde cero). Escribe specs/NN-juego-<id>.md en Borrador para implementarla después con /spec-impl.
disable-model-invocation: true
argument-hint: '<carpeta de referencia (p. ej. 03-tetris) | descripción del juego en una frase>'
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*), Bash(grep:*), Bash(git log:*), Bash(git show:*)
---

# /add-game — Spec de un juego nuevo con leaderboard

## Contexto de sesión

Fecha de hoy (úsala en la cabecera de la spec, nunca la inventes):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe specs/"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No existe references/started-games/"`

Juegos con pantalla real registrada en `GAME_SCREENS`:
!`grep -n "Screen, controls" components/game-player.tsx 2>/dev/null || echo "No se encontró GAME_SCREENS"`

Juegos publicados en `games` (inserts y borrados en migraciones; el último valor de cada insert es su `sort_order`):
!`grep -rn -A10 -E "insert into public.games|delete from public.games" supabase/migrations/ 2>/dev/null || echo "Sin inserts en games"`

Clases de portada disponibles en `app/globals.css`:
!`grep -oE "^\.cover-[a-z-]+ \{" app/globals.css 2>/dev/null | sort -u || echo "Sin clases cover-*"`

---

Este skill produce **una spec**, no código. Cada juego nuevo de Arcade Vault sigue el camino que fijaron SPEC 05 (ROCAS, primer juego real) y SPEC 06 (catálogo y leaderboard en Supabase). Tu trabajo es reunir lo que es propio del juego, preguntar lo que no esté claro y escribir `specs/NN-juego-<id>.md` lista para `/spec-impl`, aplicando el método del skill `/spec` (Fase 0).

Responde en el idioma del prompt inicial (normalmente español). La spec se escribe en español, como las existentes.

Archivos de este skill (en el mismo directorio):

- `integration-contract.md`: reglas fijas de integración. **No se reabren** en las preguntas ni en la spec; la spec las cita como alcance y criterios.
- `spec-template.md`: esqueleto de la spec con las partes fijas ya redactadas y huecos `<…>`.

## Fase 0 — Método `/spec` (antes de leer ninguna especificación)

Este skill es una especialización de `/spec` para juegos. Antes de leer cualquier archivo de `specs/` o de este skill:

1. Lee completos `.claude/skills/spec/SKILL.md` y `.claude/skills/spec/template.md` (si no existen, prueba `.agents/skills/spec/`; si tampoco, avisa al usuario y sigue solo con este skill).
2. Adopta su método como base para todo lo que sigue: filosofía (la spec es un contrato), forma de preguntar (bloques de 3–5, opciones concretas, recomendación primero), cuándo dejar de preguntar, escritura completa o sección por sección, reglas de guardado (numeración, fecha, `Borrador`, `specs/.spec-config.yml`), reglas duras y tono.
3. No ejecutes `/spec` como skill ni sigas su flujo por separado: lo lees como referencia y aplicas su método dentro de las fases de este skill.

Precedencia si hay conflicto: lo específico de este skill (`integration-contract.md`, `spec-template.md` y las fases siguientes) prevalece sobre lo genérico de `/spec`. En concreto, la estructura de la spec sale de `spec-template.md` (que ya sigue las secciones de `template.md` de `/spec`) y el nombre del archivo es `specs/NN-juego-<id>.md`.

## Fase 1 — Contexto

1. Lee `CLAUDE.md`, `integration-contract.md` y `spec-template.md`.
2. Lee `specs/05-juego-rocas.md`, `specs/06-leaderboard-y-tabla-juegos.md` y la spec de juego más reciente (`specs/*-juego-*.md`) si hay otra posterior. Respeta su vocabulario de estados (`Borrador`, `Aprobado`, `Implementado`) y encabezados.
3. Lee el código que fija el contrato: `lib/game-engine.ts`, `components/game-player.tsx`, `components/rocas-screen.tsx` y por encima `lib/rocas/engine.ts` (input, pausa, `onStats`).
4. Resuelve el origen del juego con `$ARGUMENTS`:
   - **Carpeta de referencia** (coincide con un nombre de `references/started-games/`, con o sin prefijo numérico): es un **port**. Lee **enteros** su `game.js` y los auxiliares (`levels.js`, `style.css`, `index.html`, `README.md`, contenido de `assets/`). Haz un inventario: variables globales, listeners, bucle y cálculo de `dt`, tamaño del mundo, constantes, puntuación, vidas, niveles, lo que dibuja como HUD, overlays de inicio/pausa/game over, tecla de reinicio, teclas usadas (en especial `P` y `Escape`), assets (sprites, sonidos) y dependencias del DOM (`getElementById`, elementos HTML fuera del canvas).
   - **Descripción**: es un **juego desde cero**, sin port. Debe ser un juego original de un género o mecánica. Si la descripción pide recrear un juego comercial concreto (su nombre, personajes, arte, niveles o aspecto), dilo y propón una versión original del mismo género antes de seguir.
   - **Vacío**: muestra las referencias disponibles y pide una carpeta o una descripción de una frase. Para y espera.
5. Si el juego ya tiene entrada en `GAME_SCREENS` o fila en `games` (contexto de sesión), avisa y para: no es un juego nuevo.
6. Si `references/templates/data.jsx` o el historial de git (`git log -S "<id>" -- lib/games.ts`) tienen textos de catálogo para este juego (SPEC 06 retiró 7 juegos con título, descripciones, categoría, portada y color), úsalos como propuesta por defecto.

## Fase 2 — Preguntas

Aplica la Fase 2 de `/spec` (categorías de preguntas, formulación y tono). Pregunta en bloques de 3 a 5 con `AskUserQuestion`, con 2–4 opciones concretas y tu recomendación primero, marcada `(Recommended)`. Espera la respuesta antes del siguiente bloque. **No preguntes nada que ya fije `integration-contract.md`** ni lo que el inventario de la Fase 1 deje claro.

Temas, en este orden:

1. **Catálogo** (fila de `games`): `id` (minúsculas, números, guiones), título, `short`, `long`, `cat` (`ARCADE`/`PUZZLE`/`SHOOTER`/`VERSUS`), `color` (`cyan`/`magenta`/`yellow`/`green`) y portada: reutilizar una `cover-*` existente (p. ej. `cover-tetro`, `cover-bricks`) o diseñar una nueva en `app/globals.css` (en ese caso la spec indica usar `/frontend-design`).
2. **Estadísticas para el HUD**: ¿tiene vidas? (si no, `lives` no se informa y el HUD oculta el bloque). Qué significa `level` en este juego. Reglas de puntuación (en un port: copiadas del original, salvo que el usuario quiera cambiarlas). Estadísticas extra (líneas, combos): por defecto fuera de alcance, como decidió SPEC 05.
3. **Canvas vs plataforma**: qué deja de dibujar el canvas (puntuación, nivel, vidas, GAME OVER, pantallas de inicio y reinicio siempre salen) y qué se queda por ser información de juego en tiempo real (siguiente pieza, power-ups, avisos). Cómo se recolocan los elementos que quedan.
4. **Controles**: teclas del juego y texto de `<ID>_CONTROLS` (formato de ROCAS: `← → ROTAR · ↑ PROPULSAR · … · P PAUSA`). Si el original usa `P` o `Escape`, se reasignan: los gestiona `GamePlayer`.
5. **Mundo y aspecto**: tamaño lógico fijo (en un port, el del original) y cómo encaja en el `.crt-screen` 4:3 (si no es 4:3: centrado con bandas, o ajustar el mundo). Estilo: el original o restyle (por defecto, el original).
6. **Assets**: sprites y sonidos. Sprites a `public/juegos/<id>/` y cargados por el motor. Sonido: por defecto fuera de alcance (como en SPEC 05).
7. **Código compartido**: si ya hay al menos un juego real en `GAME_SCREENS`, pregunta si se extrae lo común ahora (p. ej. una pantalla canvas genérica a partir de `components/rocas-screen.tsx` y utilidades de input/bucle), como dejó previsto SPEC 05, o se duplica el patrón de `RocasScreen`. Recomienda extraer solo la pantalla canvas (es idéntica salvo `create…Game`, `W`, `H` y `aria-label`).
8. **Solo juegos desde cero**: mecánica principal, condición de derrota, cómo se avanza de nivel, curva de dificultad y controles.

Para de preguntar cuando puedas responder sin suponer nada:

1. Qué archivos aparecen o cambian.
2. Cuál es el primer paso ejecutable y cuál el último.
3. Cómo se verifica que el juego está terminado e integrado.

Si la petición incluye cosas que merecen su propia spec (táctil, multijugador, sonido, rankings por nivel), dilo y déjalas fuera de alcance.

## Fase 3 — Escribir la spec

Aplica la Fase 3 de `/spec`, incluidos sus «errores comunes». Con la información completa, escribe la spec entera de una vez a partir de `spec-template.md` (sin confirmación por secciones; solo si falta información, ve sección por sección como indica `/spec`).

- Sustituye todos los `<…>`; no debe quedar ninguno. Borra las líneas de la plantilla marcadas `[solo port]` o `[solo desde cero]` que no apliquen, y quita esas marcas de las que se quedan.
- Copia sin cambios las partes fijas (contrato, migración, confirmación antes de `db push`, criterios base).
- Añade criterios de aceptación **propios del juego** verificables (puntos por acción, subida de nivel, condición de derrota, lo que el canvas sí y no dibuja).
- Decisiones: incluye las tomadas en la Fase 2 con su justificación y las descartadas.

## Fase 4 — Guardar

1. Número: el mayor de `specs/` + 1, con dos dígitos.
2. Nombre: `specs/NN-juego-<id>.md`. Si existe, pregunta antes de sobrescribir.
3. Cabecera: `> **Estado:** Borrador`, `> **Depende de:** SPEC 05, SPEC 06` (más las que correspondan), fecha del contexto de sesión.
4. Si `specs/.spec-config.yml` no existe, créalo con el contenido por defecto que da la Fase 4 de `/spec`; si existe, no lo toques. Comprueba también, como pide `/spec`, que cada spec de «Depende de» existe.
5. Confirma al usuario: ruta de la spec, que está en `Borrador` y debe pasar a `Aprobado` tras revisarla, y que el siguiente paso es `/spec-impl NN-juego-<id>`. Recuerda que el paso de migración pedirá confirmación antes de escribir en Supabase. **Para aquí.**

## Reglas duras

- No escribes código, migraciones ni CSS. Solo el `.md` de la spec (y `specs/.spec-config.yml` si falta).
- No ejecutas nada contra Supabase ni `npx`.
- No reabres lo que fija `integration-contract.md`. Si el usuario quiere cambiar algo del contrato (p. ej. añadir estadísticas al HUD o un `reset` en el motor), es una decisión de plataforma: señálalo y propón una spec aparte o recógelo como decisión explícita en esta.
- No asumes decisiones que el usuario no confirmó.
- Un juego por spec.
