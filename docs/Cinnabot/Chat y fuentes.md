---
tags: [portal-sophia, cinnabot]
---
# Cinnabot: chat y fuentes

## Chat del portal (`AsistenteCinnabot.tsx`, `ChatMessage.tsx`)
- Chat con streaming (`/api/gemini/chat/stream`), con Markdown, fórmulas, diagramas Mermaid, imágenes reales y esquemas animados (`EsquemaAnimado.tsx`).
- Botón de modo voz. Ver [[Voz y clases]].
- Panel **Fuentes** (`FuentesPanel.tsx`): qué puede consultar, interruptores y @menciones.

## Fuentes: todo lo que estudia Sophia en un buscador (`src/lib/fuentes.ts`)
- **Del portal**: apuntes, horario («hoy», «mañana»), notas de la calculadora, calendario, tareas y biblioteca.
- **De las [[Apps de estudio]]**: los pedacitos de `apps/fuentes/*.json`.
- **Del Lector comparado**: subrayados, notas y tablero (Firestore).
- La búsqueda es **local, con BM25** (`src/shared/search.ts`), sin gastar IA. Solo los mejores fragmentos viajan a la IA.

## Límites actuales
- No busca dentro de los PDF de la [[Bibliotecas|biblioteca de documentos]] a menos que se pidan explícitamente.
- No hay búsqueda semántica: si Sophia pregunta con otras palabras, BM25 puede no encontrar el fragmento.
- No tiene memoria de Sophia entre conversaciones. Ver [[Cinnabot aprende de Sophia]].
