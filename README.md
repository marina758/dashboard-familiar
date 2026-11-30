# Dashboard familiar

App web para tablet familiar: compras, pendientes, calendario, menú semanal y clima. Interfaz en español, pensada para vista landscape y controles táctiles grandes.

## Requisitos

- Node.js 20+ (recomendado)
- npm

## Cómo correr en local

```bash
cd fridge-dashboard
npm install
npm run dev
```

Abrí la URL que muestra Vite (por defecto `http://localhost:5173`).

Otros scripts:

```bash
npm run build    # build de producción
npm run preview  # servir el build
```

## Módulos

1. **Lista de compras** — agregar, marcar y eliminar ítems
2. **Pendientes** — tareas familiares con completar/eliminar
3. **Calendario** — vista mensual, eventos locales editables, y **Google Calendar en solo lectura** (opcional)
4. **Menú semanal** — almuerzo, cena y Vianda Mateo de lunes a domingo
5. **Clima** — temperatura actual y pronóstico corto (Open-Meteo, sin API key). Buenos Aires por defecto; se puede cambiar con presets o búsqueda

## Google Calendar (solo lectura)

1. En [Google Cloud Console](https://console.cloud.google.com/) creá un proyecto (o usá uno existente).
2. Activá **Google Calendar API**.
3. Credenciales → **ID de cliente OAuth** → tipo **Aplicación web**.
4. En **Orígenes de JavaScript autorizados** agregá **todas** las URLs desde las que abras la app. Son distintas entre sí:
   - `http://localhost:5173`
   - `http://127.0.0.1:5173`
   - Si usás el desktop Try Live / Cloud Agent por IP de red: `http://172.30.0.2:5173` (la IP puede cambiar; mirá la barra de direcciones o el “Origen actual” en la UI)
5. Si la app OAuth está en **Testing**, agregá tu Gmail en **Usuarios de prueba**.
6. En el panel Calendario → **Ver más** → **Conectar Google Calendar**, pegá el Client ID y autorizá. La UI muestra el **origen actual** para copiarlo a Google Cloud.

### Si se cuelga en “Verificando identidad”

1. Confirmá si el hang está en el **popup de `accounts.google.com`** o solo en nuestra UI.
2. Consola → logs `[Google OAuth]`.
3. Causas frecuentes si el origen JS ya está bien: **usuario de prueba** en Testing, FedCM/popups, cliente que no es “Aplicación web”, Calendar API apagada, Client ID mal pegado.
4. Usá **Conectar sin popup** y agregá la misma URL en **URI de redirección autorizados** (con `/` final).

La app corta el popup a los ~45s y sugiere el fallback.

Los eventos de Google se muestran junto a los locales; no se editan ni borran desde la app. El token queda en `sessionStorage` (hay que volver a conectar si expira).

### Después de publicar (Cursor / otra URL)

Cuando la app esté en una URL pública (p. ej. `https://tu-slug.cursor.app` o la que muestre Cursor), en Google Cloud → Credenciales → tu cliente OAuth **Aplicación web** agregá:

1. **Orígenes de JavaScript autorizados:** la origin exacta de la URL publicada (esquema + host, sin path), p. ej. `https://tu-slug.cursor.app`
2. **URI de redirección autorizados** (si usás «Conectar sin popup»): la misma origin con `/`, p. ej. `https://tu-slug.cursor.app/`

La UI del Calendario muestra el **origen actual** para copiarlo. Sin este paso, Google login falla o se cuelga aunque en local haya funcionado.

## Persistencia

Los datos viven en `localStorage` bajo la clave `fridge-dashboard:v1`, con forma versionada (`AppData.version = 1`). Ver `src/storage.ts` para el punto de extensión hacia una base compartida más adelante.

## Notas

- No hace falta configurar secretos para el clima.
- El Client ID de Google OAuth es público (va en el front); no uses un Client Secret en esta app SPA.
- Los listados arrancan vacíos a propósito (sin inventar datos familiares).
