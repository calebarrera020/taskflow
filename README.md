# TaskFlow

Gestor de tareas con dos clientes sobre el mismo producto:

| Parte | Tecnología | Carpeta |
| --- | --- | --- |
| App web | PHP 8 + MySQL | raíz del repo |
| App Android | Capacitor + Supabase | `mobile/` |

---

## App web (PHP + MySQL)

### Estructura

```
index.php            Panel de tareas (requiere sesión)
auth/                login.html y register.html
assets/css/          Hoja de estilos
assets/js/           app.js (panel) y auth.js (login/registro)
backend/             API JSON: login, registro, tareas, CSRF
database/taskflow.sql  Esquema MySQL
.htaccess            Cabeceras de seguridad y CSP
```

### Despliegue

1. Crea una base de datos MySQL en tu hosting.
2. Importa `database/taskflow.sql` (crea `users` y `tasks`).
3. Copia `backend/db.credentials.example.php` como
   `backend/db.credentials.php` **en el servidor** y rellena los datos.
   Ese archivo no se versiona.
4. Sube el resto de archivos de la app web respetando las carpetas.
5. Entra a `auth/register.html`, crea tu cuenta (mínimo 12 caracteres) y
   después inicia sesión.

Las credenciales reales (`backend/db.credentials.php`) y la configuración
opcional (`backend/config.php`) nunca deben subirse a Git.

### Seguridad implementada

- Contraseñas con `password_hash` / `password_verify`.
- Consultas preparadas en todas las operaciones con la base de datos.
- Sesión con cookie `HttpOnly`, `SameSite=Lax`, expiración por inactividad
  (30 min) y límite absoluto (12 h).
- Token CSRF obligatorio en todas las escrituras.
- Límite de intentos por IP en login y registro.
- Registro con contraseña mínima de 12 caracteres y código opcional.
- Cabeceras `CSP`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`,
  `Permissions-Policy` y `HSTS` en `.htaccess`.
- Acceso directo bloqueado a credenciales, configuración, `.sql`, `.md` y
  `.txt`.

### Registro cerrado (opcional)

Copia `backend/config.example.php` como `backend/config.php` y define:

```php
return ['registration_code' => 'TU-CODIGO'];
```

Con un código no vacío, solo podrá registrarse quien lo conozca.

---

## App Android

Está en `mobile/`. Usa Supabase para datos y autenticación, y notificaciones
locales para los recordatorios.

### Descargar el APK

En la sección **Releases** de este repositorio está `app-release.apk`.

- Firma: `CN=TaskFlow`
- `debuggable=false`
- `allowBackup=false`
- R8 activo

> El APK de release **no se instala encima** de una versión de debug. Si
> tienes instalada una build de debug, desinstálala una vez. Después, las
> actualizaciones firmadas con el mismo keystore se instalan normalmente.

### Compilar

Requisitos: Node.js 20+, JDK 17 o 21 y Android SDK 36.

```bash
cd mobile
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleRelease
```

En Windows:

```powershell
cd mobile
npm install
npm run build
npx cap sync android
$env:JAVA_HOME="C:\Users\<usuario>\.jdks\jbr-21.0.11"
.\android\gradlew.bat -p android assembleRelease
```

Salida: `mobile/android/app/build/outputs/apk/release/app-release.apk`.

`npx cap sync android` es obligatorio: copia el build web y regenera los
plugins nativos. Sin ese paso, el APK abre en blanco.

### Firma y versiones

- El keystore y `keystore.properties` **no** se versionan.
- Si no existe `keystore.properties`, Gradle genera un APK sin firmar
  (`app-release-unsigned.apk`); sirve para probar, no para distribuir.
- Antes de publicar cada versión, sube `versionCode` y `versionName` en
  `mobile/android/app/build.gradle`.

**Respalda el keystore y su contraseña fuera del proyecto.** Si se pierden,
no podrás publicar actualizaciones sobre la app ya instalada.

---

## Mantener activo Supabase (plan Free)

El plan Free pausa el proyecto tras 7 días sin actividad. Hay dos capas:

### 1. Consulta diaria interna (`pg_cron`)

Ejecuta `mobile/database/003_keepalive.sql` una vez en el SQL Editor de
Supabase con el rol `postgres`. Crea la tabla `public.keepalive` y un trabajo
diario a las 03:07 UTC.

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname = 'taskflow-keepalive';
```

### 2. Ping externo diario (GitHub Actions)

`.github/workflows/supabase-keepalive.yml` consulta la API REST todos los días.
Necesita:

- Variable de repositorio `SUPABASE_URL`
- Secreto de repositorio `SUPABASE_ANON_KEY`

La clave anónima es pública por diseño; la protección real son las políticas
RLS de `mobile/database/002_supabase_schema.sql`.

> GitHub desactiva los workflows programados tras 60 días sin actividad en el
> repositorio. Si eso pasa, actívalo de nuevo desde la pestaña **Actions** o
> usa **cron-job.org** como respaldo con la misma URL y la cabecera `apikey`.

---

## Licencia

Uso personal.
