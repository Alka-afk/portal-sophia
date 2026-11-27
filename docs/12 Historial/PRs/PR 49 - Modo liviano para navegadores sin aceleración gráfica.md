---
tags: [portal-sophia, historial, pr]
pr: 49
fecha: 2026-11-26
estado: publicado
rama: modo-liviano
---
↑ [[Historial completo]] · **Temas:** [[Rendimiento]] · [[Diseño, menú y atajos]]
# PR #49: Modo liviano para navegadores sin aceleración gráfica

> [!info] 2026-11-26 · publicado · rama `modo-liviano` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/49)

Ale usa el navegador con la aceleración gráfica apagada, y el PR #48 casi no se notaba ahí. Se midió el procesador con la aceleración apagada (con trazas de Chrome) y se armó el **modo liviano**. Se activa solo cuando no hay aceleración, y también se puede forzar en 🧭 Menú.

- Paneles de vidrio y aurora sin desenfoque en vivo (diferencia de 1 a 2 tonos de 255).
- Animaciones infinitas con un reloj de 15 cuadros por segundo (mismo recorrido y velocidad).
- GIF al mismo ritmo (`ImagenAnimada`).
- Reflejo del mouse como círculo que se desplaza.
- Sombra de las tarjetas sin animar al pasar el mouse.
- **Resultados**: quieto, de ~105 % a 23–34 % de un núcleo; moviendo el mouse, de 124–138 % a 58–84 %; desplazando, de 109–128 % a 39–78 %. En el Hub, de ~105 % a 25–30 %.
- Con aceleración no cambia nada. En modo «Nunca» se ve y funciona como antes.
- `npm test`, `lint` y `build:web` pasan.
