---
tags: [portal-sophia, cinnabot, voz]
---
↑ [[Voz de Cinnabot]]
# Voces y gasto de créditos

## Voces de la página
| Voz | Variable | Detalle |
|---|---|---|
| **Deepgram Aura-2** (español) | `DEEPGRAM_API_KEY` | Sin límite diario; usa los créditos de regalo. 8 voces femeninas, Selena por defecto. Es la voz por defecto de las clases |
| **Gemini** (Leda, Aoede, Kore…) | `GEMINI_API_KEY` | Gratis, pero con pocas peticiones al día, y el límite es por proyecto, no por clave. Es la voz por defecto del chat |
| **Google Cloud TTS** (Chirp 3 HD, mismas voces de Gemini) | `GOOGLE_TTS_API_KEY` | 1 millón de caracteres gratis al mes. Necesita facturación activa en Google Cloud (en las pruebas responde 403 sin ella) |
| **Navegador** | — | El último respaldo; depende del motor de voz del sistema |

**Orden de respaldo**: la elegida → Gemini → la del navegador. Si en un lugar se elige Gemini, el servidor no usa Deepgram, así que no gasta créditos (PR #11).

## Elegir la voz
- En el **modo voz del chat** y en las **clases** hay un menú con tres pestañas: Deepgram, Gemini y Navegador. Cada lugar recuerda su elección.
- En **Clases con Cinnabot**, el botón «🎙️ Voz» saluda con la voz elegida para escucharla (PR #9).
- En **[[Cinnabot 3D]]**: Edge, Deepgram, Gemini o la del navegador, con ▶ para escucharla. Se guarda para todas sus ventanas (PR #37, abierto).
- En **las llamadas de Discord**: `VOZ_MOTOR` = edge (por defecto, `es-CL-CatalinaNeural`), piper (100 % local, `es_AR-daniela-high`) o chatterbox (la más natural, en la GPU). Ver [[Voz en llamadas de Discord]].

## Gastar menos
- Cada trozo de voz se pide recién cuando empieza a sonar el anterior: si se interrumpe a Cinnabot, no se paga lo que no sonó (PR #10).
- Trozos más cortos (~700 caracteres), para que una interrupción desperdicie menos.
- Lo repetido («repite», volver a leer una pregunta) sale de memoria y no se paga dos veces.
- Cada respuesta se lee en 2 trozos en vez de 3–5 (PR #6).
- En clases y en el modo voz, la voz va frase por frase y prepara las 2 siguientes mientras suena la actual, para no quedar en silencio (PR #30).
- Estado de las voces en `/api/ai/status` (campo «voz»).

## Pronunciación
«Sophia» se dice «Sofía» en el programa 3D, en `/api/voice/speak` y en el bot de Discord del PC. También corrige «Sofia» y «SOPHIA», sin tocar palabras como «filosofía» (PR #35).

## Cómo llegó a ser así
[[PR 02 - Voz más rápida + control de velocidad|#2]] · [[PR 06 - Voz natural que dura Google Cloud TTS (Chirp 3 HD) + menos peticiones|#6]] · [[PR 08 - Voz natural con Deepgram 🎙️ (sin límite diario)|#8]] · [[PR 09 - Clases botón «Voz» para elegir la voz 🎙️|#9]] · [[PR 10 - Voz gastar menos créditos 💸|#10]] · [[PR 11 - Elegir la voz en el chat y en las clases (Deepgram, Gemini o navegador)|#11]] · [[PR 35 - Voz Sophia se pronuncia «Sofía» + botón para cerrar el compañero|#35]] · [[PR 37 - Cinnabot 3D biblioteca, apunte de la clase, elegir voz y miniventana en segundo|#37]]

## Código
`src/lib/speaker.ts`, `VoicePicker.tsx`, `src/shared/ai/ai.ts` (Deepgram y Google TTS), `clase3d/src/voz.ts`, `voz-pc/servicio/servicio.py`.

## Otros PR que la tocaron
- [[PR 29 - Voz opción de voz natural con Chatterbox (incluye el panel 28)|#29 Voz: opción de voz natural con Chatterbox (incluye el panel #28)]]
