---
tags: [portal-sophia, archivos]
---
↑ [[Archivos]]
# Visor de PDF y lector

## El visor (`public/visor/`)
- Es **el mismo [[Lector comparado]]**, generado desde `apps/lector/index.html` con `scripts/visor-desde-lector.mjs`, pero abre los PDF de la [[Biblioteca de documentos]]: `/visor/?id=<id>&par=<id del original>&titulo=…`.
- Pantalla completa, subrayados de colores, línea, notas y panel de anotaciones.
- No tiene resumen, tablero ni conexión con Cinnabot.
- Las anotaciones son de cada documento y se comparten entre Ale y Sophia.
- Carga por partes, y tiene un botón «Biblioteca» para volver y otro de pantalla completa.
- **Traducción + original**: con dos PDF juntados se lee la traducción con «Original encima», o con doble toque, igual que en el lector.
- Visor de imágenes y textos a pantalla completa.

## Por qué existe un visor propio
Android no muestra PDF dentro de un iframe. Por eso, desde el PR #15, la biblioteca usa pdf.js en tablet, teléfono y APK ([[App Android (tablet)]]).

## Cómo llegó a ser así
- [[PR 15 - APK para la tablet abre el sitio en vivo, con micrófono, descargas y visor de PD|PR #15]]: visor con pdf.js.
- [[PR 17 - Biblioteca abrir más rápido y leer los PDF en el lector (pantalla completa, nota|PR #17]]: el visor pasa a ser el lector completo.

Relacionado: [[Cinnabot con documentos]], cuyo lector propio en [[Cinnabot 3D]] además explica los documentos.
