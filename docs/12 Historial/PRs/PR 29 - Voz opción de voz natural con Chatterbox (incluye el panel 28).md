---
tags: [portal-sophia, historial, pr]
pr: 29
fecha: 2026-11-13
estado: publicado
rama: voz-chatterbox
---
↑ [[Historial completo]] · **Temas:** [[Voz en llamadas de Discord]] · [[Voces y gasto de créditos]]
# PR #29: Voz: opción de voz natural con Chatterbox (incluye el panel #28)

> [!info] 2026-11-13 · publicado · rama `voz-chatterbox` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/29)

Opción de voz más natural para Cinnabot: Chatterbox (Resemble AI, licencia MIT), en la tarjeta de video. **Incluye el PR #28** (panel): con mergear este basta.

**Cómo funciona**
- `servicio/chatterbox_srv.py` corre aparte, con su propio Python (`servicio/.venv-cb`), porque usa PyTorch 2.6 + CUDA 12.4. Así no toca lo que ya funciona (Whisper).
- Lo arranca `servicio.py` cuando `VOZ_MOTOR=chatterbox`.
- Si Chatterbox no responde (o todavía está cargando), usa Edge, y si Edge tampoco, Piper.
- `instalar-voz-natural.bat`:
  - instala PyTorch con CUDA y `chatterbox-tts==0.1.7`;
  - genera `voz-prueba.wav` y lo abre para escucharlo;
  - pregunta si se quiere usar y, si se dice que sí, cambia `VOZ_MOTOR` en el `.env`.

**Ajustes nuevos en el `.env`**
- `VOZ_MUESTRA`: una grabación de unos 10 s para que Chatterbox hable con esa voz.
- `VOZ_EMOCION` (exaggeration) y `VOZ_RITMO` (cfg_weight).

**Otros cambios**
- `detener.bat` y el panel también apagan `chatterbox_srv.py`.

**Pruebas**
- `servicio.hablar` con Chatterbox simulado: pasa el audio a 48 kHz estéreo.
- No se pudo probar Chatterbox real (Windows y GPU).
