---
tags: [portal-sophia, historial, pr]
pr: 34
fecha: 2026-11-21
estado: publicado
rama: companero
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot 3D]] · [[Cinnabot con documentos]]
# PR #34: Cinnabot 3D: compañero flotante con palabra clave y lector de documentos guiado

> [!info] 2026-11-21 · publicado · rama `companero` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/34)

Cinnabot de escritorio, al estilo de los asistentes clásicos, y un lector de documentos guiado.

**Incluye el PR #33** (cara al derecho y Cinnabot más animado), así que basta con hacer merge de este.

### 🫧 Modo compañero
- Se activa con el botón **🫧 Compañero** del programa (no al cambiar de ventana).
- Es una miniventana transparente, siempre encima de las demás, que aparece sin quitarle el foco a la ventana en la que estás. Se arrastra tomando a Cinnabot con el mouse.
- Cinnabot vive solo: se mueve, salta, saluda y mira para los lados.
- **Palabra clave**: responde solo cuando lo nombras («Cinnabot, …»). Si dices solo «Cinnabot», contesta «¿sí?» y escucha lo que sigue. Después de responder, puedes contestarle unos segundos sin nombrarlo.
- La detección del nombre tolera cómo lo escribe Whisper (Cinabot, Sina bot, Zinnabot…) sin confundirlo con palabras como «sinapsis».
- Los esquemas y las imágenes aparecen flotando a su lado. La ventana crece solo cuando hace falta, así no tapa clics en el resto de la pantalla.
- Menú al pasar el mouse: 👂 micrófono, ⌨️ escribirle, 📄 documento, 🏠 volver.

### 📄 Lector de documentos guiado
- Para abrir un documento, se arrastra (PDF, PPTX, DOCX, imágenes, txt/md) sobre Cinnabot o sobre el programa, o se elige con 📄.
- Cada documento se divide en **bloques con su posición en la página**:
  - **PDF**: texto agrupado en párrafos y títulos; las imágenes se ubican donde la página las dibuja, con su pie de figura. Si el PDF es escaneado, la página entera va como imagen.
  - **PPTX**: cajas de texto e imágenes de cada diapositiva.
  - **DOCX**: el documento convertido con mammoth.
- **Explicación guiada**: Cinnabot se pone al lado de cada bloque, lo resalta, lo señala con el brazo (calcula el ángulo hacia el bloque) y lo explica. Mientras explica una página, ya prepara la siguiente.
- **Preguntas y órdenes** por voz o escritas («explícame la imagen», «sigue», «para», «repite», «vuelve», «ve a la página 3», «resúmelo»). En una pregunta, va a los bloques que la responden y después ofrece seguir.
- Sin portal, usa la IA local (Ollama), solo con texto.

### Portal
- Nuevo **`/api/voice/documento`**: recibe los bloques y hasta 6 imágenes, y devuelve el guion (`pasos: [{ bloque, decir, gesto }]`, `resumen` y un `esquema` opcional).
- Las instrucciones están en `src/shared/docPrompt.ts`, sin dependencias de servidor, para que las use también la IA local.
- Tiene un test con IA simulada (`test/vozDocumento.test.ts`).

### Pruebas
- `npm test` y `npm run build` pasan.
- En el navegador:
  - el lector con PDF, PPTX y DOCX: bloques correctos, recorrido en orden, la figura enviada a la IA, y la pregunta sobre la imagen lleva a la figura;
  - el compañero: el esquema aparece flotando a su lado.
- En Electron real:
  - el botón 🫧 abre la miniventana transparente, que se mueve y crece con el globo;
  - pasarle un PDF abre el lector, que lo lee;
  - al cerrar, se vuelve al compañero y luego al programa.
- Arreglos que salieron de esas pruebas:
  - los archivos del programa ahora se sirven con su tipo MIME (el worker de PDF no corría sin eso);
  - pdf.js dibuja sin depender del refresco de pantalla (con la ventana tapada se quedaba pegado).
