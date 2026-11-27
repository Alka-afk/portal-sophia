---
tags: [portal-sophia, historial, pr]
pr: 55
fecha: 2026-11-27
estado: publicado
rama: juego-nubes
---
↑ [[Historial completo]] · **Temas:** [[Sorpresa en mantención]]
# PR #55: Juego 3D de nubes (prototipo): islas, cámara inclinada fija y la Nubecita

> [!info] 2026-11-27 · publicado · rama `juego-nubes` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/55)

Ale pidió un juego de plataformas en 3D (en el espíritu de Mario, Kirby o Crash) con three.js, sobre nubes, con cámara fija que no gira. Primero se hizo de lado; Ale aclaró que quería un **escenario 3D con la cámara arriba y un poco inclinada**, y se rehízo así.

- La pantalla «En mantención» ahora termina de cargar y muestra «🔨 Entrar de todos modos».
- **Nivel «Valle de Nubes»**: 16 islas (normales, móviles, que se caen y de rebote), 43 estrellas, 5 Nubarrones, 3 puntos de guardado y un corazón como meta.
- **La Nubecita** (personaje original):
  - corre en 3D, salta, hace doble salto y planea;
  - se estira y se aplasta, y tiene sombra.
- **Cámara** arriba e inclinada, siempre con el mismo ángulo; en celular vertical sube más.
- **Controles**:
  - teclado: flechas o WASD, Espacio y Esc;
  - joystick y botón de salto táctiles.
- Física en pasos chicos, para que no vaya en cámara lenta en equipos lentos. El juego se carga solo al entrar.
- Dependencia de desarrollo: `@types/three`.
- **Pruebas en el navegador**:
  - se puede pararse en cada isla;
  - la meta funciona;
  - en PC y en celular no hay errores.
- `npm test`, `lint` y `build:web` pasan.
