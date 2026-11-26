---
tags: [portal-sophia, historial, pr]
pr: 36
fecha: 2026-11-22
estado: publicado
rama: clase-documentos
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot con documentos]] · [[Cinnabot 3D]] · [[Cerebro de Cinnabot (IA)]] · [[Página de inicio (Hub)]]
# PR #36: Cinnabot con documentos: razona, varios archivos, clase preparada y versión web

> [!info] 2026-11-22 · publicado · rama `clase-documentos` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/36)

Cinnabot con documentos, mucho más capaz, y también en la página.

### 🗣️ Voz arreglada (lector)
- **Antes no la escuchaba** si no decía «Cinnabot» (y Whisper a veces escribe el nombre distinto). Ahora, cuando Cinnabot no habla, la escucha **sin palabra clave**. Mientras explica, se le interrumpe diciendo «Cinnabot».
- **Se callaba solo** porque tomaba su propia voz por los parlantes como una interrupción. Ahora:
  - se ignora lo que se oye mientras él habla, salvo que se diga su nombre;
  - se descarta lo que se parece a lo que él mismo acaba de decir (filtro de eco);
  - el compañero oculto apaga su micrófono mientras el lector está abierto.
- Indicador del micrófono en la barra: «Te escucho», «Te oigo…», «Entendiendo…», «Di Cinnabot para interrumpir».

### 🧠 Razona sobre los documentos
Nuevo `/api/voice/docs` (NDJSON con latidos, porque el razonamiento tarda). Usa el modelo inteligente con razonamiento (`thinking`) y manda los documentos completos como referencia, que en Claude queda en caché.
- **`analizar`** devuelve el mapa:
  - el tipo de cada documento (banco, apunte, diapositivas…), su resumen y temas;
  - los conceptos clave con los bloques donde aparecen;
  - cómo se relacionan los documentos;
  - un **plan de clase** en orden pedagógico.
- **`explicar` / `seccion` / `pedido` / `evaluar`** devuelven pasos. Cada paso puede llevar:
  - el bloque que señala, de **cualquier** documento;
  - qué dice y el gesto;
  - un movimiento (saltar, girar, aplaudir…);
  - palabras clave;
  - un esquema que se dibuja al ritmo de la voz;
  - una imagen real;
  - una pregunta para Sophia.
- **Bancos de preguntas**: por cada pregunta la plantea, razona en voz alta descartando alternativas, da la respuesta y lleva a la teoría del otro documento.
- Si hay Claude o Gemini, no se usa Groq para esto, porque Groq no recibe la referencia y respondería sin los documentos. Sin portal, cae a la IA local (Ollama).

### 📚 Varios documentos y «Subir documentos y hacer clase»
- El lector abre varios documentos en **pestañas** (el banco al frente). Cinnabot se cambia de pestaña con un salto cuando necesita mostrar algo del otro.
- Botón **«📚 Subir documentos y hacer clase»** en el inicio del programa, en el compañero (🎓) y en el lector.
- La clase:
  - empieza con el plan en la pizarra;
  - cada sección abre con una tarjeta y un giro;
  - cada paso trae su animación;
  - los stickers de palabras clave saltan junto al bloque;
  - la pizarra lateral se dibuja mientras habla;
  - cada sección cierra con una pregunta, que Cinnabot evalúa con lo que Sophia responde (por voz o escrito).
- Las hojas se achican para caber junto a la pizarra.

### 🌐 En la página
- La app se arma también en **`/cinnabot3d/`** (`npm run build:3d`, incluido en `build:web`) con base `/cinnabot3d/`. Tiene redirección propia en `netlify.toml`.
- El Hub tiene el botón **«📚 Clase 3D con documentos»**.
- En la web usa la voz del portal y oculta lo que es solo del escritorio (Edge, compañero).
- Dependencias `three` y `jszip` agregadas a la raíz, para que Netlify lo arme sin instalar `clase3d/`.

### Pruebas
- `npm test` (nuevo `test/docsCerebro.test.ts`) y `npm run build` pasan.
- De punta a punta, con IA y voz simuladas, en el modo dev **y en la versión web armada** (`dist/cinnabot3d`): un banco PDF y un apunte DOCX, análisis, plan, sección con salto entre documentos, esquema, stickers, pregunta y evaluación de la respuesta, y fin de la clase.
- En Electron real: dos documentos a la vez abren el lector con dos pestañas, y sin conexión muestra el error.
- El armado de `build:3d` se probó sin `clase3d/node_modules`, como en Netlify.
