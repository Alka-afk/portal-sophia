---
tags: [portal-sophia, cinnabot, voz, rama]
---
↑ [[Cinnabot]]
# 🎙️ Voz de Cinnabot

Cinnabot escucha y habla en cuatro lugares:

| Dónde | Cómo escucha | Cómo habla | Nota |
|---|---|---|---|
| **Página**: modo voz del chat y de las apps | Whisper large-v3-turbo de Groq (respaldo: Deepgram Nova-3) | Gemini, Deepgram, Google Cloud TTS o la del navegador | [[Modo voz en la página]] |
| **Página**: clases con pizarra | Igual | Deepgram por defecto | [[Clases con Cinnabot]] |
| **Discord**: llamadas | Whisper en la GPU del PC de Ale | Edge, Piper o Chatterbox | [[Voz en llamadas de Discord]] |
| **PC**: Cinnabot 3D, compañero y lector | Micrófono con palabra clave «Cinnabot» | Edge, la del portal o la del sistema | [[Cinnabot 3D]] |

- Las voces, cómo se eligen y cómo se gasta menos: [[Voces y gasto de créditos]].
- En todos lados, «Sophia» se pronuncia «Sofía» (PR #35).

## Línea de tiempo
1. Modo voz experimental en la página (PR #1) y voz más rápida (PR #2).
2. Voces naturales: Google Cloud TTS (PR #6), Deepgram (PR #8), elegir voz (PR #9 y #11) y gastar menos (PR #10).
3. Cinnabot en las llamadas de Discord, con un programa en el PC (PR #21 a #29).
4. Modo voz v2: modos de estudio, en vivo, esquemas y guardar la clase (PR #30).
5. Voz en Cinnabot 3D, con palabra clave, filtro de eco y elegir voz (PR #31 a #37).
