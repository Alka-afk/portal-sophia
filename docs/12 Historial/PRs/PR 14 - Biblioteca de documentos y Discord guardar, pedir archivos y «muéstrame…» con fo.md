---
tags: [portal-sophia, historial, pr]
pr: 14
fecha: 2026-11-09
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Biblioteca de documentos]] · [[Cinnabot en Discord]] · [[Publicar y conectar apps]]
# PR #14: Biblioteca de documentos y Discord: guardar, pedir archivos y «muéstrame…» con foto

> [!info] 2026-11-09 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/14)

**Biblioteca de documentos** (Apps → 📚, en `/apps/documentos`)
- Guarda PDF, imágenes y resúmenes en Netlify Blobs: hasta 60 MB por archivo y 3 GB en total.
- Se puede subir arrastrando o con un botón, con materia.
- Tiene buscador, filtros por materia y un visor para PDF, imágenes y Markdown.
- Cada archivo se puede descargar, copiar su enlace, renombrar o borrar.

**Discord**
- `/guardar archivo [nombre] [materia]`, `/biblioteca [buscar]` y `/archivo buscar` (manda el archivo; si pesa más de 10 MB, manda el enlace).
- Clic derecho → Apps → **Guardar en la biblioteca**: guarda los adjuntos del mensaje. Si es un resumen de Cinnabot, lo convierte a PDF.
- `/cinnabot`:
  - La opción `archivo` ahora acepta PDF, además de imágenes.
  - «Resume el pdf de … de la biblioteca» lee ese archivo.
  - «Muéstrame el resumen del documento 2 del lector comparado» manda una foto de la app en esa parte, todo el texto (y el .md completo si es largo) y el enlace que la abre en el portal.
- Las fotos y los PDF usan Cloudflare Browser Rendering (gratis, 10 min/día). Necesitan `CF_ACCOUNT_ID` y `CF_BROWSER_TOKEN`. Sin eso, se manda solo el texto y el resumen se guarda como .md.

**Pruebas**
- test/biblioteca.test.ts (7 grupos).
- El paquete de la Edge Function se probó contra un Netlify Blobs simulado.
- e2e de la página: subir PDF y .md, verlos y borrar.
