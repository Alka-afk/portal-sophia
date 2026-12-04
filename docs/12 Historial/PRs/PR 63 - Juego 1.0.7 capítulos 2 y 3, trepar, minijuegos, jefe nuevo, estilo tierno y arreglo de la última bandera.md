---
tags: [portal-sophia, historial, pr]
pr: 63
fecha: 2026-12-03
estado: publicado
rama: juego-capitulos
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]] · [[Pruebas y CI]]
# PR #63: Juego 1.0.7: capítulos 2 y 3, trepar, minijuegos, jefe nuevo, estilo tierno y arreglo de la última bandera

> [!info] 2026-12-03 · publicado · rama `juego-capitulos` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/63)

Ale pidió:
- quitar las texturas y hacerlo más tierno, sin perder lo lindo de los gráficos;
- arreglar la última bandera del capítulo 1, que te hacía caer;
- una pelea con el jefe menos tosca;
- más capítulos, más largos, con cosas de escalar y minijuegos.

**Estilo tierno**
- Sin texturas de pasto, roca, follaje, corteza, estuco ni tejas: todo liso, con colores pastel y degradados en los vértices.
- Roca «de caramelo» (menta, durazno, crema y lila) con piedras redondas.
- Pasto más claro al centro y flecos más suaves.
- Árboles aterciopelados, arbustos lisos, casitas de techo brillante.
- Se quedan la luz, las sombras, los rayos de sol, las nubes, las cascadas y los efectos.

**Arreglo**
- La última bandera del capítulo 1 hacía reaparecer en diagonal desde el mástil, afuera de la isla: Cinnabot caía al vacío.
- Ahora reaparece corrido hacia el centro de la isla (`puntoDeBandera`), y una prueba lo revisa en todos los capítulos.

**Guardianes** (una clase con tres estilos: Capitán Trueno, Sargento Ventisca y Comandante Granizo)
- Siguen un plan de ataques según los golpes que llevan y al terminarlo quedan mareados («¡AHORA!»).
- **Salto** con marca rosada donde va a caer; **embestida** en línea recta que, si choca con la orilla, lo deja mareado; **rayos** con marcas amarillas.
- Todo avisa antes; al recibir un golpe parpadea, dice algo y vuelve al centro.
- La cámara encuadra a los dos.

**Capítulos nuevos**
- **Capítulo 2 · Bosque de Algodón** (Brisa): enredaderas, plataforma viajera, arco de fútbol, baldosas musicales, una torre de dos enredaderas, cañón a la copa secreta y el Sargento Ventisca.
- **Capítulo 3 · Lago del Rocío** (Gotita): botón azul, ascensores, corriente de aire, cadena de cañones, torre con enredadera, arco, baldosas y el Comandante Granizo.
- Pantalla de **Capítulos** en el título (los cerrados con candado), avance guardado en el navegador y «Siguiente capítulo ➜» al terminar.

**Mecánicas nuevas**
- **Trepar** (`jugador.ts`): caminar contra una enredadera para agarrarse; hacia el muro sube, a los lados se mueve, saltar suelta y arriba se impulsa sobre la isla.
- **Arco de fútbol**: meter una pelota da un cristal.
- **Baldosas musicales** (como «Simón dice»): tres rondas de 3, 4 y 5 notas dan un cristal.

**Versión** 1.0.7.

**Pruebas**
- `npm run lint`, `npm test` y `npm run build:web` pasan.
- `test/juego.test.ts` suma:
  - las banderas de todos los capítulos;
  - los capítulos 2 y 3 completos: objetos sobre sus islas, cada salto del camino (las plataformas que se mueven, en su punta), enredaderas que se trepan y que saltando no se alcanzan, cañones y la corriente del lago.
- En el navegador (renderizado por software): el claro con la enredadera, el arco, las baldosas y la arena del Comandante Granizo con la marca del salto.
