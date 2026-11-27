---
tags: [portal-sophia, extras, sorpresa]
---
↑ [[Extras para Sophia]]
# Sorpresa «En mantención» (antesala del juego 3D)

Es un botón rojo redondo con un **?** que parpadea en el encabezado, junto a Pomodoro. Se ve en todas las secciones.

Al tocarlo se abre una **pantalla blanca «EN MANTENCIÓN»**, encima de todo el portal:
- dos cintas de obra amarillas y negras («⚠ EN MANTENCIÓN ⚠ NO PASAR») que se deslizan;
- un casco que flota, el título a rayas con sombra amarilla y una barra «CARGANDO… %» que nunca termina;
- conos y una barrera con luces que caen desde arriba; dos conos se bambolean.
- Se cierra con «← Volver» o con Escape.

Desde el [[PR 56 - Cinnabot y el Reino Nublar el juego 3D aparte, con Cinnabot, historia y capítulo 1|PR #56]], la barra sube hasta 99 % y se queda en «CASI LISTO… (de verdad)»: **la pantalla ya no lleva a ningún lado**. El juego se arma aparte, en `juego3d/`, hasta que esté terminado → [[Cinnabot y el Reino Nublar (juego 3D)]].

## Antes: el prototipo «Valle de Nubes» (PR #55, ya retirado del portal)
En el PR #55 la barra llegaba al 100 % y aparecía «🔨 Entrar de todos modos», que abría este prototipo:
Plataformas en **3D con three.js**. La cámara mira desde arriba e inclinada, **siempre con el mismo ángulo** (no gira); solo sigue a la protagonista.
- **La Nubecita**: personaje original, una bolita celeste con copete de nube, mejillas rosadas y patitas blancas.
  - Corre en todas direcciones y salta; en el aire puede saltar otra vez.
  - Si mantiene el salto mientras cae, planea.
  - Se estira al saltar y se aplasta al caer.
  - Una sombra redonda marca dónde va a caer.
- **El mundo**: islas de nubes (una almohada lisa arriba con bolitas en el borde) sobre un mar de nubes lila. Tiene nubes a los lados, un arcoíris al fondo y cielo celeste a rosado.
- **Tipos de isla**:
  - blancas, normales;
  - celestes, que se mueven;
  - amarillas, que tiemblan y se caen al pisarlas (vuelven después);
  - rosadas, que hacen rebotar muy alto.
- **Nubarrones**: nubes grises enojadas que patrullan. Pisarlos los hace desaparecer; tocarlos de lado quita un corazón.
- **Meta**: 43 estrellas para juntar y un corazón grande al final.
  - Hay 3 corazones de vida y 3 puntos de guardado.
  - Al caer o al perder los corazones, vuelve al último punto con los corazones llenos (sin castigo duro).
- **Pantallas**: marcador con corazones, estrellas, tiempo y barra de avance, más inicio con las instrucciones, pausa y «¡Llegaste!».
- **Controles**:
  - **PC**: flechas o WASD para moverse, Espacio para saltar y Esc para pausa;
  - **celular y tablet**: joystick a la izquierda y botón rosado de salto a la derecha.
- **Rendimiento**:
  - la física va en pasos chicos, así que en equipos lentos el juego no se pone en cámara lenta;
  - las islas son una sola geometría cada una y no hay sombras reales;
  - en modo liviano se dibuja sin antialias y a resolución 1×;
  - el juego (con three.js, unos 150 KB comprimido) se descarga solo al entrar.

## Código
- `src/components/sorpresa/Mantencion.tsx`: la pantalla. Los conos, la barrera y el casco son dibujos SVG propios. Se carga solo al tocar el botón.
- `src/App.tsx`: el botón (`data-boton-sorpresa`) y el estado `sorpresa`.
- `src/index.css`, sección 11: parpadeo del botón y animaciones de la obra.
- El prototipo vivía en `src/components/sorpresa/juego/`; se borró en el PR #56. El juego nuevo está en `juego3d/`.

## Cómo llegó a ser así
- [[PR 54 - Botón sorpresa rojo y pantalla «En mantención» (antesala del juego 3D)|PR #54]]: botón y pantalla.
- [[PR 55 - Juego 3D de nubes (prototipo) islas, cámara inclinada fija y la Nubecita|PR #55 Juego 3D de nubes (prototipo): islas, cámara inclinada fija y la Nubecita]]: prototipo del juego 3D (primero se hizo de lado, como los clásicos 2D; Ale pidió un escenario 3D con cámara arriba e inclinada, y quedó así).
- [[PR 56 - Cinnabot y el Reino Nublar el juego 3D aparte, con Cinnabot, historia y capítulo 1|PR #56]]: la pantalla ya no abre el juego (se esconde hasta que esté listo); el juego pasa a `juego3d/` con Cinnabot de protagonista.
