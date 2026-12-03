---
tags: [portal-sophia, historial, pr]
pr: 59
fecha: 2026-12-03
estado: publicado
rama: juego-aaa
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]] · [[Pruebas y CI]]
# PR #59: Juego AAA: Cinnabot flotante, fortaleza de verdad, sin neblina, cañones de nube e Isla Arcoíris

> [!info] 2026-12-03 · publicado · rama `juego-aaa` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/59)

Ale mandó una captura del título: «hay un error allá a lo lejos en el menú» y «se ve raro, como una neblina rara». Pidió gráficos lo mejor posible, «como un AAA», a Cinnabot sin patas («tener patas no le queda bien») y un juego más divertido, dinámico y creativo. El juego sigue aparte del portal (`juego3d/`).

**Lo que se arregló**
- **La neblina**: el bloom hacía brillar las nubes (blancas y muy iluminadas), y todo el cielo se veía como un velo blanco. Ahora las nubes casi no emiten luz y el bloom tiene un umbral más alto: solo brilla lo que de verdad emite (monedas, cristales, ojos, ventanas, rayos). También se alejó la niebla y se sumó una curva de contraste suave.
- **El «error a lo lejos»**: la Fortaleza Tormenta era una silueta plana. Ahora tiene volumen:
  - roca flotante, murallas con almenas y 7 torres con agujas y ventanas encendidas;
  - un anillo de nubes de tormenta que gira y relámpagos de verdad con destello;
  - un material que se funde con el cielo sin la niebla.
- La columna de viento ya no se ve flotando sola desde lejos (aparece al acercarse).

**Gráficos**
- Luz de contorno fría desde atrás.
- Sombras más nítidas en calidad alta.
- El tilt-shift se apaga en el título.
- Pantalla de título reordenada: en pantallas anchas el menú va a la izquierda y Cinnabot flota a la derecha, con el pueblo, la Isla Arcoíris y la fortaleza detrás.

**Cinnabot sin patas**
- Flota sobre un cojín de luz celeste que sale de un propulsor bajo la panza. El propulsor cambia de fuerza según lo que haga (suave quieto, a todo al subir o planear, apagado al rodar).
- Núcleo que late en el pecho y ojos que brillan.
- Se inclina más al correr y se mece al flotar.
- Al moverse suelta chispitas celestes, y en el aire una estela.

**Más divertido**
- **Cañones de nube**:
  - una islita nueva al oeste del prado tiene un cañón rosado: Cinnabot se mete, el cañón se aprieta y ¡pum!, sale volando «de superhéroe», girando, con estela de arcoíris y una fila de monedas en el camino;
  - llega a la **Isla Arcoíris**, secreta y en lo alto, con un arcoíris, el **6.º Nubotín, Rayito**, un corazón, una caja y un anillo de monedas;
  - otro cañón devuelve al prado.
- **Combos**: pisar enemigos seguidos sin tocar el suelo muestra «¡x2!», «¡x3!», «¡Súper!» e «¡Increíble!» flotando en 3D, con más monedas cada vez.
- **Racha de monedas**: cada moneda seguida suena un semitono más aguda.
- **Pétalos** al rodar o girar sobre el pasto.
- **Golpe final al jefe** en cámara lenta, con acercamiento y «¡KO!».

**Pruebas**
- `test/juego.test.ts` suma:
  - la islita del cañón se alcanza saltando;
  - cada cañón deja a Cinnabot en su isla y pasa por sus monedas;
  - la Isla Arcoíris **no** se alcanza saltando (ni con salto largo, voltereta o bomba);
  - los cañones y sus destinos están sobre su isla.
- Pruebas en el navegador (con renderizado por software):
  - el título;
  - el juego sin neblina (comparado con y sin bloom);
  - el vuelo completo del cañón;
  - la Isla Arcoíris;
  - los textos de combo;
  - la cámara lenta del jefe.
