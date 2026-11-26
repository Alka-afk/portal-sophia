---
tags: [portal-sophia, cinnabot, pc]
---
# Cinnabot 3D y voz en el PC

## Cinnabot Clases 3D (`clase3d/`)
- Vite + Three.js, empaquetado con Electron para Windows. También se publica en la web, en `/cinnabot3d/`.
- Tiene tres ventanas:
  - **Clase**: salón pastel, el modelo de Blender (`modelo/cinnabot.blend` → `public/cinnabot.glb`) y una pizarra con HTML real (CSS3D).
  - **Compañero**: miniventana transparente siempre encima. Responde cuando lo nombras («Cinnabot, …»).
  - **Lector**: abre uno o varios documentos, los analiza completos y los explica señalando bloques.
- Su «cerebro» (`clase3d/src/cerebro.ts`) es el portal (`/api/voice/*`), con opción de IA local.
- Voz: Edge TTS, la del portal o la del sistema (`clase3d/src/voz.ts`). Detalle en `clase3d/README.md`.

## Voz en llamadas de Discord (`voz-pc/`)
- Bot de Node (`voz-pc/bot/cinnabot-voz.mjs`) que entra a la llamada, escucha, transcribe y llama a `/api/voz` (con `VOZ_CLAVE`). El cerebro está en `src/shared/voz.ts`.
- Lee documentos en voz alta página por página (`bot/lector.mjs`).
- Voz natural opcional con un servicio en Python (`servicio/servicio.py`, Chatterbox, con GPU).
- Se instala y maneja con los `.bat` y el panel `panel/Cinnabot.ps1`. Detalle en `voz-pc/LEEME.md`.

## Robot de escritorio (fuera del repo)
Regalo con ESP32-S3: pantalla redonda, micrófono y parlantes, para hablarle a Cinnabot. La carcasa ya está hecha en Blender; el firmware y el puente con el portal están pendientes.
