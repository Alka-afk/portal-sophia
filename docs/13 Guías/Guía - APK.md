---
tags: [portal-sophia, guia]
fuente: APK.md
---
↑ [[00 Inicio|Inicio]]
> [!note] Copia de `APK.md` del repo (26-11-2026).

# Portal Sophia como app de Android (APK)

La app **abre el sitio en vivo** (`https://sophii.netlify.app`) dentro de su propia ventana, con el icono de Chococat.
Por eso **se actualiza sola**: cada cambio que se publica en Netlify aparece en la app sin instalar nada nuevo.
No lleva claves adentro (la IA corre en Netlify).

## Descargar e instalar
1. El APK se compila **en GitHub** (gratis) y queda en **Releases**:
   `https://github.com/Alka-afk/portal-sophia/releases/latest` → archivo **Portal-Sophia.apk**.
   (El repositorio es privado: hay que entrar con tu cuenta de GitHub. También puedes bajarlo en el PC y pasarlo a la tablet por cable, Drive o WhatsApp.)
2. En la tablet, abre el `.apk`. Android pedirá permitir **instalar apps de esta fuente**: acéptalo una vez.
   Si Play Protect avisa de «app no verificada», es normal en APK propios: *Más detalles → Instalar de todos modos*.
3. La primera vez que uses el modo voz o las clases, la app pedirá permiso para el **micrófono**: acéptalo.

## Cuándo se compila un APK nuevo
Solo cuando cambia la «cáscara» de Android (`capacitor.config.json`, `android-resources/`, `public/offline.html` o el workflow),
o a mano: **Actions → Compilar APK (Android) → Run workflow** (~8–12 min).
Para actualizar, instala el APK nuevo encima del anterior: siempre usa la misma firma (`android-resources/debug.keystore`), así que conserva los datos.

## Qué hace la app
- Pantalla completa, botón atrás de Android vuelve a la página anterior.
- Micrófono para el modo voz y las clases con Cinnabot.
- Descargas (Biblioteca de documentos) → carpeta **Descargas** de la tablet, con aviso.
- PDF de la biblioteca se ven dentro de la app (visor propio, Android no los muestra solo).
- Sin internet muestra una pantalla «Sin conexión» con botón para reintentar.

## Límites
- **Necesita internet** (es el sitio en vivo).
- **Iniciar sesión con Google (Drive / Tasks) y Spotify** puede fallar: Google y Spotify bloquean el inicio de sesión dentro de apps embebidas.
  Si lo necesitas, úsalo desde Chrome.
- La «voz del navegador» depende del motor de voz de Android; las voces Deepgram y Gemini funcionan igual que en la web.
- Es un APK de depuración (firma de pruebas): perfecto para uso personal, no para Play Store.

## Otra dirección
Para que la app abra otro sitio: GitHub → Settings → Secrets and variables → Actions → **Variables** → `APP_URL` (por ejemplo `https://otro-sitio.netlify.app`) y vuelve a compilar.

## Alternativa sin APK
En Chrome (Android) abre el sitio → menú ⋮ → **Instalar app / Agregar a la pantalla de inicio**.
