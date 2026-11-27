---
tags: [portal-sophia, historial, pr]
pr: 48
fecha: 2026-11-26
estado: publicado
rama: optimizar-y-menu
---
↑ [[Historial completo]] · **Temas:** [[Rendimiento]] · [[Diseño, menú y atajos]] · [[Mi semestre]]
# PR #48: El menú ya no tapa el contenido y el portal gasta menos memoria y gráfica

> [!info] 2026-11-26 · publicado · rama `optimizar-y-menu` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/48)

**Antes de empezar** se guardó la rama `respaldo-antes-de-optimizar` en GitHub, con el código tal cual estaba.

- **Menú**: al abrirlo, el contenido se corre y se angosta; al encogerlo, vuelve a su ancho.
- **Animaciones del fondo a saltos chicos** (de 4 a 12 por segundo en vez de 60): se ven igual y los paneles de vidrio se redibujan mucho menos.
- **Reposo**: a los 45 s sin usar la página, con otra ventana encima o con la pestaña escondida, se congela lo decorativo.
- **Pestañas a pedido**: se bajan al acercarse a su botón, no todas al entrar (de 33 a entre 9 y 13 archivos JS).
- **Pomodoro**: ya no se redibuja todo el portal 4 veces por segundo; sus barras dejaron de animarse sin parar.
- **Mi semestre**: solo el reloj cuenta cada segundo.
- **Cartas**: la revisión de respaldo pasa de cada 6 s a cada 60 s, solo con la pestaña a la vista.
- **Spotify**: no pregunta con la pestaña escondida.
- **Medido** (antes → ahora): memoria JS de 10,5 a 7,8 MB; recálculos de diseño en Mi semestre de 164 a 32; procesador en Hub con Pomodoro de 0,67 s a 0,19 s.
- `npm test`, `lint` y `build:web` pasan.
