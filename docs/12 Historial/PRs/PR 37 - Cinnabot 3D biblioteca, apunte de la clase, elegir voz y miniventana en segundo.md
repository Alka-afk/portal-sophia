---
tags: [portal-sophia, historial, pr]
pr: 37
fecha: 2026-11-22
estado: abierto
rama: docs-biblioteca-voz
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot 3D]] · [[Cinnabot con documentos]] · [[Voces y gasto de créditos]] · [[Apuntes por Discord y voz]]
# PR #37: Cinnabot 3D: biblioteca, apunte de la clase, elegir voz y miniventana en segundo plano

> [!info] 2026-11-22 · abierto · rama `docs-biblioteca-voz` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/37)

## Qué trae
- **Documentos desde el dispositivo o desde la biblioteca**: en el programa, el compañero flotante (nuevo 📚) y el lector (＋ Agregar). Se puede buscar y marcar varios.
- **💾 Crear apunte** en el lector. Cinnabot junta lo que explicó, sus preguntas y las respuestas de Sophia, y lo guarda en el cuaderno que se elija. Usa `/api/voice/guardar`, que ahora acepta `origen` y `documentos`.
- **Elegir la voz** (Edge, Deepgram, Gemini o la del navegador) con ▶ para escucharla. Está en los ajustes del programa y en el ⚙️ del lector, y se guarda para todas las ventanas.
- **📌 Miniventana en segundo plano**: el lector se achica a una ventanita siempre encima. Cinnabot sostiene una tarjeta con lo que está explicando: acerca el párrafo o la imagen, o con 📄 muestra la página entera. También muestra la pizarra con el esquema. Lo que se abre desde el compañero empieza en mini, y ⤢ vuelve a la ventana grande.
- El lector ya no usa el marco de Windows: trae sus propios botones —, ▢ y ✕.

## Pruebas
- Prueba de punta a punta en el navegador: biblioteca, luego la clase, luego el apunte, y la elección de voz. Se probó en desarrollo y en el build web (`/cinnabot3d/`).
- Miniventana probada en el navegador y en Electron: abrir en mini, agrandar y volver a mini.
- `npm test` y `npm run build` pasan.
