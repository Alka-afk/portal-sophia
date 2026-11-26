---
tags: [portal-sophia, historial, pr]
pr: 11
fecha: 2026-11-09
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Voces y gasto de créditos]] · [[Modo voz en la página]] · [[Clases con Cinnabot]]
# PR #11: Elegir la voz en el chat y en las clases (Deepgram, Gemini o navegador)

> [!info] 2026-11-09 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/11)

- En el **modo voz del chat** y en las **clases** hay un menú con tres pestañas: Deepgram, Gemini y Navegador.
- Cada lugar recuerda su elección. El chat parte con Gemini (gratis) y las clases con Deepgram.
- Si en un lugar se elige Gemini, el servidor no usa Deepgram, así que no gasta créditos.
- Pruebas: 29 de IA OK (nueva: con Gemini elegido no se llama a Deepgram) + e2e de ambos menús.
