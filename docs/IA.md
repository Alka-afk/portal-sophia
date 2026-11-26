---
tags: [portal-sophia, ia]
---
# IA

Código principal: `src/shared/ai/ai.ts` (proveedores y failover), `src/shared/ai/tasks.ts` (tareas) y `src/shared/ai/prompts.ts`.

## Proveedores
| Proveedor | Variable | Para qué |
|---|---|---|
| Claude Haiku | `ANTHROPIC_API_KEY` (o `CLAUDE_API_KEY`), `ANTHROPIC_MODEL` | Clases, documentos y razonamiento, cuando está configurado |
| Groq | `GROQ_API_KEY` | Chat, flashcards, quiz y transcripción con Whisper (rápido, no entrena con los datos) |
| Gemini | `GEMINI_API_KEY` (+ `_SECONDARY`, `_BACKUP`) | PDF, imágenes, documentos largos y voz natural |
| OpenRouter | `OPENROUTER_API_KEY` | Último recurso (modelos `:free`) |
| Deepgram | `DEEPGRAM_API_KEY` | Voz (texto a voz) de las clases |

- **Failover**: si un proveedor responde 429, 5xx o se demora demasiado, pasa al siguiente y lo deja «enfriándose». El estado en vivo está en `/api/ai/status`.
- **Modelos por variable**: `GROQ_MODEL_SMART`, `GEMINI_MODEL_FAST`, etc., para cambiarlos sin tocar código.
- **Ahorro**: los pedidos grandes van directo a Gemini, el historial se recorta, hay caché y un límite por IP (`AI_RATE_LIMIT`).

## Tareas y rutas
- Chat (con streaming), flashcards, quiz, examen completo, apuntes desde fotos, mejorar apunte e imágenes: `/api/gemini/*`.
- Resumen de artículos de PubMed: `/api/library/summarize`. Ver [[Bibliotecas]].
- Clases con pizarra: `/api/clase/*` (`src/shared/ai/clase.ts`). Ver [[Voz y clases]].
- Voz: `/api/voice/*` (chat, clase, docs, documento, transcribir, hablar, guardar).
- Razonar sobre documentos («cerebro»): `/api/voice/docs` (`src/shared/docsCerebro.ts`). Usa el modelo inteligente y deja los documentos en caché.
- Cuadernos (leer letra a mano, imagen de ejemplo): `/api/cuaderno/*`.

## Dónde corre
- **Publicado**: la Edge Function (`netlify/edge-src/ai.ts`) atiende `/api/*`, y lo que no atiende sigue a `netlify/functions/api.ts`.
- **En el PC**: `server/app.ts` (Express).
- **Sin servidor**: `src/lib/geminiClient.ts` puede llamar directo con las claves que Sophia pegue en Mi Perfil.

## Límite actual
Cinnabot responde bien, pero **no recuerda a Sophia entre conversaciones**: no sabe cómo le va por tema ni qué le cuesta. Eso es lo que propone [[Cinnabot aprende de Sophia]].
