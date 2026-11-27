---
tags: [portal-sophia, historial, pr]
pr: 45
fecha: 2026-11-26
estado: publicado
rama: encabezado-y-horario
---
↑ [[Historial completo]] · **Temas:** [[Diseño, menú y atajos]] · [[Mi semestre]] · [[Panel de Ale y actividad compartida]]
# PR #45: Encabezado que se esconde, horario más lindo con hora de Colombia y botones del menú desde el panel

> [!info] 2026-11-26 · publicado · rama `encabezado-y-horario` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/45)

**Encabezado automático** (`EncabezadoAuto.tsx`)
- La barra de arriba (Portal Médico Sophia, Buscar, Pomodoro…) se desliza hacia arriba sola.
- Una pestañita transparente arriba al centro la vuelve a bajar con una animación de resorte.
- No se esconde mientras el mouse o el foco están encima.
- La pestañita muestra 💌 y ⏱️ cuando hay carta o Pomodoro.

**Panel de admin → 🧭 Menú** (`MenuPanel.tsx` y `src/lib/portalAjustes.ts`)
- Se apaga cualquier botón del menú y desaparece del menú lateral, la barra del celular, Buscar y el atajo Alt.
- Ahí también se apaga el encabezado automático.
- Se guarda en la nube (`sophia-portal-ajustes-v1`), vale para todos los dispositivos y queda en los respaldos.

**Mi semestre**
- Tarjeta en vivo con el reloj de Colombia, la clase en curso con su barra y el tiempo que queda, qué viene después (aunque sea mañana o el lunes), las clases de hoy y «tu hora» si se abre desde Chile.
- Todo el semestre pasa a la hora de Colombia.
- Grilla nueva:
  - lunes a sábado, con domingo opcional;
  - días como píldoras y franjas de hora;
  - bloques con degradado, ícono, lugar y tipo;
  - «Ahora» destacado y las clases que ya pasaron más tenues;
  - «Día libre» y total de clases y horas de la semana;
  - clases que se cruzan, lado a lado.

**Pruebas**
- `test/semestre.test.ts` suma los carriles.
- e2e en PC y tablet oscura: el encabezado se esconde a los 6 s y vuelve con la pestañita; Horario Escolar y Calculadora ocultos desde la nube; tarjeta en vivo «en clase ahora».
- `npm test`, `lint` y `build:web` pasan.
