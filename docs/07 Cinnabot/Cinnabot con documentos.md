---
tags: [portal-sophia, cinnabot]
---
↑ [[Cinnabot]]
# Cinnabot con documentos

Cinnabot **lee documentos, razona sobre ellos y los explica señalando cada parte**. Funciona en el programa [[Cinnabot 3D]] y en la página, en `/cinnabot3d/` (botón «📚 Clase 3D con documentos» del Hub).

## Abrir documentos
- Se arrastran (PDF, PPTX, DOCX, imágenes, txt o md) sobre Cinnabot o sobre el programa, o se eligen con 📄.
- **Desde la biblioteca** (PR #37, abierto): en el programa, en el compañero (📚) y en el lector (＋ Agregar), con buscador y selección de varios.
- Varios documentos se abren en **pestañas**, con el banco al frente. Cinnabot salta de pestaña cuando necesita mostrar algo del otro.
- Los .ppt y .doc antiguos no se abren: hay que guardarlos como PPTX/DOCX o PDF (para eso sirve el [[Cinnabot Convertidor]]).

## Cómo los entiende (bloques)
Cada documento se divide en **bloques con su posición en la página** (`clase3d/src/documentos.ts`):
- **PDF**: el texto se agrupa en párrafos y títulos, y las imágenes se ubican donde la página las dibuja, con su pie de figura. Si el PDF es escaneado, la página entera va como imagen.
- **PPTX**: las cajas de texto y las imágenes de cada diapositiva.
- **DOCX**: el documento convertido con mammoth.

## Razona (PR #36)
`/api/voice/docs` (NDJSON con latidos, porque el razonamiento tarda) usa el modelo inteligente con razonamiento (`thinking`) y manda los documentos completos como referencia, que en Claude quedan en caché.
- **`analizar`** devuelve el mapa:
  - el tipo de cada documento (banco, apunte, diapositivas…), su resumen y sus temas;
  - los conceptos clave, con los bloques donde aparecen;
  - cómo se relacionan los documentos;
  - un **plan de clase** en orden pedagógico.
- **`explicar`, `seccion`, `pedido` y `evaluar`** devuelven pasos. Cada paso puede llevar:
  - el bloque que señala, de cualquier documento;
  - qué dice, el gesto y un movimiento (saltar, girar, aplaudir…);
  - palabras clave;
  - un esquema que se dibuja al ritmo de la voz y una imagen real;
  - una pregunta para Sophia.
- **Bancos de preguntas**: por cada pregunta, la plantea, razona en voz alta descartando alternativas, da la respuesta y lleva a la teoría del otro documento.
- Si hay Claude o Gemini, no se usa Groq. Sin portal, cae a la IA local (Ollama).

## Explicación guiada (PR #34)
- Cinnabot se pone al lado de cada bloque, lo resalta, lo señala con el brazo (calcula el ángulo hacia el bloque) y lo explica. Mientras explica una página, prepara la siguiente.
- `/api/voice/documento` recibe los bloques y hasta 6 imágenes, y devuelve el guion (`pasos: [{bloque, decir, gesto}]`, `resumen` y un `esquema` opcional).
- **Preguntas y órdenes**, por voz o escritas: «explícame la imagen», «sigue», «para», «repite», «vuelve», «ve a la página 3», «resúmelo». Con una pregunta, va a los bloques que la responden y después ofrece seguir. También sirven ▶ ⏸ ⏮ ⏭, la barra espaciadora y las flechas.

## «📚 Subir documentos y hacer clase» (PR #36)
Está en el inicio del programa, en el compañero (🎓) y en el lector.
- La clase empieza con el plan en la pizarra, y cada sección abre con una tarjeta y un giro.
- Cada paso trae su animación, y los stickers de palabras clave saltan junto al bloque.
- La pizarra lateral se dibuja mientras habla, y las hojas se achican para caber a su lado.
- Cada sección cierra con una pregunta, que Cinnabot evalúa con lo que Sophia responde, por voz o escrito.

## Voz en el lector (PR #36)
- Cuando Cinnabot no habla, la escucha **sin palabra clave**. Mientras explica, se le interrumpe diciendo «Cinnabot».
- Ya no se calla solo:
  - ignora lo que oye mientras habla, salvo su nombre;
  - descarta lo que se parece a lo que acaba de decir (filtro de eco);
  - el compañero oculto apaga su micrófono mientras el lector está abierto.
- Indicador en la barra: «Te escucho», «Te oigo…», «Entendiendo…», «Di Cinnabot para interrumpir».

## Después de la clase (PR #37, abierto)
- **💾 Crear apunte**: junta lo que explicó, sus preguntas y las respuestas de Sophia, y lo guarda en un cuaderno ([[Apuntes por Discord y voz]]).
- **📌 Miniventana**: el lector se achica a una ventanita siempre encima. Cinnabot sostiene una tarjeta con lo que explica (acerca el párrafo o la imagen; con 📄, la página entera) y muestra la pizarra. ⤢ vuelve a la ventana grande.

## Cómo llegó a ser así
[[PR 34 - Cinnabot 3D compañero flotante con palabra clave y lector de documentos guiado|#34]] (lector guiado) · [[PR 36 - Cinnabot con documentos razona, varios archivos, clase preparada y versión web|#36]] (razona, varios archivos, clase y versión web) · [[PR 37 - Cinnabot 3D biblioteca, apunte de la clase, elegir voz y miniventana en segundo|#37]] (biblioteca, apunte y miniventana)

## Código
`clase3d/src/lector.ts`, `clase3d/src/documentos.ts`, `clase3d/src/archivos.ts`, `src/shared/docsCerebro.ts`, `src/shared/docsPrompts.ts`, `src/shared/vozDocumento.ts`, `src/shared/docPrompt.ts`. Pruebas: `test/docsCerebro.test.ts`, `test/vozDocumento.test.ts`.
