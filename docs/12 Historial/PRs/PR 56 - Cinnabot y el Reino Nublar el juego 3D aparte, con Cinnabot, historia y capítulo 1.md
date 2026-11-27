---
tags: [portal-sophia, historial, pr]
pr: 56
fecha: 2026-11-27
estado: publicado
rama: juego-reino-nublar
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]] · [[Sorpresa en mantención]] · [[Pruebas y CI]]
# PR #56: Cinnabot y el Reino Nublar: el juego 3D aparte, con Cinnabot, historia y capítulo 1

> [!info] 2026-11-27 · publicado · rama `juego-reino-nublar` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/56)

Ale pidió dos cosas.

**1. Que no se pueda ver todavía.** El juego se arma aparte y se conecta al botón cuando esté terminado.
- «En mantención» ya no abre nada: la barra se queda en 99 %.
- Se borró el prototipo de `src/components/sorpresa/juego/` y sus estilos.
- El juego vive en `juego3d/`, un proyecto Vite aparte:
  - `npm run juego` lo abre en http://localhost:5180;
  - `npm run build:juego` lo arma en `juego3d/dist/`;
  - no es parte de `build:web`, así que no se publica.

**2. Un juego de verdad**, inspirado en Astro Bot y Super Mario Odyssey, con Cinnabot de protagonista y una historia.
- **Historia**:
  - el Barón Granizo quiere conquistar el **Reino Nublar**: encerró a Copito, Brisa, Gotita, Pompón y Lucero y robó los Cristales Arcoíris;
  - Cinnabot despierta con **patitas nuevas** para traerlos de vuelta;
  - hay pantalla de título, historia en 4 páginas y tarjeta de capítulo.
- **Movimientos**:
  - de Astro Bot: salto, planeo con las **orejas hélice** (sus chispas dañan), golpe y giro cargado;
  - de Odyssey: triple salto, voltereta, salto largo, Bomba de nube y salto bomba.
- **Capítulo 1 · Pradera Pompón**:
  - 3 Cristales Arcoíris (uno pide salto largo, otro bajo una marca X y el último lo deja el jefe);
  - 5 Nubotines en jaulas;
  - monedas (también en cajas, árboles y enemigos), corazones y 3 banderas;
  - 11 letreros que enseñan cada movimiento.
- **Enemigos**: Nubarrón (persigue), Chispín (pincha) y Granicero (lanza granizo con aviso).
- **Jefe Capitán Trueno**:
  - salta y suelta ondas que hay que saltar;
  - queda mareado y ahí se le pega;
  - con 3 golpes cae y Copito queda libre;
  - si Cinnabot pierde, el jefe vuelve a empezar.
- **Cinnabot**:
  - el modelo de la app de clases con su cara animada y **patas nuevas**;
  - toon con contorno y animaciones procedurales para cada movimiento.
- **Cámara** más lejos, fija en ángulo, que sigue la altura del suelo.
- **Gráficos**:
  - sombreado toon y sombras;
  - pasto y flores que se mecen y se apartan al pasar;
  - mar de nubes y la Fortaleza Tormenta con relámpagos al fondo.
- **Sonido** sintetizado y musiquita.
- **Controles**: teclado, táctil (palanca y 3 botones) y control de consola. Hay modo liviano automático.
- **Prueba nueva**: `test/juego.test.ts` simula a Cinnabot y comprueba que:
  - el camino principal se puede hacer;
  - cada secreto pide su movimiento;
  - todo está sobre su isla.
- **Pruebas en el navegador**:
  - golpe, pisotón y giro;
  - cajas y jaulas;
  - la marca X revela su cristal;
  - el jefe pierde sus 3 vidas y deja su cristal;
  - el final con Copito;
  - la vista de celular.
- Documentación: nota nueva [[Cinnabot y el Reino Nublar (juego 3D)]] y actualizadas [[Sorpresa en mantención]], [[Extras para Sophia]], [[Arquitectura]], [[Mapa de archivos]] y [[Pruebas y CI]].
- `npm test`, `lint` y `build:web` pasan.
