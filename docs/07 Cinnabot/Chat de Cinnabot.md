---
tags: [portal-sophia, cinnabot]
---
↑ [[Cinnabot]]
# Chat de Cinnabot (la sección «Asistente Cinnabot»)

Es el chat de estudio de Sophia. Desde el PR #50 es un **chatbot de verdad**: conversaciones, respuesta en vivo, archivos y voz. Además **hace cosas en el portal** cuando se lo pide. Usa la paleta de Cinnabot: celeste `#6a9fe3`, cian `#93ecfb` y blanco nube, y también tiene modo oscuro.

## Qué ve Sophia
- **Pantalla de inicio**:
  - saludo según la hora de Colombia y el logo animado;
  - 8 tarjetas con lo que sabe hacer (apuntes, preguntas, Mi semestre, biblioteca, convertir, leer archivos, artículos, imágenes);
  - sugerencias para empezar.
- **Conversaciones** (columna izquierda en PC, cajón en celular):
  - buscar, renombrar y borrar;
  - cada una toma el nombre de lo primero que se pregunta;
  - se guardan como antes (`studySessions`, en la nube del espacio).
- **Encabezado**:
  - avatar que cambia según lo que hace Cinnabot (piensa, habla, escucha, contento);
  - estado: «Pensando…», el paso que está haciendo o «Escribiendo…»;
  - interruptor **Pensar a fondo**.
- **Mensajes**:
  - Markdown, tablas, fórmulas, diagramas mermaid e imágenes buscadas (`MarkdownMensaje`, sacado de `ChatMessage.tsx`);
  - abajo de cada respuesta: copiar, guardar en un cuaderno, guardar en Apuntes Médicos, descargar en PDF, leer en voz alta y responder de nuevo;
  - «Fuentes usadas», igual que antes.
- **Cuadro de texto**:
  - adjuntar foto, PDF, Word o texto (también arrastrando o pegando);
  - **/** abre el menú de acciones y **@** menciona una fuente ([[Fuentes de Cinnabot]]);
  - 🎙️ dictar con la voz (se transcribe con `/api/voice/transcribe`);
  - detener la respuesta.
- **Convertir sin esperar a la IA**: al adjuntar un archivo aparecen botones «Convertir: PDF · PNG · JPG…»; la conversión se hace en el dispositivo.

## Cómo enseña (PR #51)
- **Como una doctora que es profesora**: si la pregunta es de un tema, explica en orden:
  1. la idea en una frase;
  2. paso a paso numerado (causa → consecuencia);
  3. un visual si ayuda;
  4. un ejemplo clínico;
  5. perla de examen y error frecuente;
  6. una pregunta para comprobar que entendió.
  Si la pregunta es simple, responde corto. Está en `PROMPT_PROFESORA` (`agente.ts`), solo en este chat.
- **Esquemas animados**: Cinnabot escribe un bloque `esquema` (título, pasos numerados, recuadros y una idea para recordar) y el chat lo dibuja con `EsquemaAnimado` (el mismo del modo voz). Botones «▶ Ver paso a paso», anterior, siguiente, reproducir y «dibujar de nuevo» (`cinnabot/EsquemaChat.tsx`).
- También usa diagramas mermaid, tablas e imágenes reales, como antes.
- **Diseño**: cada respuesta es una «hoja de clase» a todo el ancho (encabezado «Cinnabot · profe de medicina», contenido, acciones abajo), sobre un fondo celeste con puntitos. Los mensajes y el cuadro de texto ocupan hasta 1280 px.

## Lo que sabe hacer (acciones)
Sophia escribe normal («hazme un apunte de esto en Fisiología», «tengo parcial de pato el 3 de diciembre, vale 25 %») o elige la acción con **/**.

| Acción | Dónde se hace | Qué queda |
|---|---|---|
| Apunte en un cuaderno (`/apunte`) | servidor | Apunte nuevo en [[Cuadernos (tablero)]]. Si el cuaderno no existe, lo crea; si no dijo cuál, pregunta con botones |
| Agregar a un apunte (`/agregar`) | servidor | Texto al final del último apunte de ese cuaderno |
| Cuaderno nuevo (`/cuaderno`) | servidor | Materia nueva en Cuadernos |
| Nota en Apuntes Médicos (`/nota`) | servidor + navegador | Nota escrita en Apuntes Médicos |
| Preguntas (`/preguntas`) | servidor | Banco en [[Sección Preguntas]] y quiz para responder en el chat |
| Flashcards (`/flashcards`) | servidor | Tarjetas que se giran en el chat |
| Horario / notas (`/horario`, `/notas`) | servidor | Tarjeta con el día o la semana, y promedios con cuánto falta para pasar |
| Anotar examen / recordatorio | servidor | En [[Mi semestre]]: crea la materia si no existe; si falta la fecha, la pregunta |
| Preparar un examen (`/prep`) | servidor | Guía y preguntas (lo mismo que hace Mi semestre 7 días antes) |
| Traer de la biblioteca (`/biblioteca`) | servidor | Archivos para abrir o descargar ([[Biblioteca de documentos]]) |
| Buscar en mis cuadernos (`/buscar`) | servidor | Apuntes que calzan, con botón para abrirlos |
| Mi carrera (`/malla`) | servidor | En qué semestre va, créditos y las materias del semestre que pide (o el que viene), con su estado ([[Malla curricular]]) |
| Artículos (`/articulos`) | servidor | Europe PMC y PubMed con resumen |
| Ilustración con IA (`/imagen`) | servidor | Imagen de Pollinations (con aviso de que puede tener errores) |
| Fotos reales (`/fotos`) | navegador | Wikimedia (`ImageSearchCard`) |
| Convertir (`/convertir`) | navegador | Foto → PDF/PNG/JPG/WEBP, PDF → imágenes (zip si son varias) o texto, Word → PDF (pasa por la biblioteca y Cloudflare; si no se puede, abre «Imprimir → Guardar como PDF») o texto |
| Guardar en la biblioteca (`/guardar`) | navegador | El adjunto queda en la Biblioteca |
| Qué sé de ti / olvidar (`/memoria`) | servidor | [[Cinnabot aprende de Sophia]] |

Si lo pide «de esto», usa el **archivo adjunto** como material. Si dice «de lo que me explicaste», usa la **última respuesta**. Si no, usa el tema y sus fuentes del portal.

## Cómo funciona
1. El navegador manda la conversación a **`/api/cinnabot`**: últimos 16 mensajes, el texto del adjunto o la foto achicada, y las fuentes encontradas. El archivo original queda en el navegador.
2. `src/shared/agente.ts`:
   - un filtro (`PIDE_ACCION`) ve si el mensaje pide hacer algo;
   - si lo pide, un **planificador** chico (tier fast, JSON) elige hasta 3 herramientas con sus datos. Conoce la fecha de hoy, los cuadernos y las materias del semestre.
   - Las preguntas normales no gastan el planificador.
3. El servidor ejecuta cada herramienta y va mandando NDJSON:
   - `{paso}` para el progreso;
   - `{tarjeta}` con el resultado;
   - `{cliente}` cuando le toca al navegador (convertir, guardar, fotos, abrir sección).
4. Al final Cinnabot responde **en vivo** (`{d}`) sabiendo qué se hizo. Usa el mismo prompt, memoria y reparto de IA que el chat de siempre; si hubo acciones, responde corto. Si el planificador falla, igual responde.
5. Lo que se guarda en la conversación son tarjetas resumidas, sin archivos ni enlaces temporales, para no llenar la nube.
6. Si el portal publicado no tiene `/api/cinnabot`, el chat usa `/api/gemini/chat/stream` como antes.

## Código
- `src/components/cinnabot/ChatCinnabot.tsx`: el chat.
- `src/components/cinnabot/Tarjetas.tsx`: las tarjetas.
- `src/components/cinnabot/EsquemaChat.tsx`: el esquema animado de las respuestas.
- `src/lib/convertir.ts`: conversiones, PDF con fotos y subir a la biblioteca.
- `src/shared/agente.ts`: planificador, herramientas y respuesta.
- `test/agente.test.ts`: 9 pruebas.
- La versión anterior quedó como respaldo en `src/components/AsistenteCinnabotAnterior.tsx`; ya no se usa.

## Cómo llegó a ser así
- Versión original:
  - sesiones por tema, adjuntos, ilustraciones, flashcards, mnemotecnia y caso clínico;
  - **Test Clínico IA** de 10, 20 o 30 preguntas con nota de 1,0 a 5,0;
  - consultar un apunte.
- Agregados después:
  - rediseño, modo enfoque y minimizar (6f, 6g);
  - fuentes y @menciones;
  - respuesta en vivo e imágenes reales de Wikimedia;
  - qué IA respondió (PR #3);
  - botón de voz ([[Modo voz en la página]]);
  - cajón «Preguntar a Cinnabot» en cada app ([[Apps]]);
  - PR #18: arreglos en tablet.
- [[PR 50 - Chat de Cinnabot nuevo un chatbot de verdad que hace cosas en el portal|PR #50]]: chat rehecho entero, con acciones en todo el portal, conversión de archivos y paleta de Cinnabot. El Test Clínico de 10/20/30 se reemplazó por «Preguntas» (banco que se guarda y se juega en Preguntas).
- [[PR 51 - Cinnabot enseña como profesora con esquemas animados, y notas que se mueven y se archivan por semestre|PR #51]]: enseña como profesora, esquemas animados paso a paso, respuestas a todo el ancho en «hojas» y fondo nuevo.

## Otros PR que la tocaron
- [[PR 03 - Reparto de preguntas Groq (gratis) para las simples, Haiku para explicar|#3 Reparto de preguntas: Groq (gratis) para las simples, Haiku para explicar]]
- [[PR 50 - Chat de Cinnabot nuevo un chatbot de verdad que hace cosas en el portal|#50 Chat de Cinnabot nuevo]]
