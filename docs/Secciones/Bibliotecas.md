---
tags: [portal-sophia, seccion]
---
# Bibliotecas

Hay **tres** bibliotecas distintas:

| | Qué es | Código | Datos |
|---|---|---|---|
| **Pública** | Artículos de Europe PMC (PubMed) y MedlinePlus, pensada para estudiar en español, con resumen por IA | `BibliotecaPublica.tsx`, `src/shared/library.ts` | APIs públicas, sin clave |
| **Material** | Pestaña «biblioteca» del menú: material de estudio y Google Drive | `BibliotecaMaterial.tsx` (`@ts-nocheck`), `src/lib/googleDrive.ts` | Drive / Firestore |
| **Documentos** | PDF, imágenes y resúmenes subidos desde el portal o Discord (Apps → 📚, en `/apps/documentos`) | `BibliotecaDocs.tsx`, `src/shared/biblioteca.ts`, `bibliotecaHttp.ts` | Netlify Blobs |

## Biblioteca de documentos
- Hasta 60 MB por archivo y 3 GB en total. Tiene buscador, filtro por materia y visor de PDF, imágenes y Markdown.
- Visor de PDF propio: `public/visor/`, generado desde el Lector comparado con `scripts/visor-desde-lector.mjs`.
- Desde [[Discord]]: `/guardar`, `/biblioteca`, `/archivo` y clic derecho → «Guardar en la biblioteca».
- ⚠️ No entra en los [[Respaldos]].
- Idea de Ale: mover el almacenamiento a un servidor en su casa para no depender de los 3 GB.
- En la [[Hoja de ruta]] (fase 2), cada archivo que entra se procesa solo.
