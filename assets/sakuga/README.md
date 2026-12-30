# Sakuga VFX en TaskFlow

Componentes web de [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx)
de Justin Finkelman, usados en la interfaz de TaskFlow.

- Origen: <https://github.com/finktheartist/sakuga-vfx>
- Commit de origen: `32ff1acf808b23ef773b5d3e753b584fb4d17e20`
- Licencia: MIT (ver `LICENSE`, Copyright (c) 2026 Justin Finkelman)

## Archivos

| Archivo | Tamaño (bytes) | Uso en TaskFlow |
| --- | ---: | --- |
| `button.js` | 145385 | Botón "Agregar tarea". |
| `checkbox.js` | 141143 | Casilla de cada tarea. |
| `dialog.js` | 158075 | Diálogo de confirmación (`TF.confirm`). |
| `hold-button.js` | 157030 | Botón "Mantén para borrar terminadas". |
| `segmented.js` | 152635 | Filtro de estado (Todas / Pendientes / Terminadas). |
| `toast.js` | 141962 | Avisos breves (`TF.toast`). |
| `LICENSE` | 1073 | Licencia MIT original. |

## Parches aplicados

Los archivos son copias del commit indicado con estos cambios mínimos:

- `dialog.js`:
  - `observedAttributes` incluye `heading`, `message` y `open`.
  - Atributo `message` para el texto del cuerpo del diálogo.
  - `role="dialog"` con `aria-modal="true"`.
  - Botones con texto en español: `Cancelar` y `Confirmar`.
  - `attributeChangedCallback` actualiza `heading`, `message` y `open`.
- `segmented.js`: reenvía el `aria-label` del elemento host al `tablist`.
- `hold-button.js`: oculta el botón de demostración con
  `.demo-btn { display: none; }`.

## Uso en TaskFlow (web)

Los scripts se cargan con `<script defer src="assets/sakuga/...">` desde
`index.html`.

- `toast.js` se usa mediante `TF.toast(...)` (`assets/js/ui.js`).
- `dialog.js` se usa mediante `TF.confirm(...)`; si el diálogo no está
  disponible, se recurre a `window.confirm` como respaldo.
- `hold-button.js` protege el borrado de tareas terminadas.
- `checkbox.js` marca cada tarea.
- `button.js` es el botón "Agregar tarea".
- `segmented.js` filtra por estado. Los contadores (pendientes/terminadas) se
  muestran en `#stats`, no en las opciones del `segmented`.

## App móvil

La app de `mobile/` sirve los mismos archivos desde
`mobile/www/public/assets/sakuga/`. Al ejecutar `npm run build` en `mobile/`,
Vite los copia a `mobile/dist/assets/sakuga/`. La app móvil usa su propio
`toast` y `askConfirm` sobre `sakuga-toast` y `sakuga-dialog`, y los mismos
componentes `sakuga-checkbox`, `sakuga-button`, `sakuga-hold-button` y
`sakuga-segmented`.
