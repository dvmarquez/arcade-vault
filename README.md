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

La app se conecta a un proyecto remoto de Supabase. Por ahora el proyecto no tiene tablas; la integración deja listos los clientes, la CLI, los tipos y un health check.

### Variables

Añade a `.env.local` (copiado de `.env.template`):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co  # Dashboard → Project Settings → Data API
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx # Dashboard → Project Settings → API Keys (no la anon key legacy)
SUPABASE_DB_PASSWORD=xxxxxxxx                                # Dashboard → Project Settings → Database; solo la usa la CLI
```

- `<project-ref>` es el subdominio de la URL del proyecto.
- Las variables `NEXT_PUBLIC_*` se fijan al compilar: tras cambiarlas, vuelve a ejecutar `npm run build` (o reinicia `npm run dev`).
- Sin ellas la app compila igual; lo que use Supabase falla con `Falta la variable de entorno <NOMBRE>`.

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

### Tipos

`lib/supabase/database.types.ts` se genera desde el esquema `public` del proyecto enlazado y no se edita a mano. Regenéralo después de cada cambio de esquema:

```bash
npm run supabase:types
```

### Clientes

Todo el código de Supabase vive en `lib/supabase/`. Ambos clientes exportan `createClient`, tipado con `Database`; se distinguen por la ruta de import:

- `@/lib/supabase/server`: Server Components, Server Functions y Route Handlers (`async`, usa las cookies de `next/headers`). Importa `server-only`, así que usarlo desde un componente `"use client"` rompe el build.
- `@/lib/supabase/client`: componentes `"use client"`.

### Health check

`GET /api/health` comprueba que la URL y la publishable key funcionan llamando a `{URL}/auth/v1/health` (timeout de 5 s, sin caché):

```bash
curl http://localhost:3000/api/health
# 200 {"status":"ok"}
# 503 {"status":"error"}  → el motivo (variable que falta, clave inválida, timeout) está en el log del servidor
```
