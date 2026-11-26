---
tags: [portal-sophia, guia]
fuente: apps/README.md
---
↑ [[00 Inicio|Inicio]]
> [!note] Copia de `apps/README.md` del repo (26-11-2026).

# Apps de estudio (Cloudflare Pages)

Esta carpeta se publica en **Cloudflare Pages** (no en Netlify) y el portal la muestra en `/apps/<slug>`.
Agregar o cambiar una app aquí **no gasta publicaciones de Netlify**.

- `apps.json` — catálogo que lee el portal (nombre, ícono, color, descripción, fuente de Cinnabot).
- `<slug>/index.html` — cada app (página completa, sin dependencias de Claude).
- `fuentes/` — fragmentos que Cinnabot usa para responder sobre cada app (`index.json` + un archivo por fuente).
- `_headers` — permite que el portal lea `apps.json` y `fuentes/` desde otro dominio.

## Agregar una app nueva
1. Crea la carpeta `apps/<slug>/` con su `index.html`.
2. Agrégala a `apps.json`.
3. (Para Cinnabot) agrega `fuentes/<id>.json` y su entrada en `fuentes/index.json` con `"app": "<slug>"`.
4. Sube los cambios a GitHub: Cloudflare publica solo en ~1 minuto.

Lo más fácil: pídele a Claude «agrega esta página a Apps» y él hace los 4 pasos.
