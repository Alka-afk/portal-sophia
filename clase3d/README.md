# Cinnabot Clases 3D

Programa de escritorio (Windows) para las clases con Cinnabot en 3D: habla, se mueve, pone caras, dibuja el esquema en la pizarra al ritmo de lo que dice, muestra imágenes y usa los apuntes del portal.

## Cómo se usa
- Doble clic en `Cinnabot-Clases-3D.exe`. No se instala.
- Se elige la materia y el tema, y Cinnabot parte la clase.
- Se le habla con el micrófono o se escribe. Para interrumpirlo, se le habla o se le hace clic.
- **⚙️** cambia la voz (Edge o la del portal), la velocidad y quién piensa (el portal, la IA del PC o automático).
- **💾 Guardar** resume la clase y la deja como apunte en un cuaderno.

## Cinnabot compañero (miniventana)
- El botón **🫧 Compañero** deja a Cinnabot en una miniventana transparente, siempre encima de las demás, en la esquina de la pantalla. No quita el foco de la ventana en la que estás.
- Mientras usas el navegador, Cinnabot sigue vivo: se mueve, salta y saluda.
- **Te responde cuando lo nombras**: «Cinnabot, ¿qué es la sarcoidosis?». Si dices solo «Cinnabot», te contesta «¿sí?» y escucha lo que sigue. Justo después de responderte, puedes contestarle sin nombrarlo.
- Cuando ayuda, hace aparecer esquemas o imágenes flotando a su lado.
- Se arrastra con el mouse. Al pasar el mouse encima aparece su menú: 👂 micrófono, ⌨️ escribirle, 📄 documento y 🏠 volver al programa.

## Documentos explicados
- Puedes **arrastrar** un PDF, PPTX, DOCX, una imagen o un texto sobre Cinnabot (o sobre el programa), o elegirlo con 📄.
- Se abre el **lector**. Cinnabot recorre el documento: se pone al lado de cada párrafo, tabla o imagen, lo resalta, lo señala y lo explica en voz alta. Las imágenes las mira de verdad.
- Le puedes preguntar («Cinnabot, explícame la figura de la página 2») o darle órdenes («sigue», «para», «repite», «vuelve», «ve a la página 3», «resúmelo»). También sirven los botones ▶ ⏸ ⏮ ⏭, la barra espaciadora y las flechas.
- Los archivos .ppt y .doc antiguos no se pueden abrir: hay que guardarlos como PPTX/DOCX o PDF.

## IA sin internet (opcional)
1. Instalar [Ollama](https://ollama.com).
2. En una terminal, ejecutar `ollama pull qwen3:4b`.

Con eso, en modo «Automático» Cinnabot usa esa IA cuando el portal no responde.

## Para programarlo
- `npm install`
- `npm run dev`: abre la escena en el navegador (http://localhost:5310).
- `npm run app`: abre el programa con Electron.
- `npm run dist`: genera `release/Cinnabot-Clases-3D.exe`.

### Partes del código
- `src/main.ts`: elige la ventana: la clase (`src/clase.ts`), el compañero (`src/companero.ts`) o el lector (`src/lector.ts`).
- `src/documentos.ts`: abre PDF, PPTX, DOCX, imágenes y texto, y los divide en bloques con su posición.
- `src/escucha.ts`: el micrófono con la palabra clave «Cinnabot».
- `src/escena.ts`: el salón, Cinnabot y la cámara. En el modo flotante no hay salón y Cinnabot se ubica por píxeles.
- `src/cara.ts`: la cara, dibujada en la pantalla del visor.
- `src/pizarra.ts`: el esquema sincronizado con la voz y las imágenes.
- `src/voz.ts`: la voz y el micrófono.
- `src/cerebro.ts`: la IA (el portal u Ollama).
- `electron/main.cjs`: la ventana, la voz de Edge y el puente hacia el portal y hacia Ollama.

### El modelo 3D
`modelo/cinnabot.blend` (Blender 5.3) se exporta a `public/cinnabot.glb`. Si se cambia el modelo, hay que mantener estos nombres de objetos:

`Cinnabot`, `Cuerpo`, `Cabeza`, `Pantalla`, `Visor`, `Oreja_L`, `Oreja_R` (las orejas llevan la forma `Arriba`), `Brazo_L`, `Brazo_R`, `Antena`, `Foco`.
