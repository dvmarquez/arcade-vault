# SPEC 05 — Primer juego real: ROCAS (port del juego de asteroides)

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-03
> **Objetivo:** Portar `references/started-games/02-asteroids/` a TypeScript y montarlo como juego jugable en `/juegos/rocas/jugar`, conectado al HUD, la pausa y el modal de fin del Reproductor existente.

## Por qué existe esta spec

Hasta ahora el Reproductor (`components/game-player.tsx`) solo simula partidas: suma puntos aleatorios cada 220 ms sobre una arena decorativa. Esta spec trae el primer juego real.

El juego de referencia es un `game.js` de ~700 líneas pensado para una página suelta. Usa variables globales, listeners en `window` que nunca se quitan, su propio HUD y su propio GAME OVER con reinicio por ESPACIO. Nada de eso convive bien con una SPA de React que monta y desmonta componentes. Por eso se porta a un módulo TypeScript con ciclo de vida explícito (crear, pausar, reanudar, destruir) y se conecta al Reproductor por callbacks.

El catálogo ya tiene la entrada **ROCAS** (`id: "rocas"`) cuya descripción corresponde a este juego. Se reutiliza tal cual.

La forma en que el Reproductor elige entre juego real y simulación es la base que usarán los siguientes juegos (`03-tetris`, `04-arkanoid`), cada uno en su propia spec. Para eso se fija desde ahora un contrato común entre motor y plataforma (`lib/game-engine.ts`): estadísticas, callbacks y ciclo de vida. El bucle, el input y el escalado no se comparten todavía; se extraerán cuando exista el segundo juego real y haya dos casos que comparar.

## Alcance

**Entra:**

- Versionar `references/started-games/` tal cual (02-asteroids, 03-tetris, 04-arkanoid) como fuente original. La app nunca importa desde ahí.
- Contrato común motor ↔ plataforma en `lib/game-engine.ts`: tipos `GameStats` (con `lives` opcional), `GameCallbacks` y `GameInstance`. Solo tipos, sin lógica.
- Port de `game.js` a TypeScript estricto en `lib/rocas/`, sin variables globales ni acceso a `document.getElementById`:
  - Misma física, constantes, puntuación (20/50/100 por tamaño), niveles (`3 + nivel` asteroides) y power-ups (triple, escudo, lenta, hiper, nova) que el original.
  - Mundo lógico fijo de 800×600.
  - El canvas sigue dibujando: asteroides, nave, balas, partículas, power-ups, barras de tiempo de power-ups, aviso `BOMBA NOVA [B]` y el efecto de la bomba nova.
  - El canvas deja de dibujar: `SCORE`, `NIVEL`, iconos de vidas, overlay `GAME OVER` y reinicio con ESPACIO.
  - Las barras de power-ups empiezan en `y = 26` (antes `48`, bajo el nivel que ya no se dibuja).
  - Estilo vectorial original: blanco sobre negro, con los colores de power-ups del original.
- Componente cliente `components/rocas-screen.tsx` que monta el canvas dentro de `.crt-screen` y crea/destruye el juego en un efecto.
- Canvas escalado con CSS al 100% de `.crt-screen` (ya 4:3), con backing store multiplicado por `devicePixelRatio` para nitidez.
- Reproductor (`components/game-player.tsx`):
  - Si el juego tiene pantalla real (solo `rocas`), monta esa pantalla. Si no, mantiene la simulación y la arena actuales sin cambios.
  - Puntuación, vidas y nivel del HUD React vienen del juego real.
  - Si el juego real no informa `lives`, el bloque `Vidas` del HUD no se muestra. La simulación sigue mostrando vidas como hoy.
  - Al perder la última vida se abre el modal `FIN DEL JUEGO` existente con la puntuación final.
  - `FIN` detiene el juego y abre el modal con la puntuación actual, que se puede guardar.
  - `JUGAR DE NUEVO` empieza una partida nueva desde cero (puntuación 0, 3 vidas, nivel 1).
  - `GUARDAR PUNTUACIÓN` usa el `saveScore` existente de `lib/session.tsx` (`av_scores` en localStorage).
- Pausa:
  - El botón `PAUSA` / `REANUDAR`, la tecla `P` y la tecla `Escape` alternan la pausa. Aplica a todos los juegos (reales y simulados).
  - Al ocultar la pestaña (`visibilitychange` a `hidden`) la partida se pausa sola. Al volver sigue en pausa hasta que el jugador reanude.
  - En pausa el bucle se detiene. Al reanudar, el primer `dt` es 0 (no hay salto de tiempo).
  - Las teclas no funcionan mientras el modal de fin está abierto.
- Línea de ayuda de controles bajo el CRT. Cada juego real declara su texto en su entrada de `GAME_SCREENS`; los juegos simulados no muestran línea. Texto de ROCAS: `← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · B BOMBA NOVA · P PAUSA`.
- Clase `.game-canvas` en `app/globals.css` para posicionar el canvas dentro de `.crt-screen`.

**Fuera de alcance (para specs futuras):**

- Controles táctiles y jugabilidad en móvil.
- Port de Tetris (`03-tetris`) y Arkanoid (`04-arkanoid`).
- Bucle, input y escalado compartidos entre motores (se extraen con el segundo juego real).
- Estadísticas extra en el HUD (por ejemplo, líneas de Tetris).
- Guardar puntuaciones en Supabase, rankings reales y sustitución de `seededScores`.
- Cambiar la etiqueta `TECLADO / TÁCTIL` de la página de detalle.
- Sonido.
- Restyle neón del juego (colores, glow, fuente pixel dentro del canvas).
- Mundo de tamaño dinámico o pantalla completa.
- Pantalla "próximamente" para los juegos sin implementación.
- Tests automatizados.

## Modelo de datos

```ts
// lib/game-engine.ts — contrato común motor ↔ plataforma (solo tipos)
export interface GameStats {
  score: number;
  level: number;
  lives?: number;   // ausente = el juego no tiene vidas y el HUD oculta el bloque
}

export interface GameCallbacks {
  onStats: (stats: GameStats) => void;      // solo cuando algún valor cambia, nunca cada frame
  onGameOver: (finalScore: number) => void; // una vez, al terminar la partida
}

export interface GameInstance {
  pause(): void;    // detiene el bucle y limpia las teclas pulsadas
  resume(): void;   // reanuda con dt = 0 en el primer frame
  destroy(): void;  // cancela el bucle y quita todos los listeners
}
```

```ts
// lib/rocas/engine.ts
export function createRocasGame(canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameInstance;
// ROCAS siempre informa lives (3 al empezar) y level (1 al empezar).

// lib/rocas/constants.ts
export const ROCAS_CONTROLS = "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · B BOMBA NOVA · P PAUSA";
```

```ts
// components/game-player.tsx — registro de pantallas de juego real
export interface GameScreenProps extends GameCallbacks {
  paused: boolean;   // true en pausa o con el modal de fin abierto
}

interface GameScreenEntry {
  Screen: ComponentType<GameScreenProps>;
  controls: string;  // línea de ayuda bajo el CRT
}

const GAME_SCREENS: Partial<Record<string, GameScreenEntry>> = {
  rocas: { Screen: RocasScreen, controls: ROCAS_CONTROLS },
};
```

Organización de `lib/rocas/`:

- `lib/rocas/constants.ts`: dimensiones (`W = 800`, `H = 600`), radios, velocidades, puntos, duraciones y `POWERUP_STYLE`, copiados del original, más `ROCAS_CONTROLS`.
- `lib/rocas/entities.ts`: `Bullet`, `PowerUp`, `Asteroid`, `Ship`, `Particle`. Cada `draw` recibe el `CanvasRenderingContext2D` como parámetro.
- `lib/rocas/engine.ts`: estado de la partida, input, `update`, dibujo del HUD de power-ups, bucle y `createRocasGame`.

Convenciones:

- Coordenadas con origen arriba a la izquierda; velocidades en px/s; `dt` en segundos, limitado a 0,05 como en el original.
- El estado de la partida vive en un cierre dentro de `createRocasGame`. Dos instancias no comparten nada.
- Input: `keydown` / `keyup` en `window`, registrados en `createRocasGame` y quitados en `destroy`. Se ignoran eventos cuyo destino es `input`, `textarea` o `contentEditable`. `preventDefault` en flechas y ESPACIO solo mientras el juego no está en pausa.
- Las teclas `P` y `Escape` las gestiona `GamePlayer`, no el motor, para que la pausa tenga un único dueño.
- Reinicio: `GamePlayer` incrementa un `runId` usado como `key` de la pantalla. El componente se desmonta (destroy) y se monta uno nuevo.
- Todo motor futuro implementa `GameCallbacks` → `GameInstance` de `lib/game-engine.ts`. `lib/game-engine.ts` no importa nada de `lib/rocas/`.
- Sin cambios en `Game`, `GAMES` ni `lib/session.tsx`.

## Plan de implementación

1. **Versionar referencias.** Añadir `references/started-games/` al repositorio sin modificar. Verificación: `git status` ya no lo muestra como no versionado.
2. **Contrato, constantes y entidades.** Crear `lib/game-engine.ts` con `GameStats`, `GameCallbacks` y `GameInstance`. Crear `lib/rocas/constants.ts` (incluido `ROCAS_CONTROLS`) y `lib/rocas/entities.ts` portando las clases del original con tipos y `ctx` por parámetro. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
3. **Motor.** Crear `lib/rocas/engine.ts` con `createRocasGame(canvas, callbacks: GameCallbacks): GameInstance`: estado, input con limpieza, `update`, dibujo sin HUD de score/nivel/vidas ni GAME OVER, barras de power-ups desde `y = 26`, bucle rAF, `pause`/`resume`/`destroy`, y callbacks `onStats` / `onGameOver`. Verificación: `npm run lint` y `npx tsc --noEmit` sin errores.
4. **Pantalla.** Crear `components/rocas-screen.tsx` (`"use client"`): `<canvas className="game-canvas">` con backing store `800·dpr × 600·dpr` y `setTransform(dpr, …)`, creación en `useEffect`, `destroy` en el cleanup y `pause`/`resume` según la prop `paused`. Añadir `.game-canvas` en `app/globals.css` (absoluto, `inset: 0`, 100% × 100%, `display: block`). Verificación: `npm run build` sin errores.
5. **Reproductor.** En `components/game-player.tsx`: añadir `GameScreenProps`, `GameScreenEntry` y `GAME_SCREENS`; montar `entry.Screen` si existe y si no la arena simulada; llevar puntuación, nivel y vidas desde `onStats`, ocultando el bloque `Vidas` cuando `lives` no llega; abrir el modal en `onGameOver`; `FIN` pasa `paused` al juego y abre el modal; `JUGAR DE NUEVO` reinicia estados e incrementa `runId`. La simulación solo corre si no hay pantalla real. Verificación: `/juegos/rocas/jugar` es jugable y `/juegos/caida/jugar` sigue simulando.
6. **Pausa por teclado y pestaña.** En `GamePlayer`: `P` y `Escape` alternan la pausa (ignoradas con el modal abierto o el foco en un input); `visibilitychange` a `hidden` pausa. Verificación manual con ambos tipos de juego.
7. **Ayuda de controles.** Mostrar `entry.controls` bajo el CRT cuando el juego tiene entrada en `GAME_SCREENS`. Verificación: aparece en `/juegos/rocas/jugar` y no en juegos simulados.

## Criterios de aceptación

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores.
- [ ] `references/started-games/` está versionado y ningún archivo de `app/`, `components/` o `lib/` lo importa.
- [ ] `/juegos/rocas/jugar` muestra el juego en el CRT: nave en el centro y 4 asteroides grandes, sin errores en consola.
- [ ] Las flechas rotan y propulsan la nave, ESPACIO dispara y la página no hace scroll al pulsarlas.
- [ ] Destruir un asteroide grande, mediano y pequeño suma 20, 50 y 100 puntos en el HUD de la plataforma.
- [ ] Al chocar sin escudo, el HUD pasa de 3 a 2 vidas y la nave reaparece a los 2 s con parpadeo de invencibilidad.
- [ ] Al vaciar el nivel 1, el HUD muestra nivel 02 y aparecen 5 asteroides grandes.
- [ ] El canvas no dibuja `SCORE`, `NIVEL`, iconos de vidas ni `GAME OVER`.
- [ ] Al recoger un power-up de duración, su barra con cuenta atrás aparece arriba en el centro del canvas.
- [ ] Con la bomba nova recogida aparece `BOMBA NOVA [B]`, y al pulsar B se destruyen todos los asteroides en pantalla con el destello.
- [ ] Al perder la tercera vida se abre el modal `FIN DEL JUEGO` con la puntuación final, y el juego deja de reaccionar al teclado.
- [ ] Escribir iniciales en el modal no mueve la nave ni dispara.
- [ ] `GUARDAR PUNTUACIÓN` añade una entrada `{ game: "rocas", score, name }` a `av_scores` en localStorage.
- [ ] `JUGAR DE NUEVO` empieza con puntuación 0, 3 vidas, nivel 01 y 4 asteroides grandes.
- [ ] `FIN` durante la partida congela el juego y abre el modal con la puntuación actual.
- [ ] El botón `PAUSA`, la tecla `P` y la tecla `Escape` congelan el juego y muestran `EN PAUSA`; repetir la acción lo reanuda sin salto de posición.
- [ ] Cambiar de pestaña y volver deja la partida en pausa.
- [ ] Salir con `SALIR` y volver a entrar no duplica listeners (una pulsación de ESPACIO dispara una sola ráfaga).
- [ ] El canvas se ve nítido en una pantalla con `devicePixelRatio` 2 y mantiene la proporción 4:3 al cambiar el ancho de la ventana.
- [ ] La línea de controles de ROCAS sale de `ROCAS_CONTROLS` vía `GAME_SCREENS`, aparece bajo el CRT en ROCAS y no en juegos simulados.
- [ ] `lib/game-engine.ts` existe, solo exporta tipos y no importa nada de `lib/rocas/`.
- [ ] `createRocasGame` está tipado como `(canvas, callbacks: GameCallbacks) => GameInstance`.
- [ ] Si `onStats` llega sin `lives` (comprobable cambiando temporalmente el motor), el HUD oculta el bloque `Vidas` y el resto del HUD sigue funcionando.
- [ ] `/juegos/caida/jugar` (y el resto de juegos sin implementación) sigue mostrando la simulación actual.
- [ ] `lib/games.ts` y `lib/session.tsx` no cambian.

## Decisiones

- **Sí:** reutilizar la entrada `rocas` del catálogo. Ya describe este juego y no hay que tocar covers, enlaces ni datos.
- **No:** nueva entrada en el catálogo. Duplicaría un juego que ya existe en la Biblioteca.
- **Sí:** port a TypeScript con `createRocasGame` y ciclo de vida explícito. Permite tipado, lint y limpiar listeners al desmontar.
- **No:** iframe con los archivos en `public/`. No hay forma limpia de comunicar puntuación, pausa y fin con la plataforma.
- **No:** cargar `game.js` casi literal con `next/script`. Deja globales y listeners vivos entre navegaciones.
- **Sí:** HUD mixto. Puntuación, vidas y nivel en el HUD React; power-ups y bomba nova en el canvas, porque son información de juego en tiempo real.
- **No:** duplicar puntuación y vidas dentro del canvas.
- **Sí:** modal de fin de la plataforma en lugar del GAME OVER del canvas. Un único flujo para guardar puntuación en todos los juegos.
- **Sí:** `onStats` solo cuando un valor cambia. Evita re-renderizar React 60 veces por segundo.
- **Sí:** reinicio desmontando la pantalla con `key`. Reutiliza `createRocasGame` y `destroy` en lugar de añadir un `reset` al motor.
- **Sí:** `GAME_SCREENS` en `game-player.tsx` para elegir entre juego real y simulación. Es el mínimo que necesitan Tetris y Arkanoid más adelante.
- **Sí:** contrato común de solo tipos en `lib/game-engine.ts` (`GameStats`, `GameCallbacks`, `GameInstance`). Fija desde el primer juego cómo habla un motor con la plataforma, sin coste en tiempo de ejecución.
- **Sí:** `lives` opcional y bloque `Vidas` oculto si no llega. Tetris no tiene vidas y no debe mostrar un «—» sin sentido.
- **No:** campo genérico de estadísticas extra (líneas, combos) en `GameStats`. Se decide con la spec del juego que lo necesite.
- **Sí:** texto de controles declarado en la entrada de `GAME_SCREENS` y definido en las constantes del juego. Cada juego nuevo trae su ayuda sin tocar el Reproductor.
- **No:** bucle, input y escalado compartidos todavía. Con un solo juego real no se sabe qué es común; se extraen con el segundo.
- **No:** campo nuevo en `Game` para marcar juegos jugables. El catálogo es de datos de presentación y no debe importar componentes.
- **Sí:** mantener la simulación para los juegos sin implementación. Nada de lo existente se rompe.
- **Sí:** pausa por botón, `P`, `Escape` y al ocultar la pestaña, gestionada por `GamePlayer` para todos los juegos. Un único dueño del estado de pausa.
- **Sí:** mundo fijo 800×600 escalado con CSS y `devicePixelRatio`. Misma física y dificultad en cualquier pantalla.
- **No:** mundo de tamaño dinámico. Cambiaría la dificultad según el monitor.
- **Sí:** estilo vectorial original. Fiel al juego de referencia; el CRT de la plataforma aporta el marco retro.
- **Sí:** puntuaciones en localStorage con el `saveScore` existente. Supabase llega con la spec de tablas y auth.
- **No:** controles táctiles en esta spec. Requieren diseño propio de botones en pantalla.
- **Sí:** versionar `references/started-games/` completo, igual que `references/templates/`. Es la fuente de los ports actuales y futuros.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Listeners de teclado o rAF que sobreviven al desmontar (doble disparo, fugas) | `destroy` cancela el rAF y quita todos los listeners; `useEffect` lo llama en el cleanup. Criterio de aceptación de entrar y salir. En desarrollo, el doble montaje de Strict Mode lo pone a prueba. |
| Teclas "pegadas" al pausar o cambiar de pestaña con una tecla pulsada | `pause()` limpia el mapa de teclas pulsadas. |
| Salto de tiempo al reanudar (asteroides que se teletransportan) | `resume()` fuerza `dt = 0` en el primer frame; `dt` sigue limitado a 0,05. |
| Captura de teclas mientras se escriben las iniciales | El motor ignora eventos desde inputs y está en pausa con el modal abierto. |
| El canvas se ve borroso en pantallas HiDPI | Backing store multiplicado por `devicePixelRatio` con `setTransform`. |
| Divergencia de comportamiento respecto al original durante el port | Constantes copiadas sin cambios y criterios de aceptación de puntuación, vidas, niveles y power-ups. |
| La etiqueta `TECLADO / TÁCTIL` del detalle promete táctil y no existe | Se documenta como fuera de alcance; se corrige con la spec de controles táctiles. |

## Lo que **no** está en esta spec

- Controles táctiles y móvil.
- Tetris y Arkanoid.
- Bucle, input y escalado compartidos entre motores.
- Puntuaciones en Supabase y rankings reales.
- Sonido.
- Restyle neón del juego.
- Mundo dinámico o pantalla completa.
- Pantalla "próximamente".
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
