---
tags: [portal-sophia, historial, pr]
pr: 61
fecha: 2026-12-03
estado: publicado
rama: juego-referencia
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]]
# PR #61: Juego 1.0.5: gráficos como la ilustración (islas de roca, pasto con textura, árboles y cascadas)

> [!info] 2026-12-03 · publicado · rama `juego-referencia` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/61)

Ale mandó una ilustración de cómo quería que se viera el juego y aclaró que en el [[PR 60 - Juego 1.0.4 intro cinemática, cámara más baja, nubes y neblina nuevas y animaciones en todo|PR #60]] solo habían cambiado las nubes. Este PR rehace el aspecto del mundo para acercarlo a esa imagen.

**Islas**
- Las de pasto flotan sobre una **roca** en capas que termina en punta, con salientes, piedras que sobresalen, musgo verde arriba y más oscura hacia abajo.
- La roca usa una textura de piedras pintada por código (`texturas.ts`), con relieve.
- El suelo es una **alfombra de pasto con textura** (miles de hojitas de muchos verdes), con borde redondeado y **flecos de pasto** que cuelgan por la orilla.
- **Cascadas** salen por debajo del pasto de las islas grandes, con espuma arriba y bruma abajo.
- Los **puentes** son de madera, con bordillos de piedra.
- Las islitas de nube (cañón, nubes que se caen, rebote) siguen siendo de nube.

**Vegetación**
- **Árboles de algodón** nuevos: tronco café con vetas y raíces, y copa tipo coliflor de muchas bolitas de hojas (lila, rosada, amarilla o verde), más oscura abajo.
- **Arbustos** redondos de bolitas de hojas, más numerosos y lejos del camino del medio.
- **Flores en ramitos** (canteros de un color) y pasto más verde.

**Cielo y luz**
- **Cielo azul** de día con nubes blancas y sombra gris azulada.
- **Pétalos** rosados que lleva el viento.

**Iluminación y postprocesado** (Ale pidió después luz, sombras y rayos de sol como en la ilustración)
- El **sol** viene de arriba a la izquierda y un poco desde atrás: sombras largas hacia la derecha y bordes encendidos. La luz es más cálida y fuerte, el relleno del cielo más suave (sombras más marcadas) y la exposición un poco más alta.
- **Rayos de sol** en pantalla: cada píxel mira hacia el sol y suma el cielo y las nubes que encuentra; las islas y los árboles los tapan. Así quedan rayos dorados que se cuelan entre las nubes (48 muestras en calidad alta, 28 en media).
- **Sol** con núcleo brillante, halo cálido y **destellos de lente** tenues.
- Las **nubes** se iluminan y entibian por el lado del sol.
- **Corrección de color**: sombras frías (azul lila) y luces cálidas (dorado).
- Un poco más de desenfoque de maqueta (tilt-shift).
- En la tormenta de la cinemática el sol y los rayos se apagan.

**Otros**
- Versión **1.0.5**.
- `texturas.ts` no crea canvas en las pruebas (Node no tiene).

**Pruebas**
- `npm run lint`, `npm test` y `npm run build:web` pasan.
- Probado en el navegador con renderizado por software: el título, el pueblo, el prado, el claro, el campo de los Graniceros y la cinemática.
