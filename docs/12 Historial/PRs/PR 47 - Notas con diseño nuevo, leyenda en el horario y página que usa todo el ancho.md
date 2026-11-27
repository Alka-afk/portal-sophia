---
tags: [portal-sophia, historial, pr]
pr: 47
fecha: 2026-11-26
estado: publicado
rama: notas-y-ancho
---
↑ [[Historial completo]] · **Temas:** [[Mi semestre]] · [[Diseño, menú y atajos]]
# PR #47: Notas con diseño nuevo, leyenda en el horario y página que usa todo el ancho

> [!info] 2026-11-26 · publicado · rama `notas-y-ancho` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/47)

- **Ancho de verdad**: el límite estaba en `index.css` (`[data-portal-main]`, 80rem y centrado). Ahora es de 105rem y, con el menú encogido, el contenido empieza junto a la barrita del menú y llega casi al borde derecho.
- **Notas rediseñadas**:
  - tarjetas anchas (mínimo 440 px);
  - cabecera con el color de la materia, ícono grande, estado, evaluaciones y exámenes por rendir;
  - **anillo con el promedio**;
  - tres datos (evaluado, llevas y necesitas);
  - **barra por evaluación según su peso**, pintada por nota (a rayas si falta);
  - lista con notas de colores y cuánto aporta cada una;
  - ordenar por lo que más cuesta o por nombre.
- **Horario**: leyenda de materias con horas de la semana (resalta sus clases al pasar el mouse o al tocarla), clases por día y la hora actual marcada al costado.
- **Pruebas**: capturas a 1897 px (contenido de 312 a 1857 px con el menú anclado; tarjetas de 582 px) y tablet oscura. `npm test`, `lint` y `build:web` pasan.
