---
tags: [portal-sophia, horario, notas, semestre]
estado: prueba
---
↑ [[Horario, calendario y recordatorios]] · [[Calculadora y notas]]
# 🗓️ Mi semestre (horario + notas + calendario)

**Qué es:** una sección nueva que junta el horario, la calculadora de notas y el calendario en **un solo lugar y una sola fuente de datos**. Las materias son el hilo: cada clase del horario y cada evaluación de las notas cuelgan de una materia, con su color e ícono. Se armó como **prueba**: el [[Horario, calendario y recordatorios|horario]] y la [[Calculadora y notas|calculadora]] de antes siguen iguales hasta que se marque esta como oficial.

## Cómo se ve
- **Encabezado:** nombre del semestre, avance con los días que quedan, promedio general, el próximo examen y si ya se guardó.
- **Pestañas:** Horario · Notas · Calendario.
- **Costado** (desde el PR #46 también lleva la tarjeta en vivo, así el horario queda más arriba):
  - **Hoy**: la clase en curso con su barra, la próxima clase y la lista del día.
  - **Exámenes que vienen**: cada examen con lo que necesita para aprobar y el material que preparó Cinnabot.
- Usa la paleta de la página (cielo → rosa, vidrio, tarjetas `materia-card`) y 9 colores suaves para las materias: Cielo, Rosa, Lila, Menta, Durazno, Limón, Coral, Agua e Índigo. Funciona en modo oscuro y en tablet.

## Tus notas (estadísticas)
En el costado, debajo de los exámenes:
- **Mascota** con un mensaje según cómo va el semestre: «¡Vas volando!», «Ánimo: Patología necesita un empujoncito 💪», «¡Todas aprobadas!»… Por defecto usa la imagen que ya tenía el portal (`/cinna.gif`). **Tocándola se cambia** por otra (PNG, JPG, WebP o GIF de hasta 3 MB, que se sube a la biblioteca de imágenes y queda en `mascota`).
- **Promedio general**, **materias aprobadas** (las que ya aseguraron el 3,0) y **notas por venir**.
- **Para pasar**: cada materia, de la más complicada a la más tranquila, con su promedio, una barra hacia el 3,0 y lo que necesita en el % que falta (o «✓ ya aprobada», «sin notas», «necesitarías más de 5,0»).
- **Datos sueltos**: mejor nota, la nota a levantar, cuántas notas van y cuántas bajo 3,0, y los exámenes que ya pasaron y no tienen nota.

## En vivo (hora de Colombia)
En el costado (antes iba arriba), una tarjeta con lo mismo que tenía el horario original:
- **reloj de Colombia (UTC−5)**, con segundos y la fecha, y «tu hora» si el portal se abre desde otro país (Chile);
- **en clase ahora**: materia, lugar, barra de avance, a qué hora termina, cuánto queda y qué viene después;
- si no hay clase: **la próxima** (hoy, mañana o el día que toque) y en cuánto empieza, o «¡Clases de hoy terminadas!» o «Hoy no tienes clases»;
- las clases de hoy como fichas, con las que ya pasaron tachadas.

Todo el semestre usa la hora de Colombia: el día de hoy, la línea de «ahora» y los exámenes que tocan, aunque se abra desde Chile.

## Horario
- Lunes a **sábado** siempre; domingo con un interruptor (o solo, si hay clases ese día).
- Diseño: días como píldoras (hoy con degradado cielo→rosa), franjas de hora alternadas, bloques redondeados con degradado de su color, ícono, detalle, horario, 📍 lugar y tipo. «Ahora» va con borde rosa y se ven más tenues las clases que ya pasaron hoy. Los días sin clases dicen «Día libre 🌸», la línea de «ahora» lleva la hora y arriba se ve cuántas clases y horas hay en la semana.
- Las clases que se cruzan el mismo día van **lado a lado** (`carriles()`), no encima.
- **Arrastrar** un bloque cambia su día y su hora (cada 15 min).
- **Tiradores** arriba y abajo para estirarlo o acortarlo.
- **Tocar un espacio vacío** agrega una clase ahí. **Tocar un bloque** lo edita: materia (o una nueva), detalle (Teoría, Práctica…), lugar, día, horas, tipo, color propio o el de la materia, **«No hay esta semana»**, duplicar y quitar.
- Las semanas sin clase se guardan por lunes (`saltar`), y el bloque se ve punteado esa semana. Se navega por semanas.
- **Leyenda de materias** arriba, con las horas de cada una en la semana: al pasar el mouse (o tocar) una materia, sus clases se destacan y las demás se apagan.
- Cada día dice cuántas clases tiene (o «libre»), y la hora actual se marca en rosado al costado.
- Avisa si una clase choca con otra. Sábado y domingo se muestran si hay clases o si se pide.
- Los exámenes aparecen como etiqueta en el día que tocan.

## Notas
Tarjetas anchas (mínimo 440 px, dos o tres por fila según la pantalla), ordenadas por **lo que más cuesta primero** o **por nombre**:
- **Cabecera** con el color de la materia: ícono grande (tocarlo cambia nombre, color e ícono), nombre completo, estado (vas bien, hay que apretar, no alcanza el 3,0, aprobada 🎉), cuántas evaluaciones tiene y cuántos exámenes faltan por rendir, y un **anillo** con el promedio.
- **Tres datos**: % evaluado, cuánto lleva hacia el 3,0 y **qué necesita** en lo que falta (o «✓ asegurada»).
- **Barra de evaluaciones**: un tramo por evaluación según su peso. Va pintada según su nota (verde si pasa holgado, menta si pasa, ámbar si está cerca, rosa si no) y a rayas si aún no tiene nota. Avisa si los % no suman 100.
- **Lista para editar**: nombre, peso (%) y nota, que se pinta según su valor. Muestra cuánto **aporta** cada nota, y con 📅 se le pone fecha (pasa a ser examen). La ✕ aparece al pasar el mouse.
- Al final: «＋ Evaluación», editar materia (🎨) y quitar materia.
- Escala configurable en Ajustes (por defecto, de 1,0 a 5,0, y se aprueba con 3,0).
- **Mover a gusto** (PR #51): con el asa ⠿ se arrastran las materias (queda el orden «Mi orden») y cada evaluación, con mouse o con el dedo. Una evaluación también se puede soltar en otra materia.
- **Archivar** (PR #51):
  - «Archivar semestre» guarda todas las materias con sus notas y su horario con el **número de semestre** (lo propone según Ajustes → N.º semestre o el último archivado). «Mi semestre» queda vacío para el siguiente, que se llama «Semestre N+1»; se quedan los recordatorios que vienen.
  - En cada materia, 📦 la archiva sola en el semestre que elijas.
  - Abajo, «Semestres archivados» muestra cada uno con su promedio y la nota de cada materia. «Traer de vuelta» lo restaura.
## Calendario y exámenes
- Mes con los exámenes (del color de su materia) y los recordatorios. Al tocar un día se ve su lista.
- **Agregar a este día** pregunta primero: **🔔 Recordatorio** o **📝 Examen o evaluación**.
  - **Recordatorio**: texto, hora y si se repite (diario, semanal o mensual).
  - **Examen**: ¿de qué materia? (una que ya existe o una nueva), ¿cuál evaluación? (una que ya está en las notas y no tiene fecha, o una nueva con su **%**), hora y **qué entra** (opcional, ayuda a Cinnabot). Queda en las notas con su fecha.

## Cinnabot prepara cada examen
Desde **7 días antes** de cada examen (sin nota todavía):
- **Primer día**: una **guía** (qué entra, lo más preguntable y un plan día a día hasta el examen) y un banco **«📅 Prep: Parcial 2 · Farmacología»** en [[Sección Preguntas]], con 8 preguntas.
- **Cada día siguiente**: 5 preguntas nuevas en el mismo banco, sin repetir.
- **De dónde saca el material**:
  1. Las fichas de la [[Biblioteca de documentos]] de esa materia (por materia y por los temas del examen).
  2. Si no hay nada suyo, busca en la [[Biblioteca médica pública]] (Europe PMC).
  3. Si tampoco hay nada, usa lo que sabe Cinnabot.

  Abajo de cada examen se ve de dónde salió.
- **Cuándo se arma**: al abrir «Mi semestre» (hasta 3 exámenes) y cada noche con `cinnabot-nocturno` (1, por el límite de tiempo de las funciones programadas). Como mucho una vez al día por examen.
  - **«✨ Preparar ahora»** lo arma antes.
  - **«＋ Más»** suma preguntas.
  - **«▶ Practicar»** abre el banco.
  - **«📋 Guía»** muestra la guía.
- Si la IA falla, queda el motivo y se reintenta. Lo ya armado no se pierde.
- El resumen de la noche en Discord avisa: «📚 Te dejé preguntas nuevas para …» ([[Cinnabot aprende de Sophia]]).

## Traer lo de antes y hacerlo oficial
- **«Traer mi horario y mis notas»** lee las clases y el calendario del espacio de la nube, y las notas del perfil de Sophia en la calculadora (proyecto `promedio`).
  - Solo lee: no cambia nada de lo viejo.
  - Respeta colores y tipos, saca el detalle del nombre («Fisiología Teoría» → materia Fisiología, detalle Teoría) y elige íconos por nombre.
  - Se puede repetir sin duplicar.
- **Ajustes → «Usar como mi horario y mis notas oficiales»**: desde ahí `/horario`, `/notas`, el chat, la voz, el 3D y el resumen de la noche leen «Mi semestre»:
  - las clases de esa semana;
  - los exámenes como recordatorios;
  - las notas calculadas.

  Sin marcarlo, siguen leyendo lo viejo.

## Datos
En Firestore (proyecto del horario, `spaces`):
- `sophia-semestre-v1`: todo el semestre, con `materias`, `clases`, `evaluaciones` (con `fecha`, son exámenes), `recordatorios`, `escala` y `oficial`. Se guarda solo, 0,7 s después de cada cambio, y se vuelve a leer al volver a la pestaña.
- `sophia-semestre-estudio-v1`: lo que preparó Cinnabot por examen (banco, guía, días, fuentes). Va aparte para que el servidor no pise lo que Sophia está editando.
- Desde la [[Malla curricular]], «Llevar a Mi semestre» agrega las materias de un semestre de la carrera (PR #53).
- `sophia-semestre-archivo-v1`: los semestres archivados (`numero`, `nombre`, `materias`, `evaluaciones`, `clases`, `escala`).

Los tres entran en los [[Respaldos]] (grupo 🗓️). La variable `PORTAL_SEMESTRE=off` hace que Discord y Cinnabot ignoren «Mi semestre» (las pruebas la usan).

## Pendiente
- Recordatorios con notificación aunque el portal esté cerrado: va con el APK ([[Hoja de ruta]], fase 4).
- Exportar a .ics desde aquí.
- Si se vuelve la sección principal, retirar el horario y la calculadora viejos (y `semestre.html` / `horario.html`).

## Cómo llegó a ser así
- Idea del 26-11-2026: rehacer horario y calculadora juntos, sincronizados, con un horario fácil de editar y exámenes que Cinnabot ayuda a preparar.
- [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|PR #44]]: primera versión (prueba, junto a lo viejo).
- [[PR 45 - Encabezado que se esconde, horario más lindo con hora de Colombia y botones del menú desde el panel|PR #45]]: tarjeta en vivo con la hora de Colombia, sábado fijo, diseño nuevo de la grilla y clases que se cruzan lado a lado.
- [[PR 46 - Mi semestre estadísticas de notas con mascota, tarjeta en vivo al costado y página más ancha|PR #46]]: tarjeta «Tus notas» con mascota y estadísticas; la tarjeta en vivo pasa al costado y el horario sube.
- [[PR 47 - Notas con diseño nuevo, leyenda en el horario y página que usa todo el ancho|PR #47]]: notas con diseño nuevo (anillo, barra por evaluación, notas de colores, ordenar), leyenda de materias en el horario.
- [[PR 51 - Cinnabot enseña como profesora con esquemas animados, y notas que se mueven y se archivan por semestre|PR #51]]: mover materias y notas arrastrando, archivar el semestre (o una materia) con su número y verlo después.

## Código
- `src/shared/semestre.ts`: modelo, cálculos, calendario, importar y vista para Discord.
- `src/shared/semestreEstudio.ts`: preparación de exámenes y ruta `/api/semestre/preparar`.
- `src/components/semestre/`: `MiSemestre`, `HorarioSemana`, `Notas`, `Calendario`, `Piezas`.
- `src/lib/semestreImportar.ts`.
- `src/shared/sophiaData.ts` (`semestreOficial`).
- Pruebas: `test/semestre.test.ts`.
