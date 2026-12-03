## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```

## Commands

- `npm run dev`: dev server at http://localhost:3000
- `npm run build`: production build (also type-checks)
- `npm run lint`: ESLint 9 flat config (`eslint.config.mjs`, next core-web-vitals + typescript)
- Type-check only: `npx tsc --noEmit`

No test framework is configured yet.

## Variables de entorno

El formulario de contacto de `/acerca` envía correos con [Resend](https://resend.com). Copia `.env.template` a `.env.local` en la raíz (no se versiona) y rellena:

```bash
RESEND_API_KEY=re_xxxxxxxx                              # API key de Resend
CONTACT_FROM_EMAIL="Arcade Vault <onboarding@resend.dev>" # remitente
CONTACT_TO_EMAIL=equipo@ejemplo.com                     # buzón que recibe los mensajes
```

- El correo llega a `CONTACT_TO_EMAIL` y su reply-to es el correo que escribió el usuario.
- Con `onboarding@resend.dev` como remitente, Resend **solo entrega al correo del dueño de la cuenta**: en desarrollo, `CONTACT_TO_EMAIL` debe ser ese correo.
- En producción hace falta un dominio verificado en Resend y un `CONTACT_FROM_EMAIL` de ese dominio.
- Sin estas variables la app compila y funciona; el formulario muestra un error al enviar y el servidor registra qué variable falta.
## Supabase

La app se conecta a un proyecto remoto de Supabase. El catálogo de juegos (`games`) y las puntuaciones (`scores`) viven ahí; las vistas `game_catalog` (juegos con `best` y `plays`) y `leaderboard` (mejor marca de cada jugador por juego, con posición) son lo que lee la app.

### Variables

Añade a `.env.local` (copiado de `.env.template`):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co  # Dashboard → Project Settings → Data API
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx # Dashboard → Project Settings → API Keys (no la anon key legacy)
SUPABASE_DB_PASSWORD=xxxxxxxx                                # Dashboard → Project Settings → Database; solo la usa la CLI
```

- `<project-ref>` es el subdominio de la URL del proyecto.
- Las variables `NEXT_PUBLIC_*` se fijan al compilar: tras cambiarlas, vuelve a ejecutar `npm run build` (o reinicia `npm run dev`).
- **`npm run build` necesita `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` válidas y acceso a red:** el build lee `games` para prerenderizar `/juegos/[id]` (`generateStaticParams`). Sin ellas falla con `Falta la variable de entorno <NOMBRE>`.

### CLI y enlace con el proyecto

La CLI de Supabase está en `devDependencies`; se usa con `npx supabase` (todos con la misma versión). La configuración versionada vive en `supabase/` (`config.jsonc`, `migrations/`); `supabase/.temp/` guarda el enlace local y no se versiona.

1. Inicia sesión **en tu propia terminal** (abre el navegador; no funciona desde terminales no interactivas, como el `!` de Claude Code):

   ```bash
   npx supabase login
   ```

   Alternativa sin navegador: crea un token en Dashboard → Account → Access Tokens y ejecuta `npx supabase login --token sbp_xxxxxxxx`.

2. Enlaza el repo con el proyecto remoto. La CLI usa `SUPABASE_DB_PASSWORD` del entorno de la terminal (no lee `.env.local`); si no está definida, la pide:

   ```powershell
   # PowerShell
   $env:SUPABASE_DB_PASSWORD = "<contraseña>"
   npx supabase link --project-ref <project-ref>
   ```

   ```bash
   # bash
   SUPABASE_DB_PASSWORD="<contraseña>" npx supabase link --project-ref <project-ref>
   ```

3. Comprueba el enlace:

   ```bash
   npx supabase migration list --linked
   ```

Si el binario de la CLI no se instala bien vía npm en Windows, instálala con [scoop](https://scoop.sh): `scoop bucket add supabase https://github.com/supabase/scoop-bucket.git` y `scoop install supabase`. En ese caso usa `supabase` en lugar de `npx supabase`; los scripts npm siguen funcionando.

### Migraciones

El esquema se versiona en `supabase/migrations/`. No hay stack local: las migraciones se aplican directamente al proyecto enlazado.

```bash
npx supabase migration new <nombre>   # crea supabase/migrations/<timestamp>_<nombre>.sql
npx supabase db push --remote         # aplica las pendientes (sin --remote apunta a un stack local)
npx supabase migration list --remote  # comprueba cuáles están aplicadas en remoto
npm run supabase:types                # regenera los tipos tras cada cambio de esquema
```

Desde un clon nuevo, tras enlazar el proyecto, `npx supabase db push --remote` deja la base de datos al día (si ya están aplicadas, no hace nada).

Puntuaciones: cualquiera con la publishable key puede leer `games` y `scores` e insertar en `scores` solo `game_id`, `player` y `score` (RLS + permisos por columna + CHECKs). No hay `update` ni `delete`. La app escribe solo desde la Server Action `saveScore` (`app/juegos/[id]/jugar/actions.ts`), que valida y llama a `updateTag("scores")`. Hasta que llegue Auth, los nombres no están verificados.

### Tipos

`lib/supabase/database.types.ts` se genera desde el esquema `public` del proyecto enlazado y no se edita a mano. Regenéralo después de cada cambio de esquema:

```bash
npm run supabase:types
```

### Clientes

Todo el código de Supabase vive en `lib/supabase/`. Ambos clientes exportan `createClient`, tipado con `Database`; se distinguen por la ruta de import:

- `@/lib/supabase/server`: Server Components, Server Functions y Route Handlers (`async`, usa las cookies de `next/headers`). Importa `server-only`, así que usarlo desde un componente `"use client"` rompe el build.
- `@/lib/supabase/client`: componentes `"use client"`.
- `@/lib/supabase/public` (`createPublicClient`): sin cookies ni sesión. Es el que usan las lecturas cacheadas (`"use cache"` no admite `cookies()`) y la Server Action de puntuaciones.

Las páginas no consultan Supabase directamente: usan `lib/queries.ts` (`getGames`, `getGame`, `getLeaderboard`, `getLeaderboards`), con `"use cache"` y `cacheTag("games" | "scores")`.

### Health check

`GET /api/health` comprueba que la URL y la publishable key funcionan llamando a `{URL}/auth/v1/health` (timeout de 5 s, sin caché):

```bash
curl http://localhost:3000/api/health
# 200 {"status":"ok"}
# 503 {"status":"error"}  → el motivo (variable que falta, clave inválida, timeout) está en el log del servidor
```

## Añadir un juego

Una fila en `games` significa «juego publicado y jugable». Con Claude Code, `/add-game <carpeta de references/started-games | descripción>` escribe la spec del juego con todos estos pasos y se implementa con `/spec-impl`. A mano, para publicar uno nuevo:

1. Crea una migración nueva e inserta el juego con el siguiente `sort_order` libre:

   ```bash
   npx supabase migration new add_game_<id>
   ```

   ```sql
   insert into public.games (id, title, short, long, cat, cover, color, sort_order)
   values ('<id>', '<TÍTULO>', '<descripción corta>', '<descripción larga>', 'ARCADE', 'cover-<id>', 'cyan', <n>);
   ```

   `id` en minúsculas, números y guiones; `cat` es `ARCADE`, `PUZZLE`, `SHOOTER` o `VERSUS`; `color` es `cyan`, `magenta`, `yellow` o `green`.

2. Asegúrate de que la clase `cover-<id>` existe en `app/globals.css`.
3. Añade su pantalla en `GAME_SCREENS` (`components/game-player.tsx`). Sin entrada, el juego se abre en modo simulación.
4. Aplica la migración y regenera los tipos: `npx supabase db push --remote` y `npm run supabase:types`.

No hace falta tocar `lib/queries.ts` ni las páginas: Home, Biblioteca, Salón y detalle leen el catálogo de `games`.
