---
tags: [portal-sophia, seccion]
---
# Perfil, panel secreto y extras

- **Mi Perfil** (`MiPerfil.tsx`, `AiSettingsCard.tsx`): datos de Sophia, claves de IA propias (solo en ese navegador), dispositivos (`src/lib/devices.ts`) y voz.
- **Panel secreto** (`SecretAdminPanel.tsx`): se abre con Ctrl+Shift+S, Ctrl+Alt+M o doble clic en la nube ☁️, y pide un PIN (`VITE_ADMIN_PIN_HASH`). Tiene cuatro pestañas:
  - Cartas sorpresa (`src/lib/cartas.ts`, `SurpriseLetterModal.tsx`).
  - 🧩 Apps, para publicar. Ver [[Apps de estudio]].
  - Respaldos (`BackupPanel.tsx`). Ver [[Respaldos]].
  - Actividad.
  - El PIN solo evita que se lea a simple vista: la protección real depende de las reglas de Firestore.
- **Actividad compartida** (`PresenceCard.tsx`): Sophia decide si Ale ve su actividad.
- **Pomodoro** (`PomodoroMini.tsx`, `PomodoroModal.tsx`).
- **Spotify** (`SpotifyPlayer.tsx`, `src/lib/spotify.ts`). El inicio de sesión no funciona dentro del APK.
- **Inspiración** (`InspirationModal.tsx`) y búsqueda de imágenes reales en Wikimedia (`ImageSearchCard.tsx`, `src/lib/imageSearch.ts`).
