---
tags: [portal-sophia, apps]
---
↑ [[Apps]]
# Publicar y conectar apps

## Publicar desde el portal (panel 🧩 Apps)
Panel secreto ([[Panel de Ale y actividad compartida]]) → pestaña **🧩 Apps**:
1. **La primera vez**, conectar GitHub: el panel muestra los 5 pasos para crear un token con permiso *Contents: Read and write* solo para `portal-sophia`. El token queda guardado solo en ese navegador.
2. **Nueva app** → arrastrar el `.html` → revisar nombre, `@`, ícono, color y materia → **Publicar**.
   - El panel lee la página en un iframe aislado (con su JavaScript, las pestañas ocultas y el texto guardado en el código) y muestra los «pedacitos» que leerá Cinnabot antes de publicar.
   - Sube todo en **un solo commit** a GitHub. Cloudflare publica en ~1 minuto y el panel avisa cuando está en línea.
   - Le agrega a la app la guía `_cinnabot.js`.
3. **Mis apps**: editar, ocultar (`oculto: true`: sale de Apps y de Cinnabot sin borrarse) o eliminar. Los `@` extra se guardan como `alias` en `fuentes/index.json`.

A mano: ver [[Guía - Agregar apps a mano]]. También se le puede pedir a Claude «agrega esta página a Apps».

## Cómo las lee Cinnabot
- `src/lib/appExtract.ts` convierte la página en pedacitos de texto, que quedan en `apps/fuentes/<id>.json`, con un índice en `apps/fuentes/index.json`.
- Una app nueva queda disponible para `@` sin publicar el portal.
- Las apps y las fuentes se vuelven a pedir cada 30–60 s (`_headers` sin caché larga).

## Abrir una app en una parte exacta
- **`apps/_cinnabot.js`**, la guía dentro de cada app: cuando el portal le pide «ve a tal parte» (`{type:"cinnabot:ir", partes:[…], doc?}`), busca esa sección, la muestra y la resalta, y responde `cinnabot:ir:ok`. Lo usan [[Clases con Cinnabot]] y su botón «Ir ahí ↻» (PR #7).
- **Enlaces `/apps/<app>?ir=…`**: el portal lleva la app a esa parte. Los usan las respuestas de Discord (PR #13).
- **Foto de una parte**: Cloudflare Browser Rendering abre la app en esa parte y saca una captura para Discord (PR #14).
- `src/lib/claseApps.ts` descubre qué app nombró Sophia, qué parte pide y el texto exacto de esa parte.

## Cómo llegó a ser así
Panel de publicación en la sección 6g de [[Registro detallado v2 (CAMBIOS)]] · [[PR 07 - Clases abrir tus apps en la sección pedida 📚|PR #7]] · [[PR 13 - Cinnabot en Discord horario, notas y búsqueda en las apps|PR #13]] · [[PR 14 - Biblioteca de documentos y Discord guardar, pedir archivos y «muéstrame…» con fo|PR #14]]

## Código
`AppPublisher.tsx`, `src/lib/appPublisher.ts`, `src/lib/appExtract.ts`, `src/lib/apps.ts`, `src/lib/claseApps.ts`, `apps/_cinnabot.js`, `src/shared/cfBrowser.ts`, `src/shared/discordLibrary.ts`. Pruebas: `test/apps.test.ts`, `test/claseApps.test.ts`.
