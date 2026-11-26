---
tags: [portal-sophia, cinnabot]
---
↑ [[Cinnabot]]
# Fuentes de Cinnabot: lo que sabe de Sophia

Antes de responder, Cinnabot busca en todo lo que estudia Sophia y manda a la IA solo lo más relevante.

## Qué consulta
- **Del portal**:
  - apuntes;
  - horario, con un fragmento «hoy y mañana» con fecha y hora;
  - notas y promedios de la calculadora (perfil activo, con cuánto falta para aprobar con 3,0);
  - calendario y tareas;
  - biblioteca (la antigua de «Mis documentos»);
  - **fichas de la [[Biblioteca de documentos]]**: resumen, temas y conceptos de cada documento ya leído (`documentosFragments()`).
- **De las [[Apps]]**: los pedacitos de `apps/fuentes/*.json`. Al principio eran 392 fragmentos: Clase de Inmunología (26 lecciones), Preguntas (144), Atlas (9 escenas), Parcial (10 temas, fórmulas y 65 preguntas) y los resúmenes del Lector. Hoy son todas las apps del [[Catálogo de apps]].
- **Del [[Lector comparado]]**: subrayados con nota y tablero de ideas (Firestore `spaces/sophia-fuentes-v1`, campo `lector-v1`). La versión web dentro de Claude no puede conectarse, así que usa «Copiar para Cinnabot» y «Pegar datos del visor».

## Cómo busca
- Buscador local **BM25**, sin gastar IA (`src/shared/search.ts`).
- Usa sinónimos médicos (TLR↔Toll, MHC↔HLA…), prioriza lo propio de Sophia y siempre incluye al menos una nota propia si tiene relación.
- Solo los 6 mejores fragmentos (hasta 6.500 caracteres) viajan a la IA, para cuidar la cuota gratis de Groq.

## Interfaz (en el chat)
- Botón «📚 Fuentes · N activas», con interruptores por fuente, estado y conteo (`FuentesPanel.tsx`).
- **@menciones** con sugerencias al escribir: `@apuntes`, `@horario`, `@notas`, `@calendario`, `@biblioteca`, `@clase`, `@preguntas`, `@atlas`, `@parcial`, `@resumenes`, `@lector` y las apps nuevas con sus alias.
- Cada respuesta muestra **«Fuentes usadas»**, con chips [n] que despliegan el fragmento y abren la pestaña o la página.

## Fuera del chat
- **Discord**: los mismos datos se leen en el servidor por Firestore REST (`src/shared/sophiaData.ts`), y las respuestas traen enlaces que abren la app en esa sección ([[Cinnabot en Discord]]).
- **Modo voz y Cinnabot 3D**: reciben horario, notas, apuntes y apps como contexto. Si tarda más de 3,5 s, siguen sin eso ([[Modo voz en la página]]).

## Lo que sabe de Sophia
Además de las fuentes, en todos lados (chat, Discord, voz, 3D y PC) recibe un bloque corto con lo que sabe de ella: temas que le cuestan y que domina, fallas recientes, lo último que subió, pruebas próximas, hábito y la memoria resumida. Ver [[Cinnabot aprende de Sophia]].

## Lo que todavía no hace
- De la [[Biblioteca de documentos]] usa la ficha (resumen, temas y conceptos), no el texto completo de los PDF.
- No hay búsqueda semántica.
- Recuerda a Sophia entre conversaciones solo por la memoria resumida (no guarda las respuestas): [[Cinnabot aprende de Sophia]].

## Cómo llegó a ser así
Idea «Cinnabot conectado a todas las páginas» → sección 6e de [[Registro detallado v2 (CAMBIOS)]] → en la 6f las fuentes pasan a leerse desde `apps/fuentes/` → [[PR 13 - Cinnabot en Discord horario, notas y búsqueda en las apps|PR #13]] las lleva a Discord.
→ [[PR 43 - Cinnabot aprende de Sophia memoria, contexto en todos lados, repaso inteligente y resumen de la noche|PR #43]]: suma lo que Cinnabot sabe de Sophia en todos lados.

## Código
`src/lib/fuentes.ts`, `src/shared/search.ts`, `FuentesPanel.tsx`, `src/shared/sophiaData.ts`. Pruebas: `test/fuentes.test.ts`, `test/sophiaData.test.ts`.
