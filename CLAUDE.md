# Portal Sophia: instrucciones para Claude

Portal de estudio de medicina para Sophia, con Cinnabot (asistente de IA) en la web, el APK, Discord y el PC.
Lo mantiene Ale. Todo en **español** (código, comentarios, commits y documentación).

## Antes de tocar algo
- Lee primero **`docs/00 Inicio.md`**: es el mapa del proyecto, organizado como árbol por tema (Portal, Horario, Notas, Apuntes, Archivos, Apps, Cinnabot, Extras, App Android, Técnico, Futuro). Cada nota explica qué hace la parte, cómo funciona y qué PR la cambiaron.
- `docs/` es también una bóveda de Obsidian, así que usa enlaces `[[Nombre de nota]]` y frontmatter con `tags`.
- Si cambias cómo funciona algo, **actualiza su nota en `docs/` en el mismo PR** y agrega el PR a su sección «Cómo llegó a ser así». Agrega también la nota del PR en `docs/12 Historial/PRs/` y su línea en `Historial completo.md`. La documentación no puede quedar atrás.
- `docs/13 Guías/` son copias de README, APPS, APK y otras guías: si cambias el original, actualiza la copia.

## Comandos
- `npm run dev`: servidor local en http://localhost:3000 (Express + Vite; sirve `apps/` en `/a/…`).
- `npm run lint`: revisión de tipos (`tsc --noEmit`). Tiene que pasar.
- `npm test`: todas las pruebas, con proveedores de IA simulados (no gastan cuota). Tienen que pasar.
- `npm run build:web`: lo que publica Netlify (sitio + Cinnabot 3D web + Edge Function).

## Reglas del proyecto
- **Código compartido en `src/shared/`**: corre igual en el navegador, en Express, en la Netlify Function y en la Edge Function. No uses APIs de Node ahí.
- `netlify/edge-functions/ai.js` se **genera** desde `netlify/edge-src/ai.ts` (`npm run build:edge`). No lo edites a mano.
- `src/theme-tokens.css` se genera; no lo edites a mano.
- Los cambios que solo tocan `apps/` o `*.md` **no** publican en Netlify (ver `netlify.toml`): las apps las publica Cloudflare Pages.
- La IA es gratuita y con failover (Claude Haiku → Groq → Gemini → OpenRouter, según qué claves haya). Cuida la cuota: usa modelos chicos para tareas simples.
- Nunca pongas claves en el código ni en `apps/` (todo `apps/` es público).
- Los datos de Sophia (Firestore, biblioteca) son personales: no los copies a logs, issues ni respuestas públicas.
- Commits y PR en español. Ramas con nombre descriptivo; PR contra `main`.
