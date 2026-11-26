---
tags: [portal-sophia, extras]
---
↑ [[Extras para Sophia]]
# Música, inspiración y cuenta de Google

### Música (`SpotifyPlayer.tsx` + `lib/spotify.ts`)
- "Spotify Música de Estudio": se conecta con OAuth PKCE.
- Muestra la canción actual con su progreso, play/pausa, anterior y siguiente.
- Para reproducir, Spotify tiene que estar abierto en algún dispositivo.

### Inspiración diaria (`InspirationModal.tsx`)
- Frases cariñosas aleatorias ("TE QUIEROOO", "ME ENCANTASS", "TE ADOROO", "TE AMOO"), con botones "¡A darlo todo! ✨" y "no te amo!" (es un chiste), y confeti.
- **Saludos dulces** al abrir el portal ("¡Buen día, Dra. Sophia!", "¡Mucho éxito en la unii!", etc.).

### Inicio de sesión con Google (Firebase Auth)
- Ventana emergente de Google. Toma nombre, email y foto para el perfil.
- Respaldo del perfil, ramos, horario, apuntes, biblioteca y sesiones en `users/{uid}`, solo si la nube es más nueva que lo local.
- Si el dominio no está autorizado, avisa que hay que agregarlo en Firebase → Authentication → Authorized domains.

Google Tasks está en [[Horario, calendario y recordatorios]], y Google Drive en [[Mis documentos y Google Drive]].

> [!warning] En el APK
> El inicio de sesión de Google y el de Spotify pueden fallar dentro de la app, porque bloquean los inicios de sesión embebidos. Desde Chrome funcionan. Ver [[App Android (tablet)]].
