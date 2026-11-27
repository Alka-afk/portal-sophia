---
tags: [portal-sophia, extras, sorpresa, juego]
---
↑ [[Extras para Sophia]] · [[Sorpresa en mantención]]
# 🎮 Cinnabot y el Reino Nublar (juego 3D)

El juego sorpresa para Sophia: un plataformas 3D con **Cinnabot de protagonista**. Por ahora está **en obra y aparte del portal**. Vive en `juego3d/`, no se publica en sophii.netlify.app y el botón rojo «?» sigue mostrando solo la pantalla [[Sorpresa en mantención]]. Cuando esté terminado, se conecta a ese botón.

## Cómo probarlo (en el PC de Ale)
- `npm run juego` y abrir http://localhost:5180.
- `npm run build:juego` deja el juego armado en `juego3d/dist/`, una página estática que se puede abrir con cualquier servidor.
- En la dirección:
  - `?jugar` salta el título;
  - `?liviano` fuerza el modo sin sombras;
  - `?completo` fuerza los efectos;
  - `?depurar` deja `window.__reino` para pruebas (en `npm run juego` está siempre).

## La historia
Muy por encima de las nubes flota el **Reino Nublar**, donde vive Cinnabot con sus amigos. Una noche llega el **Barón Granizo** con su Tormenta Gris: quiere conquistar el reino y volverlo todo gris.
- Encierra a los amigos de Cinnabot: **Copito, Brisa, Gotita, Pompón y Lucero**.
- Roba los **Cristales Arcoíris**, que mantienen las nubes a flote.

Cinnabot despierta solo… pero con **patitas nuevas** para correr y saltar. Su camino:
1. juntar cristales;
2. derrotar al ejército del Barón;
3. liberar a sus amigos, uno por capítulo;
4. llegar a la **Fortaleza Tormenta** (ya se ve a lo lejos, con relámpagos) y pelear con el Barón.

| Capítulo | Lugar | Amigo | Guardián | Estado |
|---|---|---|---|---|
| 1 | Pradera Pompón | Copito | Capitán Trueno | ✅ hecho |
| 2 | Bosque de Algodón | Brisa | (por diseñar) | idea |
| 3 | Lago del Rocío | Gotita | (por diseñar) | idea |
| 4 | Montañas Merengue | Pompón | (por diseñar) | idea |
| 5 | Torre de las Auroras | Lucero | (por diseñar) | idea |
| Final | Fortaleza Tormenta | — | **Barón Granizo** | idea |

## De dónde salen las mecánicas
Se revisaron reseñas y análisis de **Astro Bot** (2024) y **Super Mario Odyssey** (2017). Las ideas que se tomaron:
- **De Astro Bot**:
  - pocos movimientos básicos, que responden al instante: salto, planeo manteniendo el salto, golpe y giro cargado;
  - el planeo **hace daño** hacia abajo;
  - el mundo reacciona a todo: el pasto se aparta, los árboles se bambolean y sueltan monedas;
  - en cada nivel hay **bots encerrados en jaulas** que se rescatan a golpes;
  - jefes con un patrón claro y un momento para pegarles.
- **De Super Mario Odyssey**:
  - un **movimiento con impulso** que premia la habilidad: triple salto, voltereta hacia atrás, salto largo, Bomba de nube y salto bomba;
  - los **cristales** son las «lunas»: varios por capítulo, algunos escondidos (marca X en el suelo), otros detrás de un movimiento avanzado;
  - perder no castiga duro: se vuelve a la última **bandera** y se pierden 10 monedas;
  - el camino principal se hace con lo básico, y **los secretos piden los movimientos avanzados**.
- **Propio**: las **orejas de Cinnabot son la hélice** del planeo.

## Movimientos
| Movimiento | Teclado | Control | Para qué |
|---|---|---|---|
| Correr | WASD / flechas | palanca izq. | — |
| Saltar | Espacio / K | A / ✕ | salto variable (soltar antes corta la subida) |
| Planear (orejas hélice) | mantener Espacio en el aire | mantener A | cruzar huecos grandes; las chispas de abajo dañan |
| Triple salto | saltar al caer, corriendo, 3 veces | — | cada salto más alto; el tercero con mortal |
| Golpe | J / X / clic | X / ☐ | enemigos, jaulas, cajas, árboles |
| Giro | mantener J y soltar | mantener X | barre alrededor; en el aire da un saltito (una vez) |
| Agacharse | Shift / C / L | B / ◯ / gatillos | — |
| Voltereta | quieto: agacharse + saltar | — | salto alto (≈ 3,9) |
| Salto largo | corriendo: agacharse + saltar | — | lejísimos; se puede planear después |
| Bomba de nube | en el aire: agacharse | — | rompe cajas grandes, revela marcas X, aplasta |
| Salto bomba | saltar justo al caer de la bomba | — | el salto más alto (≈ 4) |

Medidas (Cinnabot mide ~1,35):
- salto normal ≈ 2,4 de alto y ~5 de largo;
- el planeo dura 0,75 s;
- la física corre en pasos fijos de 1/120 s.

## Capítulo 1 · Pradera Pompón (meta: rescatar a Copito)
1. **Pueblo Pompón** (inicio): moverse, saltar y la primera jaula.
2. **Islitas** y el primer hueco que **obliga a planear**.
3. **Prado de los Nubarrones** (bandera 1). A un lado, la terraza alta que pide **voltereta** (Nubotín Nieve).
4. **Puente de los Chispines** y el **claro del giro**.
   - Al este, la islita del **Cristal del salto largo** (con un salto normal no se llega).
5. Una plataforma que va y viene.
6. **Campo de los Graniceros** (bandera 2):
   - la **Bomba de nube** rompe la caja grande;
   - la **marca X** esconde el **Cristal escondido**.
7. **Nube rebote** y **nubes que se caen**. Al lado, el **salto bomba** lleva a la Nubotina Lunita.
8. **Mirador** (bandera 3), Nubotín Tofu escondido detrás de una casa y el puente a la arena.
9. **Arena del Capitán Trueno**:
   - salta hacia Cinnabot y, al caer, suelta **ondas** que hay que saltar;
   - tras varios saltos queda **mareado** (estrellitas): ese es el momento de pegarle;
   - con 3 golpes cae y deja el **Cristal del Capitán**;
   - se suelta el candado de la jaula de **Copito**, que cuenta lo que pasó y se une a la aventura.

En total: 3 cristales, 5 Nubotines (Pipo, Nieve, Bombón, Lunita, Tofu), 7 cajas y 3 banderas.
- **Monedas**: 71 en el camino, más las que sueltan las cajas, los árboles (la primera vez que se golpean) y los enemigos; en total, más de 140.
- Cada 50 monedas se recupera un corazón.

**Enemigos**:
- **Nubarrón**: pasea; si te ve, muestra «!» y te persigue. Se pisa o se golpea.
- **Chispín**: pincha, no se pisa. Se golpea, se gira o se planea encima.
- **Granicero**: lanza granizos en curva y marca con un anillo dónde van a caer.

## Cómo se ve
- **Cámara** fija en ángulo (no gira), alejada, desde arriba e inclinada. Sigue la altura del suelo, no cada salto (así se leen mejor los saltos), y mira un poco hacia donde vas. En la pelea con el jefe se aleja un poco más.
- **Estilo**:
  - sombreado **toon** de 4 tonos con contorno de dibujo animado;
  - colores pastel, sombras reales y una sombrita redonda bajo Cinnabot (ayuda a calcular los saltos);
  - niebla lila, mar de nubes, nubes sueltas y la Fortaleza Tormenta con relámpagos al fondo.
- **Cinnabot**:
  - el mismo modelo de la app de clases (`clase3d/public/cinnabot.glb`) con su **cara animada** (copia de `clase3d/src/cara.ts` a media resolución);
  - patas nuevas con pies redondos;
  - animaciones procedurales: correr, saltar, planear con las orejas, golpe, carga brillante, giro, mortal, voltereta, salto largo, bomba, aterrizaje con aplastamiento, herido y celebración;
  - la antena con resorte.
- **Interfaz**:
  - corazones, monedas, cristales y Nubotines;
  - barra del jefe y letreros que enseñan cada movimiento (cambian según teclado, control o pantalla táctil);
  - avisos, diálogos, pausa, controles y pantalla final.
- **Sonido**: efectos y musiquita sintetizados con Web Audio, sin archivos. Se apagan en la pausa.
- **Modo liviano** (automático sin tarjeta gráfica): sin sombras ni antialias, menos pasto y nubes.

## Código (`juego3d/`)
- `vite.config.ts`: proyecto Vite aparte (puerto 5180). **No** es parte de `build:web`.
- `src/main.ts`: interfaz (pantallas, HUD, táctil, historia).
- `src/juego.ts`: motor (arma el capítulo, cuadro a cuadro, cámara, colisiones con objetos).
- `src/jugador.ts`: física y movimientos.
- `src/cinnabot.ts`: modelo, patas y animación.
- `src/cara.ts`: cara (copia de clase3d).
- `src/enemigos.ts`: Nubarrón, Chispín, Granicero y Capitán Trueno.
- `src/objetos.ts`: plataformas vivas, cajas, jaulas, cristales, banderas y letreros.
- `src/mundo.ts`: cielo, luces, mar de nubes, fortaleza y pradera con shader de viento.
- `src/efectos.ts`: partículas y ondas.
- `src/audio.ts`, `src/entrada.ts` (teclado, táctil y Gamepad), `src/geometrias.ts` (materiales toon, contorno e islas).
- `src/nivel1.ts`: el capítulo 1 en datos.
- `test/juego.test.ts` (en `npm test`) simula a Cinnabot sin dibujar y comprueba:
  - las alturas de los saltos;
  - que los 12 saltos del camino principal se hagan con saltar + planear;
  - que el hueco grande pida planear, el cristal pida salto largo, la terraza pida voltereta y el mirador pida salto bomba;
  - que todo esté parado sobre su isla.

## Pendiente
- Capítulos 2 a 5 y la Fortaleza Tormenta (con sus jefes y amigos).
- Guardar el avance entre partidas.
- Que Copito acompañe a Cinnabot en los capítulos siguientes.
- Conectarlo al botón «?» del portal cuando esté listo.

## Cómo llegó a ser así
- [[PR 55 - Juego 3D de nubes (prototipo) islas, cámara inclinada fija y la Nubecita|PR #55]]: el prototipo «Valle de Nubes» con la Nubecita (dentro del portal).
- [[PR 56 - Cinnabot y el Reino Nublar el juego 3D aparte, con Cinnabot, historia y capítulo 1|PR #56]]: el juego se separa del portal; mecánicas de Astro Bot y Odyssey; Cinnabot con patas de protagonista; historia del Reino Nublar y capítulo 1 completo con jefe.
