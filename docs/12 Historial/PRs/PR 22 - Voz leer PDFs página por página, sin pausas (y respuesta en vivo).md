---
tags: [portal-sophia, historial, pr]
pr: 22
fecha: 2026-11-13
estado: publicado
rama: voz-lectura
---
↑ [[Historial completo]] · **Temas:** [[Voz en llamadas de Discord]]
# PR #22: Voz: leer PDFs página por página, sin pausas (y respuesta en vivo)

> [!info] 2026-11-13 · publicado · rama `voz-lectura` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/22)

Lectura de documentos por voz más fluida, y lo que faltó del PR #21.

**Incluye el commit que no alcanzó a entrar en #21**: habla mientras la IA escribe (respuesta en vivo, `/api/voz` con `stream: true`) y voz de Edge por defecto.

**Lectura página por página**
- `/api/voz` `modo: "preparar-lectura"`: la IA deja cada página lista para leer en voz alta. Quita encabezados, nombre de la universidad y números de página; une las líneas cortadas; dice las abreviaturas como se pronuncian (HTA → hipertensión arterial, PA 150/90 → 150 sobre 90…). No resume.
- `voz-pc/bot/lector.mjs`:
  - prepara las 2 primeras páginas al empezar y siempre una adelante;
  - sintetiza la frase siguiente mientras suena la actual;
  - deja lista la primera frase de la página siguiente, para no tener silencios entre frases ni entre páginas.
- Une las líneas de formularios: «Nombre:\nJuan\nEdad:\n45» se dice como una sola frase.
- El servicio recorta el silencio que trae cada audio y deja una pausa corta y pareja (`PAUSA_ENTRE_FRASES_MS`).
- Órdenes nuevas: «siguiente página», «página anterior», «página 3», «léelo tal cual» (sin IA). También `LECTURA=literal` en el `.env`.

**Entiende lo que lee**
- Si le preguntan algo en medio de la lectura (o hasta 30 min después), la IA recibe:
  - el texto ya limpio de las páginas cercanas;
  - en qué página va;
  - lo último que leyó.
- Con eso responde a «explica eso», «repite la pregunta 2» o «¿cuál es el diagnóstico?».
- Después, con «sí» o «sigue», retoma donde iba.

**Pruebas** (voz-pc/bot, 10/10)
- Une líneas.
- Órdenes de página.
- El lector prepara la página 2 mientras lee la 1.
- Sin silencio al cambiar de página.
- «para» y «sigue» retoman la misma frase.
