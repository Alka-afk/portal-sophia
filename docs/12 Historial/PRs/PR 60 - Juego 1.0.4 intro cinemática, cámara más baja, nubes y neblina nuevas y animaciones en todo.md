---
tags: [portal-sophia, historial, pr]
pr: 60
fecha: 2026-12-03
estado: abierto
rama: juego-cine
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]]
# PR #60: Juego 1.0.4: intro cinemática, cámara más baja, nubes y neblina nuevas y animaciones en todo

> [!info] 2026-12-03 · abierto · rama `juego-cine` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/60)

Ale pidió:
- la versión del juego en el menú;
- una cámara que no sea tan estática ni tan desde arriba (con giros según dónde mira, 5 a 10° más baja);
- gráficos con más vida (se veían apagados, «como si no tuviese shaders, efectos ni partículas»);
- otras nubes, con neblina alrededor de las islas;
- animaciones que se noten en todo;
- la introducción como cinemática animada en vez de texto.

Sale de la rama del [[PR 59 - Juego AAA Cinnabot flotante, fortaleza de verdad, sin neblina, cañones de nube e Isla Arcoíris|PR #59]], así que también lo incluye.

**Versión**
- `juego3d/src/version.ts` dice **1.0.4** (una versión por PR del juego: el #56 fue la 1.0.0).
- Se ve en el título y en la pausa.

**Cinemática de la introducción** (`cinematica.ts`, ~38 s, se salta con «Saltar», Enter o Esc)
- Seis tomas con cámara que se mueve, franjas de cine y subtítulos cortos.
- Primero la ronda de amigos bajo los Cristales Arcoíris; después cae la noche y Cinnabot se duerme.
- Llega el **Barón Granizo** (nubarrón gigante con corona de hielo) con relámpagos, granizo y lluvia, y cambia la música.
- Caen jaulas sobre los amigos y los cristales suben en espiral.
- Amanece, Cinnabot despierta solo, enciende el propulsor y mira la Fortaleza Tormenta.
- Al terminar o saltarla, el cielo, las luces, la música y la cámara vuelven a la normalidad.

**Cámara**
- Unos 8° más baja (~39°), con más horizonte.
- Gira hasta ±12° hacia donde mira Cinnabot.
- Se mece apenas y abre el lente con la velocidad.

**Nubes y neblina** (`nubes.ts`)
- Las bolas de nube se cambiaron por copos dibujados (sprites ordenados por distancia) con luz arriba, sombra lila abajo y borde plateado.
- Dos velos de neblina con ruido animado entre las islas.
- Un anillo de neblina en la panza de cada isla grande.
- Cielo más intenso (azul lila abajo, que da profundidad entre las nubes).

**Más vida**
- Más saturación y contraste, bloom un poco más fuerte y rayos de sol más marcados.
- Brillitos que titilan en el aire y ráfagas de viento que recorren el pasto como olas.

**Animaciones**
- Árboles que se mecen, respiran, se sacuden al pasar y sueltan hojitas.
- Casitas que respiran, con copete que rebota, humito, y que rebotan al pegarles.
- Letreros con saltito de resorte.
- Cinnabot se estira y aplasta más; el propulsor suelta chorro y anillo al saltar; las caídas fuertes dejan un anillo; el puñetazo deja una estela.
- Los golpes que conectan sueltan estrellitas, destello, anillo y temblor.
- Los textos flotantes ya no se cortan si son largos.

**Gráficos como la imagen de referencia** (segunda parte)

Ale mandó una ilustración de cómo quería que se viera y aclaró que antes solo habían cambiado las nubes. Se rehízo el aspecto del mundo:
- **Islas de roca**: las de pasto flotan sobre una roca en capas que termina en punta, con salientes, musgo arriba y textura de piedras con relieve (`texturas.ts` pinta las texturas por código).
- **Pasto con textura**: el suelo es una alfombra de hojitas de muchos verdes, con borde redondeado y flecos que cuelgan por la orilla. Las hojas de pasto son más verdes.
- **Árboles nuevos**: tronco café con vetas y raíces, y copa tipo coliflor de muchas bolitas de hojas (lila, rosada, amarilla o verde).
- **Arbustos** redondos con hojas, más numerosos (lejos del camino), y **flores en ramitos**.
- **Cascadas** en las islas grandes, con espuma y bruma.
- **Puentes** de madera con bordillos de piedra.
- **Cielo azul** con nubes blancas, sol con resplandor arriba a la izquierda, luz más cálida y **pétalos** que lleva el viento.
- Las texturas no se crean en las pruebas (Node no tiene canvas).

**Pruebas**
- `npm run lint`, `npm test` y `npm run build:web` pasan.
- Probado en el navegador con renderizado por software:
  - las seis tomas de la cinemática;
  - saltarla a mitad de la tormenta (todo vuelve a la normalidad);
  - el título con la versión;
  - el juego con las nubes nuevas;
  - el pueblo, el prado, el claro y el campo de los Graniceros con las islas de roca, el pasto, los árboles, los arbustos y las cascadas.
