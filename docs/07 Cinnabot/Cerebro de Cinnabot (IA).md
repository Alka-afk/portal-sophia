---
tags: [portal-sophia, cinnabot, ia]
---
↑ [[Cinnabot]]
# Cerebro de Cinnabot (IA)

Todo usa **IAs gratuitas o de bajo consumo**, y si una falla o se queda sin cuota, salta sola a la siguiente. El mismo código corre en el servidor (PC o Netlify) y en el navegador.

## Proveedores
| Proveedor | Variable | Para qué |
|---|---|---|
| **Claude Haiku** | `ANTHROPIC_API_KEY` / `CLAUDE_API_KEY`, `ANTHROPIC_MODEL` | Explicar, por qué, mecanismos, comparar, imágenes, adjuntos, apps completas, «pensar a fondo», clases y documentos (con caché de los documentos) |
| **Groq** | `GROQ_API_KEY` | Preguntas simples (qué es, cuál es, dosis, saludos), rápido y gratis; Whisper para transcribir |
| **Gemini** | `GEMINI_API_KEY` (+ `_SECONDARY`, `_BACKUP`, `GEMINI_API_KEYS`) | PDF, imágenes, documentos largos, voz natural y respaldo |
| **OpenRouter** | `OPENROUTER_API_KEY` | Último recurso (modelos `:free`) |
| **Ollama** (local) | — | IA sin internet en [[Cinnabot 3D]] (`qwen3:4b`) |

## Reparto de preguntas (PR #3)
- Las preguntas simples van a Groq, gratis y también en vivo.
- Las explicaciones y todo lo pesado van a Claude Haiku.
- Si la elegida falla, siguen las demás.
- Cada respuesta muestra qué IA la escribió: 🧠 Haiku · ⚡ Groq · ✨ Gemini.
- Para razonar sobre documentos no se usa Groq si hay Claude o Gemini, porque Groq no recibe la referencia (PR #36).

### Modelos (se cambian sin tocar código con las variables `*_MODEL_*`)
| Proveedor | Rápido | Inteligente | Visión |
|---|---|---|---|
| Groq | `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` → `openai/gpt-oss-120b` | `openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` | `meta-llama/llama-4-scout-17b-16e-instruct` |
| Gemini | `gemini-2.5-flash-lite` | `gemini-2.5-flash` | — |
| OpenRouter | `openrouter/free` | `openrouter/free` | — |

> [!info] Cuotas gratis de Groq (consultado en noviembre de 2026)
> Para gpt-oss-120b, gpt-oss-20b y qwen3.8-27b: **30 pedidos/min, 1 000/día, 8 000 tokens/min y 200 000 tokens/día, por modelo**. Por eso se usa primero el más liviano y el razonamiento en "bajo". Los modelos llama-3.3-70b y llama-3.1-8b fueron retirados en agosto de 2026.

### Reglas de funcionamiento
- **Enrutado por tamaño:** los PDF y los textos grandes (más de `GROQ_MAX_INPUT_TOKENS`, 5 000 por defecto) van directo a Gemini.
- **Enfriamiento automático:**
  - Modelo retirado (404): se salta por 6 h.
  - Cuota agotada (429): se salta ese modelo en esa clave.
  - Clave inválida (401/403): se salta la clave por 1 h.
  - Servicio caído (5xx): se salta por 20 s.
- **Razonamiento** (`reasoning_effort` en gpt-oss): bajo en el chat normal y alto en "pensamiento profundo".
- **Caché:** hasta 300 respuestas. Las traducciones de búsqueda se guardan 7 días y los resúmenes de artículos, 14 días.
- **Límite por IP** en el servidor: 80 pedidos cada 10 min (`AI_RATE_LIMIT`). Timeout de 45 s.
- **Prompt compacto** para Groq y prompt completo para Gemini.

### Tiempos (PR #18)
- El servidor reparte el tiempo para responder antes del corte de 40 s de Netlify: Haiku hasta 17 s, y luego las otras IAs hasta 14 s.
- Si Haiku entrega una respuesta incompleta, responde otra IA.
- Límite de pedidos: 240 cada 10 min (antes 80); cada trozo de voz cuenta 0,25.
- En respuestas largas, la Edge Function manda señales de vida cada 8 s para que no se corte (PR #27).

### Tareas de IA (`src/shared/ai/tasks.ts`) y sus rutas
| Tarea | Ruta del servidor |
|---|---|
| Chat de Cinnabot | `POST /api/gemini/chat` |
| Flashcards | `POST /api/gemini/flashcards` |
| Quiz | `POST /api/gemini/quiz` |
| Examen completo (en lotes de 5) | `POST /api/gemini/comprehensive-test` |
| Transcribir fotos y documentos a apunte | `POST /api/gemini/transcribe-note-images` |
| Ilustración médica (Pollinations, gratis) | `POST /api/gemini/generate-image` |
| Apunte completo de 1 página | `POST /api/gemini/generate-full-note` |
| Mejorar apunte (resumen / mnemotecnia / tabla) | `POST /api/gemini/enhance-note` |
| Búsqueda en PubMed con traducción | `GET /api/medical/pubmed-search` |
| Biblioteca pública | `GET /api/library/search` |
| Resumir artículo en español | `POST /api/library/summarize` |
| Estado | `GET /api/health`, `GET /api/ai/status` |

Bancos de preguntas: `/api/preguntas/extraer` (visión, Gemini primero; ver [[Sección Preguntas]]).

La lista completa de rutas, incluidas las de voz, clases, documentos y Discord, está en [[Rutas de la API]].

### Claves de IA: dónde van
- **Servidor:** `.env` (`GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`…). Nunca se publican.
- **Navegador:** Mi Perfil → Ajustes de IA.
- **Incluida al compilar:** `VITE_GROQ_API_KEY` en `.env` o como secreto de GitHub para el APK. ⚠️ Queda visible dentro del JavaScript.


## Dónde corre
- **Publicado**: la Edge Function (`netlify/edge-src/ai.ts` → `ai.js`) atiende `/api/*`, sin el corte de 10 s de las Functions; lo que no atiende sigue a `netlify/functions/api.ts`.
- **PC**: `server/app.ts` (Express).
- **Sin servidor**: `src/lib/geminiClient.ts`, con las claves de Mi Perfil.

## Privacidad
En el plan gratis de Gemini, Google puede usar los datos para mejorar sus productos. Groq no entrena con ellos. Para evitar Gemini: `AI_PROVIDER_ORDER=groq,openrouter` (los PDF grandes dejan de funcionar).

## Lo que sabe de Sophia
Antes de responder, el chat (`conMemoria()` en `tasks.ts`) y todo lo que pasa por `portalContext()` (Discord, voz, 3D, PC) suman un bloque de ≤ 1.500 caracteres con lo que Cinnabot sabe de Sophia. La memoria se resume con un modelo chico (`tier: fast`) como mucho una vez cada ~20 h. Ver [[Cinnabot aprende de Sophia]].

## Cómo llegó a ser así
- **v2**: IA gratuita con failover (Groq → Gemini → OpenRouter) y arreglo del modelo retirado de Groq.
- [[PR 03 - Reparto de preguntas Groq (gratis) para las simples, Haiku para explicar|PR #3]]: reparto Groq / Haiku.
- [[PR 18 - Clases más estables + arreglos de interfaz para tablet y PC|PR #18]]: tiempos y límite de pedidos.
- [[PR 36 - Cinnabot con documentos razona, varios archivos, clase preparada y versión web|PR #36]]: razonamiento (`thinking`) con documentos en caché.
→ [[PR 43 - Cinnabot aprende de Sophia memoria, contexto en todos lados, repaso inteligente y resumen de la noche|PR #43]]: contexto de Sophia en cada respuesta y memoria resumida con un modelo chico.

## Código
`src/shared/ai/ai.ts`, `src/shared/ai/tasks.ts`, `src/shared/ai/prompts.ts`, `src/lib/geminiClient.ts`, `netlify/edge-src/ai.ts`, `server/app.ts`. Pruebas: `test/ai.test.ts`.

## Otros PR que la tocaron
- [[PR 27 - Voz arma resúmenessaca info de documentos, y borrar o mover apuntes|#27 Voz: arma resúmenes/saca info de documentos, y borrar o mover apuntes]]
