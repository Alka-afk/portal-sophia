---
tags: [portal-sophia, historial, pr]
pr: 21
fecha: 2026-11-13
estado: publicado
rama: voz-pc
---
↑ [[Historial completo]] · **Temas:** [[Voz en llamadas de Discord]] · [[Apuntes por Discord y voz]]
# PR #21: Cinnabot en las llamadas de Discord (programa para el PC)

> [!info] 2026-11-13 · publicado · rama `voz-pc` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/21)

Cinnabot entra a las llamadas de Discord: escucha, responde con voz, lee documentos y anota en los cuadernos. La voz corre en el PC de Ale (GPU); el portal pone los datos y la IA.

**Portal**
- `POST /api/voz` (protegido con `VOZ_CLAVE`): 
  - conversar con los datos del portal (horario, notas, apuntes, apps), con historial y archivo del chat;
  - «léeme …» → texto del apunte (lo escrito a mano se lee con la foto de Cloudflare), de una parte de una app o archivo de la biblioteca;
  - «anota en el cuaderno de X que …» → nota en el cuaderno (como `/apuntar`);
  - `modo: "transcribir"` → texto de una página escaneada.
- `GET /api/voz` dice si la clave está configurada (sin revelar nada).

**PC (`voz-pc/`)**
- `servicio/`: Whisper large-v3-turbo en la GPU, voz Piper local (o Edge), lee PDF/Word/imágenes (OCR vía portal).
- `bot/`: discord.js + @discordjs/voice (con DAVE). Entra solo, responde al nombre (o a todo si hay una persona), órdenes «para / sigue / repite / más lento / salta / vuelve / desde el principio / chao», lectura por partes, archivos del chat de la llamada.
- `instalar.bat`, `iniciar.bat`, `inicio-con-windows.bat`, `detener.bat`, `LEEME.md`.

**Después del merge**: agregar `VOZ_CLAVE` en Netlify (la crea el instalador) y hacer deploy.

**Pruebas**
- test/cuadernos.test.ts: anotar por voz, pregunta qué cuaderno si no entiende, lee el apunte, texto limpio para hablar, clave.
- voz-pc/bot: nombre con errores de Whisper, órdenes, frases, audio Opus → 16 kHz.
- Edge bundle: `/api/voz` con clave buena/mala.
- Sin probar contra Discord real ni en Windows/GPU (se prueba en el PC de Ale).
