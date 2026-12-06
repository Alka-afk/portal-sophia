---
tags: [portal-sophia, extras, sorpresa, juego]
---
↑ [[Extras para Sophia]] · [[Sorpresa en mantención]]
# 🎮 Cinnabot y el Reino Nublar (juego 3D)

El juego sorpresa para Sophia: un plataformas 3D con **Cinnabot de protagonista**. Por ahora está **en obra y aparte del portal**. Vive en `juego3d/`, no se publica en sophii.netlify.app y el botón rojo «?» sigue mostrando solo la pantalla [[Sorpresa en mantención]]. Cuando esté terminado, se conecta a ese botón.

**Versión actual: 1.0.9.** Se ve en el título y en la pausa, y está en `juego3d/src/version.ts`. Cada PR del juego sube la versión en uno: 1.0.0 = #56, 1.0.1 = #57, 1.0.2 = #58, 1.0.3 = #59, 1.0.4 = #60, 1.0.5 = #61, 1.0.6 = #62, 1.0.7 = #63, 1.0.8 = #64, 1.0.9 = #65.

## El mapa del mundo (desde el PR #65; la isla actual, desde el PR #66)
El juego es un **mapa 3D**: **una isla gigante** que flota sobre un mar de nubes, con los **ocho reinos como biomas** repartidos por ella. No hay bordes rectos: cada bioma es una mancha con forma irregular y se mezcla de a poco con sus vecinos.
- Nubes (sur): lomas verdes con flores, bosquecitos, un pueblito con molino y un lago con patito;
- Árboles Gigantes (suroeste): pasto dorado de otoño, cinco **árboles colosales** (hasta 50 unidades de alto, con raíces y ramas) que atraviesan un anillo de nubes, bosque de otoño, hongos y una casita en un árbol;
- Arcoíris (noroeste): praderas con manchones de flores, árboles pastel, chupetines gigantes y un arcoíris enorme;
- Cumbres Nevadas (centro): montañas con crestas y roca, nieve desde media altura, bosques de pinos y un lago congelado con iglú;
- Castillo Celeste (este): el castillo con muralla y torres **flotando sobre su propia isla**, con una cascada y un puente de arcoíris que sube desde los jardines; cipreses y un pueblito abajo;
- Volcán Brasa (noreste): un volcán con cráter de lava, humo y brasas; ríos de lava que bajan por las laderas y un lago de lava;
- Estelar (norte): una meseta violeta a escalones con estrellitas que brillan, árboles de cristal, un observatorio y un planeta con anillo y luna, todo bajo una **cúpula de noche estrellada** (estrellas que titilan, nebulosas de colores y estrellas fugaces);
- Cerezos (noroeste, desde el PR #66): la Asia antigua: montañas-pilar con paredes de roca y vegetación (algunas con una pagoda en la punta), bosques de bambú, cerezos en flor y alfombras de pétalos, una gran pagoda de cinco techos, un templo, puertas rojas y faroles de piedra a lo largo del camino, estanques con puentes rojos en arco y carpas nadando, y faroles de papel que suben.

**En el cielo** (`mapaCielo.ts`, desde el PR #66) hay arcoíris grandes que nacen de nubes, nubes altas que pasean (su sombra cruza la isla) y animales que vuelan:
- la **ballena estelar**: enorme, azul de noche con estrellas que titilan en el lomo, panza clarita, aletas y cola que se mueven, y una estela de polvo de estrellas;
- tres **dragones** largos como serpientes (jade, rojo y lavanda), con cuernos, bigotes, crin dorada y patitas, que vuelan ondulando entre las nubes;
- una bandada de **grullas** en V.

**Cinnaria** (`mapaCinnaria.ts`, desde el PR #66): la ciudad de Cinnabot flota muy arriba del mapa y normalmente no se ve. El botón **«☁️ Cinnaria»** (arriba a la derecha del mapa) lleva a verla:
- **Al pasar el cursor**, la cámara sube en ~3,6 s mirando hacia la isla, que aparece tapada por nubes. En la segunda mitad del viaje las nubes se abren y se apartan. Al sacar el cursor, vuelve al mapa.
- **Con un clic** (o tocando, en el celular) la vista se queda en Cinnaria, y ahí se puede mover, acercar y girar la cámara igual que en el mapa. Se sale con «🌍 Volver al mapa», con otro clic o con Esc. El botón **«🏠 Entrar a Cinnaria»** del panel lleva a recorrerla por dentro (ver [[#Cinnaria por dentro]]).
- **La isla** no es pareja:
  - la isla grande, un lóbulo más bajo con un lago y puente rosado, y dos terrazas altas de roca en capas, unidas por escaleras;
  - calles que serpentean y miran a una vista en diagonal (no de frente).
- **El palacio** (en la terraza alta):
  - la **Torre Cinnabot**, de cuatro pisos, rematada por una cabeza de Cinnabot con la carita encendida;
  - seis agujas de alturas distintas con techos pastel y una cúpula rosada con columnas;
  - encima flota el **Cristal de Cinnaria** (el poder oculto), que gira y brilla con dos halos y siete cristalitos en órbita.
- **Abajo**:
  - una plaza con la estatua gigante de Cinnabot y una fuente;
  - unas 135 casas repartidas sin orden: casitas blancas con techos redondos pastel, torrecitas y casas-bot con forma de cabeza de Cinnabot, todas mirando a su calle;
  - árboles de algodón en bosquecitos y faroles a lo largo de las calles;
  - un jardín con glorieta en la terraza chica.
- **Por fuera**:
  - cristales pastel que cuelgan bajo la isla;
  - cascadas desde las orillas y desde la terraza;
  - un arcoíris de lado sobre el lóbulo.
- **Alrededor**:
  - once islitas a distintas alturas (cuatro unidas con puentes colgantes);
  - tres dirigibles y cinco globos, con carita;
  - un **mar de nubes** continuo abajo (cúpulas sobre cúpulas) que recibe la sombra de la isla, con cúmulos grandes que salen de él;
  - al fondo, torres de nube y un cumulonimbo con yunque;
  - unos pocos cúmulos chicos que flotan entre las islitas;
  - neblina que pasa y chispitas que suben; las nubes que la tapan (cúmulos y copos) se abren como telón y se disuelven.
- **Animales robot como Cinnabot**:
  - gatitos, conejitos (que saltan) y perritos que pasean por las calles y la plaza;
  - una bandada de 34 pajaritos que vuela junta;
  - mariposas en los jardines;
  - cuatro ballenitas pastel que nadan por el cielo;
  - medusas que brillan.
- Por dentro se puede recorrer: ver [[#Cinnaria por dentro]].

## Cinnaria por dentro
Desde el PR #66 se puede **entrar a Cinnaria** con el botón «☁️ Cinnaria» del título o con «🏠 Entrar a Cinnaria» en el mapa (en la dirección: `?nivel=cinnaria`). Es una visita, no un nivel: no hay enemigos ni misiones y caerse no quita vidas (se vuelve a la plaza).
- **Es la misma ciudad del mapa**, agrandada 2,4 veces (la escala de la cinemática), con las nubes abiertas. La neblina que pasa (manchas pensadas para verla de lejos) no está. Se camina sobre su forma de verdad (`sueloCinnaria.ts`): la isla grande con su orilla ondulada, el lóbulo del lago más abajo, la plaza (un escalón suave), las dos terrazas con su pared de roca y las escaleras como rampas. Las casas, torres, árboles, la estatua y la fuente chocan, y la cámara se acerca a Cinnabot si una casa o la copa de un árbol la taparía.
- **La cámara es libre** (`camaraLibre.ts`): se gira e inclina arrastrando con el botón derecho del mouse (o el del medio), con Q y R, con la palanca derecha del control o arrastrando un dedo por la pantalla; se acerca y aleja con la rueda, con Z y X o pellizcando. Cinnabot camina hacia donde mira la cámara, y si no se toca un rato, la cámara se acomoda sola detrás de él cuando corre. Empieza más cerca y más baja que en los niveles, para ver la ciudad a la altura de Cinnabot.
- **La plaza tiene vida y color** (`adornosCinnaria.ts`): un mosaico de colores en el piso (flor y estrella al centro, rayos pastel y borde de baldosas), una **calesita** que gira con asientos de nube y estrella que suben y bajan, tres **puestos** (helados, algodón de azúcar y globos, con toldo a rayas y un Nubotín vendedor), **jardineras** con flores y una banca al lado, **banderines** que cuelgan de la cabeza de la estatua a los faroles y se mecen, y flores sueltas en el pasto de alrededor.
- **Animalitos a la medida de Cinnabot**: los gatos, conejos y perros robot del mapa (que a esta escala eran más grandes que él) y sus mariposas gigantes no están. En su lugar pasean unos 24 animalitos chicos por la plaza y las calles: si Cinnabot se queda quieto cerca, se le acercan y le dan un corazoncito; si pasa corriendo, saltan y se apartan. Hay mariposas chiquitas alrededor de las jardineras y las flores, que se escapan hacia arriba si Cinnabot se acerca.
- **Está gris**: el Capitán Trueno se llevó el Cristal (en su lugar, sobre la torre, no hay nada, y un letrero lo cuenta). Con cada amigo que vuelve, la ciudad recupera un poco de su color (desde que Ale pidió más color, el gris es suave y los colores de la visita están más saturados).
- **Los amigos rescatados** (los de los jefes ya vencidos) bailan en ronda en la plaza, cada uno de su color y con su nombre encima. Miran a Cinnabot cuando se acerca, lo saludan con un salto («¡Hola, Cinnabot!»), y al lado cuentan algo, como un letrero (cada uno tiene su frase). A ratos saltan, giran o aletean las orejas.
- **Los que faltan** son un pedestal con un «?» que flota: dice en qué reino sigue atrapado (o «en un reino que todavía no descubres» si aún no se llega).
- **Los Nubotines liberados** pasean por las calles y la plaza (hasta 48), se detienen a mirar a Cinnabot y saltan de alegría cuando pasa cerca. Se guardan al rescatarlos (`reino:nubotines` en el navegador); de antes solo se sabe si se rescataron todos los de un nivel (su misión), y esos cuentan completos.
- **Para recorrer**: la escalera del palacio se sube a pie, pero le falta el último tramo: ahí hay un **cañón de nube** que lanza a la terraza del palacio (pasando por monedas). Al jardín se llega por su escalera y con un par de saltos. Desde la orilla se puede bajar al lóbulo del lago, y otro cañón devuelve a la ciudad. En la plaza hay tres pelotas para patear.
- **Para salir**: la **Puerta Estrella** de la plaza lleva al último nivel al que se llegó.
- Al norte de la plaza está la **Máquina de la Suerte** (ver abajo).

### Cristales, fichas y la Máquina de la Suerte
Desde el PR #66 los Cristales Arcoíris sirven para algo más (`canje.ts`):
- **Cada cristal cuenta una vez** (por nivel y por cristal) y queda guardado al tomarlo (`reino:cristales`); al tomar uno nuevo, el aviso dice «+1 💎 para la Máquina de la Suerte». Volver a jugar un nivel no da más. De antes solo se sabe si se juntaron todos los de un nivel (su misión): esos niveles cuentan completos.
- **6 cristales = 1 ficha**, y cada ficha es un tiro de la garra. Lo canjeado, las fichas, los tiros y la colección se guardan en `reino:maquina`.
- **La máquina de la plaza** (`maquina.ts`) es el aparato por fuera: base rosada, vidrio, esferas de colores, la garra dorada paseando sola, un letrero y lucecitas. Frente al tablero, un letrero dice cuántos cristales y fichas hay, y **E** (o ✊) la abre.
- **La pantalla de la garra** (`pantallaGarra.ts`, `panelMaquina.ts`) se abre con un destello y tapa todo: la vista es **dentro de la máquina**, desde arriba y adelante, mirando un pozo lleno de unas 150 esferas (110 en calidad baja) sobre un fondo pintado con el cielo de Cinnaria, paredes a rayas con festón y un cajón de salida de acrílico con borde dorado.
  - Las esferas tienen **física de verdad**: caen y se apilan al abrir, ruedan, se acomodan en el hueco que deja la que se lleva la garra, la garra las aparta al bajar y la que se resbala cae y rebota.
  - Arriba están la colección, el reloj del tiro, los cristales, las fichas y salir (✕, Shift o Esc). Abajo, una **palanca** grande que se arrastra (o WASD/flechas), el botón para canjear y el **botón grande**: «¡JUGAR!» gasta una ficha, «¡AGARRA!» baja la garra (también Espacio o E).
  - Un tiro dura 20 s. La garra baja hasta tocar las esferas, se cierra, sube y vuelve a la salida. Si agarró una, cae por la salida, aparece frente a la cámara, gira, se abre con chispas y trae un premio; por la de arriba entra una esfera nueva.
  - **El color dice la rareza**: celeste común, rosa rara, lila épica y dorada legendaria (siempre hay al menos una dorada a la vista). Las raras resbalan más: a veces la garra la levanta y se le cae a medio camino («¡Casi!»). Desde el segundo tiro fallido seguido, la garra agarra seguro lo que tenga al alcance.
  - **Premios**: 22 figuritas de la colección (8 comunes, los 8 amigos como raras, 4 épicas y 2 legendarias); casi siempre sale una que falta, y una repetida devuelve 2 cristales. El álbum muestra las que se tienen y las que faltan («?»).
  - Los premios canjeables en la vida real vienen después: cada premio ya tiene un tipo (`coleccion` o `vidaReal`) para sumarlos.
- Suena el «Vals de Cinnaria».

Encima de los reinos **flotan islitas** (de 2 a 4 por reino) con su pasto, árboles, pinos nevados, cristales o lava según el reino de abajo; muchas tienen su propia cascada que cae al vacío.

Cómo está hecha:
- **El terreno** (`mapaIsla.ts`) se calcula una vez sobre una grilla de 0,7 unidades; la isla es **un óvalo grande y redondeado** (una superelipse, `OVALO`) de unas 470 × 400 unidades que abarca los ocho reinos (`ESCALA` = 3 agranda el plano; `ALTO` = 1,5 estira el relieve). Tiene:
  - costa irregular con playas angostas y **acantilados** con capas de roca;
  - debajo, la roca de la isla colgando con puntas;
  - el relieve propio de cada bioma.
- **El camino**: una curva suave que pasa por los 21 niveles. El suelo se aplana bajo él y se pinta de tierra: adoquines en el castillo, piedra oscura en el volcán, polvo brillante en las estrellas.
- **Ríos y lagos**: dos ríos bajan de las montañas y seis arroyos salen de los lagos o bajan a la orilla. Todos cavan su cauce y tienen **puentes** donde los cruza el camino. Cada río se alarga solo hasta pasar la orilla y cae en **cascada al vacío**: el agua baja **pegada a la pared del acantilado** (un poquito por delante, así se ve entera), sigue cayendo donde termina la pared, tiene espuma arriba y neblina al pie. Por el lado del volcán caen dos de lava. El agua tiene orilla clarita con espuma y ondas que brillan.
- **Colores**: los de cada bioma, roca en las pendientes, nieve en lo alto y sombra suave en los valles (oclusión ambiental calculada con el relieve).
- **Luz y sombras**: sol de la tarde con sombras (mapa de 4096) que siguen a la cámara: en la vista del mundo cubren toda la isla y en el zoom solo el reino, más nítidas. Reflejos suaves del cielo.
- **Encima** (`mapaDecor.ts`) van miles de árboles, pinos, matas de pasto, flores, rocas y cristales, dibujados con InstancedMesh y repartidos con manchas de ruido (bosques y claros), más los lugares especiales (castillo, molino, iglú, observatorio, arcoíris, volcán humeando). También hay piedritas a los lados del camino y faroles cada tanto, rebaños de ovejas, tocones y troncos caídos en el bosque, hongos que brillan en las estrellas y globos aerostáticos que pasean por el cielo (su sombra cruza la isla). En el aire flota lo propio de cada bioma: polen, hojas que caen, chispitas, nieve, brasas y estrellas; y hay pájaros volando.
- La isla se arma **por partes** (~1,7 s en total en el PC, sin congelar el juego) y empieza sola a los 2,5 s de estar en el título, así el mapa abre al tiro; si todavía no está, el mapa muestra «Dibujando el mundo…». Lo que queda muy afuera de la costa no se calcula. Se guarda para las próximas veces que se abre el mapa.
- El mapa ocupa casi toda la pantalla (hasta 1700 px de ancho).

Detalles del mapa:
- al hacer zoom, cada nivel muestra su número en un globito (la corona en el del jefe). Al principio solo se ve el bioma de las Nubes; los demás están cubiertos de **nubes espesas** con un «?»: cúmulos apretados que se mecen encima, y su suelo y su agua se ven blancos de neblina (sin mostrar lo que hay), con el borde suave igual que los biomas.
- **Mover la cámara** (desde el PR #66), en el Reino Nublar y en Cinnaria:
  - **clic izquierdo y arrastrar**: se mueve por el mapa (lo que se toca sigue al cursor);
  - **rueda**: acerca o aleja, hacia donde apunta el cursor;
  - **clic derecho y arrastrar**: gira alrededor e inclina la vista;
  - **doble clic**: vuelve a la vista de siempre;
  - en el celular: un dedo arrastra; dos dedos pellizcan para acercar y giran para rotar.
  Hay límites (no se aleja demasiado ni pasa bajo el suelo). Un clic sin arrastrar sigue eligiendo bioma o nivel. Al cambiar de vista (otro bioma, «Ver el mundo», Cinnaria) la cámara vuelve a su encuadre. Al abrir el mapa sale una ayudita abajo, que se va sola o al mover la cámara.
- **Vista del mundo**: la cámara mira toda la isla desde arriba y se mece despacito (hasta que la persona la mueve). **Clic en un bioma** → la cámara hace **zoom** encuadrando sus tres niveles y se eligen sus tres niveles (pedestales sobre el camino y botones abajo). «Ver el mundo» vuelve atrás.
- Cada reino tiene **tres niveles**: dos niveles de camino que terminan en la **Puerta Estrella** (un arco de arcoíris con una estrella gigante) y un tercero con el **jefe principal** del reino, donde se rescata a un amigo.
- Al derrotar al jefe, la próxima vez que se abre el mapa **las nubes del reino siguiente se abren hacia afuera, suben, se achican y se deshacen**, y aparece el reino nuevo con su nombre.

**Las nubes** (`nubesBonitas.ts`, desde el PR #66) son cúmulos de dibujo animado con volumen y se usan en todo el mapa: el mar de nubes, las que tapan los reinos, las nubes altas, los pies de los arcoíris, el anillo de los árboles colosales y todas las de Cinnaria.
- **Forma**: cada nube parte de una **envolvente** con su silueta (cúpula, torre que se angosta, yunque, copo, banco), con planta de óvalo y bultos de ruido. Sobre ella van bolas grandes (más grandes arriba) y algunas chicas, con bultitos suaves y la base cortada plana. **Nunca se estira**: se arma con la proporción pedida y se escala igual en los tres ejes (estiradas parecían salchichas). Formas: cúmulo, torre, yunque, copo y banco; cada una con seis acomodos, que se arman una sola vez.
- **Pliegues**: la oclusión se calcula por vértice (cuánto tapan las bolas vecinas), así cada bulto se separa del otro con un pliegue en sombra.
- **Luz** (shader propio): arriba blanco cálido, la sombra azul lila con un terminador suave como pintado, el cielo que rebota en la sombra y el borde que brilla a contraluz. **Recibe sombras** del sol (la de Cinnaria sobre el mar de nubes, la de una nube sobre otra) y lleva la neblina. Se pinta un poco «más que blanco» porque los tonos del mapa apagan el blanco.
- **Mar de nubes de Cinnaria**: una alfombra continua de cúpulas sobre cúpulas, con los valles en sombra; aparece recién cuando la cámara la cruza al subir.
- **Desaparecer**: se disuelven con un tramado (sin transparencias que se ordenan mal).
- Antes eran bolas lisas apiladas (y la niebla de los reinos, cientos de manchas grises); se veían feas.
- En el reino, Cinnabot salta sobre el pedestal del nivel elegido: rosado si está abierto, dorado con estrella si está terminado, gris si falta; el del jefe tiene corona. Se elige con clic (o flechas) y se juega con «¡Jugar!» (o Enter).
- Al derrotar a un jefe, la próxima vez que se abre el mapa se ve el mundo, **la niebla del bioma nuevo se aparta, sube y se desvanece**, su suelo recupera los colores, aparecen su paisaje y su nombre, y la cámara va a mostrarlo.
- El mapa tiene su propio dibujo 3D; mientras está abierto, el juego no se dibuja.
- Se entra al mapa con «Mapa» en el título o con «Ver el mapa» al terminar un nivel.
- El avance se guarda en el navegador (`reino:mapa`, y `reino:mapa-vistos` para saber qué nubes ya se abrieron). El avance de antes (un capítulo por reino) se convierte solo.
- Los niveles de camino los arma `generador.ts`. Desde el PR #66 son **viajes largos por tierra firme** (250 a 430 m, unas tres veces más que antes): un continente flotante de una sola pieza (`terreno.ts`) que se recorre por un sendero, sección por sección, y que se corta de vez en cuando por abismos. Las secciones:
  - **pradera**: lomas suaves, arboledas, a veces una aldea de casitas, enemigos junto al sendero y lo propio del reino (lago congelado, llamaradas, géiser, corriente o cañón a una islita secreta);
  - **río**: lo corta de lado a lado y cae en **cascada** por las dos orillas; se cruza por un puente o, en el nivel 2, saltando por tres piedras (la del medio se hunde). En la nieve y en las estrellas es una **grieta** sin agua; en el volcán, de **lava**. Caerse al río bota a Cinnabot (pierde una vida);
  - **meseta**: un mirador alto (5,5) que se sube por una rampa de piedra (o trepando la enredadera del frente) y se baja por otra;
  - **bosque**: un sendero que serpentea entre muchos árboles, con un caminito a un **claro escondido** (Nubotín o cristal);
  - **terrazas**: escalones altos que se suben saltando;
  - **cuesta del granizo** (desde el PR #66, al estilo de Crash): un cañón que sube 6,5 entre barrancas, por el que bajan rodando bolas de granizo enormes; en las barrancas hay recovecos (alternados) para esconderse, con una moneda cada uno;
  - **cresta**: un lomo de roca angosto sobre el vacío, a veces con ventarrón;
  - **abismos**: la tierra se acaba en un mirador y se cruza con islitas, nubes que se caen, una plataforma viajera, un ascensor (o bajada), un puente colgante con un Chispín o islitas con ventarrón; del otro lado sigue la tierra.
  - Junto a cada meseta hay una **chimenea**: dos pilares de piedra de 8,5 de alto separados por un pasillo de 3 m, con un letrero. Se sube saltando de una pared a la otra (unos 4 saltos de pared) y arriba espera un Nubotín o un corazón, con un anillo de monedas en el aire por el camino. Las rampas de la meseta tienen un letrero de **tobogán**: bajarlas agachado es más rápido.
  - En el camino hay **rocas de oro** (chicas junto al sendero, grandes en las lomas; la del mirador de la meseta guarda un cristal) y **montoncitos de tres cajas**, a veces con una **TNT** al medio.
  - Cada nivel empieza en un pueblo, tiene 3 cristales, 3 Nubotines, hasta 6 banderas, letreros que explican cada cosa la primera vez, y termina en una plaza con la Puerta Estrella. Salen siempre iguales, y las pruebas recorren a pie y saltando cada tramo del camino de los 16.

| Reino | Nivel 1 | Nivel 2 | Nivel 3 (jefe) |
|---|---|---|---|
| de las Nubes | Colinas de Algodón | Saltos del Viento | Pradera Pompón (Capitán Trueno) |
| de los Árboles Gigantes | Raíces Doradas | Ramas del Cielo | Bosque de Algodón (Sargento Ventisca) |
| Arcoíris | Valle de los Colores | Puentes de Caramelo | Lago del Rocío (Comandante Granizo) |
| de las Cumbres Nevadas | Pinar Nevado | Paso de la Ventisca | Cumbres Escarcha (Búho Escarcha) |
| del Castillo Celeste | Jardines del Castillo | Torres Altas | Castillo Celeste (Caballero Trueno) |
| del Volcán Brasa | Campos de Ceniza | Ríos de Lava | Volcán Brasa (Duque Magma) |
| Estelar | Polvo de Estrellas | Cinturón de Asteroides | Reino Estelar (Gran Nebulón) |
| de los Cerezos | Bosque de Bambú | Escalera de los Templos | Reino de los Cerezos (Búho del Templo) |

## Cómo probarlo (en el PC de Ale)
- `npm run juego` y abrir http://localhost:5180.
- `npm run build:juego` deja el juego armado en `juego3d/dist/`, una página estática que se puede abrir con cualquier servidor.
- En la dirección:
  - `?jugar` salta el título;
  - `?nivel=N` juega el nivel N (1 a 24) y `?nivel=cinnaria` entra a Cinnaria;
  - `?calidad=alta|media|baja` elige los gráficos (también se cambia en la pausa y se recuerda);
  - `?liviano` es lo mismo que calidad baja;
  - `?depurar` deja `window.__reino` para pruebas (en `npm run juego` está siempre).

## La historia
Cinnabot y sus amigos vienen de **Cinnaria**, una isla-ciudad entre las nubes, muy por encima del **Reino Nublar** (desde el PR #66). Su **Cristal de Cinnaria** guarda un **poder oculto** que mantiene la ciudad a flote. Una tarde llega la **Tormenta Gris**, y con ella el **Capitán Trueno**, secuaz del misterioso **Barón Granizo**:
- encierra a los amigos de Cinnabot (**Copito, Brisa, Gotita, Pompón, Lucero, Ascua, Nébula y Kumo**, cada uno termina en un reino distinto del Reino Nublar) y se lleva a **toda la gente de la ciudad**;
- roba el Cristal de Cinnaria para su amo, y la ciudad se queda gris.

El **Barón Granizo no aparece**: solo se nombra (nadie lo ha visto jamás). Es el jefe final y se verá recién al final del juego. Los que aparecen son sus secuaces.

Cinnabot intenta detener al Capitán, pero un trueno lo lanza fuera de la isla y cae hasta la pradera del Reino Nublar. Ahí despierta con su **propulsor** nuevo. Su camino:
1. juntar cristales;
2. derrotar al ejército del Barón (el primero, el Capitán Trueno, cuida a Copito);
3. liberar a sus amigos, uno por capítulo;
4. llegar a la **Fortaleza Tormenta** (ya se ve a lo lejos, con relámpagos) y, al final, enfrentar al Barón.

**La introducción es una cinemática** (`cinematica.ts`, rehecha en el PR #66) hecha en el mismo motor, de unos 90 s (con el vuelo final), con **cortes de cámara**, planos generales y primeros planos, cámara en mano en el ataque, fundidos y su propia música. Pasa en la misma Cinnaria del mapa (con todo un poco más grande que en el mapa) y termina abajo, en la pradera. Tiene franjas de cine y subtítulos cortos, y se salta con «Saltar», Enter o Esc:
1. Entra de negro: la cámara vuela sobre el mar de nubes hacia Cinnaria al amanecer.
2. Vuelta alrededor del Cristal de Cinnaria.
3. En la plaza, Cinnabot y sus ocho amigos bailan en ronda.
4. Plano general: atardece y una muralla de tormenta avanza por el mar de nubes; se hace de noche.
5. Contrapicado: el Capitán Trueno, gigante, sale de la tormenta con su tropa de Nubarrones y se ríe («¡JA, JA, JA!»).
6. El ataque, en tres cortes: rayos sobre los techos, jaulas que caen sobre los amigos, y los Nubarrones que se llevan a la gente de la ciudad en remolino.
7. Un remolino arranca el Cristal, que sube en espiral hasta el Capitán; la ciudad pierde el color.
8. Cinnabot salta hacia el Capitán, pero un trueno lo lanza fuera de la isla (se lo ve salir volando por la orilla).
9. Cae hacia el mar de nubes y la pantalla se pone blanca.
10. Abajo, en la pradera: aterriza, queda tirado, despierta y mira a los lados.
11. Enciende el propulsor, salta («¡Vamos!») y mira al horizonte. Se va a negro.
12. **El vuelo**, en el mapa del mundo: primero la **guarida del Barón** (la Ciudadela Granizo, solo su guarida); después, con un corte a negro, la cámara queda **en el suelo, bajita como la cámara del juego**, en el último nivel del camino, y **recorre el camino de los niveles al revés** (~23 s), pasando por todos los reinos y mirando hacia atrás, hacia la guarida. Cada reino **se cubre de nubes y niebla cuando la cámara ya lo dejó atrás** (no mientras está en él), así que se ve cómo la tormenta se lo traga mientras se aleja. Termina detrás de Cinnabot, en el Reino de las Nubes (el único despejado), mirando hacia el norte. Entonces empieza el capítulo. Mientras dura, el juego se queda quieto y el mapa se dibuja encima (`UICine.vuelo`; la opción `vuelo` de `dibujarMapa`).

**La guarida del Barón** (`mapaGuarida.ts`, desde el PR #66) también se ve en el mapa, más allá de la orilla norte: una roca oscura que flota, con carámbanos y cristales; torres de piedra violeta de alturas distintas con ventanitas celestes y agujas de hielo; la corona de hielo del Barón en la torre del centro con un cristal oscuro encima; un remolino de nubarrones y una muralla de nubes oscuras detrás; un torbellino abajo; rayos sobre las agujas y granizo. En la cinemática, la fortaleza del fondo del nivel se esconde.

Para filmar en Cinnaria, la cinemática agranda la niebla y lo lejos que ve la cámara, hace que el cielo siga a la cámara y agranda a Cinnabot; al bajar a la pradera deja todo como estaba. `mapaCinnaria.ts` le entrega dónde está la plaza, el Cristal, la orilla y los animalitos, y una función para dejar la ciudad gris.

| Capítulo | Reino | Lugar | Amigo | Guardián | Estado |
|---|---|---|---|---|---|
| 1 | de las Nubes | Pradera Pompón | Copito | Capitán Trueno | ✅ hecho |
| 2 | de los Árboles Gigantes | Bosque de Algodón | Brisa | Sargento Ventisca | ✅ hecho |
| 3 | Arcoíris | Lago del Rocío | Gotita | Comandante Granizo | ✅ hecho |
| 4 | de las Cumbres Nevadas | Cumbres Escarcha | Pompón | Búho Escarcha | ✅ hecho |
| 5 | del Castillo Celeste | Castillo Celeste | Lucero | Caballero Trueno | ✅ hecho |
| 6 | del Volcán Brasa | Volcán Brasa | Ascua | Duque Magma | ✅ hecho |
| 7 | Estelar | Reino Estelar | Nébula | Gran Nebulón | ✅ hecho |
| 8 | de los Cerezos | Reino de los Cerezos | Kumo | Búho del Templo | ✅ hecho |
| Final | — | Fortaleza Tormenta | — | **Barón Granizo** | idea |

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

En el PR #66 se sumaron ideas de otros tres juegos (y más de Odyssey y Astro Bot), después de revisar análisis y reseñas:
- **De Super Mario Odyssey** (otra vez): **deslizarse por la pared y saltar de ella**, y **agarrarse de un borde** cuando le faltó poquito para subir. La cornisa es solo una ayuda (entre 0,35 y 0,62 sobre los pies): lo que pide voltereta o salto bomba lo sigue pidiendo.
- **De Donkey Kong Bananza**: romper tiene que sentirse bien. Las **rocas de oro** se rompen a golpes, pedazo a pedazo: cada golpe arranca un trozo que sale volando y suelta una moneda, la roca tiembla y suena más agudo, y al final revienta en oro. Algunas guardan un corazón o un cristal.
- **De Crash Bandicoot**: las **cajas TNT** (al pisarlas cuentan 3, 2, 1 y explotan; golpeadas revientan al tiro y rompen las de al lado), el premio por **romper todas las cajas** del nivel, y la **cuesta con bolas de granizo** que bajan rodando hacia la cámara y hay que esquivar escondiéndose en los recovecos.
- **De Kirby y la tierra olvidada**: cada nivel tiene **misiones**; algunas son secretas («???») hasta cumplirlas. Se ven al terminar el nivel y quedan guardadas.
- **De Astro Bot** (otra vez): esperando, Cinnabot **se impacienta**, da saltitos y apunta hacia adelante («¡vamos!»), y **gira la cabeza a mirar** lo interesante que tiene cerca (cristales, Nubotines, enemigos, monedas).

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
| Deslizarse por la pared | en el aire, contra una pared (cayendo) | — | baja despacio (3,4 por segundo), con una mano en la pared |
| Salto de pared | saltar mientras se desliza (o justo después) | — | sale hacia afuera y hacia arriba con una voltereta |
| Cornisa | caer contra un borde que quedó justo (0,35–0,62 sobre los pies) | — | se agarra con las dos manos; hacia la pared o saltar = sube; alejarse o agacharse = se suelta; **a los lados se mueve colgado** (1,9 por segundo) mientras haya borde |
| Planchazo | caer de una **picada** sobre el suelo | — | en vez de frenar, se desliza de panza (desde 6,5 de rapidez) y va frenando; con E sigue golpeando |
| Salto de panza | saltar durante el planchazo | — | un saltito largo y bajo con mortal (9 hacia adelante) |
| Salto rodante | saltar mientras rueda | — | sale hecho bolita, largo y bajo (12,5 hacia adelante), y se puede planear después |
| Tobogán | agacharse en una bajada (rampas, lomas) | — | se tira de guata cuesta abajo, acelera hasta 14 y se dobla con la palanca; arrolla lo que encuentra |
| Empujar | caminar contra una pared o roca | — | apoya las manos y empuja (solo animación, con polvito) |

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
- **Rocas de oro** (`destruibles.ts`): montones de piedras facetadas con pepitas de oro. La chica aguanta 3 golpes y la grande 7 (un golpe fuerte, un giro o un remate valen 2; la bomba, 3). Cada golpe: pausa de impacto, un pedazo sale volando y rebota, una moneda, y el sonido sube de tono; al romperse, todos los pedazos, chispas de oro, monedas (4 u 8) y «¡Oro!». Algunas guardan un corazón o el cristal del mirador.
- **Cajas TNT** (rojas, con «TNT» y mecha): al pisarlas cuentan 3, 2, 1 (pitidos cada vez más agudos, la caja late) y explotan; golpeadas revientan en 0,14 s. La explosión hiere a Cinnabot si está a menos de 2,9 (y lo lanza hacia arriba), rompe las cajas, rocas y enemigos de alrededor y hace explotar a otras TNT.
- **¡Todas las cajas!**: romper todas las cajas del nivel (las TNT cuentan) da 10 monedas, un letrero 3D y un acorde.
- **Bolas de granizo** (`Rodadero`): enormes (radio 2,2), con cara enojada, bajan rodando por la cuesta cada 3,4–4,2 s; antes la cima retumba y tiembla la cámara. Hieren a Cinnabot, aplastan enemigos y rompen cajas; abajo revientan en hielo.
- **Misiones** (al estilo de Kirby): llegar al final, juntar los cristales, rescatar los Nubotines, juntar el 75 % de las monedas, y las secretas («???» hasta cumplirlas una vez): romper todas las cajas, romper todas las rocas de oro y llegar sin que lo hieran. Al cumplir una durante el nivel aparece «¡Misión cumplida!»; al final se ven todas con estrellas (y «¡Nueva!»), y se guardan en el navegador (`reino:misiones:<nivel>`).

Medidas (Cinnabot mide ~1,35):
- salto normal ≈ 2,4 de alto y ~5 de largo;
- el planeo dura 0,75 s;
- la física corre en pasos fijos de 1/120 s.

En los capítulos hechos a mano (1 a 8), `mejorarCapitulo` (en `niveles.ts`) agrega solo, sin mover nada: hasta 4 **rocas de oro** a los lados de las islas grandes de pasto (lejos de la arena del guardián y de los demás objetos; una de cada dos es grande y guarda un corazón) y hasta 2 **TNT** junto a cajas chicas.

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
- **Cómo se ven** (rediseñados en el PR #66, porque se veían simétricos y básicos): el cuerpo de nube tiene bultos de distinto tamaño puestos sin simetría y un rulito encima (`geoBolaNube`); los ojos son 3D, distintos entre sí (uno más grande con la ceja enojada, el otro más chico con la ceja levantada), con dos brillos y parpadeo. Los Nubarrones y Graniceros llevan un quepis ladeado de soldado del Barón; el Chispín tiene pinchos de distinto largo y un poco torcidos. El **Capitán Trueno** tiene bigote de manubrio enrulado, nariz redonda, gorro de capitán ladeado con banda dorada, charreteras con flecos, una medalla de estrella y bracitos con guantes blancos. Los demás enemigos y guardianes que usan el mismo cuerpo o la misma textura de ojos también cambiaron.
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

## Capítulo 4 · Cumbres Escarcha (meta: rescatar a Pompón)
Reino de las Cumbres Nevadas (desde el PR #65). Recorrido:
1. **Aldea Nevada** (inicio, dos casitas) y el **lago congelado**: el hielo resbala (Cinnabot tarda en frenar y en doblar) y dos Erizos ruedan por él.
2. Islitas con **ventarrón** de lado y el **Prado de los Pinos** (bandera 1). Un cañón lleva al **Pico Secreto** (cristal) y otro vuelve.
3. **Enredadera** a la terraza de la cumbre (cristal), nubes que se caen y otro **lago congelado** con un Escudero y Erizos (bandera 2, cristal).
4. Ascensor que baja al **Valle Blanco** con el **arco** (gol), el mirador (bandera 3), un puente con ventarrón y la arena del **Búho Escarcha**.

## Capítulo 5 · Castillo Celeste (meta: rescatar a Lucero)
Reino del Castillo Celeste (desde el PR #65): cada isla es una **torre de ladrillos** que flota, con su techo de pizarra hacia abajo y ventanas encendidas; las plataformas sueltas son **losas de ladrillo**. Recorrido:
1. **El Patio** (inicio) con el **botón azul**, y una losa viajera.
2. **La Galería** (bandera 1) con las **baldosas musicales**, un puente y **el Torreón**.
3. **La Muralla**: enredadera por el muro, losas que se caen y **las Almenas** (bandera 2), con un cañón a la **Torre del Tesoro** (secreta).
4. Una losa que viaja de lado, **el Gran Salón** con el **arco** (bandera 3) y la arena del **Caballero Trueno**.

## Capítulo 6 · Volcán Brasa (meta: rescatar a Ascua)
Reino del Volcán Brasa (desde el PR #65). Recorrido:
1. **La Base** (inicio) y el **Campo de Llamaradas**: bocas que burbujean con chispas y después soplan fuego (queman); hay que pasar en la calma.
2. Rocas que se caen y **el Cráter** (bandera 1): una **corriente de aire caliente** sube a la islita del cristal.
3. Un **ascensor** a **la Cornisa** (cristal), una roca que se cae y **el Río de Fuego** (bandera 2), con otra llamarada junto al puente y un **géiser** que lanza a la islita secreta.
4. Una roca viajera (cristal), el mirador (bandera 3) y la arena del **Duque Magma**.

## Capítulo 7 · Reino Estelar (meta: rescatar a Nébula)
Reino Estelar (desde el PR #65). Recorrido:
1. **El Muelle Estelar** (inicio), islitas (una se cae) y **la Nebulosa** (bandera 1), con un **géiser de polvo de estrellas** que lanza a **la Isla Alta** (cristal).
2. Una nube que se cae, una plataforma viajera (cristal) y **el Anillo** (bandera 2), con una **corriente** a la islita secreta.
3. Un ascensor que baja, un puente con **viento solar** de lado, islitas y el mirador (bandera 3), y la arena del **Gran Nebulón**.

Cada uno tiene 5 cristales, 5 Nubotines y 3 banderas.

**Avance**: ver «El mapa del mundo» más arriba. Desde la versión 1.1 el juego **empieza de cero una vez** (clave `reino:progreso`): el avance de antes, de los capítulos viejos o de pruebas, abría reinos de más. Ahora se empieza solo con el Reino de las Nubes. (Antes del PR #65, «Capítulos» mostraba una lista; los que no se han abierto tienen candado. Al terminar uno se guarda el avance en el navegador y aparece «Siguiente capítulo ➜». La cinemática de la historia sale solo antes del capítulo 1.

## Capítulo 8 · Reino de los Cerezos (meta: rescatar a Kumo)
Reino de los Cerezos (desde el PR #66): templos antiguos entre montañas de niebla, bambú, cerezos en flor, puertas rojas y faroles de papel. El recorrido es el del capítulo 7 **en espejo** (izquierda ↔ derecha), así que ya está probado que se puede hacer; cambian los nombres, los enemigos, el géiser (de agua) y el guardián:
1. **El Patio de la Entrada** (inicio), islitas (una se cae) y **el Estanque de las Carpas** (bandera 1), con un **géiser de agua** que lanza a **la Pagoda Alta** (cristal).
2. Una nube que se cae, una plataforma viajera (cristal) y **el Jardín de Piedras** (bandera 2), con una **corriente** a la islita secreta.
3. Un ascensor que baja, un puente con **viento de montaña** de lado, islitas y el mirador (bandera 3), y la arena del **Búho del Templo**.

Su decorado de fondo (`reinos.ts`, «templos») tiene montañas-pilar entre la niebla con pagodas en la punta, el gran templo al fondo con su puerta roja, bosques de bambú, cerezos, faroles de papel que suben y pétalos flotando. Antes, Nébula decía «ya estamos todos»; ahora avisa que falta Kumo, y es Kumo quien lo dice al final.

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

**Las versiones de los capítulos 4 a 8** (desde el PR #65) usan las mismas peleas con otros colores y más vida:
- **Búho Escarcha** (capítulo 4): el búho de la ventisca, blanco y celeste, con 4 golpes y menos tiempo clavado;
- **Caballero Trueno** (capítulo 5): el Capitán Trueno con 4 golpes y muchos más rayos;
- **Duque Magma** (capítulo 6): la nube comandante de roca y magma, con 5 golpes y bombas de magma;
- **Gran Nebulón** (capítulo 7): la nube comandante de estrellas, con 5 golpes y bombas de polvo estelar;
- **Búho del Templo** (capítulo 8, desde el PR #66): el búho de la ventisca, crema, rosado y rojo, con plumas doradas, 4 golpes y menos tiempo clavado.

## Cómo se ve
- **Cámara** alejada e inclinada, desde unos 39° (antes ~47°): más baja, con más horizonte y profundidad. Sigue la altura del suelo, no cada salto (así se leen mejor los saltos), y mira un poco hacia donde vas. En la pelea con el jefe se aleja un poco más.
  - Gira hacia donde mira Cinnabot (hasta ±12°, un poco más si corre) y baja un poco al mirar al fondo. Los controles giran con ella, así que «arriba» sigue siendo adelante.
  - Se mece apenas, como cámara en mano, y abre el lente con la velocidad (salto largo, cañón, rodar).
- **Siete reinos** (desde el PR #65, `tema.ts` y `reinos.ts`; antes, en el PR #64, eran tres ambientaciones de colores). Cada capítulo es un reino distinto, con su cielo, su luz y sus colores, un decorado gigante alrededor, sus propias islas y árboles, y algo flotando en el aire:

| Reino | Capítulo | Alrededor | Islas | Árboles | En el aire |
|---|---|---|---|---|---|
| de las Nubes | 1 | mar de nubes y la Fortaleza Tormenta | roca de caramelo | de algodón | pétalos |
| de los Árboles Gigantes | 2 | árboles enormes que atraviesan las nubes, con copas de otoño | roca de caramelo | de algodón de otoño | hojas |
| Arcoíris | 3 | arcoíris gigantes, nubecitas de colores y burbujas | roca de caramelo | de algodón pastel | chispitas de colores |
| de las Cumbres Nevadas | 4 | montañas con las puntas nevadas | nieve con carámbanos; lagos de hielo | pinos nevados | nieve |
| del Castillo Celeste | 5 | el castillo gigante (torres, banderas, ventanas) y torrecitas que flotan | torres de ladrillo con techo hacia abajo | de algodón verde | chispitas |
| del Volcán Brasa | 6 | un volcán humeando con ríos de lava, volcancitos y un mar de lava | roca volcánica con vetas de lava | de brasas (brillan) | brasas que suben |
| Estelar | 7 | noche con estrellas que titilan, planeta con anillos, luna, asteroides de cristal y estrellas fugaces | roca violeta con cristales | de cristal | estrellitas |

  - Cada reino cambia también las flores, los arbustos, las nubes de las plataformas, la neblina y los adornos (faroles, hongos, cristales, muñecos de nieve, pinitos, banderines, macetas, rocas de brasa, estrellitas en un palito).
  - En el volcán, las cascadas son de lava; en la nieve y en las estrellas no hay cascadas.
  - Para probar: `?nivel=N` (1 a 21) abre ese nivel, y `?reino=nieve` (o `castillo`, `volcan`, `estelar`, `otono`, `atardecer`, `primavera`) cambia el reino sin cambiar el nivel.
- **Tierra firme** (desde el PR #66, en los niveles de camino): en vez de solo islas sueltas, un continente flotante de una pieza con relieve suave (ondas), lomas, mesetas con acantilados de roca, senderos de tierra que se funden con el pasto (de nieve pisada, ceniza o polvo de cristal según el reino), rampas de piedra, ríos turquesa que corren y caen en cascada, un borde de tierra por la orilla y una panza de roca en capas que cuelga más honda al centro, como las islas. Los bosques son de árboles de adorno instanciados (chocan con el tronco). Todo se dibuja en trozos de ~36 m, así la cámara solo dibuja lo que ve.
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
  - animaciones procedurales: correr (tres ritmos: caminar meciéndose, trotar torciendo el torso con rebote en cada paso, y a los 1,4 s de carrera rápida **esprinta** con los brazos atrás y muy inclinado, levantando polvo), derrapar, saltar (se estira al despegar y se aplasta al caer), planear con las orejas, golpes alternados, carga brillante, giro, mortal, voltereta, salto largo, bomba, caída larga agitando los brazos, vuelo de cañón, herido y celebración;
  - en el aire cambia según el momento: el primer salto con un brazo arriba, el segundo con los brazos en V, en lo más alto flota un instante con los brazos abiertos, y al caer mira hacia abajo; al aterrizar amortigua según lo fuerte de la caída;
  - planchazo y tobogán de panza (brazos adelante como nadando, con polvo), salto rodante, empujar paredes, y colgado de una cornisa se mueve mano a mano;
  - al ser herido queda **mareado** un rato (la cabeza le da vueltas, cara confundida y estrellitas girando);
  - con una sola vida respira agitado al quedarse quieto;
  - celebra de tres maneras distintas (salto con los brazos arriba, giro y pose);
  - si se queda quieto: mira a los lados, se estira y bosteza, saluda a la cámara guiñando un ojo, se impacienta, a los 13 s **baila** o **mira el cielo** (va turnando), juega con sus orejas y a los 19 s **se duerme** (con «z»);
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
  - las canciones son originales, de forma larga (varias secciones) y **cambian en cada vuelta**: otro instrumento toma la melodía, entran segundas voces y contracantos, y a veces hay un intermedio suave, para que no se sientan repetitivas (desde el PR #66);
  - «Vals de Cinnaria» (título): vals en 3/4 en Fa lidio, con caja de música, arpa, flauta, clarinete y cuerdas; 32 compases (A, B, A' y una C que se va a Reb y Mib);
  - «Rumbo al Reino Nublar» (niveles): giga en 6/8 en Re mixolidio, de aire celta: flauta, clarinete y violín con la melodía, cuerdas en pizzicato, arpa y un tambor tipo bodhrán;
  - «Capitán Trueno» (jefes): en 7/8 (2+2+3) en mi frigio: chelos sin parar, cornos y después trompetas, violines en trémolo y timbales;
  - «¡Victoria!»: fanfarria al rescatar a un amigo;
  - la cinemática tiene su propia música en cuatro partes: la paz de Cinnaria (el vals, íntimo), la tormenta (Do frigio, cornos, trompetas y redobles), la caída (golpe del trueno y glissando de arpa hacia abajo) y la esperanza (el tema de Cinnaria vuelve heroico, con un acorde final de toda la orquesta).
  - Antes sonaba siempre lo mismo (también durante la cinemática) y era muy repetitiva.

## Código (`juego3d/`)
- `vite.config.ts`: proyecto Vite aparte (puerto 5180). **No** es parte de `build:web`.
- `src/main.ts`: interfaz (pantallas, HUD, táctil, franjas y subtítulos de la cinemática).
- `src/cinematica.ts`: la cinemática de la introducción (en Cinnaria y en la pradera: tomas, cortes, el Capitán Trueno y sus Nubarrones, jaulas, el robo del Cristal, la caída).
- `src/nubes.ts`: nubes de copos, velos de neblina y anillos de neblina de las islas.
- `src/version.ts`: la versión del juego.
- `src/juego.ts`: motor (arma el capítulo, cuadro a cuadro, cámara, colisiones con objetos).
- `src/jugador.ts`: física y movimientos.
- `src/cinnabot.ts`: modelo, propulsor y animación.
- `src/cara.ts`: cara (copia de clase3d).
- `src/enemigos.ts`: Nubarrón, Chispín, Granicero, el Capitán Trueno y la marca que avisa en el suelo.
- `src/bichos.ts`: Pajarín, Champi, Erizo de hielo y Escudero.
- `src/jefes.ts`: el Sargento Ventisca y el Comandante Granizo (y lo común a los guardianes).
- `src/mecanicas.ts`: ventarrones (viento de lado a ratos, con molinetes), géiseres, llamaradas y géiseres de estrellas.
- `src/tema.ts`: los ocho reinos (colores, decorado, estilo de islas y árboles, adornos y lo que flota en el aire).
- `src/reinos.ts`: el decorado gigante de cada reino (árboles gigantes, castillo, montañas, arcoíris, volcán, espacio, templos).
- `src/estilosIsla.ts`: islas de nieve, de lava, de cristal y torres de ladrillo; losas de ladrillo; hielo resbaloso.
- `src/nivel4.ts` … `src/nivel8.ts`: los niveles del jefe de los reinos 4 a 8 (el 8 es el 7 en espejo).
- `src/generador.ts`: arma los dos niveles de camino de cada reino (secciones de tierra firme y abismos) y su recorrido para las pruebas.
- `src/terreno.ts`: la forma de la tierra firme (sin three.js): zonas (llanos, caminos que suben y bajan, lomas y huecos), la altura y el tipo de suelo en cada punto, el agua de los ríos y los acantilados que chocan. La usan el juego, el generador y las pruebas.
- `src/destruibles.ts`: rocas de oro, bolas de granizo rodantes y escombros (pedazos que saltan, rebotan y se achican).
- `src/tierraMalla.ts`: cómo se ve la tierra firme (suelo con relieve y senderos, borde y panza de roca, ríos y cascadas, en trozos para dibujar solo lo que se ve) y los bosques de adorno instanciados.
- `src/niveles.ts`: los ocho reinos con sus tres niveles, en orden.
- `src/mapa.ts`: el mapa del mundo en 3D (escena, luz con sombras, niveles, zoom a cada bioma, panel y niebla que se disipa).
- `src/mapaIsla.ts`: la isla gigante del mapa (relieve, biomas mezclados, camino, ríos, lagos, cascadas, colores y niebla del suelo).
- `src/mapaDecor.ts`: lo que va encima y debajo de la isla (bosques, pasto, flores, rocas, pueblos, castillo, volcán, observatorio, templos y pagodas, puentes, cascadas, pájaros y la roca de abajo).
- `src/mapaCielo.ts`: el cielo del mapa (arcoíris, nubes altas, la ballena estelar, los dragones y las grullas).
- `src/mapaCinnaria.ts`: Cinnaria, la ciudad de Cinnabot arriba del mapa (terrazas, palacio y Cristal de Cinnaria, casas, islitas, dirigibles, animalitos robot, nubes alrededor y las nubes que se abren). También entrega su forma, lo que tiene volumen, las calles y las escaleras para entrar caminando.
- `src/canje.ts`, `src/maquina.ts`, `src/pantallaGarra.ts`, `src/panelMaquina.ts`: los cristales como moneda (billetera, fichas, premios y la colección), la máquina de la plaza, la pantalla de la garra (escena propia con física de esferas) y su interfaz.
- `src/adornosCinnaria.ts`, `src/camaraLibre.ts`: los adornos de la plaza (mosaico, calesita, puestos, jardineras, bancas, banderines, flores y mariposas) y la cámara libre de Cinnaria.
- `src/sueloCinnaria.ts`, `src/nivelCinnaria.ts`, `src/visitaCinnaria.ts`: Cinnaria por dentro. El suelo para caminarla, la visita como «nivel» (amigos y sus frases, letreros, cañones, pelotas, Puerta Estrella y los Nubotines guardados) y lo que se dibuja y se mueve (la ciudad agrandada, la ronda de amigos, los Nubotines que pasean y la cámara que no se mete en las casas).
- `src/objetos.ts`: plataformas vivas (islas de roca, nubes y puentes), cajas, jaulas, cristales, banderas, letreros, cañones de nube, arcoíris, cascadas, enredaderas, el arco de fútbol y las baldosas musicales.
- `src/mundo.ts`: cielo, luces y fortaleza.
- `src/post.ts`: postprocesado y niveles de calidad.
- `src/guantes.ts`: el puño de los Guantes Resorte.
- `src/musica.ts`: la orquesta de muestras y las canciones (vals del título, giga de los niveles, 7/8 de los jefes, victoria y las cuatro partes de la cinemática).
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
  - que el Erizo, el Escudero, el Comandante Granizo y el Sargento Ventisca se derroten cada uno a su manera;
  - los capítulos 4 a 8 completos (objetos sobre sus islas, camino principal, enredaderas y cañones), sus géiseres y corrientes, que el hielo resbale y que las llamaradas quemen;
  - pared y cornisa: se desliza despacio, el salto de pared sale hacia afuera y arriba, se agarra de un borde que le faltó poquito y sube, pero no de uno alto;
  - los movimientos nuevos: el planchazo se desliza y el salto de panza llega lejos, el salto rodante llega más lejos que uno normal, el tobogán acelera cuesta abajo, empuja contra una pared y se mueve colgado de una cornisa;
  - la Máquina de la Suerte: 6 cristales dan una ficha, cada cristal cuenta una vez (y los niveles con su misión, completos), un repetido devuelve 2 y todo queda guardado; el pozo se llena sin que las esferas se salgan ni se metan unas en otras y siempre hay una dorada a la vista; la garra trae la esfera que agarró (con el premio de su rareza) y entra otra; sobre la salida sale vacía;
  - Cinnaria por dentro: los adornos no tapan el inicio, la puerta, la máquina ni los letreros; el suelo tiene las mismas escaleras que se dibujan; el inicio, la puerta, los letreros, las pelotas, los cañones y la ronda de amigos están sobre el suelo y libres de casas y árboles; la escalera del palacio se sube a pie hasta su cañón, los dos cañones dejan en su destino y al jardín se llega saltando desde su escalera;
  - los 16 niveles de camino de los reinos: todo sobre el suelo, que a cada recoveco de la cuesta del granizo se llegue caminando, que haya rocas de oro sin tapar el camino y que el cristal escondido tenga su roca, el camino seguido desde el inicio hasta la Puerta Estrella, cada uno de sus ~600 tramos hecho como lo haría una persona (a pie, o saltando en la orilla y planeando), las enredaderas de las mesetas (que saltando no se alcanzan), que las 10 chimeneas se suban con saltos de pared y que los géiseres y corrientes lleven a sus islitas secretas.

## Pendiente
- La Fortaleza Tormenta y el Barón Granizo.
- Guardianes propios para los capítulos 4 a 8 (por ahora son versiones de los de los capítulos 1 a 3).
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
- [[PR 65 - Juego 1.0.9 siete reinos árboles gigantes, castillo de ladrillos, nieve, arcoíris, volcán y estrellas|PR #65]]: Ale pidió escenarios distintos, como reinos: árboles gigantes que atraviesan las nubes, un castillo gigante en el cielo con islas de ladrillo, montañas nevadas, arcoíris, un volcán con lava y uno estelar. Después pidió que estuvieran en un mapa 3D con niebla que se disipa, y que el mapa fuera una isla gigante, detallada y realista, con los biomas repartidos (sin líneas) y sombras. Después pidió el mapa más grande y con más detalle, y al final cascadas que caigan al vacío, islas flotando encima, el castillo flotando, árboles gigantes de verdad y una zona con estrellas, con la isla dos veces más grande. (Los últimos cuatro cambios del mapa quedaron fuera del merge del #65 y llegaron con el #66.)
- [[PR 66 - Juego 1.1.0 Reino de los Cerezos, ballena estelar, dragones y arcoíris en el cielo|PR #66]]: Ale pidió arcoíris y animales pasando por el cielo y las nubes: una ballena voladora estelar, dragones como serpientes voladoras, y el mapa un poco más grande hacia un lado con un bioma de la Asia antigua (templos, bambú). Se hizo un reino completo, el octavo, con sus tres niveles, guardián y amigo. Después Ale dijo que la punta nueva se veía como un bloque pegado: la isla pasó a ser un solo óvalo grande y redondeado, y las cascadas de la orilla bajan pegadas a la pared del acantilado (antes caían por dentro de la pared y no se veían). Al final pidió empezar con un solo reino, que la historia parta en Cinnaria (la isla de donde vienen y de donde el Barón se llevó a sus amigos y a toda la ciudad por su poder oculto) y un botón en el mapa que suba la cámara hasta Cinnaria, con nubes que se abren. Al verla dijo que se veía muy simétrica y sin vida: se rehízo más majestuosa (terrazas, palacio con el Cristal de Cinnaria, islitas con puentes, dirigibles, nubes alrededor y animales volando). Luego dijo que las nubes se veían muy feas: todas pasaron a ser cúmulos de dibujo animado con luz propia (`nubesBonitas.ts`). Después pidió las de Cinnaria más densas y con formas diferentes, y al verlas dijo que se veían raras: se rediseñaron desde cero (envolvente sin estirar, pliegues en sombra, sombras del sol y un mar de nubes continuo bajo Cinnaria). También pidió mover, acercar y girar la cámara del mapa. Al final pidió otra música (distinta y única, que no sonara en la cinemática) y una cinemática con cortes de cámara, atacando Cinnaria, sin mostrar al jefe final: se rehicieron las dos, y quien ataca es el Capitán Trueno, secuaz del Barón. Después pidió rediseñar al Capitán y a los enemigos (lindos y no simétricos) y cambiar el castillo del final por la guarida del jefe final, con la cámara alejándose por todos los reinos mientras se cubren de nubes (y después, que la cámara fuera bajita como la del juego, siguiendo el camino de los niveles, y que cada reino se cubriera recién cuando la cámara se aleja). Después pidió analizar Super Mario Odyssey, Donkey Kong Bananza, Kirby, Crash Bandicoot y Astro Bot y llevar lo mejor al juego: salto de pared y cornisa, rocas de oro, cajas TNT, la cuesta del granizo, misiones y animaciones nuevas. Por último dijo que los niveles se sentían repetitivos, vacíos y simples, y que solo con islas se veía feo: los niveles de camino pasaron a ser viajes tres veces más largos por tierra firme (praderas, ríos, mesetas, bosques, terrazas, crestas y abismos). Después dijo que las animaciones y movimientos de Cinnabot se quedaban cortos: se sumaron el planchazo, el salto de panza, el salto rodante, el tobogán, empujar y moverse colgado, tres ritmos de correr, poses de salto, mareo, baile y más esperas; las mesetas ganaron chimeneas de salto de pared y los capítulos hechos a mano, rocas de oro y TNT. Al final pidió poder entrar a Cinnaria y ver a los que había rescatado: se puede recorrer la ciudad por dentro, con los amigos en ronda en la plaza y los Nubotines paseando por las calles. Después pidió un sistema de canje con los cristales (cada 6, un tiro) y una máquina de garra en Cinnaria con esferas que traen premios (los de la vida real, después), y al verla pidió que al usarla se abriera una pantalla con la vista dentro de la máquina llena de bolas, como las máquinas de garra de los juegos de celular: se hizo la pantalla de la garra con física de esferas, palanca y botón grandes. Después dijo que en la ciudad los animales eran más grandes que Cinnabot, las mariposas tapaban la pantalla y no había nada: se cambiaron por animalitos y mariposas a su medida, la plaza ganó mosaico, calesita, puestos, jardineras, bancas y banderines, y la cámara pasó a ser libre.
