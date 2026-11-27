---
tags: [portal-sophia, historial, pr]
pr: 46
fecha: 2026-11-26
estado: publicado
rama: semestre-estadisticas
---
↑ [[Historial completo]] · **Temas:** [[Mi semestre]] · [[Diseño, menú y atajos]]
# PR #46: Mi semestre: estadísticas de notas con mascota, tarjeta en vivo al costado y página más ancha

> [!info] 2026-11-26 · publicado · rama `semestre-estadisticas` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/46)

- **Tarjeta «Tus notas»** en el costado de Mi semestre:
  - mascota con un mensaje según cómo va;
  - promedio, materias aprobadas y notas por venir;
  - lo que necesita cada materia para pasar (de la más complicada a la más tranquila);
  - mejor nota, nota a levantar, notas bajo 3,0 y exámenes que pasaron sin nota.
- **La mascota** usa por defecto la imagen que ya tenía el portal (`/cinna.gif`). Se cambia tocándola: sube la imagen a la biblioteca y la guarda en `mascota`.
- **La tarjeta en vivo** (hora de Colombia, clase en curso y la que viene) pasa al costado, así las pestañas y el horario quedan más arriba.
- **Página más ancha**: hasta 1.680 px y con menos margen, para aprovechar el espacio cuando el menú se esconde.
- **Pruebas**: `estadisticas()` en `test/semestre.test.ts` y capturas en 1440, 1920 y tablet oscura. `npm test`, `lint` y `build:web` pasan.
