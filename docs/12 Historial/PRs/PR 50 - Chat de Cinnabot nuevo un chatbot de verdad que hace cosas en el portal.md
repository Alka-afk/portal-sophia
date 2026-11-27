---
tags: [portal-sophia, historial, pr]
pr: 50
fecha: 2026-11-26
estado: publicado
rama: cinnabot-chat
---
↑ [[Historial completo]] · **Temas:** [[Chat de Cinnabot]] · [[Cerebro de Cinnabot (IA)]]
# PR #50: Chat de Cinnabot nuevo, un chatbot de verdad que hace cosas en el portal

> [!info] 2026-11-26 · publicado · rama `cinnabot-chat` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/50)

Ale pidió rehacer la sección «Asistente Cinnabot» porque era tosca y poco útil. La idea: un chatbot auténtico con la paleta de Cinnabot y con todo lo que el portal ya sabe hacer, pensando en Sophia, que estudia medicina.

- **Chat nuevo** (`cinnabot/ChatCinnabot.tsx`):
  - conversaciones con búsqueda, renombrar y borrar;
  - pantalla de inicio con lo que sabe hacer;
  - respuesta en vivo, detener y responder de nuevo;
  - adjuntar (arrastrar o pegar), dictar con la voz;
  - menú **/** de acciones y **@** de fuentes;
  - modo oscuro, tablet y celular.
- **Hace cosas** (`src/shared/agente.ts`, ruta `/api/cinnabot`). Un planificador chico elige las herramientas, el servidor las ejecuta y aparecen tarjetas:
  - apuntes en Cuadernos (crea el cuaderno si no existe) y en Apuntes Médicos;
  - preguntas que se responden en el chat y quedan como banco;
  - flashcards que se giran;
  - horario y notas;
  - exámenes y recordatorios en Mi semestre, y preparar un examen;
  - archivos de la biblioteca, artículos, ilustraciones y memoria.
- **Conversión de archivos** en el dispositivo (`src/lib/convertir.ts`):
  - foto → PDF/PNG/JPG/WEBP;
  - PDF → imágenes o texto;
  - Word → PDF o texto;
  - guardar el adjunto en la Biblioteca.
- Las preguntas normales no gastan el planificador. Si falla, Cinnabot igual responde. Si el portal publicado no tiene la ruta nueva, se usa el chat de antes.
- `MarkdownMensaje` sale de `ChatMessage.tsx` para usarlo en el chat y las tarjetas.
- La versión anterior queda como respaldo en `AsistenteCinnabotAnterior.tsx`.
- Pruebas nuevas en `test/agente.test.ts` (9).
- Prueba en el navegador con el servidor simulado: PC, tablet oscura y celular. Se convirtió una foto a un PDF válido.
- `npm test`, `lint` y `build:web` pasan.
