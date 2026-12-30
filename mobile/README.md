# TaskFlow Mobile

App Android de TaskFlow. Usa **Capacitor**, **Supabase** y notificaciones
locales. Comparte cuenta y tareas con la web.

## Funciones

- Login y registro con correo y contraseña.
- Recuperación de contraseña por correo.
- Cambio de contraseña dentro de la app (**Cuenta**).
- Tareas con prioridad, categoría, fecha y recordatorio.
- Notificaciones locales con acciones **Completar** y **Posponer 5 min**.
- Filtros por estado y fecha, búsqueda, orden y contadores.
- Las tareas terminadas se conservan: nada se borra solo. «Borrar terminadas»
  pide confirmación y es siempre decisión tuya.

## Requisitos

- Node.js 20 o superior.
- JDK 17 o 21. El JBR de Android Studio sirve.
- **No uses Java 25 con Gradle 8.14:** falla con
  `Unsupported class file major version 69`.
- Android Studio con SDK 36.

## Compilar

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

## Firma y versiones

- El keystore y `keystore.properties` **no** se versionan.
- Sin `keystore.properties`, Gradle genera `app-release-unsigned.apk`
  (sirve para probar, no para distribuir).
- Antes de publicar, sube `versionCode` y `versionName` en
  `mobile/android/app/build.gradle`.

**Respalda el keystore y su contraseña fuera del proyecto.** Si se pierden,
no podrás publicar actualizaciones sobre la app ya instalada.

> El APK de release no se instala encima de una build de debug: Android lo
> rechaza por la firma. Desinstala la versión de debug una vez.

## Recuperación de contraseña

El enlace del correo abre `auth/reset.html` de la web:

```
https://calebarrera020.github.io/taskflow/auth/reset.html
```

Esa URL debe estar en **Supabase → Authentication → URL Configuration →
Redirect URLs**. Si el correo no llega, el método inmediato es cambiar la
contraseña desde el SQL Editor (ver el README de la raíz).

## Créditos

La interfaz móvil usa [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx)
de Justin Finkelman (licencia MIT), servido desde `www/public/assets/sakuga/`.
Ver `../assets/sakuga/README.md`.
