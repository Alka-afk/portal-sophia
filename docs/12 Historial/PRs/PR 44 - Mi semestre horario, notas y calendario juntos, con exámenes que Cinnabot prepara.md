---
tags: [portal-sophia, historial, pr]
pr: 44
fecha: 2026-11-26
estado: publicado
rama: mi-semestre
---
↑ [[Historial completo]] · **Temas:** [[Mi semestre]] · [[Horario, calendario y recordatorios]] · [[Calculadora y notas]] · [[Sección Preguntas]] · [[Cinnabot en Discord]]
# PR #44: Mi semestre: horario, notas y calendario juntos, con exámenes que Cinnabot prepara

> [!info] 2026-11-26 · publicado · rama `mi-semestre` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/44)

Sección nueva **🗓️ Mi semestre** (en prueba, al lado de lo viejo). Junta el horario, la calculadora y el calendario en un solo documento, con las materias como hilo.

**Horario**
- Arrastrar para cambiar de día y hora (cada 15 min).
- Estirar o acortar desde arriba y desde abajo.
- Tocar un espacio vacío para agregar una clase.
- Editor de cada bloque:
  - materia o una nueva, detalle, lugar, día, horas y tipo;
  - color propio o el de la materia;
  - **«No hay esta semana»**, duplicar y quitar.
- Avisa si dos clases chocan. Se navega por semanas, con la línea de «ahora».

**Notas**: tarjetas por materia con promedio, estado y lo que necesita para el 3,0, más evaluaciones editables. Con 📅 una evaluación pasa a ser examen. La escala se configura.

**Calendario**: mes con exámenes y recordatorios. Al agregar algo pregunta si es un examen:
- materia (o una nueva);
- cuál evaluación (una de las notas o una nueva con su %);
- hora y qué entra.

**Cinnabot prepara los exámenes** desde 7 días antes:
- el primer día, una guía y el banco «📅 Prep» en Preguntas;
- cada día, preguntas nuevas sin repetir.

Usa las fichas de la biblioteca de esa materia. Si no hay, busca en Europe PMC, y si tampoco, usa lo que sabe. Se dispara al abrir la sección y cada noche (`cinnabot-nocturno`). En la sección están los botones Practicar, Guía, ＋ Más y Preparar ahora.

**Traer lo de antes**: un botón importa las clases, los recordatorios y las notas del perfil de Sophia. Solo lee, no duplica y saca el detalle del nombre de cada clase.

**Oficial**: en Ajustes. Desde ahí `/horario`, `/notas`, el chat, la voz y el resumen leen Mi semestre.

**Técnico**
- `src/shared/semestre.ts` y `semestreEstudio.ts`.
- Ruta `/api/semestre/preparar` (NDJSON, en la Edge Function y en Express).
- `sophiaData.semestreOficial()`.
- Documentos `sophia-semestre-v1` y `sophia-semestre-estudio-v1`, incluidos en los respaldos.
- Preguntas abre un banco con `sessionStorage "preguntas:abrir"`.

**Pruebas**
- `test/semestre.test.ts` (10 casos).
- e2e con la nube simulada:
  - importar;
  - arrastrar Farmacología del lunes al martes y 1 h después;
  - estirarla 1 h;
  - color y «no hay esta semana»;
  - clase nueva en un espacio vacío con una materia nueva;
  - examen desde el calendario (materia, 25 % y temas) → Cinnabot pide el material con el mismo id;
  - marcarlo oficial;
  - tablet en modo oscuro.
- `npm test`, `lint` y `build:web` pasan.
