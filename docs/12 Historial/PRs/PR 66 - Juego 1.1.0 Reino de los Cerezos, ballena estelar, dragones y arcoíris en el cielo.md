---
tags: [portal-sophia, historial, pr]
pr: 66
fecha: 2026-12-04
estado: abierto
rama: juego-oriente
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]] · [[Pruebas y CI]] · [[Mapa de archivos]]
# PR #66: Juego 1.1.0: Reino de los Cerezos, ballena estelar, dragones y arcoíris en el cielo

> [!info] 2026-12-04 · abierto · rama `juego-oriente` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/66)

Ale pidió:
- arcoíris y animales pasando por el cielo y entre las nubes;
- una ballena voladora rara, estelar, que surca entre las nubes;
- serpientes voladoras como dragones;
- el mapa un poco más grande hacia un lado, con un bioma chino o japonés de la Asia antigua: templos, bambú y cosas así.

**Lo que quedó fuera del #65.** El #65 se fusionó en el commit `847f813`. Este PR trae los cuatro cambios del mapa que faltaban:
- más detalle;
- la isla gigante con biomas repartidos y sombras;
- el mapa más grande;
- la versión dos veces más grande, con cascadas al vacío, islas flotantes, castillo flotante, árboles colosales y cúpula estrellada.

Su detalle está en [[PR 65 - Juego 1.0.9 siete reinos árboles gigantes, castillo de ladrillos, nieve, arcoíris, volcán y estrellas|la nota del #65]].

**Un reino nuevo, el octavo: Reino de los Cerezos.** Como en el mapa cada bioma es un reino, se hizo completo:
- **Tema** `oriente` (`tema.ts`): cielo celeste con horizonte durazno, pasto verde, cerezos rosados, pétalos en el aire, faroles y juncos.
- **Decorado de fondo** «templos» (`reinos.ts`):
  - montañas-pilar entre la niebla, con pagodas en la punta;
  - el gran templo con su puerta roja al fondo;
  - bosques de bambú y cerezos;
  - faroles de papel que suben y pétalos flotando.
- **Niveles 22 y 23** (`niveles.ts`): «Bosque de Bambú» y «Escalera de los Templos», armados por el generador.
- **Nivel 24** (`nivel8.ts`): el capítulo 7 en espejo, con su géiser de agua, la corriente y el viento de montaña. Al final se rescata a **Kumo**.
- **Guardián**: el **Búho del Templo** (`jefes.ts`, piel `templo` del Sargento Ventisca), con 4 golpes.
- **Historia**: Kumo se suma a los amigos de la cinemática. Nébula ya no dice «ya estamos todos»: avisa que falta Kumo, y Kumo lo dice al final.
- **Pruebas**: el capítulo 8 se recorre completo, y su géiser y su corriente llevan a sus islas. Los niveles de camino probados pasan de 14 a 16.

**El mapa** (`mapaIsla.ts`, `mapaDecor.ts`, `mapa.ts`):
- **Forma**: la isla crece hacia el **noroeste** con una punta nueva, unida a la isla. Ahí está el bioma de los Cerezos, con 3 niveles nuevos en el camino después del Reino Estelar.
- **Biomas**: los pesos pasan de 7 a 8 (`NB`). Los ocho caben justo en los dos `vec4` de la niebla.
- **Relieve**: lomas, diez **montañas-pilar** de paredes empinadas con vegetación colgando, alfombras de pétalos y musgo.
- **Agua**: dos estanques de carpas y un arroyo nuevo con su cascada al vacío. Dos ríos cambiaron de recorrido para seguir cayendo por la orilla. Ahora hay **11 cascadas**.
- **Encima del bioma**:
  - cerezos en flor y bosques de bambú;
  - pinos oscuros;
  - una gran pagoda de cinco techos y un templo;
  - pagodas chiquitas en la punta de los pilares altos;
  - **puertas rojas** sobre el camino y **faroles de piedra** a los lados;
  - **puentes rojos en arco** sobre los estanques, con carpas nadando;
  - faroles de papel que suben.
- **Islitas flotantes** de los Cerezos, con pagoda y cerezos.
- **Arreglo**: los nenúfares buscaban la altura de su lago en la lista del agua con un índice que quedó mal al agregar ríos. Ahora la isla entrega la altura de cada lago (`nivelLago`).

**El cielo** (`mapaCielo.ts`, nuevo):
- **arcoíris** grandes que nacen de nubes, alrededor de la isla;
- **nubes altas** que pasean y hacen sombra sobre la isla;
- la **ballena estelar**: cuerpo hecho por revolución, piel de noche con estrellas que titilan en el lomo, panza clarita con rayas, borde que brilla, cola que sube y baja (en el shader y con los lóbulos siguiéndola), aletas que reman y una estela de polvo de estrellas;
- tres **dragones**:
  - cuerpo de 52 bolitas (InstancedMesh) que siguen un camino que ondula, así el cuerpo serpentea;
  - panza clara y crin dorada en el lomo;
  - cabeza con cuernos, bigotes largos y ojos;
  - cuatro patitas que reman;
- una bandada de **grullas** en V.

**Forma de la isla y cascadas.** Al verlo, Ale dijo que la punta del noroeste se veía como un bloque pegado. Pidió el mapa más grande en general, con una forma decente (dibujó un óvalo que abarca todo), y cascadas que caigan hacia abajo de la isla donde los ríos llegan a la orilla:
- **Forma**: la isla pasa a ser **un solo óvalo grande y redondeado** (superelipse `OVALO`, con la costa ondulada), de unas 470 × 400 unidades. Abarca los ocho reinos y ya no tiene la punta aparte.
- **Ríos**: se alargan solos hasta pasar la orilla (lo mismo dos ríos de lava).
- **Cascadas de la orilla**: bajan **pegadas a la pared del acantilado**, buscando en cada altura dónde está la pared y quedando un poquito por delante. Donde termina la pared siguen cayendo al vacío, con espuma arriba y neblina al pie. Antes caían derecho desde la orilla y quedaban dentro de la pared, sin verse.
- **Roca de abajo**: se arma con el contorno de la costa completo (antes se cortaba en un radio de 110) y es más honda.
- **Grilla**: pasa a 0,7 unidades, ajustada al óvalo (~470 mil vértices), para que no pese tanto. Cámara, sombra, mar de nubes y el cielo se agrandaron con la isla.

**Cinnaria y la historia.** Ale pidió tres cosas:
- empezar solo con un reino;
- que en la historia vengan de **Cinnaria**, una isla entre las nubes de donde el Barón se llevó a sus amigos y a toda la ciudad por el poder oculto que tenían;
- un botón «Cinnaria» en el mapa que, al pasar el cursor, suba la cámara a una isla más lejana que normalmente no se ve. Mientras sube, unas nubes descubren la isla: edificios blancos, rosa pastel, celestes y lilas, muchas casas, todo con temática Cinnabot, con animales también como Cinnabot.

Lo de adentro de Cinnaria viene después. Se hizo:
- **Avance**: el juego empieza de cero una vez (`reino:progreso`). El avance viejo, de los capítulos o de pruebas, abría reinos de más, y ya no se convierte.
- **Cinemática** (`cinematica.ts`): los subtítulos cuentan lo de Cinnaria y su poder oculto.
- **Cinnaria** (`mapaCinnaria.ts`): la isla-ciudad muy arriba del mapa. Tiene:
  - una plaza con la estatua gigante de Cinnabot y una fuente;
  - la Torre Cinnabot;
  - casitas con techos pastel y casas-bot;
  - calles, faroles, árboles de algodón, un arcoíris, cascadas e islitas;
  - gatitos, conejitos, perritos y pajaritos robot.
- **Botón y viaje** (`mapa.ts`):
  - el botón «☁️ Cinnaria»: con el cursor encima, la cámara sube por tiempo (~3,6 s, con arranque y llegada suaves) mirando a la isla tapada por nubes, que se abren en la segunda mitad;
  - con un clic o tocando, la vista se queda; se vuelve con «🌍 Volver al mapa» o Esc.

**Cinnaria más majestuosa.** Ale dijo que se veía muy simétrica, sin vida y sin ambientación de Cinnaria. Pidió animales volando, nubes y más cosas alrededor. Se rehízo:
- **Forma**: isla con un lóbulo bajo (lago y puente), dos terrazas de roca con escaleras, calles que serpentean y vista en diagonal.
- **Palacio**:
  - en la terraza alta, la Torre Cinnabot entre agujas de alturas distintas y una cúpula;
  - encima, el **Cristal de Cinnaria** girando con halos y cristalitos en órbita.
- **Ciudad**: 135 casas, torrecitas y casas-bot repartidas sin orden, árboles en bosquecitos y faroles por las calles.
- **Bajo la isla**: cristales colgando, cascadas desde orillas y terrazas, y un arcoíris de lado.
- **Alrededor**:
  - once islitas a distintas alturas (cuatro con puentes colgantes);
  - dirigibles y globos con carita;
  - un mar de nubes, torres de nubes rosadas al fondo, neblina y chispitas.
- **Animales**: bandada de pajaritos, mariposas, ballenitas pastel, medusas que brillan y gatitos, conejitos y perritos que pasean por las calles.

**Nubes bonitas.** Ale dijo que las nubes se veían muy feas y pidió que fueran lindas y detalladas. Eran bolas lisas apiladas y la niebla de los reinos, cientos de manchas grises borrosas. Se hizo `nubesBonitas.ts` y se usa en todo el mapa:
- **Cúmulos de dibujo animado**: bolas de distinto tamaño con la base plana, más grandes arriba y con bultitos de «coliflor». Hay ocho acomodos y una forma de torre; se arman una vez y se reutilizan.
- **Luz propia** (shader): arriba blanco cálido, abajo sombra lila suave, el lado del sol durazno y un borde que brilla a contraluz. Lleva la neblina.
- **Se disuelven** con un tramado en vez de volverse transparentes.
- **Dónde**:
  - el mar de nubes del mapa (360 cúmulos en cuatro formas, antes 700 bolas);
  - las nubes que tapan los reinos sin descubrir: cúmulos que se mecen y, al descubrir el reino, se abren, suben, se achican y se deshacen;
  - las nubes altas con sombra, los pies de los arcoíris y el anillo de los árboles colosales;
  - en Cinnaria: el mar de abajo, las torres rosadas del fondo y el telón que se abre al llegar.

**Nubes de Cinnaria más densas y de formas distintas.** Ale pidió cambiarles la forma y que hubiera más. `nubesBonitas.ts` ganó cinco formas nuevas (copo redondo, banco, cumulonimbo con yunque, lenticular y corazón); las nuevas se miden solas para escalarlas a la medida pedida, y hay un detalle «medio». En Cinnaria:
- el mar de abajo tiene 210 nubes en dos capas y siete formas (antes 96 cúmulos iguales);
- al fondo hay cuatro cumulonimbos con yunque y tres torres, con cúmulos y copos al pie;
- un muro de bancos de nubes la rodea, abierto por donde llega la cámara;
- cinco platos lenticulares en lo alto, que giran despacito;
- 34 copos y corazones rosados flotan y se mecen entre las islitas (sin tocarlas ni tapar la vista);
- el telón que se abre al llegar tiene 84 nubes mezcladas (cúmulos, copos y bancos).

**Nubes rediseñadas.** Ale dijo que con tantas nubes se veían raras y pidió rediseñarlas bien (sombras, densidad, como fuera). Lo raro venía de bolas estiradas (salchichas), bultos todos iguales y luz pareja. Se rehízo `nubesBonitas.ts`:
- **Forma**: una envolvente con la silueta (cúpula, torre, yunque, copo, banco) cubierta de bolas grandes y algunas chicas; se arma con la proporción pedida y se escala igual en los tres ejes. Se quitaron los lenticulares y los corazones.
- **Pliegues**: oclusión horneada por vértice entre bolas vecinas.
- **Luz**: terminador suave, sombra azul lila, rebote del cielo, borde a contraluz y **sombras del sol** (el shader usa el mapa de sombras de three.js).
- **Cinnaria**:
  - un mar de nubes continuo (cúpulas sobre cúpulas) que recibe la sombra de la isla y aparece cuando la cámara lo cruza;
  - 15 cúmulos grandes que salen de él, cuatro torres al fondo (una con yunque) y nueve cúmulos chicos entre las islitas;
  - un telón de 34 cúmulos bien formados.
- **Dirigibles**: al pasar por delante de la cámara se meten hacia la isla, para no taparla.
- En el resto del mapa las mismas nubes quedan sin estirar: el mar, las que tapan los reinos (que además reciben sombra) y el anillo de los árboles colosales.

**Cámara libre en el mapa.** Ale pidió poder arrastrarse por el mapa con el clic izquierdo, acercarse y alejarse con la rueda y rotarlo con el clic derecho, en el Reino Nublar y en Cinnaria. En `mapa.ts`:
- encima de la vista que toca (mundo, bioma o Cinnaria) va un **ajuste** de la persona: desplazamiento sobre el suelo, acercamiento, giro e inclinación, que la cámara sigue suave;
- clic izquierdo arrastra (lo que se toca sigue al cursor), la rueda acerca hacia el cursor, el clic derecho gira e inclina y el doble clic vuelve a la vista de siempre; en el celular, un dedo arrastra y dos pellizcan y giran;
- con límites de distancia, de inclinación y de cuánto se aleja del centro;
- un clic sin arrastrar sigue eligiendo bioma o nivel; al cambiar de vista el ajuste vuelve a cero;
- el cursor es una mano (que agarra al arrastrar) y al abrir el mapa sale una ayudita que se va sola.

**Música nueva y cinemática nueva.** Ale dijo que la música era muy básica y repetitiva, que se escuchaba hasta en la cinemática, y pidió algo distinto y único. De la cinemática dijo que era demasiado básica, sin cambios de cámara, y pidió que el jefe final no se viera hasta el final del juego: la nube tenía que ser solo un secuaz, atacando por ejemplo Cinnaria. (Los niveles quedan para después.)
- **Música** (`musica.ts`, `audio.ts`): canciones nuevas y originales, de forma larga, que cambian en cada vuelta: «Vals de Cinnaria» (3/4, Fa lidio) en el título, «Rumbo al Reino Nublar» (giga en 6/8, Re mixolidio, aire celta) en los niveles y «Capitán Trueno» (7/8, mi frigio) en los jefes. Las canciones ahora pueden tener otros compases (`tiempos`) y saben en qué vuelta van (`vuelta`). La cinemática tiene su propia música en cuatro partes (paz, tormenta, caída y esperanza).
- **Cinemática** (`cinematica.ts`, rehecha): ~63 s, en la misma Cinnaria del mapa y después en la pradera. Once tomas con cortes, contrapicados, cámara en mano, fundidos de negro y de blanco (`UICine.fundido`). Quien ataca es el **Capitán Trueno** (el guardián del capítulo 1), gigante, con doce Nubarrones; el Barón Granizo solo se nombra. Se ve la Tormenta Gris avanzar por el mar de nubes, los rayos, las jaulas, la gente que se va en remolino, el robo del Cristal (la ciudad se queda gris) y a Cinnabot lanzado fuera de la isla, que cae hasta la pradera.
- **Cinnaria** (`mapaCinnaria.ts`) ahora entrega `lugares` (plaza, Cristal, orilla), `bichos` y `apagar(k)` para la cinemática.
- **Historia**: en la nota del juego, el Barón no aparece hasta el final; Cinnabot cae de Cinnaria al Reino Nublar.

**Enemigos rediseñados y la guarida del Barón.** Ale pidió rediseñar al Capitán de la cinemática y a los enemigos (se veían muy simétricos y básicos) con un diseño lindo que pegue con la estética. También pidió que al final, en vez del castillo del fondo, saliera la guarida del jefe final y la cámara se alejara pasando por todos los biomas de la isla, que se van cubriendo de niebla y nubes, hasta llegar a Cinnabot.
- **Cuerpo de nube** (`geoBolaNube`): panza redonda con bultos de distinto tamaño puestos a propósito sin simetría y un rulito; la semilla lo da vuelta para que no sean todos iguales.
- **Ojos**: en 3D en `enemigos.ts` (blanco, pupila con dos brillos, ceja gruesa; uno distinto del otro; parpadean) y una textura nueva para los de `jefes.ts` y `bichos.ts`.
- **Capitán Trueno**: bigote de manubrio enrulado, nariz, gorro ladeado con banda dorada, charreteras, medalla y guantes. **Nubarrón y Granicero**: quepis ladeado; **Chispín**: pinchos distintos.
- **La guarida del Barón** (`mapaGuarida.ts`): la Ciudadela Granizo al norte de la isla, en el mapa.
- **El final de la cinemática**: se va a negro y sigue en el mapa (`UICine.vuelo` → `dibujarMapa` con `vuelo`): la guarida de cerca, la cámara que se aleja alto hacia el sur mirando hacia atrás, los reinos que deja atrás se cubren de nubes (la animación de despejar, al revés) y baja hasta Cinnabot. Tiene su música («cineGuarida»: amenaza en re menor, el motivo de la giga y llegada en Re mayor). La fortaleza del fondo del nivel se esconde durante la cinemática.

**Niveles de tierra firme.** Ale dijo que los niveles se sentían repetitivos, vacíos y simples, que los quería más grandes, más largos, con el mapa más extenso y no solo islas.
- **Tierra firme** (`terreno.ts`, nuevo): un continente flotante hecho de zonas que se juntan (llanos, caminos que suben y bajan, lomas y huecos). La altura en cada punto es la de la zona más alta (mesetas con acantilados) más unas ondas suaves; las orillas se ondulan. Es un `Suelo` con relieve: `Suelo` ganó `alturaEn`, `resbalaEn` y `chocar`, y `jugador.ts` camina por subidas y bajadas sin saltitos y choca con lo que sube más que un escalón (0,4). Los ríos tienen agua: caerse bota a Cinnabot.
- **Cómo se ve** (`tierraMalla.ts`, nuevo): grilla de 0,5 (0,9 en calidad baja) con los puntos de la orilla corridos a la orilla (borde curvo, sin escalones); pasto en manchas, senderos que se funden con el pasto, acantilados de roca, borde de tierra y panza de roca en capas, más honda al centro; ríos que corren y caen en cascada por la orilla; todo en trozos de ~36 m para dibujar solo lo que se ve. Los bosques son árboles de adorno instanciados (`crearArboleda`, con `arbol(semilla, liviano)` más simple). La pradera (`pradera.ts`) pone pasto, flores y adornos siguiendo el relieve (`IslaVerde.altura`, `pasto`, `decor`) y también en trozos.
- **Niveles** (`generador.ts`, rehecho): secciones de pradera, río (o grieta, o lava), meseta con rampas y enredadera, bosque con claro escondido, terrazas, cresta y abismos (islitas, nubes que caen, viajera, ascensor, bajada, puente colgante, ventarrón). Cada nivel mide de 250 a 430 m (antes ~120), con un pueblo al inicio, aldeas, 7 a 17 enemigos, 80 a 140 monedas y hasta 6 banderas. Los planes de cada reino están en `niveles.ts`. Las nubes, el mar de nubes y la Fortaleza se alargan con el nivel.
- **Pruebas**: el recorrido de cada nivel ahora son tramos a pie o saltando (`Paso`); la prueba 23 hace los ~600 tramos de los 16 niveles como una persona (corre, salta en la orilla o frente a un escalón alto, planea y suelta encima del destino) y revisa que el camino vaya seguido del inicio a la puerta. Las banderas pueden quedar sobre la tierra firme.

**El vuelo, a ras de suelo.** Ale aclaró que la cámara del final no era la que pedía: quería una como la del juego, que pasara por los biomas siguiendo el recorrido de los niveles y no desde arriba, y que la niebla apareciera mientras la cámara se aleja, no mientras está ahí.
- **Vuelo** (`mapa.ts`): la guarida de cerca (3,6 s), un corte a negro y la cámara en el suelo, en el último nivel. Recorre al revés una curva que pasa por los 24 niveles (~23 s), a unos 10 de altura sobre el suelo (mirando los cerros de alrededor para no meterse en ellos), mirando hacia atrás por el camino, hacia la guarida. Cada reino se cubre de nubes cuando la cámara ya pasó 28 más allá de su primer nivel. Termina detrás de Cinnabot, mirando al norte. Dura 30 s.
- **Música** («cineGuarida», `musica.ts`): de 7 a 11 compases (~31 s), con ocho de viaje en vez de cuatro.

**Lo mejor de cinco juegos.** Ale pidió analizar Super Mario Odyssey, Donkey Kong Bananza, Kirby, Crash Bandicoot y Astro Bot (animaciones, mecánicas y jugabilidad) e implementar lo mejor, sin tocar el mapa.
- **Movimientos** (`jugador.ts`, `cinnabot.ts`): deslizarse por la pared, salto de pared y cornisa (agarrarse de un borde que quedó a 0,35–0,62 y subir), de Mario Odyssey; con poses nuevas (una mano en la pared; colgado con las dos manos; el impulso al subir). El jugador ahora sabe cuándo choca con una pared (de islas o de la tierra firme). La tierra firme solo cuenta como pared lo que queda hacia donde se mueve (antes, parado al pie de un acantilado, quedaba trabado).
- **Animaciones**: esperando, Cinnabot se impacienta, da saltitos y apunta hacia adelante (Astro Bot); y gira la cabeza a mirar lo interesante que tiene cerca.
- **Rocas de oro** (`destruibles.ts`, de DK Bananza): se rompen pedazo a pedazo con escombros que rebotan, monedas, pausa de impacto y sonido que sube; algunas guardan un corazón o un cristal (`oculto: "roca"`).
- **Cajas TNT y «¡Todas las cajas!»** (`objetos.ts`, de Crash): cuenta 3-2-1 al pisarlas, explosión en cadena, premio por romper todas.
- **Cuesta del granizo** (sección nueva del generador, de Crash): un cañón por el que bajan bolas de granizo enormes con cara enojada; recovecos para esconderse. Está en 9 de los 16 niveles de camino.
- **Misiones** (de Kirby): 4 a 7 por nivel, algunas secretas; aviso al cumplirlas, estrellas en la pantalla final, guardadas en el navegador.
- **Sonidos nuevos**: pared, cornisa, mecha, explosión, roca, roca rota, retumbo y misión.
- **Pruebas**: la 24 revisa pared y cornisa; la 23 también recorre los recovecos de la cuesta y revisa las rocas.

**Más movimientos y animaciones para Cinnabot.** Ale dijo que las animaciones y movimientos de Cinnabot se quedaban cortos y que siguiera mejorando los niveles. Movimientos nuevos (`jugador.ts`): **planchazo** (la picada que cae al suelo sigue deslizándose de panza), **salto de panza** (saltar en el planchazo: largo y bajo con mortal), **salto rodante** (saltar rodando: 12,5 hacia adelante), **tobogán** (agacharse en una bajada: acelera cuesta abajo hasta 14), **empujar** paredes y **moverse colgado** de una cornisa hacia los lados. Animaciones nuevas (`cinnabot.ts`): tres ritmos de correr (caminar, trotar torciendo el torso, esprintar con los brazos atrás después de 1,4 s), poses distintas para el primer y segundo salto, flotar un instante en lo más alto y mirar hacia abajo al caer, amortiguación al aterrizar según la caída, **mareo** con estrellitas al ser herido, respiración agitada con una sola vida, baile o mirar el cielo esperando, jugar con las orejas, y tres celebraciones. Niveles: cada meseta de los niveles de camino tiene una **chimenea** de salto de pared (dos pilares de 8,5 de alto con un Nubotín o corazón arriba y monedas en el aire) y un letrero de tobogán en su rampa; los capítulos hechos a mano ganan rocas de oro y TNT (`mejorarCapitulo`). Pruebas: la prueba 23 sube las 10 chimeneas con saltos de pared y la nueva prueba 25 revisa los movimientos nuevos.

**Cinnaria por dentro.** Ale pidió poder entrar a Cinnaria y ver a los que había rescatado. Con «☁️ Cinnaria» en el título o «🏠 Entrar a Cinnaria» en el mapa (`?nivel=cinnaria`) se recorre la misma ciudad del mapa, agrandada 2,4 veces, sobre su forma de verdad (`sueloCinnaria.ts`: isla, lóbulo, plaza, terrazas y escaleras), chocando con casas, torres y árboles, y con una cámara que se acerca si algo la taparía. Los amigos rescatados bailan en ronda en la plaza con su nombre, saludan a Cinnabot y cuentan algo al acercarse; los que faltan son un «?» que dice dónde siguen atrapados. Los Nubotines liberados (ahora se guardan al rescatarlos) pasean por las calles. La ciudad está gris sin el Cristal y recupera su color con cada amigo. Un cañón al final de la escalera sube a la terraza del palacio, otro sale del lago, y la Puerta Estrella devuelve a la aventura (`nivelCinnaria.ts`, `visitaCinnaria.ts`). Prueba 26.

**Cristales, fichas y la Máquina de la Suerte.** Ale pidió un sistema de canje con los cristales (cada 6, un tiro) y una máquina de garra en Cinnaria con esferas que traen premios (los canjeables en la vida real, después). Cada cristal cuenta una vez y se guarda al tomarlo; 6 cristales dan una ficha (`canje.ts`). La máquina está en la plaza (`maquina.ts`) y, al pedir que se abriera una pantalla con la vista dentro de la máquina llena de bolas (con ejemplos de juegos de garra de celular), se hizo la **pantalla de la garra** (`pantallaGarra.ts`, `panelMaquina.ts`): escena propia con unas 150 esferas con física (se apilan, ruedan y se acomodan), garra dorada de tres dedos, palanca y botón grandes, reloj, cristales y fichas arriba, y la esfera ganada que aparece frente a la cámara y se abre. El color dice la rareza; las raras resbalan más; desde el segundo fallo seguido la garra agarra seguro. Hay 22 figuritas en un álbum; una repetida devuelve 2 cristales. Prueba 27.

**Cinnaria con vida, color y cámara libre.** Ale mostró que en la ciudad los animales eran más grandes que Cinnabot, las mariposas tapaban toda la pantalla y la plaza estaba vacía y blanca, y pidió más cosas, más color, más vida y poder girar la cámara. Los animalitos y mariposas del mapa se esconden en la visita y hay otros a la medida de Cinnabot, que se le acercan si está quieto y se asustan si pasa corriendo; la plaza tiene un mosaico de colores, una calesita, tres puestos con vendedor, jardineras con flores y bancas, banderines desde la estatua y flores en el pasto (`adornosCinnaria.ts`); el gris es más suave y los colores más saturados; y la cámara se gira, inclina y acerca libremente (`camaraLibre.ts`).

**Versión 1.1.0.** La isla tarda ~1,7 s en armarse, por partes y en segundo plano.
