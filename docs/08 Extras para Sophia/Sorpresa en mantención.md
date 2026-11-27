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

Es la entrada del **juego 3D sorpresa**, que Ale va a explicar después: el juego va a vivir aquí.

## Código
- `src/components/sorpresa/Mantencion.tsx`: la pantalla. Los conos, la barrera y el casco son dibujos SVG propios. Se carga solo al tocar el botón.
- `src/App.tsx`: el botón (`data-boton-sorpresa`) y el estado `sorpresa`.
- `src/index.css`, sección 11: parpadeo del botón y animaciones de la obra.

## Cómo llegó a ser así
- [[PR 54 - Botón sorpresa rojo y pantalla «En mantención» (antesala del juego 3D)|PR #54]]: botón y pantalla.
