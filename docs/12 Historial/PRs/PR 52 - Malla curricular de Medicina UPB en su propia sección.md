---
tags: [portal-sophia, historial, pr]
pr: 52
fecha: 2026-11-26
estado: publicado
rama: malla-curricular
---
↑ [[Historial completo]] · **Temas:** [[Malla curricular]]
# PR #52: Malla curricular de Medicina UPB en su propia sección

> [!info] 2026-11-26 · publicado · rama `malla-curricular` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/52)

Ale pidió traer la malla curricular de la página de la UPB (Medicina, Medellín) a una sección del portal, con diseño bonito, para después hacer cosas con ella.

- Datos de los 13 semestres y 66 asignaturas en `src/shared/malla.ts`, con su área y créditos. Se leyeron con el navegador porque la página los carga en acordeones.
- Sección **🎓 Malla curricular**:
  - encabezado con totales y barra por área;
  - «Voy en el semestre N» con avance en créditos;
  - filtros por área y buscador;
  - columnas por semestre agrupadas por ciclo, con tarjetas de color y alto según los créditos;
  - detalle al tocar una asignatura;
  - en celular, los semestres van en lista.
- La página anuncia 247 créditos, pero la suma da 257; se dice al pie.
- Probado en PC, tablet oscura y celular. `npm test`, `lint` y `build:web` pasan.
