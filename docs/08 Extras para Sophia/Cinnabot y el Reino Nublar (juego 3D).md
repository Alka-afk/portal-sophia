---
tags: [portal-sophia, extras, sorpresa, juego]
---
↑ [[Extras para Sophia]] · [[Sorpresa en mantención]]
# 🎮 Cinnabot y el Reino Nublar (juego 3D)

El juego sorpresa para Sophia: un plataformas 3D con **Cinnabot de protagonista**. Por ahora está **en obra y aparte del portal**. Vive en `juego3d/`, no se publica en sophii.netlify.app y el botón rojo «?» sigue mostrando solo la pantalla [[Sorpresa en mantención]]. Cuando esté terminado, se conecta a ese botón.

**Versión actual: 1.0.8.** Se ve en el título y en la pausa, y está en `juego3d/src/version.ts`. Cada PR del juego sube la versión en uno: 1.0.0 = #56, 1.0.1 = #57, 1.0.2 = #58, 1.0.3 = #59, 1.0.4 = #60, 1.0.5 = #61, 1.0.6 = #62, 1.0.7 = #63, 1.0.8 = #64.

## Cómo probarlo (en el PC de Ale)
- `npm run juego` y abrir http://localhost:5180.
- `npm run build:juego` deja el juego armado en `juego3d/dist/`, una página estática que se puede abrir con cualquier servidor.
- En la dirección:
  - `?jugar` salta el título;
  - `?calidad=alta|media|baja` elige los gráficos (también se cambia en la pausa y se recuerda);
  - `?liviano` es lo mismo que calidad baja;
  - `?depurar` deja `window.__reino` para pruebas (en `npm run juego` está siempre).

## La historia
Muy por encima de las nubes flota el **Reino Nublar**, donde vive Cinnabot con sus amigos. Una noche llega el **Barón Granizo** con su Tormenta Gris: quiere conquistar el reino y volverlo todo gris.
- Encierra a los amigos de Cinnabot: **Copito, Brisa, Gotita, Pompón y Lucero**.
- Roba los **Cristales Arcoíris**, que mantienen las nubes a flote.

Cinnabot despierta solo… pero con un **propulsor** nuevo que lo lleva flotando a todas partes. Su camino:
1. juntar cristales;
2. derrotar al ejército del Barón;
3. liberar a sus amigos, uno por capítulo;
4. llegar a la **Fortaleza Tormenta** (ya se ve a lo lejos, con relámpagos) y pelear con el Barón.

**La introducción es una cinemática** (`cinematica.ts`) hecha en el mismo motor, de unos 38 s. Tiene franjas de cine y subtítulos cortos, y se salta con «Saltar», Enter o Esc:
1. Una grúa baja sobre el pueblo: Cinnabot y sus cinco amigos bailan en ronda bajo los cinco Cristales Arcoíris.
2. La cámara da la vuelta a la ronda. Cae la noche y Cinnabot se queda dormido (con sus «z»).
3. El cielo se vuelve tormenta y llega volando el **Barón Granizo**: un nubarrón gigante con corona de hielo, ojos enojados y sonrisa con colmillos. Se ríe («¡JA, JA, JA!»), caen relámpagos, granizo y lluvia, y cambia la música. Los amigos se asustan (carita triste) y Cinnabot sigue durmiendo.
4. Caen jaulas del cielo sobre cada amigo, los cristales suben en espiral hacia el Barón y todo se va con él.
5. Amanece: Cinnabot, solo, despierta y mira a los lados.
6. Enciende el propulsor, salta («¡Vamos!»), se da vuelta y la cámara se pone detrás de él mirando la Fortaleza Tormenta a lo lejos. Entonces empieza el capítulo.

| Capítulo | Lugar | Amigo | Guardián | Estado |
|---|---|---|---|---|
| 1 | Pradera Pompón | Copito | Capitán Trueno | ✅ hecho |
| 2 | Bosque de Algodón | Brisa | Sargento Ventisca | ✅ hecho |
| 3 | Lago del Rocío | Gotita | Comandante Granizo | ✅ hecho |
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
  - perder no castiga duro: se vuelve a la última **bandera** (al lado del mástil, corrido hacia el centro de su isla) y se pierden 10 monedas;
  - el camino principal se hace con lo básico, y **los secretos piden los movimientos avanzados**.
- **Propio**: las **orejas de Cinnabot son la hélice** del planeo.

## Movimientos
| Movimiento | Teclado | Control | Para qué |
|---|---|---|---|
| Correr | WASD / flechas | palanca izq. | — |
| Saltar | Espacio / K | A / ✕ | salto variable (soltar antes corta la subida) |
| Planear (orejas hélice) | mantener Espacio en el aire | mantener A | cruzar huecos grandes; las chispas de abajo dañan |
| Triple salto | saltar al caer, corriendo, 3 veces | — | cada salto más alto; el tercero con mortal |
| Golpe / combo | **E** / clic | X / ☐ | enemigos, jaulas, cajas, árboles. Tres golpes seguidos en el suelo hacen un **combo**: dos puñetes y un **remate** (Cinnabot gira entero con los brazos arriba, avanza y suelta un anillo de chispas). El remate es un golpe **fuerte** |
| Picada | E en el aire | X en el aire | se lanza en diagonal hacia adelante con los brazos estirados (una vez por salto). También es un golpe **fuerte** y sirve para alargar un salto |
| Giro | mantener E y soltar | mantener X | barre alrededor; en el aire da un saltito (una vez); al cargar del todo Cinnabot brilla dorado |
| Agacharse | Shift / C / L | B / ◯ / gatillos | — |
| Voltereta | quieto: agacharse + saltar | — | salto alto (≈ 3,9) |
| Salto lateral | corriendo, girar de golpe (derrapa) y saltar | — | salto alto hacia el lado nuevo |
| Salto largo | corriendo: agacharse + saltar | — | lejísimos; se puede planear después |
| Bomba de nube | en el aire: agacharse | — | rompe cajas grandes, revela marcas X, aplasta |
| Salto bomba | saltar justo al caer de la bomba | — | el salto más alto (≈ 4) |
| Rodar | agachado (o corriendo agachado) + E | — | sale disparado hecho bolita y arrolla enemigos y pelotas |
| Cañón de nube | caminar hasta la boca | — | sale disparado en arco «de superhéroe» a otra isla |
| Trepar | caminar contra una enredadera | — | se agarra; hacia el muro sube, alejarse baja, a los lados se mueve; saltar lo suelta hacia atrás; arriba se impulsa sobre la isla |

**Poderes y juguetes** (al estilo de Astro Bot):
- **Guantes Resorte** (cápsula rosada en el claro del giro):
  - con E el puño sale volando unido por un resorte y apunta solo al blanco más cercano que haya adelante (enemigos, cajas, jaulas, pelotas o argollas);
  - si toca una **argolla dorada**, se agarra y tira de Cinnabot hacia ella; al soltarse sale lanzado hacia adelante y hacia arriba, y en el aire se puede disparar a la siguiente argolla;
  - duran hasta la bandera 3 (después vuelven a su cápsula). Mientras se tienen, un globito rosado junto a los corazones lo recuerda.
- **Corriente de aire**: columna de viento; planeando dentro, Cinnabot sube mucho sin cansarse. Fuera del planeo solo frena la caída.
- **Botón azul**: al saltar encima aparecen 8 monedas azules y una cuenta regresiva arriba; si se juntan todas a tiempo aparece un cristal. Si no, se puede reintentar.
- **Pelotas**: se empujan al pasar, se patean con un golpe, ruedan y rebotan; una pelota rápida derriba enemigos.
- **Cañón de nube** (rosado, con una flechita encima y un anillo que late en el suelo): Cinnabot se mete, el cañón se aprieta y tiembla, y ¡pum! sale volando girando como tornillo, con estela de arcoíris. El vuelo es un arco fijo (sin control) que arrolla lo que encuentre y pasa por una fila de monedas.
- **Combos**: pisar enemigos seguidos sin tocar el suelo muestra «¡x2!», «¡x3!», «¡Súper!» e «¡Increíble!» flotando en 3D, con un acorde cada vez más agudo y más monedas.
- **Racha de monedas**: monedas tomadas seguidas suenan cada una un semitono más aguda (hasta una octava).
- **Pétalos**: rodar o girar sobre el pasto levanta florcitas.
- **Golpe final al jefe**: cámara lenta, acercamiento y un «¡KO!».

Medidas (Cinnabot mide ~1,35):
- salto normal ≈ 2,4 de alto y ~5 de largo;
- el planeo dura 0,75 s;
- la física corre en pasos fijos de 1/120 s.

## Capítulo 1 · Pradera Pompón (meta: rescatar a Copito)
1. **Pueblo Pompón** (inicio): moverse, saltar, la primera jaula, rodar, pelotas y el **botón azul** (monedas azules contra el reloj → **Cristal de las monedas azules**).
2. **Islitas** y el primer hueco que **obliga a planear**.
3. **Prado de los Nubarrones** (bandera 1). A un lado, la terraza alta que pide **voltereta** (Nubotín Nieve).
   - Una **corriente de aire** sube planeando a la islita alta del **Cristal del viento**.
   - Al oeste, saltando, la **islita del cañón**: su **cañón de nube** lanza a la **Isla Arcoíris**, secreta y en lo alto (con su arcoíris, el Nubotín **Rayito**, un corazón, una caja y un anillo de monedas). Otro cañón devuelve al prado. Saltando no se llega.
4. **Puente de los Chispines** y el **claro del giro**.
   - Al este, la islita del **Cristal del salto largo** (con un salto normal no se llega).
5. **Barranco de las argollas**: la cápsula de los **Guantes Resorte** y dos argollas para cruzar enganchado (sin los guantes no se puede).
6. **Campo de los Graniceros** (bandera 2):
   - la **Bomba de nube** rompe la caja grande;
   - la **marca X** esconde el **Cristal escondido**.
7. **Nube rebote** y **nubes que se caen**. Al lado, el **salto bomba** lleva a la Nubotina Lunita.
8. **Mirador** (bandera 3), Nubotín Tofu escondido detrás de una casa y el puente a la arena.
9. **Arena del Capitán Trueno** (ver «Los guardianes» más abajo):
   - salta hacia Cinnabot (una **marca** en el suelo avisa dónde cae) y, al caer, suelta **ondas** que hay que saltar;
   - tras su plan de ataques queda **mareado** (estrellitas y «¡AHORA!»): ese es el momento de pegarle;
   - con 3 golpes cae y deja el **Cristal del Capitán**;
   - se suelta el candado de la jaula de **Copito**, que cuenta lo que pasó y se une a la aventura.

En total: 5 cristales, 6 Nubotines (Pipo, Nieve, Bombón, Lunita, Tofu y Rayito), 8 cajas y 3 banderas.
- **Monedas**: 92 en el camino, más las que sueltan las cajas, los árboles (la primera vez que se golpean) y los enemigos; en total, más de 140.
- Cada 50 monedas se recupera un corazón.

**Enemigos** (todos parpadean y tienen su propia animación):
- **Nubarrón**: pasea; si te ve, muestra «!», prende el rayito de su cabeza y te persigue soltando lluvia.
  - A media distancia se agacha temblando (aviso) y **embiste**.
  - Después queda **mareado** con estrellitas: un momento en que tocarlo no duele.
  - Se pisa o se golpea.
- **Chispín**: pincha, no se pisa. Cada ~3 s brilla, tiembla y suelta una **descarga** en anillo que hay que esquivar. Se golpea, se gira o se planea encima.
- **Granicero**: se infla (cierra los ojos), dispara con retroceso un granizo en curva y marca en el suelo dónde cae; la marca se cierra a medida que baja.
- **Pajarín** (desde el PR #64): pájaro de nube que da vueltas en lo alto. Si te ve, aletea rapidísimo (aviso) y se lanza en **picada** hacia donde estás. Después queda mareado en el suelo: ahí se pisa o se golpea.
- **Champi**: hongo que te sigue a saltos (se agacha antes de saltar). Al caer suelta una **onda** corta que hay que saltar.
- **Erizo de hielo**: bolita de púas que **rueda** hacia ti. No se pisa. Un golpe normal solo lo **aturde** (dice «¡Clink!» y esconde las púas: ahí sí se pisa); el remate del combo, la picada, el giro o la bomba lo derrotan de una.
- **Escudero**: Nubarrón con **escudo** de hielo que siempre te da la cara. Los golpes de frente rebotan («¡Bloqueo!») y te empujan. Se le gana por la espalda, con el giro, con la bomba, con un golpe fuerte o saltándole encima.
- **Capitán Trueno**:
  - sus ondas tienen rayos que corren;
  - con 1 golpe recibido suelta 2 ondas seguidas, y con 2 golpes, 3;
  - mientras está mareado brilla (aviso de «¡ahora!»);
  - cuando despierta cambia la música.

## Capítulo 2 · Bosque de Algodón (meta: rescatar a Brisa)
Terrazas altas donde se aprende a **trepar**. Recorrido:
1. **Claro del bosque** (inicio, dos casitas) y la primera **enredadera** hasta la terraza alta (6 de alto: saltando no se llega).
2. Islitas y una **plataforma viajera** que va y viene.
3. **Prado de la pelota** (bandera 1): el **arco de fútbol**. Meter un gol hace aparecer el Cristal del gol.
4. Puente de los Chispines → isla de las **baldosas musicales**: pisar una para empezar, mirar las luces y repetir la melodía (3, 4 y 5 notas). Al terminar aparece el Cristal de la melodía; si te equivocas, vuelve a empezar.
5. **La torre**: dos enredaderas seguidas con Nubarrones en el medio. Arriba, la bandera 2 y un **cañón** a la copa del Árbol Gigante (secreta, con el Nubotín Bellota, un cristal y otro cañón para volver).
6. Nubes que se caen, el **mirador** (bandera 3) y la nube rebote hacia una islita alta con un cristal.
7. **El Valle del Viento** (desde el PR #64):
   - la **pradera ventosa**, con un **ventarrón** de lado, un Escudero y un Nubarrón;
   - islitas en zigzag (una se cae) con el viento soplando hacia el otro lado: hay que saltar en la calma. Un Pajarín vigila la última, que tiene el Cristal del ventarrón;
   - el **prado de los Champis** (bandera 4), con dos Champis y un Erizo;
   - el puente a la arena del **Sargento Ventisca**.

6 cristales, 6 Nubotines (Ramita, Musgo, Piña, Bellota, Hojita y Remolino), 4 banderas.

## Capítulo 3 · Lago del Rocío (meta: rescatar a Gotita)
1. **Orilla** (inicio) con el **botón azul**: juntar las 8 monedas azules a tiempo da un cristal.
2. Una islita y un **ascensor** que sube a la isla alta; puente con Chispín.
3. **Isla del Lago** (bandera 1): **baldosas musicales**, una **corriente de aire** a la islita del Cristal del viento (con arcoíris) y una **cadena de cañones**: un cañón deja en otro cañón, y ese en el pie de la torre.
4. **Torre** con enredadera (bandera 2), una islita y un **ascensor que baja** al prado del **arco** (otro gol, otro cristal).
5. **Mirador** (bandera 3).
6. **Los Géiseres** (desde el PR #64):
   - la **cuenca**, con un Erizo, un Champi y un **géiser**: cuando burbujea hay que pararse encima y el chorro lanza a la **isla alta** (saltando no se llega);
   - una nube que se cae y una islita con un Pajarín;
   - el **prado helado** (bandera 4), con un Escudero, un Erizo, un Granicero y otro géiser que lleva a una islita secreta (Cristal del géiser);
   - el puente a la arena del **Comandante Granizo**.

6 cristales, 6 Nubotines (Gotín, Rocío, Burbuja, Charquito, Llovizna y Vapor), 4 banderas.

**Capítulos y avance**: en el título, «Capítulos» muestra los capítulos; los que no se han abierto tienen candado. Al terminar uno se guarda el avance en el navegador y aparece «Siguiente capítulo ➜». La cinemática de la historia sale solo antes del capítulo 1.

## Los guardianes
Desde el PR #64 cada capítulo tiene un guardián que **pelea distinto** (antes era una sola clase con tres colores). Todos avisan antes de atacar, se ponen más rápidos con cada golpe, vuelven al centro al recibir uno y, si Cinnabot pierde, se duermen otra vez con toda la vida. La cámara encuadra a los dos.

**Capitán Trueno** (capítulo 1, 3 golpes; `CapitanTrueno` en `enemigos.ts`). Sigue un **plan** de ataques; al terminarlo queda **mareado** («¡AHORA!»):
- **Salto**: se agacha, salta alto y cae sobre una **marca rosada** donde está Cinnabot; al caer suelta ondas (dobles o triples cuando está enojado).
- **Embestida**: escarba el suelo brillando rosado y corre en línea recta. Si choca con la orilla queda mareado («¡PLAF!»).
- **Rayos**: levanta los brazos brillando amarillo, aparecen **marcas amarillas** alrededor de Cinnabot y caen rayos ahí.

**Sargento Ventisca** (capítulo 2, 3 golpes; `jefes.ts`): un búho de nube con quepis que revolotea sobre la arena.
- **Plumas**: echa las alas atrás brillando rosado y lanza **abanicos de plumas** a la altura del suelo: hay que saltarlas.
- **Soplido**: se infla y sopla un **ventarrón** que empuja a Cinnabot hacia la orilla (se ven las ráfagas). Hay que correr en contra. Enojado, sopla también plumas.
- **Picada**: sube alto, aparece una **marca celeste** donde está Cinnabot y se lanza encima. Al caer queda con el **pico enterrado** («¡AHORA!»): ese es el momento de pegarle o pisarlo.

**Comandante Granizo** (capítulo 3, 4 golpes; `jefes.ts`): una nube de hielo con corona de carámbanos que **flota fuera de alcance**.
- **Bombas**: tira 2 o 3 **bombas de hielo** sobre marcas. Se quedan en el suelo con la mecha prendida (parpadean cada vez más rápido) y explotan. **Golpearlas las devuelve**: si una le pega, cae **mareado** al suelo y ahí se le puede pegar.
- **Granizada**: brilla celeste y caen granizos sobre muchas marcas (siempre una donde está Cinnabot).
- **Picos de hielo**: una o dos filas de picos que salen del suelo uno tras otro, desde el comandante hacia Cinnabot (cada pico avisa con su marca).

## Cómo se ve
- **Cámara** alejada e inclinada, desde unos 39° (antes ~47°): más baja, con más horizonte y profundidad. Sigue la altura del suelo, no cada salto (así se leen mejor los saltos), y mira un poco hacia donde vas. En la pelea con el jefe se aleja un poco más.
  - Gira hacia donde mira Cinnabot (hasta ±12°, un poco más si corre) y baja un poco al mirar al fondo. Los controles giran con ella, así que «arriba» sigue siendo adelante.
  - Se mece apenas, como cámara en mano, y abre el lente con la velocidad (salto largo, cañón, rodar).
- **Ambientaciones** (desde el PR #64, `tema.ts`): cada capítulo tiene la suya, con su cielo, su luz, el color del pasto, la roca, los árboles, las flores y las nubes, adornos propios y algo flotando en el aire:
  - capítulo 1, **primavera**: verde y rosado, con pétalos;
  - capítulo 2, **otoño**: árboles naranjos y amarillos, faroles, troncos y hojas que caen;
  - capítulo 3, **atardecer**: cielo lila y rosado, pasto menta, árboles azules, hongos grandes, cristales que brillan y luciérnagas.
- **Pasto parejo** (desde el PR #64): antes se juntaba en la orilla y el centro quedaba pelado; ahora cubre toda la isla, con matas más altas repartidas.
- **Islas tiernas** (desde el PR #63, sin texturas «realistas»: colores pastel con degradados en los vértices):
  - las islas de pasto flotan sobre una **roca de caramelo** en capas (musgo menta arriba, franjas durazno y crema, lila hacia la punta), con piedras redondas que sobresalen;
  - el suelo es **pasto liso** más claro al centro y más oscuro en la orilla, con borde redondeado y **flecos de pasto** que cuelgan por la orilla;
  - **cascadas** salen por debajo del pasto de las islas grandes, con agua que baja, espuma arriba y bruma abajo;
  - los **puentes** tienen tablas de madera y bordillos de piedra;
  - desde el PR #62 **todas** las islas son de roca con pasto (también las islitas, la del cañón y la arena del jefe); solo las nubes que se caen y la nube rebote siguen siendo de nube;
  - las **casitas** tienen paredes lisas y techos brillantes como de caramelo;
- **Vegetación** (`pradera.ts`, todo instanciado):
  - pasto tupido de hojas curvas, verde intenso con puntas amarillentas, más alto en la orilla;
  - flores en **ramitos** (canteros de margaritas o tulipanes de un color) y otras sueltas;
  - **arbustos** redondos de muchas bolitas lisas, lejos del camino del medio, más piedritas y hongos;
  - **árboles de algodón**: tronco café claro con raíces y copa tipo coliflor de muchas bolitas aterciopeladas (lila, rosada, amarilla o verde), más oscura abajo;
  - mariposas que se apartan al pasar.
  - El pasto y las flores se mecen con ráfagas de viento que recorren la pradera como olas, y se apartan bajo Cinnabot.
- **Ambiente**: polen y brillitos que titilan en el aire, y una viñeta lila suave en los bordes.
- **Todo se mueve**:
  - los árboles se mecen con el viento, la copa respira, se sacuden si Cinnabot pasa corriendo y a veces sueltan una hojita o un pétalo;
  - las casitas respiran, el copete rebota, sale humito y rebotan si se les pega;
  - el letrero que estás leyendo da un saltito de resorte.
- **Cinnabot**:
  - se estira fuerte al despegar y se aplasta al caer;
  - el propulsor suelta un chorro de luz y un anillo celeste al saltar (más grande en el doble y triple salto, la voltereta y el salto largo);
  - las caídas fuertes dejan un anillo en el suelo;
  - el puñetazo deja una estela de chispitas en arco;
  - cada golpe que conecta (enemigos, cajas, jaulas) suelta estrellitas, un destello, un anillo y un pequeño temblor.
- **Estilo «juguete»** (como Astro Bot):
  - plástico brillante con reflejos (mapa de entorno), sin contornos; Cinnabot con barniz (clearcoat) y visor de vidrio negro que refleja;
  - nubes aterciopeladas (brillo «sheen» en los bordes) y monedas doradas metálicas con borde;
  - colores pastel, sombras suaves y una sombrita redonda bajo Cinnabot (ayuda a calcular los saltos);
  - **postprocesado** (`post.ts`): oclusión ambiental (GTAO) para que todo se vea asentado, bloom en lo que brilla, rayos de sol volumétricos en pantalla, **tilt-shift** (arriba y abajo desenfocados, como una maqueta), color con curva de contraste suave y separación de tonos, el sol con destellos de lente y viñeta;
  - el **bloom tiene un umbral alto** a propósito: solo brilla lo que emite luz (monedas, cristales, ojos, núcleo, ventanas, rayos). Si las nubes pasan el umbral, todo el cielo se vuelve una neblina blanca (era la «neblina rara» que vio Ale);
  - una **luz de contorno** fría desde atrás separa a Cinnabot y los objetos del fondo;
  - **calidad**: alta (todo), media (sin oclusión ni tilt-shift) y baja (sin postprocesado ni sombras, automática sin tarjeta gráfica). Se cambia en la pausa;
  - niebla celeste (empieza lejos, a 70) y un **cielo azul** de día, más hondo abajo (se ve entre las nubes y da profundidad);
  - **sol** arriba a la izquierda y un poco desde atrás: luz cálida y fuerte, sombras largas hacia la derecha y relleno suave del cielo (con rebote verdoso desde abajo);
  - **rayos de sol** en pantalla que se cuelan entre las nubes (las islas y los árboles los tapan), el sol con núcleo, halo y destellos de lente, y nubes entibiadas por el lado del sol;
  - **corrección de color** con sombras frías y luces cálidas;
  - **pétalos** rosados que el viento lleva por el aire;
  - **nubes nuevas** (`nubes.ts`): en vez de bolas de nube, cientos de copos dibujados (sprites que miran a la cámara), con bordes definidos (cúmulos «de dibujo»), la parte de arriba blanca e iluminada, la de abajo gris azulada y el borde plateado. Las que quedan muy cerca de la cámara se desvanecen. Forman el mar de nubes de abajo y los bancos de nubes de los costados, derivan despacio y respiran;
  - **neblina**: dos velos de neblina con ruido animado pasan entre las islas, y cada isla grande tiene un anillo de neblina que le abraza la panza y gira despacio;
  - más color (saturación y contraste), un bloom un poco más fuerte (solo en lo que brilla) y rayos de sol más marcados;
  - la **Fortaleza Tormenta** al fondo tiene volumen: una roca flotante, murallas con almenas, 7 torres con techos de aguja y ventanas que brillan, un anillo de nubes de tormenta que gira y relámpagos de verdad (con destello). Usa un material propio que se funde con el cielo sin la niebla (antes era una silueta plana que se veía como un error a lo lejos);
  - **pantalla de título**: en pantallas anchas el título y el menú van a la izquierda y Cinnabot flota a la derecha, con el pueblo, la Isla Arcoíris y la fortaleza detrás.
- **Cinnabot**:
  - el mismo modelo de la app de clases (`clase3d/public/cinnabot.glb`) con su **cara animada** (copia de `clase3d/src/cara.ts` a media resolución, con dos caras más: dormido y guiño);
  - redondeado para el juego: la cabeza se acerca a una esfera y la panza engorda;
  - **sin patas** (a Ale no le gustaban): **flota** sobre un cojín de luz celeste que sale de un propulsor bajo la panza, con un chorrito de luz. El propulsor va suave quieto, más fuerte al correr, a todo al subir, planear o volar, y se apaga al rodar o caer en bomba. Se mece arriba y abajo al flotar;
  - un **núcleo** celeste en el pecho que late (y brilla más al cargar el giro) y **ojos que brillan** en el visor;
  - animaciones procedurales: correr (se inclina hacia adelante y en las curvas), derrapar, saltar (se estira al despegar y se aplasta al caer), planear con las orejas, golpes alternados, carga brillante, giro, mortal, voltereta, salto largo, bomba, caída larga agitando los brazos, vuelo de cañón, herido y celebración;
  - si se queda quieto: mira a los lados, se estira y bosteza, saluda a la cámara guiñando un ojo y a los 13 s **se duerme** (con «z»);
  - en la orilla de una isla se tambalea moviendo los brazos;
  - la antena y las orejas tienen resorte.
- **Interfaz** chica y discreta:
  - a la vista solo los corazones (arriba a la izquierda) y un botón de pausa pequeño;
  - monedas, cristales y Nubotines aparecen un momento cuando cambian, y siempre en la pausa;
  - letreros compactos que enseñan cada movimiento (cambian según teclado, control o pantalla táctil);
  - avisos, diálogos y barra del jefe finitos;
  - botones táctiles más chicos y transparentes.
- **Sonido**: efectos sintetizados con Web Audio, sin archivos (aterrizajes, derrapes, bostezo, descargas, cañón, combos…). Se apagan en la pausa.
- **Música con instrumentos de verdad** (`musica.ts`): notas grabadas de piano, flauta, clarinete, xilófono, contrabajo, arpa, violín, chelo, corno y trompeta (paquetes MIT de tonejs-instruments; ver `juego3d/publico/musica/CREDITOS.md`), afinadas por un sampler propio con reverb de sala:
  - «Pradera Pompón»: jazz juguetón con swing en Re mayor (contrabajo caminando, piano, flauta y clarinete con la melodía, xilófono, arpa y violines, escobillas);
  - «Capitán Trueno»: orquesta en re menor (chelos insistentes, cornos, trompetas y timbales);
  - «¡Victoria!»: fanfarria al rescatar a Copito.

## Código (`juego3d/`)
- `vite.config.ts`: proyecto Vite aparte (puerto 5180). **No** es parte de `build:web`.
- `src/main.ts`: interfaz (pantallas, HUD, táctil, franjas y subtítulos de la cinemática).
- `src/cinematica.ts`: la cinemática de la introducción (tomas, Barón Granizo, jaulas, tormenta).
- `src/nubes.ts`: nubes de copos, velos de neblina y anillos de neblina de las islas.
- `src/version.ts`: la versión del juego.
- `src/juego.ts`: motor (arma el capítulo, cuadro a cuadro, cámara, colisiones con objetos).
- `src/jugador.ts`: física y movimientos.
- `src/cinnabot.ts`: modelo, propulsor y animación.
- `src/cara.ts`: cara (copia de clase3d).
- `src/enemigos.ts`: Nubarrón, Chispín, Granicero, el Capitán Trueno y la marca que avisa en el suelo.
- `src/bichos.ts`: Pajarín, Champi, Erizo de hielo y Escudero.
- `src/jefes.ts`: el Sargento Ventisca y el Comandante Granizo (y lo común a los guardianes).
- `src/mecanicas.ts`: ventarrones (viento de lado a ratos, con molinetes) y géiseres.
- `src/tema.ts`: las ambientaciones de cada capítulo (colores del cielo, la luz, el pasto, la roca, los árboles y las nubes, adornos y lo que flota en el aire).
- `src/objetos.ts`: plataformas vivas (islas de roca, nubes y puentes), cajas, jaulas, cristales, banderas, letreros, cañones de nube, arcoíris, cascadas, enredaderas, el arco de fútbol y las baldosas musicales.
- `src/mundo.ts`: cielo, luces y fortaleza.
- `src/post.ts`: postprocesado y niveles de calidad.
- `src/guantes.ts`: el puño de los Guantes Resorte.
- `src/musica.ts`: la orquesta de muestras y las canciones.
- `src/pradera.ts`: pasto, flecos de la orilla, flores, arbustos, piedras, hongos y mariposas, con shader de viento.
- `src/texturas.ts`: la textura pintada por código del agua de las cascadas.
- `src/nivel2.ts`, `src/nivel3.ts`: los capítulos 2 y 3; `src/niveles.ts`: la lista de capítulos; `src/ayudasNivel.ts`: ayudas para escribirlos (filas y arcos de monedas, orilla de una isla para las enredaderas).
- `src/efectos.ts`: partículas, ondas y textos que flotan («¡x2!», «¡KO!»).
- `src/audio.ts`, `src/entrada.ts` (teclado, táctil y Gamepad), `src/geometrias.ts` (materiales de plástico y nube, islas).
- `src/nivel1.ts`: el capítulo 1 en datos.
- `src/tipos.ts`: cómo se describe un capítulo, y `puntoArco` (el arco del vuelo de cañón, que usan el jugador y las monedas del camino).
- `test/juego.test.ts` (en `npm test`) simula a Cinnabot sin dibujar y comprueba:
  - las alturas de los saltos;
  - que los 12 saltos del camino principal se hagan con saltar + planear;
  - que el hueco grande pida planear, el cristal pida salto largo, la terraza pida voltereta y el mirador pida salto bomba;
  - que el barranco pida los Guantes Resorte y se cruce enganchado de las dos argollas;
  - que la corriente de aire lleve a la islita del Cristal del viento (y sin ella no);
  - que rodar funcione;
  - que todo esté parado sobre su isla;
  - que la islita del cañón se alcance saltando, que cada cañón deje a Cinnabot en su isla pasando por sus monedas, y que la Isla Arcoíris no se alcance saltando (ni con salto largo, voltereta o bomba);
  - que los géiseres del capítulo 3 lancen a sus islas (y saltando no se llegue), que el ventarrón empuje al soplar y no en la calma;
  - que el Erizo, el Escudero, el Comandante Granizo y el Sargento Ventisca se derroten cada uno a su manera.

## Pendiente
- Capítulos 4 y 5 y la Fortaleza Tormenta (con sus jefes y amigos).
- Que Copito acompañe a Cinnabot en los capítulos siguientes.
- Conectarlo al botón «?» del portal cuando esté listo.

## Cómo llegó a ser así
- [[PR 55 - Juego 3D de nubes (prototipo) islas, cámara inclinada fija y la Nubecita|PR #55]]: el prototipo «Valle de Nubes» con la Nubecita (dentro del portal).
- [[PR 56 - Cinnabot y el Reino Nublar el juego 3D aparte, con Cinnabot, historia y capítulo 1|PR #56]]: el juego se separa del portal; mecánicas de Astro Bot y Odyssey; Cinnabot con patas de protagonista; historia del Reino Nublar y capítulo 1 completo con jefe.
- [[PR 57 - Juego más lindo Cinnabot redondito, pasto tupido, interfaz discreta, música nueva y enemigos con más vida|PR #57]]: Ale pidió a Cinnabot más redondo y de patas cortas, más animaciones, pasto y detalles, interfaz chica (solo las vidas), golpe con E, otra música, giros mínimos de cámara y mejores enemigos.
- [[PR 58 - Juego estilo Astro Bot gráficos de juguete, Guantes Resorte, viento, botón azul, pelotas y música con instrumentos reales|PR #58]]: Ale pidió gráficos de verdad como Astro Bot, mecánicas menos sencillas y otra música (la anterior sonaba fea y genérica).
- [[PR 59 - Juego AAA Cinnabot flotante, fortaleza de verdad, sin neblina, cañones de nube e Isla Arcoíris|PR #59]]: Ale vio un error a lo lejos en el menú y una neblina rara; pidió gráficos «como un AAA», a Cinnabot sin patas y el juego más divertido, dinámico y creativo.
- [[PR 60 - Juego 1.0.4 intro cinemática, cámara más baja, nubes y neblina nuevas y animaciones en todo|PR #60]]: Ale pidió la versión en el menú, una cámara más baja y con giros, gráficos con más vida (se veían apagados), otras nubes con neblina alrededor de las islas, animaciones en todo y la intro como cinemática en vez de texto.
- [[PR 61 - Juego 1.0.5 gráficos como la ilustración islas de roca, pasto con textura, árboles y cascadas|PR #61]]: Ale mandó una imagen de referencia y aclaró que quería los gráficos así (antes solo habían cambiado las nubes): islas de roca, pasto con textura, árboles tipo algodón, arbustos, flores, cascadas y cielo azul. Después pidió la iluminación de la imagen: sol, sombras y rayos de sol en las nubes.
- [[PR 62 - Juego 1.0.6 todas las islas de roca, nubes de dibujo, sombras más marcadas y casitas con tejas|PR #62]]: Ale dijo que todavía se veía raro (las nubes de fondo, el sol, las sombras, la decoración, el pasto): todas las islas pasan a roca, nubes de borde definido, sombras más marcadas, menos velo del sol y casitas con tejas.
- [[PR 63 - Juego 1.0.7 capítulos 2 y 3, trepar, minijuegos, jefe nuevo, estilo tierno y arreglo de la última bandera|PR #63]]: Ale pidió quitar las texturas y hacerlo más tierno sin perder lo lindo, arreglar la última bandera del capítulo 1 (te tiraba al vacío), una pelea con el jefe menos tosca, y más capítulos, más largos, con cosas de escalar y minijuegos.
- [[PR 64 - Juego 1.0.8 ambientaciones por capítulo, enemigos y jefes nuevos, combo y picada, ventarrones y géiseres|PR #64]]: Ale dijo que el juego era muy fácil, con niveles cortos y enemigos y jefes repetidos, que las islas tenían mucho pasto en la orilla y casi nada al medio, y que se veía apagado, «como de Roblox». Pidió más mecánicas, niveles más largos, una ambientación por capítulo, más enemigos con habilidades distintas y que Cinnabot hiciera más cosas, con animaciones distintas por golpe.
