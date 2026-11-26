---
tags: [portal-sophia, historial, pr]
pr: 20
fecha: 2026-11-12
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Cuadernos (tablero)]] · [[Apuntes por Discord y voz]] · [[Cinnabot en Discord]]
# PR #20: Cuadernos: girar fotos, portadas, Cinnabot en el apunte y apuntes desde Discord

> [!info] 2026-11-12 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/20)

**Fotos**
- Al seleccionar una foto, tres esquinas tienen el asa para girar ↻ y la de abajo a la derecha cambia el tamaño, también con la foto girada.
- El giro se pega a 0°, 90°, 180° y 270°; con Shift va de 15° en 15°.
- Botones «girar a la izquierda / derecha» en la barra de la foto.

**Portadas**
- Cada tarjeta muestra la primera hoja en chiquito, acercada a donde hay contenido.
- Con el botón 🖼️ se pone una foto propia, y se puede volver a la primera hoja.

**Cinnabot dentro del apunte**
- Nuevo botón en la barra. Cinnabot lee el texto de todas las páginas, los pies de las imágenes y lo escrito a mano (como imagen).
- Trae sugerencias como «Resúmeme este apunte» o «Hazme 5 preguntas…».
- Cada respuesta tiene un botón para pegarla en el apunte.

**Discord**
- «Háblame del apunte de fisiología del 12/11» busca por materia, fecha (12/11, «3 de noviembre», hoy, ayer, días de la semana) o tema.
- Si no existe, ofrece los apuntes que sí hay.
- Agrega un enlace que abre el apunte en el portal (`/?cuaderno=<id>`).
- Lo escrito a mano ahora sí se lee desde Discord: se toma una foto limpia de la página con Cloudflare (`?cuaderno=<id>&foto=<n>`) y la IA la lee; con «muéstrame / foto / transcribe» además adjunta la imagen.

**/apuntar (nuevo comando de Discord)**
- Elegir cuaderno (autocompletado), escribir el texto y, opcional, el apunte (o «＋ Apunte nuevo» con la fecha de hoy). Sin apunte: el último que se usó.
- La nota queda al final, 2–3 renglones debajo de lo último, con «💬 Discord · quién · hora» y el texto subrayado en morado. Si no cabe, página nueva.
- Si el apunte está abierto en el portal, al guardar se juntan las notas de Discord en vez de pisarlas.

**Pruebas**
- /apuntar: posición, página nueva, apunte nuevo, texto escapado, autocompletado (tipo 8) y error con cuaderno inexistente. e2e: nota visible y subrayada en morado; la vista foto carga.
- test/cuadernos.test.ts: fotos giradas, búsqueda por fecha, materia y tema, y el texto del apunte desde la nube.
- e2e: girar con el asa y con los botones, deshacer, portada (miniatura, foto propia y volver), Cinnabot (con respuesta simulada; se verificó que recibe el texto y la letra a mano), pegar la respuesta, y el enlace directo.
