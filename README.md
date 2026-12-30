# TaskFlow

Gestor de tareas con una sola cuenta y una sola base de datos para **web** y
**Android**. Todo vive en Supabase.

| Parte | Tecnología | Carpeta |
| --- | --- | --- |
| App web | HTML + CSS + JS (estática) + Supabase | raíz |
| App Android | Capacitor + Supabase + notificaciones locales | `mobile/` |
| Base de datos | PostgreSQL de Supabase (con RLS) | `database/` |

## Estructura

```
index.html               Panel de tareas
auth/login.html          Ingresar
auth/register.html       Crear cuenta
auth/reset.html          Nueva contraseña (enlace del correo)
assets/css/style.css     Estilos
assets/js/config.js      URL y clave pública de Supabase
assets/js/ui.js          Utilidades compartidas
assets/js/auth.js        Login, registro y recuperación
assets/js/app.js         Panel de tareas
assets/js/vendor/        SDK de Supabase (local, sin CDN)
database/                Esquema SQL y keepalive
mobile/                  Proyecto Android (Capacitor)
.htaccess                Cabeceras de seguridad (solo Apache)
```

## Una sola cuenta

La web y el celular usan **el mismo** proyecto de Supabase:

- Te registras una vez con tu correo.
- Entras con ese correo y contraseña en los dos lados.
- Las tareas se ven igual en la web y en el celular.

La clave que aparece en `assets/js/config.js` es la **publishable**: está
diseñada para el cliente. La protección real son las políticas RLS de
`database/001_supabase_schema.sql`.

## Tareas terminadas

Marcar una tarea como terminada **no la borra**. Se queda en tu lista con su
fecha y su estado, y puedes reabrirla tocándola de nuevo. Solo desaparecen
cuando tú pulsas «Borrar terminadas» y confirmas el aviso: no hay borrado
automático ni por tiempo, ni en la web ni en el celular.

## Puesta en marcha

### 1. Base de datos

En **Supabase → SQL Editor** ejecuta, en este orden:

```
database/001_supabase_schema.sql
database/002_keepalive.sql
```

El primero crea `public.tasks` con RLS activo. El segundo mantiene el
proyecto despierto (plan Free).

### 2. Autenticación

En **Supabase → Authentication → URL Configuration**:

- **Site URL:** `https://calebarrera020.github.io/taskflow/`
- **Redirect URLs:** añade
  `https://calebarrera020.github.io/taskflow/auth/reset.html`

Sin esto, el enlace de recuperación no vuelve a la página correcta.

### 3. Web

Es estática: no necesita PHP ni MySQL. Se puede publicar en GitHub Pages,
Netlify, Cloudflare Pages o cualquier hosting que sirva archivos.

- GitHub Pages: **Settings → Pages → Deploy from a branch → main / (root)**.
- La web queda en `https://calebarrera020.github.io/taskflow/`.

### 4. Android

Descarga el APK en **Releases**. Para compilar:

```bash
cd mobile
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleRelease
```

Detalles de firma, versiones y Java en `mobile/README.md`.

## Recuperar una contraseña

**Desde la web:** en `auth/login.html` pulsa «¿Olvidaste tu contraseña?».
**Desde la app:** en la pantalla de ingreso, el mismo botón.

Si el correo no llega, el método inmediato es el SQL Editor de Supabase:

```sql
-- 1. Ver la cuenta
select id, email, email_confirmed_at, last_sign_in_at
from auth.users
order by created_at desc;
```

```sql
-- 2. Asignar una contraseña nueva y confirmar el correo
update auth.users
set encrypted_password = extensions.crypt('TU_CLAVE_NUEVA', extensions.gen_salt('bf', 10)),
    email_confirmed_at = coalesce(email_confirmed_at, now()),
    updated_at = now()
where lower(email) = lower('tu-correo@ejemplo.com');
```

Debe responder `UPDATE 1`. Si `extensions.crypt` no existe, prueba
`crypt(...)` y `gen_salt(...)` sin el prefijo.

Ya dentro de la app puedes cambiarla en **Cuenta → Cambiar contraseña**;
en la web, en **Cuenta**.

## Mantener activo Supabase

Dos capas:

1. `database/002_keepalive.sql`: tabla `public.keepalive` y trabajo diario
   de `pg_cron` a las 03:07 UTC.
2. `.github/workflows/supabase-keepalive.yml`: consulta diaria a la API REST.
   Usa la variable `SUPABASE_URL` y el secreto `SUPABASE_ANON_KEY`.

Verificación:

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname = 'taskflow-keepalive';
```

> GitHub desactiva los workflows programados tras 60 días sin actividad en el
> repositorio. Si pasa, reactívalo en **Actions** o usa **cron-job.org** como
> respaldo.

## Seguridad

- RLS activo: cada usuario solo lee y escribe sus propias tareas.
- Contraseñas gestionadas por Supabase Auth (bcrypt), nunca por la app.
- La clave `service_role` **no** está en el repositorio ni en el cliente.
- CSP estricta por cabeceras y por `<meta>`: solo scripts y estilos locales y
  conexiones a Supabase.
- `.htaccess` añade `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `HSTS` y
  bloquea `.sql`, `.md`, `.txt` y archivos ocultos.

## Historial

La versión anterior usaba PHP + MySQL. Quedó archivada localmente en
`_archive/web-php-mysql/` y ya no forma parte de la aplicación. El repositorio
se reinició con un historial limpio porque commits antiguos contenían una
contraseña de base de datos.

**Esa contraseña debe rotarse** si el servidor MySQL sigue existiendo.

## Créditos

Las animaciones e interacciones de la interfaz usan
[Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) de Justin Finkelman
(licencia MIT). Los archivos originales, sus parches y la atribución completa
están en `assets/sakuga/`; ver `assets/sakuga/README.md`.
