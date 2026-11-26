---
tags: [portal-sophia, historial, pr]
pr: 5
fecha: 2026-11-08
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Respaldos]] · [[Panel de Ale y actividad compartida]]
# PR #5: Respaldos de la nube 🛟 (cada 3 días + restaurar desde el panel de admin)

> [!info] 2026-11-08 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/5)

- Respaldo automático cada 3 días (función programada de Netlify, solo corre en la versión publicada) y botón «Respaldar ahora».
- Panel de admin → 🛟 Respaldos: lista con fecha y contenido; abrir uno muestra qué cambió («3 en el respaldo · 1 ahora») y se elige qué restaurar.
- Antes de restaurar se guarda un respaldo «antes de restaurar» (se puede deshacer).
- Los dispositivos respetan la restauración (marca restauradoEn), aunque tuvieran cambios sin subir.
