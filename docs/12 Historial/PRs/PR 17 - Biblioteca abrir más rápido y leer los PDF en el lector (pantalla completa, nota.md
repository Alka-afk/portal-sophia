---
tags: [portal-sophia, historial, pr]
pr: 17
fecha: 2026-11-11
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Biblioteca de documentos]] · [[Visor de PDF y lector]]
# PR #17: Biblioteca: abrir más rápido y leer los PDF en el lector (pantalla completa, notas y traducción)

> [!info] 2026-11-11 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/17)

**1. Abrir más rápido**
- Las descargas aceptan `Range` (206): el visor trae solo lo que necesita.
- Los trozos de cada archivo se leen del caché de Netlify y se adelanta el siguiente.
- El navegador guarda los archivos (`immutable`).

**2. Los PDF se abren en el lector** (`public/visor`, generado desde `apps/lector` con `scripts/visor-desde-lector.mjs`)
- Es el mismo Lector comparado, a pantalla completa, con subrayados de colores, línea, notas y el panel de anotaciones.
- No tiene resumen, tablero ni conexión con Cinnabot.
- Las anotaciones son propias de cada documento y se comparten entre Ale y Sophia.
- Carga por partes, con el botón «Biblioteca» para volver y otro de pantalla completa.

**3. 🔗 Juntar dos PDF** (traducción + original)
- Se lee la traducción con «Original encima», o con doble toque, igual que el lector.
- Se pueden separar, y al borrar uno el otro queda suelto.

**4. Visor de imágenes y textos a pantalla completa**

**Pruebas**
- Rangos, juntar y separar, borrar con pareja.
- e2e: subir dos PDF, juntarlos, abrir «Leer comparado», activar «Original encima», subrayar en tablet (la anotación queda en la clave de ese documento) y volver.
