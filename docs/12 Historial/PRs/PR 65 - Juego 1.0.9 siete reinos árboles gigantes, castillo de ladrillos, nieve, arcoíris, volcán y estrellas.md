---
tags: [portal-sophia, historial, pr]
pr: 65
fecha: 2026-12-03
estado: publicado
rama: juego-reinos
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]] · [[Pruebas y CI]] · [[Mapa de archivos]]
# PR #65: Juego 1.0.9: mapa de siete reinos (árboles gigantes, castillo de ladrillos, nieve, arcoíris, volcán y estrellas)

> [!info] 2026-12-03 · publicado · rama `juego-reinos` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/65)

Ale pidió escenarios distintos que se sintieran como reinos diferentes, y que se vieran bien:
- árboles gigantes que atraviesan las nubes;
- un castillo gigante en el cielo, con islas de ladrillo en vez de islas flotantes;
- montañas nevadas, con nieve;
- arcoíris;
- un volcán con lava;
- uno estelar.

Después pidió que los reinos estuvieran en un **mapa**: pasar un nivel y avanzar al siguiente, derrotar al jefe principal del reino tras unos cuantos niveles, y que en el mapa, lleno de nubes, las nubes desaparezcan y se descubra el reino nuevo.

Y que el mapa fuera **en 3D**, como una vista del mundo: al hacer clic en un reino, zoom al reino, y ahí se elige el nivel.

> [!warning] El PR se fusionó cuando iba en el commit `847f813` (el continente con siete biomas). Los cuatro cambios siguientes del mapa (más detalle, la isla gigante, el mapa más grande y la versión dos veces más grande) quedaron fuera y llegaron a `main` con [[PR 66 - Juego 1.1.0 Reino de los Cerezos, ballena estelar, dragones y arcoíris en el cielo|el PR #66]].

**Mapa del mundo en 3D** (`mapa.ts`, `mapaIsla.ts`, `mapaDecor.ts`, `niveles.ts`, `generador.ts`)
- Al ver la primera versión (islas separadas), Ale dijo que se veía fea y apagada. Pidió un solo mapa unido pero separado por biomas, con niebla densa en los que faltan descubrir, y más color.
- Ahora es un solo continente que flota sobre un mar de nubes, con siete biomas de colores vivos que se mezclan en los bordes. Un camino de piedritas une los 21 niveles.
- Clic en un bioma → zoom a él y se eligen sus niveles.
- Después pidió más detalle. Se agregaron vegetación por bioma, lagos (de agua, de hielo, de lava y de polvo de estrellas), cascadas por la orilla, un molino, una casita en el árbol, un iglú, la muralla con foso, un observatorio, partículas propias de cada bioma, pájaros y el número de cada nivel en un globito.
- Luego pidió que no fuera «por líneas»: **una isla gigante** con los biomas repartidos, detallada, realista y con sombras. El mapa se rehízo así:
  - **Terreno** (`mapaIsla.ts`): costa irregular con playas y acantilados en capas, y la roca de la isla colgando debajo.
  - **Biomas**: manchas de forma irregular que se mezclan de a poco, cada una con su relieve (lomas, montañas con crestas, la colina del castillo, el volcán con cráter, la meseta a escalones).
  - **Camino**: una curva que pasa por los 21 niveles, con el suelo aplanado y pintado.
  - **Agua**: dos ríos con cauce, puentes y cascadas; el agua tiene orilla con espuma.
  - **Color y luz**: oclusión ambiental en los valles, sol con sombras grandes y reflejos del cielo.
  - **Encima** (`mapaDecor.ts`): bosques y claros repartidos con ruido (miles de árboles, pinos, pasto, flores, rocas y cristales con InstancedMesh), el castillo con muralla en su colina, el volcán humeando, el observatorio, el arcoíris enorme, pueblitos y molino.
  - **Niebla**: en los reinos sin descubrir, además de las nubes, el suelo y el agua se ven blancos de neblina, con el borde suave, y recuperan el color al descubrirlos.
  - **Tiempo**: la isla se calcula en ~0,4 s (en el PC) y se guarda para las próximas veces.
- Después pidió el mapa **más grande** y con algo más de detalle:
  - la isla creció 1,5 veces de lado (`ESCALA`), con más bosques, dos lagos nuevos, el volcán más alto y la roca de abajo más honda;
  - el castillo, el molino, la casita del árbol, el iglú, el observatorio y los pueblos se agrandaron;
  - se agregaron piedritas y faroles junto al camino, ovejas, tocones y troncos, hongos que brillan y globos aerostáticos;
  - el lienzo del mapa ocupa casi toda la pantalla;
  - la isla se calcula en ~0,5 s, porque se salta lo que queda lejos de la costa.
- Al final pidió cascadas que caigan al vacío, islas más pequeñas flotando encima, el castillo flotando, los árboles gigantes, una zona con estrellas, y todo **dos veces más grande**:
  - la isla pasa a `ESCALA` 3 (unas 320 × 270 unidades) con el relieve 1,5 veces más alto (`ALTO`);
  - seis arroyos nuevos, además de los dos ríos: las cascadas que caen al vacío pasan de 3 a 10 (dos de lava), con espuma arriba y neblina abajo;
  - de 2 a 4 islitas flotantes por reino, con su decorado y muchas con su cascada;
  - el castillo flota en su propia isla, con una cascada y un puente de arcoíris;
  - cinco árboles colosales que atraviesan un anillo de nubes;
  - una cúpula de noche estrellada sobre el reino Estelar, con nebulosas y estrellas fugaces;
  - las sombras siguen a la cámara (más nítidas en el zoom);
  - la isla se arma por partes en segundo plano desde el título (~1,1 s sin congelar el juego).
- Siete reinos de **tres niveles** (21 en total). Los dos primeros terminan en la **Puerta Estrella**; el tercero tiene al **jefe** y a un amigo que rescatar.
- Los biomas sin descubrir están bajo niebla espesa, con su paisaje escondido. Al derrotar al jefe, la niebla del siguiente se disipa, su suelo recupera los colores y aparecen su paisaje y su nombre.
- Cinnabot salta sobre el pedestal del nivel elegido. Dorado con estrella en los terminados, corona en los del jefe.
- Los 14 niveles de camino se arman por tramos según el reino, con sus mecánicas propias.

**Reinos** (`tema.ts`, `reinos.ts`, `estilosIsla.ts`)
Cada capítulo es un reino, con su cielo, su luz y sus colores, y además:
- un **decorado gigante** alrededor: árboles enormes con copas de otoño, el Castillo Celeste con torres y banderas, montañas nevadas, arcoíris gigantes, un volcán humeando con ríos de lava y mar de lava, o el espacio (estrellas que titilan, planeta con anillos, luna, asteroides y estrellas fugaces);
- **islas propias**: roca de caramelo, nieve con carámbanos y lagos de hielo, torres de ladrillo con techo hacia abajo, roca volcánica con vetas de lava, o roca violeta con cristales;
- **árboles propios** (pinos nevados, árboles de brasa, árboles de cristal) y **adornos** (muñecos de nieve, banderines, macetas, rocas de brasa, estrellitas);
- algo **flotando en el aire**: nieve, brasas, estrellitas o chispitas de colores.

Los capítulos 2 y 3 pasan a ser el Reino de los Árboles Gigantes y el Reino Arcoíris.

**Niveles del jefe nuevos** (reinos 4 a 7)
- **4 · Cumbres Escarcha** (Pompón): lagos de hielo que resbalan, ventarrones, enredadera y el **Búho Escarcha**.
- **5 · Castillo Celeste** (Lucero): torres y losas de ladrillo, losas viajeras, botón azul, baldosas, torre secreta y el **Caballero Trueno**.
- **6 · Volcán Brasa** (Ascua): **llamaradas** que queman, aire caliente, géiser y el **Duque Magma**.
- **7 · Reino Estelar** (Nébula): géiser de estrellas, corriente, viento solar y el **Gran Nebulón**.

Los guardianes de los capítulos 4 a 7 son versiones, con más vida, de los de los capítulos 1 a 3.

**Otros cambios**
- La cinemática muestra a los siete amigos.
- «Capítulos» pasa a ser «Mapa», y al terminar un nivel aparece «Ver el mapa».
- `?reino=…` permite probar un reino en cualquier capítulo.

**Pruebas**
- Los niveles del jefe de los reinos 4 a 7 completos.
- Los 14 niveles de camino, de punta a punta, con sus islitas secretas.
- Sus géiseres y corrientes.
- El hielo resbala y las llamaradas queman.

Versión **1.0.9**.
