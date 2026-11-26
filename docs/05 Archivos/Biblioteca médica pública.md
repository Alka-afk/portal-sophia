---
tags: [portal-sophia, archivos]
---
↑ [[Archivos]]
# Biblioteca médica pública

## Biblioteca pública de medicina
Archivos: `src/shared/library.ts` (datos) y `src/components/BibliotecaPublica.tsx` (interfaz).

- **Fuentes gratuitas, sin clave:**
  - **Europe PMC:** artículos de PubMed/MEDLINE y PubMed Central.
  - **MedlinePlus (NIH):** temas de salud en español.
- **Estantes por especialidad** que se cargan al hacerse visibles: Pediatría, Cardiología, Farmacología, Infecciones y sepsis, Medicina interna y Temas de salud (MedlinePlus).
- **Filtros:** idioma (🇪🇸 Español por defecto, 🌍 Todos o 🇬🇧 Inglés), solo texto completo gratis y orden (relevancia, más recientes o más citados).
- **Búsquedas rápidas:** Soplos cardíacos, Sepsis, Farmacocinética, Diabetes tipo 2, Apendicitis, Anemia, Hipertensión arterial, Asma. Además, el botón **Sorpréndeme**.
- **Aviso de inglés:**
  - Se mira el idioma del **resumen**, porque muchas revistas hispanas lo publican en inglés.
  - Cada resultado en inglés lleva etiqueta 🇬🇧 y un aviso en la tarjeta, y al buscar aparecen un aviso general y una notificación.
- **"Resumir en español"** con la IA:
  - Entrega título en español, resumen, 3–5 puntos clave, por qué importa y nivel de evidencia.
  - Traduce lo que está en inglés y no inventa: usa solo el texto público.
  - Si el resultado no trae resumen, lo dice (error 422).
- Si escribes en inglés con el filtro en español, traduce tu búsqueda (una llamada corta, en caché).
- **Guardar** en Mis documentos, con el resumen incluido si ya lo pediste.
- Enlaces a "Leer completo", "PDF" y la ficha del artículo.
- Caché de 30 minutos por consulta.
- ⚠️ **MedlinePlus solo funciona con servidor** (`npm run dev`, Netlify o el APK con `API_BASE`), porque no admite consultas directas desde el navegador.
- Al pie de la página se citan las fuentes, como pide MedlinePlus.

## Cómo llegó a ser así
Se agregó en la v2 (sección 6c de [[Registro detallado v2 (CAMBIOS)]]). En el PR #18 se ordenaron el botón de subir y las acciones de las tarjetas.

## Código
`BibliotecaPublica.tsx`, `src/shared/library.ts`, rutas `/api/library/search`, `/api/library/summarize` y `/api/medical/pubmed-search`. Pruebas: `test/library.test.ts`.
