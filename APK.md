# Portal Sophia como app de Android (APK)

El APK se compila **en GitHub** (gratis), sin instalar Android Studio. Resultado: un archivo `app-debug.apk` que se instala directo en el teléfono o la tablet.

## Una sola vez
1. **Crea un repositorio privado en GitHub** y sube esta carpeta. Lo más fácil es **GitHub Desktop**: *File → Add local repository* → elige `portal-sophia-v2` → *Publish repository* (marca **Keep this code private**). Respeta el `.gitignore`: no sube `node_modules`, `dist`, `android` ni `.env` (tu clave no se sube).
2. En GitHub, dentro del repositorio: **Settings → Secrets and variables → Actions**.
   - Pestaña **Secrets → New repository secret**: nombre `GROQ_API_KEY`, valor tu clave de Groq. Con eso la IA funciona dentro del APK.
   - *(Opcional)* Pestaña **Variables → New repository variable**: nombre `API_BASE`, valor la dirección de tu sitio en Netlify, por ejemplo `https://tu-sitio.netlify.app`. Hace falta si quieres **MedlinePlus** dentro del APK (necesita el servidor). Sin esto, todo lo demás funciona igual.

## Cada vez que quieras un APK
1. Pestaña **Actions → Compilar APK (Android) → Run workflow** (también se compila solo cada vez que subes cambios a `main`).
2. Espera ~8–12 minutos. Cuando salga el check verde, entra a la ejecución y baja de **Artifacts** el archivo `portal-sophia-apk` (es un .zip con `app-debug.apk` adentro).
3. Pasa el `app-debug.apk` al teléfono/tablet (cable, Drive, WhatsApp a ti misma…) y ábrelo. Android pedirá permitir **instalar apps de esta fuente**; acéptalo una vez. Si Play Protect avisa de «app no verificada», es normal en APK propios: *Instalar de todos modos*.

## Qué esperar
- Es la misma página dentro de una app (icono de Chococat, pantalla completa). Funciona en tablet y teléfono.
- **Necesita internet** para la IA, la biblioteca y Firebase. Los iconos y tipografías se descargan de Google; sin internet pueden verse como texto.
- **Conectar Google Drive / Google Tasks y Spotify** puede fallar: Google y Spotify suelen bloquear el inicio de sesión dentro de una app embebida. Eso hay que resolverlo aparte si lo necesitas.
- La clave de Groq queda dentro del APK (se puede extraer con herramientas). Está bien si el APK es solo de Sophia; si se filtra, revócala en console.groq.com/keys.
- El APK es de depuración (firmado con la clave de pruebas): perfecto para uso personal, no para subir a Play Store.
- Para actualizar, instala el APK nuevo encima del anterior: usa siempre la misma firma (`android-resources/debug.keystore`), así que conserva tus datos. Si instalaste antes un APK compilado con otra firma, desinstálalo primero una vez.

## Alternativa sin APK (más simple)
En Chrome (Android) abre el sitio de Netlify → menú ⋮ → **Instalar app / Agregar a la pantalla de inicio**. Queda como una app, con el icono de Chococat, y se actualiza sola.
