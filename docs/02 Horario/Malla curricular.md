---
tags: [portal-sophia, malla, carrera]
---
↑ [[00 Inicio]]
# Malla curricular (Medicina UPB Medellín)

Es la sección **🎓 Malla curricular** del menú. Muestra la carrera completa de Sophia: los 13 semestres de Medicina de la Universidad Pontificia Bolivariana, sede Medellín.

## Qué se ve
- **Encabezado**: 13 semestres, 257 créditos (la suma de las asignaturas), 66 asignaturas y una barra con el peso de cada área.
- **«Voy en el semestre N»** (con − y +): marca con ✓ los semestres anteriores, resalta el actual con «ESTÁS AQUÍ ☁️» y muestra los créditos aprobados y el % de la carrera.
  - Se guarda en el dispositivo (`localStorage` `malla:actual`).
  - Si no se ha elegido, toma el N.º de semestre de [[Mi semestre]].
- **Áreas** con color:
  - 🧬 ciencias básicas;
  - 🩺 clínica;
  - 🌎 salud pública;
  - 📜 humanidades y ética;
  - 🔬 investigación;
  - 🏥 internado.

  Tocar una deja resaltadas solo sus asignaturas. También hay un buscador.
- **La malla**:
  - una columna por semestre, agrupadas en ciclo básico (1–4), ciclo clínico (5–11) e internado (12–13);
  - cada asignatura es una tarjeta del color de su área, más alta cuantos más créditos tiene;
  - tocarla muestra su semestre, créditos y área;
  - en PC se recorre de lado (flechas ‹ ›) y al abrir queda a la vista el semestre actual;
  - en celular, los semestres van uno debajo del otro.

## De dónde salen los datos
Del plan de estudios publicado en https://upb.edu.co/pregrados/medicina-medellin, revisado el 26-11-2026. La página carga los semestres 2 a 13 en acordeones, así que se leyeron con el navegador.

La página dice **247 créditos**, pero la suma de sus asignaturas da **257**. La sección lo indica al pie.

## Código
- `src/shared/malla.ts`: los datos (`MALLA`, `AREAS`, `areaDe`, `ETAPAS`). Están en `shared` para que Cinnabot también los pueda usar.
- `src/components/MallaCurricular.tsx`: la sección.
- Registrada en `App.tsx`, `Sidebar.tsx` (grupo Estudio), `AppContext` y la paleta de comandos.
- Se puede esconder desde 🧭 Menú en el panel de admin.

## Pendiente (ideas para lo que sigue)
- Unir la malla con Mi semestre: las materias del semestre actual y sus notas, y cuáles ya se aprobaron con qué nota.
- Que Cinnabot use la malla (qué viene después, de qué materias depende cada una, etc.).

## Cómo llegó a ser así
- [[PR 52 - Malla curricular de Medicina UPB en su propia sección|PR #52]]: sección nueva con la malla de la UPB.
