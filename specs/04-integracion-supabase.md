# SPEC 04 — Integración base de Supabase

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-03
> **Objetivo:** Conectar la app Next.js con el proyecto remoto de Supabase (SDK, clientes de servidor y navegador, CLI enlazada, tipos generados y un endpoint `/api/health`) sin crear todavía tablas, auth, storage ni edge functions.

## Por qué existe esta spec

Las próximas specs (tablas y datos, auth, storage de archivos, edge functions) dependen de Supabase. Esta spec monta solo la infraestructura común una vez, para que cada una de ellas empiece con los clientes, la CLI, las variables y los tipos ya listos.

El proyecto remoto existe pero está vacío (sin tablas en `public`). Por eso la verificación no puede consultar datos y se hace contra el servicio de Auth, que responde sin esquema.

La sesión actual (`lib/session.tsx`, claves `av_user` y `av_scores` en localStorage) no se toca. Su sustitución llega con la spec de Auth.

## Alcance

**Entra:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr` en `dependencies`.
- CLI de Supabase como devDependency `supabase`, usada con `npx supabase`.
- Carpeta `supabase/` versionada, creada con `npx supabase init`: `supabase/config.toml`, `supabase/.gitignore` y `supabase/migrations/` vacía (con `.gitkeep`).
- Proyecto local enlazado al remoto con `npx supabase link --project-ref <ref>`, usando `SUPABASE_DB_PASSWORD`.
- Cliente de servidor `lib/supabase/server.ts` (`createServerClient` de `@supabase/ssr` con las cookies de `next/headers`).
- Cliente de navegador `lib/supabase/client.ts` (`createBrowserClient` de `@supabase/ssr`).
- Lectura centralizada de variables en `lib/supabase/env.ts`, con error claro si falta alguna.
- Tipos generados en `lib/supabase/database.types.ts`, pasados como genérico `Database` a ambos clientes.
- Script npm `supabase:types` que regenera ese archivo desde el proyecto enlazado.
- Route Handler `GET /api/health` (`app/api/health/route.ts`) que comprueba Supabase llamando a `{URL}/auth/v1/health` con la publishable key.
- Variables nuevas `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` con placeholders vacíos en `.env.template`. `SUPABASE_DB_PASSWORD` se mantiene.
- Sección "Supabase" en `README.md`: variables, `npx supabase login`, `link`, `supabase:types` y `/api/health`.

**Fuera de alcance (para specs futuras):**

- Tablas, migraciones con contenido, RLS y datos (puntuaciones, juegos, actividad en vivo).
- Auth real en `/auth` y sustitución de `av_user` / `av_scores`.
- `proxy.ts` (antes middleware) que refresca la sesión de Supabase. Llega con la spec de Auth.
- Clave secreta (`SUPABASE_SECRET_KEY`) y cliente admin de servidor.
- Storage de archivos.
- Edge Functions.
- Stack local con Docker (`supabase start`).
- Tests automatizados.

## Modelo de datos

Esta spec no crea tablas. Introduce solo configuración y tipos.

```bash
# .env.local (no versionado; .gitignore ya ignora .env*)
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
SUPABASE_DB_PASSWORD=xxxxxxxx   # solo la usa la CLI (link / db push)
```

```ts
// lib/supabase/env.ts
export function getSupabaseEnv(): { url: string; publishableKey: string };
// Lanza Error("Falta la variable de entorno <NOMBRE>") si alguna no está definida.

// lib/supabase/server.ts
export async function createClient(): Promise<SupabaseClient<Database>>;

// lib/supabase/client.ts
export function createClient(): SupabaseClient<Database>;

// lib/supabase/database.types.ts: generado, no se edita a mano
export type Database = { /* salida de supabase gen types */ };
```

```ts
// GET /api/health
type HealthResponse = { status: "ok" } | { status: "error" };
// 200 → { status: "ok" }
// 503 → { status: "error" }  (faltan variables, timeout o Supabase responde no-2xx)
```

```jsonc
// package.json → scripts
"supabase:types": "supabase gen types typescript --linked --schema public > lib/supabase/database.types.ts"
```

Convenciones:

- Todo el código de Supabase vive en `lib/supabase/`. Los dos clientes exportan una función con el mismo nombre (`createClient`); se distinguen por la ruta de import.
- `lib/supabase/server.ts` importa `server-only` para que no pueda acabar en un bundle de cliente.
- En `server.ts`, `setAll` de cookies va en `try/catch`. Desde un Server Component no se pueden escribir cookies, y el refresco lo hará el proxy de la spec de Auth.
- Los clientes se crean bajo demanda dentro de cada función, nunca a nivel de módulo, para que `npm run build` no dependa de las variables.
- `/api/health` aplica un timeout de 5 s y nunca devuelve detalles del error al cliente. El detalle va a `console.error`.
- `<project-ref>` se lee de la URL del proyecto. No se escribe en el código ni en la spec.

## Plan de implementación

1. **Dependencias y variables.** Instalar `@supabase/supabase-js`, `@supabase/ssr` y `server-only`, y `supabase` como devDependency. Añadir `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` vacías a `.env.template`, con comentario de dónde obtenerlas. Verificación: `npm run build` sin errores.
2. **CLI y enlace.** Ejecutar `npx supabase init` (sin generar ajustes de VS Code/IntelliJ). Añadir `supabase/migrations/.gitkeep`. El usuario ejecuta `! npx supabase login` (interactivo), luego `npx supabase link --project-ref <ref>`. Verificación: `npx supabase migration list --linked` responde sin error.
3. **Tipos.** Añadir el script `supabase:types` y generar `lib/supabase/database.types.ts`. Verificación: el archivo existe, exporta `Database` y `npm run lint` pasa.
4. **Clientes.** Consultar la documentación actual de `@supabase/ssr` para Next.js y `node_modules/next/dist/docs/01-app/` (`cookies()` es asíncrono). Crear `lib/supabase/env.ts`, `lib/supabase/server.ts` y `lib/supabase/client.ts`, tipados con `Database`. Verificación: `npm run lint` y `npm run build` sin errores, sin `.env.local`.
5. **Health check.** Crear `app/api/health/route.ts` con `GET`: lee las variables con `getSupabaseEnv`, hace `fetch` a `{URL}/auth/v1/health` con cabecera `apikey`, sin caché y con timeout de 5 s, y responde 200/503 según el contrato. Revisar en `node_modules/next/dist/docs/01-app/` cómo se comporta un Route Handler con `cacheComponents` para que no se prerenderice. Verificación: con `.env.local` válido, `curl http://localhost:3000/api/health` devuelve 200 `{"status":"ok"}`.
6. **Documentación.** Añadir la sección "Supabase" a `README.md`: variables, `npx supabase login`, `link`, `npm run supabase:types` y `/api/health`. Verificación: un clon nuevo puede seguir los pasos sin información externa.

## Criterios de aceptación

- [ ] `npm run lint` termina sin errores.
- [ ] `npm run build` termina sin errores sin `.env.local`.
- [ ] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr` en `dependencies` y `supabase` en `devDependencies`.
- [ ] `supabase/config.toml` y `supabase/migrations/` están versionados. `supabase/.temp/` no lo está.
- [ ] `npx supabase migration list --linked` funciona contra el proyecto remoto.
- [ ] `npm run supabase:types` regenera `lib/supabase/database.types.ts` sin errores.
- [ ] `lib/supabase/server.ts` y `lib/supabase/client.ts` exportan `createClient` tipado con `Database`.
- [ ] Importar `lib/supabase/server.ts` desde un componente `"use client"` rompe el build (`server-only`).
- [ ] Con `.env.local` válido, `GET /api/health` responde 200 con `{"status":"ok"}`.
- [ ] Con una publishable key inválida, `GET /api/health` responde 503 con `{"status":"error"}` y el servidor registra el motivo.
- [ ] Sin `NEXT_PUBLIC_SUPABASE_URL`, `GET /api/health` responde 503 con `{"status":"error"}` y el log nombra la variable que falta.
- [ ] Dos peticiones seguidas a `/api/health` hacen dos llamadas a Supabase (no se cachea ni se prerenderiza).
- [ ] `.env.template` contiene `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_DB_PASSWORD` sin valores.
- [ ] `SUPABASE_DB_PASSWORD` no aparece en ningún bundle de cliente (`.next/static`).
- [ ] `README.md` documenta variables, login, link, `supabase:types` y `/api/health`.
- [ ] El resto de la app (`/`, `/juegos`, `/auth`, `/salon`, `/acerca`) se comporta igual que antes; `lib/session.tsx` no cambia.

## Decisiones

- **Sí:** spec solo de integración. Auth, tablas, storage y edge functions llegan cada uno en su spec, sobre una base común.
- **No:** incluir Auth aquí. Se consideró al principio y se descartó para mantener la spec pequeña.
- **Sí:** Supabase CLI con carpeta `supabase/` versionada y enlazada al remoto. Las migraciones futuras se revisan en PR y se aplican con `db push`.
- **No:** stack local con Docker. Añade un requisito pesado; se puede incorporar más adelante sin cambiar la estructura.
- **No:** aplicar cambios de esquema solo vía MCP o dashboard. No dejan historial en el repo.
- **Sí:** CLI como devDependency. Todos usan la misma versión con `npx supabase`.
- **Sí:** publishable key (`sb_publishable_...`). Es la recomendada por Supabase y se rota sin afectar los JWT.
- **No:** anon key legacy.
- **Sí:** `@supabase/ssr` con un cliente de servidor y otro de navegador. Es el patrón oficial para App Router y gestiona la sesión en cookies cuando llegue Auth.
- **No:** `proxy.ts` ahora. Sin login no hay sesión que refrescar y añadiría latencia a todas las peticiones.
- **No:** clave secreta ni cliente admin. Ninguna funcionalidad actual necesita saltarse RLS; menos superficie de riesgo.
- **Sí:** tipos generados desde ya, con script npm. Las specs de tablas solo tendrán que ejecutar `npm run supabase:types`.
- **Sí:** `/api/health` contra `/auth/v1/health`. Valida URL y clave sin depender de tablas.
- **No:** consultar una tabla inexistente e interpretar el error. Es un truco frágil.
- **Sí:** respuesta mínima `{status}` con el detalle solo en el log del servidor. No expone información del proyecto en un endpoint público.
- **Sí:** variables con placeholders en `.env.template` y documentadas en `README.md`, igual que SPEC 03.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La API de `@supabase/ssr`, de `cookies()` o de los Route Handlers con `cacheComponents` difiere de lo conocido | Consultar la documentación actual de Supabase y `node_modules/next/dist/docs/01-app/` antes de los pasos 4 y 5. |
| `/api/health` se prerenderiza en el build y siempre devuelve el mismo resultado | Criterio de aceptación de dos llamadas reales. Usar la vía de Next 16 para marcar el handler como dinámico. |
| `npx supabase login` es interactivo y no puede ejecutarlo el agente | El paso 2 indica que lo ejecuta el usuario (`! npx supabase login`). |
| Filtrar `SUPABASE_DB_PASSWORD` o importar el cliente de servidor en el navegador | La contraseña no lleva prefijo `NEXT_PUBLIC_` y solo la usa la CLI; `server.ts` importa `server-only`; un criterio busca la contraseña en `.next/static`. |
| `supabase init` versiona archivos temporales o con datos del enlace | Se respeta el `supabase/.gitignore` que genera (`.temp`, `.branches`, `.env`); un criterio lo verifica. |
| El binario de la CLI falla al instalarse en Windows vía npm | Alternativa documentada en `README.md`: instalación con scoop; los scripts siguen funcionando. |

## Lo que **no** está en esta spec

- Tablas, RLS, migraciones con contenido y datos reales.
- Auth y sustitución de la sesión en localStorage.
- `proxy.ts` de refresco de sesión.
- Clave secreta y cliente admin.
- Storage de archivos.
- Edge Functions.
- Stack local con Docker.
- Tests automatizados.

Cada uno de estos, si llega, va en su propia spec.
