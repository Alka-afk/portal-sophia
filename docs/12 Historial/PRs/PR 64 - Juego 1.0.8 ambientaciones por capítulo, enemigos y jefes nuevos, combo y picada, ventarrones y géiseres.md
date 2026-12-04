---
tags: [portal-sophia, historial, pr]
pr: 64
fecha: 2026-12-03
estado: publicado
rama: juego-mundos
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]] · [[Pruebas y CI]] · [[Mapa de archivos]]
# PR #64: Juego 1.0.8: ambientaciones por capítulo, enemigos y jefes nuevos, combo y picada, ventarrones y géiseres

> [!info] 2026-12-03 · publicado · rama `juego-mundos` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/64)

Ale dijo que el juego era muy fácil, que los niveles eran cortos y que los enemigos y los jefes se repetían. También que las islas tenían mucho pasto en la orilla y casi nada en el medio, y que se veía apagado, «como de Roblox». Pidió más mecánicas por nivel, niveles más largos, una ambientación por capítulo, más enemigos con habilidades distintas y que Cinnabot pudiera hacer más cosas, con animaciones distintas por golpe.

**Ambientaciones** (`tema.ts`)
- Primavera (capítulo 1), otoño (capítulo 2) y atardecer (capítulo 3): cada una cambia el cielo, la luz, el pasto, la roca, los árboles, las flores, los arbustos y las nubes.
- Adornos propios que brillan (faroles, hongos grandes, cristales, juncos, troncos) y algo flotando en el aire (pétalos, hojas, luciérnagas).
- El pasto ahora cubre parejo toda la isla, con matas más altas repartidas.

**Cinnabot**
- **Combo** en el suelo: dos puñetes y un **remate** (gira entero con los brazos arriba, avanza y suelta un anillo de chispas).
- **Picada**: golpear en el aire lo lanza en diagonal hacia adelante (una vez por salto).
- El remate y la picada son golpes **fuertes**: algunos enemigos solo caen con ellos.

**Enemigos nuevos** (`bichos.ts`)
- **Pajarín**: vuela en círculos y se lanza en picada (con aviso); después queda mareado en el suelo.
- **Champi**: te sigue a saltos y suelta una onda al caer.
- **Erizo de hielo**: rueda hacia ti; el golpe normal solo lo aturde, el fuerte lo derrota.
- **Escudero**: bloquea los golpes de frente; hay que pegarle por la espalda, con el giro, la bomba o saltarle encima.

**Jefes distintos** (`jefes.ts`)
- **Sargento Ventisca** (capítulo 2): abanicos de plumas, soplido que empuja a la orilla y una picada que lo deja con el pico enterrado.
- **Comandante Granizo** (capítulo 3): flota fuera de alcance. Hay que devolverle sus bombas de hielo a golpes para que caiga. También hace llover granizo y levanta filas de picos de hielo.
- El Capitán Trueno (capítulo 1) se queda como estaba.

**Mecánicas y niveles más largos** (`mecanicas.ts`)
- **Ventarrones**: viento de lado a ratos, con molinetes que avisan.
- **Géiseres**: burbujean y lanzan muy alto.
- Capítulo 2: nueva sección **Valle del Viento** (pradera ventosa, islitas en zigzag con viento, prado de los Champis, bandera 4).
- Capítulo 3: nueva sección **Los Géiseres** (cuenca, isla alta, prado helado, islita secreta, bandera 4).
- Los tres capítulos tienen enemigos nuevos repartidos.
- Un cristal y un Nubotín más en los capítulos 2 y 3.
- Arreglo: rebotar (enemigo, géiser) ya no se cambia por un salto normal si se tiene apretado el botón de saltar.

**Pruebas** (`test/juego.test.ts`)
- Los caminos nuevos de los capítulos 2 y 3.
- Los géiseres lanzan a sus islas (y saltando no se llega).
- El ventarrón empuja al soplar y no en la calma.
- El Erizo, el Escudero y los dos jefes nuevos se derrotan cada uno a su manera.

Versión **1.0.8**.
