---
tags: [portal-sophia, guia]
fuente: clase3d/README.md
---
↑ [[00 Inicio|Inicio]]
> [!note] Copia de `clase3d/README.md` del repo (26-11-2026).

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

## Documentos: los lee, razona y te hace la clase
- **📚 Subir documentos y hacer clase** (en la pantalla de inicio, en el compañero 🎓 o en el lector): eliges uno o varios archivos (PDF, PPTX, DOCX, imágenes o texto; por ejemplo, un banco de preguntas y un apunte).
- Se abren en el **lector**, cada uno en su pestaña. Cinnabot los **lee completos y razona**: qué es cada uno, de qué tratan, cuáles son los conceptos clave y dónde están, y cómo se relacionan (por ejemplo, el banco pregunta lo que el apunte explica). Con eso arma un plan de clase.
- **🎓 Clase**: la da en secciones, de lo básico a lo complejo.
  - Salta entre los documentos para mostrarte dónde está cada cosa.
  - Dibuja esquemas en la pizarra de la derecha al ritmo de la voz y muestra imágenes.
  - Hace saltar palabras clave como stickers y se mueve (salta, gira, aplaude, te pregunta).
  - Al final de cada sección te hace una pregunta y evalúa tu respuesta, por voz o escrita.
- **▶ Explicar**: recorre el documento abierto. Si es un banco, por cada pregunta razona en voz alta, descarta alternativas, da la respuesta y te lleva al apunte donde está la teoría.
- **Hablarle**: si no está hablando, te escucha sin que digas su nombre. Mientras explica, lo interrumpes diciendo «Cinnabot». No se confunde con su propia voz por los parlantes.
- Órdenes: «hazme una clase», «sigue», «para», «repite», «vuelve», «ve a la página 3», «resúmelo», o cualquier pregunta. Se pueden agregar más documentos con «＋ Agregar».
- Los archivos .ppt y .doc antiguos no se pueden abrir: hay que guardarlos como PPTX/DOCX o PDF.

## En la página
- La misma app se publica en **sophii.netlify.app/cinnabot3d/**, con el botón «📚 Clase 3D con documentos» en el Hub.
- Ahí usa la voz del portal; Edge y el compañero flotante son solo del programa de escritorio.
- Se arma con `npm run build:3d` (desde la raíz del portal, que ya lo incluye en `build:web`).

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
