---
tags: [portal-sophia, historial, pr]
pr: 54
fecha: 2026-11-27
estado: publicado
rama: sorpresa-mantencion
---
↑ [[Historial completo]] · **Temas:** [[Sorpresa en mantención]]
# PR #54: Botón sorpresa rojo y pantalla «En mantención» (antesala del juego 3D)

> [!info] 2026-11-27 · publicado · rama `sorpresa-mantencion` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/54)

Ale quiere preparar una sorpresa: un juego 3D dentro del portal. Primer paso: un botón rojo que parpadea con un «?» y, al tocarlo, una pantalla blanca «En mantención» con conos y cosas de obra.

- Botón rojo con «?» y parpadeo en el encabezado, junto a Pomodoro.
- `sorpresa/Mantencion.tsx`: pantalla blanca a pantalla completa con:
  - cintas de obra que se deslizan;
  - un casco que flota;
  - el título a rayas;
  - una barra «cargando» que no termina;
  - conos y una barrera que caen y se bambolean.
- Se cierra con «Volver» o con Escape. Se carga solo al tocar el botón.
- Probado en PC y celular. `npm test`, `lint` y `build:web` pasan.
