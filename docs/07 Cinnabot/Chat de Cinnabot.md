---
tags: [portal-sophia, cinnabot]
---
↑ [[Cinnabot]]
# Chat de Cinnabot (la sección «Asistente Cinnabot»)

### 🤖 Asistente Cinnabot (`AsistenteCinnabot.tsx` + `ChatMessage.tsx`)
- **Sesiones de repaso:** varias conversaciones por tema ("Nuevo Tema de Estudio"). El panel se puede mostrar u ocultar para leer a pantalla completa, y cada sesión se puede eliminar.
- **Chat:** responde con Markdown, tablas, fórmulas LaTeX (KaTeX) y diagramas Mermaid. Cada respuesta tiene botones **Copiar** y **Verificar Respuesta**.
- **Archivos adjuntos:** Word (.docx), PDF, texto (txt, md, csv, json, rtf…) o fotos de clase. También se puede **pegar con Ctrl+V**.
- **Consultar un apunte:** se adjunta un apunte del Cuaderno Clínico y se pregunta solo sobre él, para gastar menos.
- **Acciones rápidas:**
  - Generar ilustración IA, con imágenes gratuitas de Pollinations (modelo FLUX).
  - Generar flashcards.
  - Mnemotecnia.
  - Caso clínico pediátrico.
  - Sugerencias como "Triángulo TEP y Caso Clínico" y "Dosis Ponderal y LADME".
- **📝 Test Clínico IA:**
  - Tres tamaños: Repaso rápido (10, ~5 min), Examen estándar (20, ~15 min) y Simulador completo (30, ~25 min).
  - Casos clínicos con 4 opciones, armados a partir de la conversación de la sesión.
  - Nota de **1.0 a 5.0** con mensaje según el desempeño, desglose de aciertos y, para cada error, tu respuesta, la correcta y la justificación médica.
  - Botones "+10 preguntas" y "Nuevo test".
  - **"Crear Apunte con Puntos a Reforzar"**: guarda lo que falló como un apunte nuevo.
- Las imágenes adjuntas o generadas se pueden ampliar y abrir en HD.

### Lo que se agregó después
- **Rediseño** (6f): barra superior compacta con el logo animado. **Historial** se muestra u oculta y recuerda la preferencia (oculto por defecto en tablet). **Modo Enfoque** oculta la barra lateral y la barra del portal (`Esc` para salir). Sugerencias para empezar y avatares nuevos.
- **Minimizar** pliega las sesiones y el menú lateral con animación (6g).
- **Fuentes**: «📚 Fuentes», @menciones y «Fuentes usadas» ([[Fuentes de Cinnabot]]).
- **Qué IA respondió**: 🧠 Haiku · ⚡ Groq · ✨ Gemini (PR #3).
- **Respuesta en vivo** (streaming): `/api/gemini/chat/stream`.
- **Imágenes reales** de Wikimedia, con autor y licencia (`ImageSearchCard.tsx`, `src/lib/imageSearch.ts`), y **esquemas animados** (`EsquemaAnimado.tsx`).
- **Botón de voz**: ver [[Modo voz en la página]].
- **Cajón en cada app**: «Preguntar a Cinnabot» responde solo con esa app, con citas. La conversación se guarda por app y «Continuar» la pasa a esta sección ([[Apps]]).
- PR #18: el encabezado ya no se aprieta en tablet vertical.

## Código
`AsistenteCinnabot.tsx` (~1.500 líneas), `ChatMessage.tsx` (Mermaid se carga solo la primera vez que aparece un diagrama), `FuentesPanel.tsx`, `EsquemaAnimado.tsx`, `ImageSearchCard.tsx`, `src/lib/geminiClient.ts`.

## Otros PR que la tocaron
- [[PR 03 - Reparto de preguntas Groq (gratis) para las simples, Haiku para explicar|#3 Reparto de preguntas: Groq (gratis) para las simples, Haiku para explicar]]
