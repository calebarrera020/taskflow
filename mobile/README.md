# TaskFlow Mobile

Versión Android de TaskFlow basada en Capacitor, Supabase y notificaciones locales.

## Arquitectura

- **App móvil:** Capacitor + WebView. El código web está en `www/` y se empaqueta en `dist/`.
- **Datos y autenticación:** Supabase (`database/002_supabase_schema.sql`).
- **Recordatorios:** notificaciones locales del dispositivo (`@capacitor/local-notifications`).
- **Backend PHP antiguo:** archivado en `_archive/backend-legacy/`. La app ya no lo usa.
- **Esquema MySQL antiguo:** `_archive/001_add_reminders.sql`. La app usa Postgres/Supabase.

## Requisitos

- Node.js 20 o superior.
- JDK 17 o 21. El JBR de Android Studio sirve.
- **No uses Java 25 con Gradle 8.14:** falla al evaluar `build.gradle` con
  `Unsupported class file major version 69`.
- Android Studio con SDK 36.

## Generar el APK de release

```bash
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleRelease
```

En Windows, si el `java` del PATH es Java 25, fuerza el JDK 21:

```powershell
$env:JAVA_HOME="C:\Users\<usuario>\.jdks\jbr-21.0.11"
cd android
.\gradlew.bat assembleRelease
```

El APK queda en:

```
android/app/build/outputs/apk/release/app-release.apk
```

### Firma

- Keystore: `android/keystore/taskflow-release.jks`
- Alias: `taskflow`
- Credenciales: `android/keystore.properties` (no se versiona)

**Respalda el `.jks` y la contraseña fuera del proyecto.** Si se pierden, no
podrás publicar actualizaciones con la misma identidad.

> El APK de release no se puede instalar encima del APK de debug: Android lo
> rechaza por tener otra firma. Desinstala la versión de debug primero.

## Notas

- Las notificaciones solo se programan en Android/iOS; en el navegador se conserva el resto de la interfaz.
- Android 13 o posterior solicitará permiso de notificaciones.
- Para recordatorios exactos en Android 12 o posterior puede ser necesario habilitar "Alarmas y recordatorios".
- El APK de release ya no es depurable y no permite backup (`allowBackup=false`).

## Mantener activo el proyecto de Supabase

El plan Free pausa el proyecto tras 7 días sin actividad. Hay dos capas:

### Capa 1: consulta diaria interna

Ejecuta `database/003_keepalive.sql` una vez en el SQL Editor de Supabase.
Crea la tabla `public.keepalive` y un trabajo `pg_cron` que la actualiza
todos los días a las 03:07 UTC.

Verificación:

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname = 'taskflow-keepalive';

select * from public.keepalive;
```

### Capa 2: ping externo diario (recomendado)

`pg_cron` no siempre cuenta como actividad de usuario. Para asegurar que el
proyecto no se pause, programa un GET diario desde un servicio externo:

```
https://avjmbfekhxizwdznwcjr.supabase.co/rest/v1/tasks?select=id&limit=1
```

Cabecera necesaria:

```
apikey: sb_publishable_F5IDP7BsLwCSLVa_pxbJwQ_rSu2jKwp
```

Opciones gratuitas:

- **cron-job.org**: crea una cuenta, añade un cron diario a esa URL y agrega
  la cabecera `apikey`.
- **GitHub Actions**: programa un workflow con `curl` a la misma URL.

La respuesta esperada es `[]` (RLS no expone tareas al rol anónimo). Eso ya
cuenta como consulta y mantiene el proyecto despierto.
