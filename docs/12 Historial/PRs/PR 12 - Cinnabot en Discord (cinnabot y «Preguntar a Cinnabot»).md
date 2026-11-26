---
tags: [portal-sophia, historial, pr]
pr: 12
fecha: 2026-11-09
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot en Discord]]
# PR #12: Cinnabot en Discord (/cinnabot y «Preguntar a Cinnabot»)

> [!info] 2026-11-09 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/12)

- Nueva ruta `/api/discord` en la Edge Function. Discord la llama y se comprueba la firma Ed25519.
- `/cinnabot pregunta:… [imagen] [pensar]`: Cinnabot responde con la misma IA del portal (Haiku / Groq / Gemini).
- Clic derecho en un mensaje → Apps → **Preguntar a Cinnabot**: lee ese mensaje, y sus imágenes si tiene, y responde.
- Primero aparece «pensando…» y después el mensaje se edita con la respuesta. Las respuestas largas se reparten en varios mensajes.
- Al abrir `/api/discord` se ve el estado y se registran los comandos (necesita `DISCORD_BOT_TOKEN`).
- Variables nuevas en Netlify: `DISCORD_PUBLIC_KEY` (obligatoria) y `DISCORD_BOT_TOKEN`.
- Pruebas: test/discord.test.ts, 9 OK.
