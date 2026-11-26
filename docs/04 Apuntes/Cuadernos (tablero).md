---
tags: [portal-sophia, apuntes]
---
↑ [[Apuntes]]
# Cuadernos (tablero tipo GoodNotes)

Sección «Cuadernos» del menú, debajo de Apuntes médicos.

## Materias y apuntes
- **Materias**: crear, editar y eliminar, con ícono (emoji o foto subida) y color.
- **Apuntes**: con nombre propio o la fecha del día; papel de líneas, cuadros, puntos o liso; PDF adjunto opcional.
- **Portadas**: cada tarjeta muestra la primera hoja en miniatura, acercada a donde hay contenido. Con 🖼️ se pone una foto propia, y se puede volver a la primera hoja.

## El tablero (pantalla completa)
- Texto con negrita, cursiva, subrayado, resaltado, títulos y listas.
- Lápiz, resaltador y borrador. Figuras: rectángulo, círculo, flecha y línea.
- Seleccionar, mover, agrandar, duplicar, traer al frente, deshacer y rehacer. Varias páginas y zoom.
- **Con lápiz óptico**, el lápiz escribe y el dedo mueve la hoja; con dos dedos se acerca.
- **Imágenes**: subir, pegar (Ctrl+V) o arrastrar.
  - **Girar**: tres esquinas tienen el asa ↻ y la de abajo a la derecha cambia el tamaño, también con la foto girada. El giro se pega a 0°, 90°, 180° y 270°; con Shift va de 15° en 15°. También hay botones para girar a la izquierda y a la derecha.
- **«Imagen de ejemplo»**: busca una imagen real (Wikimedia) o un dibujo de IA para el texto seleccionado.
- **«Leer letra»**: la IA transcribe lo escrito con lápiz y lo pega como texto.
- **PDF al lado**: abre un PDF de la [[Biblioteca de documentos]] junto al tablero y pega una página entera o un recorte, cuadrado o en círculo.
- **Word**: «Adjuntar archivo» acepta Word y adjunta su versión en PDF. Si el apunte ya tenía un Word, el panel lo abre como PDF (PR #25).

## Cinnabot dentro del apunte
- Botón en la barra. Cinnabot lee el texto de todas las páginas, los pies de las imágenes y lo escrito a mano (como imagen).
- Trae sugerencias como «Resúmeme este apunte» o «Hazme 5 preguntas…».
- Cada respuesta tiene un botón para pegarla en el apunte.

## Guardado
- Firestore: `spaces/sophia-cuadernos-indice-v1` (materias y lista) y `spaces/sophia-cuaderno-p-<id>` (cada página). Lo ven Ale y Sophia.
- Entran en los [[Respaldos]] (grupo «Cuadernos», con detalle por materia y apunte).
- Las imágenes van al almacén de archivos (Netlify Blobs), no al respaldo. Restaurar no las borra.
- Si se corta internet, los cambios quedan en el dispositivo y se suben al volver a abrir el apunte.
- Enlace directo: `/?cuaderno=<id>`. Vista foto para Cloudflare: `?cuaderno=<id>&foto=<n>`.

## Desde Discord y por voz
Ver [[Apuntes por Discord y voz]]: leerlos («háblame del apunte de fisiología del 12/11»), `/apuntar`, crear, agregar, mover y borrar.

## Cómo llegó a ser así
- [[PR 19 - Cuadernos apuntes por materia con tablero para escribir y dibujar|PR #19]]: la sección completa.
- [[PR 20 - Cuadernos girar fotos, portadas, Cinnabot en el apunte y apuntes desde Discord|PR #20]]: girar fotos, portadas, Cinnabot en el apunte, apuntes desde Discord y `/apuntar`.
- [[PR 25 - Archivos del chat → biblioteca y apuntes, Word como PDF, y esquemas por voz (inc|PR #25]]: Word adjunto como PDF.

## Código
`Cuadernos.tsx`, `components/cuaderno/` (`Editor`, `Pagina`, `PdfPanel`, `CinnabotPanel`, `Dialogos`), `src/lib/cuadernoDraw.ts`, `src/shared/cuadernos.ts`, `src/shared/cuadernosBuscar.ts`, `src/shared/ai/cuaderno.ts`. Pruebas: `test/cuadernos.test.ts`.
