---
tags: [portal-sophia, historial, pr]
pr: 53
fecha: 2026-11-26
estado: publicado
rama: malla-progreso
---
↑ [[Historial completo]] · **Temas:** [[Malla curricular]] · [[Cinnabot aprende de Sophia]] · [[Mi semestre]]
# PR #53: Malla con avance, Cinnabot sabe en qué va y qué se le viene, y semestres que pasan a Mi semestre

> [!info] 2026-11-26 · publicado · rama `malla-progreso` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/53)

Ale pidió que Cinnabot lea la malla y entienda en qué va Sophia y qué se le viene, poder llevar semestres a la calculadora de notas, marcar lo que lleva con sus créditos, y un diseño más lindo.

- **Avance** guardado en la nube (`sophia-malla-v1`):
  - pendiente / cursando / aprobada (con nota opcional) por asignatura;
  - «Voy en el semestre N» marca lo anterior y lo actual;
  - créditos aprobados, % de la carrera y promedio ponderado.
- **Cinnabot**:
  - `contextoMalla()` va en `contextoSophia()`: semestre, créditos, qué cursa, qué le quedó pendiente y qué se le viene;
  - acción `ver_malla` (`/malla`) con tarjeta en el chat;
  - «Preguntarle a Cinnabot por esta materia» abre el chat con la pregunta escrita.
- **Llevar a Mi semestre**: agrega las asignaturas de un semestre como materias (sin duplicar, con o sin humanidades).
- **Sincronizar con mis notas**: aprobadas (con nota) desde los semestres archivados y cursando desde Mi semestre.
- **Diseño nuevo**:
  - portada con anillo de avance, datos y «se te viene»;
  - camino de 13 semestres;
  - semestres en tarjetas con barra de créditos y asignaturas con círculo de estado;
  - detalle en ventana.
- **Pruebas**:
  - `test/malla.test.ts` (5 casos) y un caso en `agente.test.ts`;
  - prueba en el navegador: sincronizar, marcar, nota, llevar a Mi semestre y guardar en la nube;
  - `npm test`, `lint` y `build:web` pasan.
