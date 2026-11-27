---
tags: [portal-sophia, malla, carrera]
---
↑ [[00 Inicio]]
# Malla curricular (Medicina UPB Medellín)

Es la sección **🎓 Malla curricular** del menú. Muestra la carrera completa de Sophia: los 13 semestres de Medicina de la Universidad Pontificia Bolivariana, sede Medellín.

## Qué se ve (desde el PR #53)
- **Portada**:
  - anillo con el **% de la carrera** y los créditos aprobados de 257;
  - asignaturas aprobadas y cursando, y **promedio de carrera** (ponderado por créditos, con las notas que haya puesto);
  - «✨ Se te viene» con las materias del semestre siguiente;
  - **camino de 13 semestres**: completos en verde, el actual late con «aquí ☁️»; tocar uno lleva a su tarjeta.
- **«Voy en el semestre N»** (− / +): marca lo anterior como aprobado (sin tocar las notas) y ese semestre como cursando. Después se ajusta a mano.
- **Herramientas**:
  - áreas con color;
  - «Lo que me falta» (esconde lo aprobado) y buscador;
  - **«Sincronizar con mis notas»**: lo de los semestres archivados en [[Mi semestre]] con nota final ≥ 3,0 queda aprobado con su nota (a lo aprobado sin nota le pone esa nota; lo que tiene nota a mano no se toca), y lo que está en Mi semestre ahora queda cursando.
- **Semestres** en tarjetas (ciclo básico, clínico e internado), con barra de créditos aprobados. Cada asignatura:
  - el **círculo** la pasa de pendiente → cursando → aprobada → pendiente;
  - el **nombre** abre el detalle: estado, **nota final** opcional y «Preguntarle a Cinnabot por esta materia» (abre el chat con la pregunta escrita).
- **Al pie de cada semestre**:
  - **«Llevar a Mi semestre»** agrega sus asignaturas como materias de Mi semestre (con color e ícono, sin duplicar, con o sin humanidades) para poner notas, exámenes y horario. Avisa si Mi semestre ya tiene materias de otro semestre (para archivarlo antes).
  - «✓ Todo aprobado».
- El avance se guarda en la nube (`sophia-malla-v1`, 0,7 s después de cada cambio, con copia en el dispositivo) y entra en los [[Respaldos]].

## Cinnabot
- Sabe en qué semestre va, cuántos créditos lleva, qué cursa, qué le quedó pendiente de antes y qué se le viene. Va en `contextoSophia()` (chat, Discord, voz, 3D, PC; [[Cinnabot aprende de Sophia]]).
- En el chat, la acción **«Mi carrera» (`/malla`, `ver_malla`)** muestra un semestre con el estado de cada materia ([[Chat de Cinnabot]]).

## De dónde salen los datos
Del plan de estudios publicado en https://upb.edu.co/pregrados/medicina-medellin, revisado el 26-11-2026. La página carga los semestres 2 a 13 en acordeones, así que se leyeron con el navegador.

La página dice **247 créditos**, pero la suma de sus asignaturas da **257**. La sección lo indica al pie.

## Código
- `src/shared/malla.ts`: los datos (`MALLA`, `AREAS`, `areaDe`, `ETAPAS`) y el avance (`Progreso`, `marcarHasta`, `resumenCarrera`, `contextoMalla`, `llevarAMiSemestre`, `sincronizarConNotas`).
- `test/malla.test.ts`: datos, avance, contexto de Cinnabot, llevar y sincronizar.
- `src/components/MallaCurricular.tsx`: la sección.
- Registrada en `App.tsx`, `Sidebar.tsx` (grupo Estudio), `AppContext` y la paleta de comandos.
- Se puede esconder desde 🧭 Menú en el panel de admin.

## Pendiente (ideas)
- Prerrequisitos entre materias (la página de la UPB no los publica).
- Que al archivar un semestre en Mi semestre se marque solo en la malla (hoy es con «Sincronizar»).

## Cómo llegó a ser así
- [[PR 52 - Malla curricular de Medicina UPB en su propia sección|PR #52]]: sección nueva con la malla de la UPB.
- [[PR 53 - Malla con avance, Cinnabot sabe en qué va y qué se le viene, y semestres que pasan a Mi semestre|PR #53 Malla con avance: Cinnabot sabe en qué va y qué se le viene, y semestres que pasan a Mi semestre]]: diseño nuevo, marcar lo que lleva y sus créditos, Cinnabot la lee, llevar semestres a Mi semestre y sincronizar con las notas.
