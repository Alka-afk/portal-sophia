---
tags: [portal-sophia, rama, apk]
---
↑ [[00 Inicio|Inicio]]
# 📱 App Android (tablet)

## Cómo es hoy (desde el PR #15)
- **Abre el sitio en vivo** (`server.url` → `https://sophii.netlify.app`) en su propia ventana, con el ícono de Chococat. Se actualiza sola con cada publicación de Netlify y no lleva claves adentro.
- **Micrófono** para el modo voz y las clases.
- **Descargas** a la carpeta Descargas, con aviso, y el **botón atrás** vuelve a la página anterior (MainActivity propia).
- **Visor de PDF** propio (pdf.js), porque Android no muestra PDF en un iframe ([[Visor de PDF y lector]]).
- Pantalla **«Sin conexión»** (`public/offline.html`) con botón para reintentar.
- El workflow solo compila cuando cambia la parte de Android (`capacitor.config.json`, `android-resources/`, `public/offline.html` o el propio workflow), o a mano con **Actions → Compilar APK (Android) → Run workflow** (~8–12 min). Deja **Portal-Sophia.apk en Releases**, con un enlace fijo.
- Firma fija (`android-resources/debug.keystore`): se instala encima sin perder datos.
- Otra dirección: variable `APP_URL` en GitHub Actions.

## Detalles de la primera versión (v2.0)
## App de Android (APK)
- **Capacitor 8** (`capacitor.config.json`): id `cl.sophia.portal`, nombre "Portal Sophia", esquema `https`, mínimo Android 7 (API 24).
- **Ícono** generado desde `chococat.ico` en `android-resources/res`: clásico, redondo y adaptable, con fondo `#EAF6FF`.
- **Firma fija** (`android-resources/debug.keystore`), para instalar versiones nuevas encima sin perder datos.
- **GitHub Actions** (`.github/workflows/android-apk.yml`):
  - Se ejecuta al subir a `main` o con "Run workflow".
  - Pasos: Node 22 + JDK 21 → SDK de Android del ejecutor → `npm ci` → Capacitor → `npm run build:web` → `cap add android` → copiar íconos y firma → `gradlew assembleDebug`.
  - Resultado: el artefacto **`portal-sophia-apk`** (`app-debug.apk`, unos 6 MB).
- **Secretos de GitHub:** `GROQ_API_KEY` (la IA dentro del APK) y la variable opcional `API_BASE` (dirección de Netlify, necesaria para MedlinePlus).
- **Primera compilación exitosa:** 3 de noviembre de 2026 (ejecución 41698921976). Salió sin clave de Groq porque el secreto aún no existía.
- **Limitaciones:**
  - Necesita internet.
  - El inicio de sesión de Google (Drive, Tasks, login) y el de Spotify pueden fallar dentro de la app.
  - La clave queda dentro del APK.
- **Alternativa sin APK:** Chrome → ⋮ → "Instalar app".
- Guía paso a paso: `APK.md`.

> [!note] Lo que cambió desde la v2.0
> La primera versión empaquetaba el sitio y usaba claves dentro del APK (`VITE_GROQ_API_KEY`, `API_BASE`). Desde el PR #15 abre el sitio en vivo y ya no lleva claves.

## Límites
- Necesita internet.
- Google (Drive, Tasks, login) y Spotify pueden fallar dentro de la app.
- La «voz del navegador» depende del motor de Android; Deepgram y Gemini funcionan igual.
- Es un APK de depuración: sirve para uso personal, no para Play Store.
- Alternativa sin APK: Chrome → ⋮ → «Instalar app».

## Hacia dónde va
APK para la tablet con recordatorios y notificaciones aunque esté cerrada, y modo sin internet: [[Hoja de ruta]] (fase 4) e [[Ideas sueltas]].

## Cómo llegó a ser así
Sección 6d de [[Registro detallado v2 (CAMBIOS)]] → [[PR 15 - APK para la tablet abre el sitio en vivo, con micrófono, descargas y visor de PD|PR #15]]. Guía: [[Guía - APK]].
