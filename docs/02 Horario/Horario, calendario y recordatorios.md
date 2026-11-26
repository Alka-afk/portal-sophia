---
tags: [portal-sophia, rama, horario]
---
↑ [[00 Inicio|Inicio]]

> [!tip] Versión nueva
> [[Mi semestre]] junta este horario con el resto (horario, notas y calendario) y le suma edición arrastrando, exámenes con % y material de Cinnabot. Mientras se prueba, esto sigue igual; si se marca «oficial», Cinnabot y Discord leen la versión nueva.

# 📅 Horario, calendario y recordatorios

### 📅 Horario Escolar (`HorarioEscolar.tsx`)
- **Grilla semanal proporcional:** cada clase ocupa su franja real. Por ejemplo, 14:00–18:00 ocupa 4 horas.
- El día de hoy se marca con "HOY".
- Encabezado del semestre: "🇨🇴 Semestre 2026-2 • Medicina Pediátrica", zona horaria de Colombia (UTC-5, `America/Bogota`).
- **Estado en vivo:** "En clase ahora" con la hora de término, barra de progreso y tiempo restante; si no, la próxima clase de hoy o "¡Clases de hoy finalizadas!".
- **Progreso del semestre:** nombre, fechas de inicio y fin, porcentaje y días restantes, editables en "Configurar Semestre". Estados: "Próximo a iniciar ⏳" y "¡Semestre finalizado! 🎉".
- **Agregar o editar clase**, con estos campos:
  - Nombre del ramo y materia base (Semiología, Farmacología, Biología Molecular, Fisiología, Pediatría, Patología u Otra).
  - Día y horas de inicio y fin (HH:MM).
  - Ubicación o aula.
  - Modalidad: clase magistral, laboratorio, práctica clínica / hospital, sesión de estudio o examen / evaluación.
  - Color del bloque e ícono.
- **Restablecer a 14 clases** (el horario predeterminado de Sophia).
- **Subir horario (.html o JSON):** importa clases desde el archivo `horario.html`.
- **Exportar .ICS** para Google Calendar o Apple Calendar. Usa hora local, escapa los caracteres especiales y respeta el formato.
- **Código Nube (Firebase):** el mismo código en el celular, la tablet y el computador; permite subir el horario a la nube y descargarlo.
- **Mi Calendario mensual:** notas y recordatorios por día, con hora y repetición (no se repite, diario, semanal o mensual), "Recordarme en esta pestaña", marcar como completado y eliminar.
- **Próximos recordatorios** (uno por semana).
- **Esta semana:** metas y tareas semanales ("Prioridad Semanal 🌸"), con sugerencias rápidas.
- Botón **"Ver horario.html 📅"**, que cambia a la vista del `horario.html` original dentro del portal.
- Botón ❤️ con un **mensaje cariñoso** aleatorio.

> [!note] Horario predeterminado (14 clases)
> - **Lunes:** Semiología Práctica 06–08 · Farmacología Teoría 09–11 · Biología Molecular 11–13 · Fisiología Teoría 14–18
> - **Martes:** Biología Molecular Laboratorio 07–09 · Fisiología Teoría 2 13–18
> - **Miércoles:** Semiología Práctica 06–08 · Farmacología Teoría 09–11 · Fisiología Teoría 14–18
> - **Jueves:** Semiología Práctica 06–08 · Fisiología Práctica 14–16
> - **Viernes:** Semiología Práctica 06–08 · Biología Molecular 10–12 · Fisiología Teoría 14–18

### `horario.html` — "Horario Sophia ☁️"
- Rediseño propio: estado actual, clases de hoy, vistas Semana / Mes / Calendario y navegación por mes.
- Duración y "en curso" de cada clase. Muestra "Sin clases hoy 🌸 ¡Día libre!" cuando corresponde.
- Comparte el tema `sophia_theme`.

### Exportar .ics
Usa la hora local; antes estaba fija en UTC−5 y las clases salían corridas 1–2 horas en Chile. Escapa los caracteres especiales y respeta el límite de 75 caracteres por línea.

### Google Tasks
### Google Tasks (`lib/googleTasks.ts`)
- Conecta con OAuth y lista, crea, completa y elimina tareas.
- `syncExamToTasks`: convierte exámenes en tareas, validando la fecha.

## Cinnabot y el horario
- **En el chat**, el horario es una fuente con un fragmento «hoy y mañana» que lleva fecha y hora ([[Fuentes de Cinnabot]]).
- **En Discord**, `/horario` (ahora, hoy, mañana, semana, recordatorios) responde con los datos, sin IA. `/cinnabot` entiende «¿qué clase tengo mañana?» ([[Cinnabot en Discord]]).
- **En llamadas**: «Cinnabot, ¿qué clase tengo mañana?» ([[Voz en llamadas de Discord]]).
- **En el modo voz** y en [[Cinnabot 3D]], el horario va en el contexto.

## Cómo llegó a ser así
- **v2**: `horario.html` rediseñado (vista semanal con línea de «ahora», clase en curso, calendario mensual, tema compartido) y `.ics` arreglado.
- [[PR 13 - Cinnabot en Discord horario, notas y búsqueda en las apps|PR #13]]: `/horario` en Discord. Variables `PORTAL_TZ` y `SOPHIA_HORARIO_SPACE` (por defecto `soph-horario-2026-02`).
- [[PR 18 - Clases más estables + arreglos de interfaz para tablet y PC|PR #18]]:
  - El reloj, «Mi Calendario», el chip del semestre y «Restablecer» ya no se parten en dos líneas, y el encabezado ya no se aprieta en tablet vertical.
  - `/horario` usa la zona de Colombia por defecto (antes Chile).
- [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|PR #44]]: nace [[Mi semestre]], que reúne horario y notas (esto queda igual mientras se prueba).

## Datos
En el espacio `soph-horario-2026-02` del proyecto Firebase `horario-dc8c8`: campos `schedule-v1` y `notes-v1`. Ver [[Datos y nube]].

## Pendiente
Los recordatorios solo avisan con la pestaña abierta. Las notificaciones reales están en [[Hoja de ruta]] (fase 4) y en [[Ideas sueltas]].

## Código
`HorarioEscolar.tsx` (`@ts-nocheck`), `HorarioHtmlView.tsx`, `public/horario.html`, `src/lib/firebaseSpaceSync.ts` (ICS e importar horario), `src/lib/googleTasks.ts`, `src/shared/sophiaData.ts` (Discord).
