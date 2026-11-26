---
tags: [portal-sophia, historial, pr]
pr: 19
fecha: 2026-11-12
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Cuadernos (tablero)]] · [[Respaldos]]
# PR #19: Cuadernos: apuntes por materia con tablero para escribir y dibujar

> [!info] 2026-11-12 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/19)

**Nueva sección «Cuadernos»** (menú lateral, debajo de Apuntes Médicos)

- **Materias:** crear, editar y eliminar; icono con emoji o foto subida; color.
- **Apuntes:** nombre propio o la fecha del día; papel de líneas, cuadros, puntos o liso; PDF adjunto opcional.
- **Tablero a pantalla completa:**
  - Texto con negrita, cursiva, subrayado, resaltado, títulos y listas.
  - Lápiz, resaltador y borrador; rectángulo, círculo, flecha y línea.
  - Seleccionar, mover, agrandar, duplicar, traer al frente; deshacer y rehacer.
  - Varias páginas; zoom.
  - Con lápiz óptico, el lápiz escribe y el dedo mueve la hoja; dos dedos acercan.
- **Imágenes:** subir, pegar (Ctrl+V) o arrastrar. «Imagen de ejemplo» busca una imagen real (Wikimedia) o un dibujo de IA para el texto seleccionado.
- **Leer letra:** la IA transcribe lo escrito con lápiz y lo pega como texto.
- **PDF de la biblioteca** al lado del tablero: pegar la página entera o un recorte, cuadrado o en círculo.

**Guardado**
- Materias, apuntes y páginas van a Firestore (`spaces/sophia-cuadernos-indice-v1` y `spaces/sophia-cuaderno-p-<id>`), compartidos entre Ale y Sophia.
- Entran en los respaldos (grupo «Cuadernos»), con detalle por materia y apunte.
- Las imágenes van al almacén de archivos (Netlify Blobs), no al respaldo; restaurar no las borra.
- Si se corta internet, los cambios quedan en el dispositivo y se suben al volver a abrir el apunte.

**Pruebas**
- test/cuadernos.test.ts: nube, respaldo → borrar → restaurar, geometría de trazos.
- e2e en navegador con nube simulada: crear materia y apunte, escribir, dibujar, figuras, borrar, deshacer, seleccionar, segunda página, otro dispositivo ve lo mismo, foto, PDF (página y círculo), imagen de ejemplo, leer letra, y lápiz/dedo en tamaño tablet.
- La IA (leer letra, imagen de ejemplo) se probó con respuestas simuladas.
