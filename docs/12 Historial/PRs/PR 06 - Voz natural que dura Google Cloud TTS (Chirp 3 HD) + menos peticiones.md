---
tags: [portal-sophia, historial, pr]
pr: 6
fecha: 2026-11-08
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Voces y gasto de créditos]]
# PR #6: Voz natural que dura: Google Cloud TTS (Chirp 3 HD) + menos peticiones

> [!info] 2026-11-08 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/6)

- La voz gratis de Gemini tiene muy pocas peticiones al día (y el límite es por proyecto, no por clave).
- Nueva voz principal: Google Cloud Text-to-Speech con las mismas voces (Leda, Aoede, Kore…) en calidad Chirp 3 HD: 1 millón de caracteres gratis al mes. Necesita GOOGLE_TTS_API_KEY.
- Si no hay clave o Google falla, sigue con Gemini como antes.
- Cada respuesta se lee en 2 trozos (antes 3-5): gasta menos peticiones.
- Se deshizo el cambio de «voz más pausada».
