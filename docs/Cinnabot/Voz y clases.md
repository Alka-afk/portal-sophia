---
tags: [portal-sophia, cinnabot, voz]
---
# Cinnabot: voz y clases

## Modo voz (`VoiceMode.tsx`, `src/lib/voice.ts`, `src/shared/vozClase.ts`)
- Hablas en vez de escribir: detecta cuándo terminas de hablar, transcribe con Whisper (Groq) y responde en vivo, frase por frase.
- Modos: rápido, clase a fondo, quiz, caso clínico y repaso.
- «Ver mi pantalla»: mira lo que tienes delante en cada pregunta.
- Voces: Gemini (natural), Deepgram o la del navegador (`VoicePicker.tsx`, `src/lib/speaker.ts`).

## Clases con Cinnabot (`ClaseCinnabot.tsx`, `src/shared/ai/clase.ts`)
- Eliges materia y tema, y Cinnabot explica hablando.
- La pizarra muestra imágenes reales, diagramas paso a paso, videos cortos de YouTube y animaciones dibujadas por la IA.
- Si Sophia nombra una de sus apps («revisa el lector comparado, capítulo 1»), se usa ese texto exacto (`src/lib/claseApps.ts`).

## Documentos
- **Analizar** (`/api/voice/docs`, `src/shared/docsCerebro.ts`): lee todos los documentos y arma un mapa con temas, conceptos, relaciones y plan de clase.
- **Explicar recorriendo** (`/api/voice/documento`, `src/shared/vozDocumento.ts`): un guion de qué bloque señalar y qué decir.

Lo mismo lo usa el programa 3D. Ver [[Cinnabot 3D y voz en el PC]].
