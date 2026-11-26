---
tags: [portal-sophia, historial, pr]
pr: 8
fecha: 2026-11-08
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Voces y gasto de créditos]]
# PR #8: Voz natural con Deepgram 🎙️ (sin límite diario)

> [!info] 2026-11-08 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/8)

- Voz principal: Deepgram Aura-2 en español (si hay DEEPGRAM_API_KEY), sin límite diario; usa los créditos de regalo.
- Gemini queda de respaldo; si Deepgram se queda sin créditos o falla, sigue Gemini y luego la voz del navegador.
- Menú de voces: 8 voces femeninas de Deepgram (Selena por defecto) + las de Gemini como respaldo.
- /api/ai/status muestra el estado en "voz".
