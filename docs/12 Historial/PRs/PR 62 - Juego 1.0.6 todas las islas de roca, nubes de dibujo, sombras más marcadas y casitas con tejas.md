---
tags: [portal-sophia, historial, pr]
pr: 62
fecha: 2026-12-03
estado: publicado
rama: juego-arte
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]]
# PR #62: Juego 1.0.6: todas las islas de roca, nubes de dibujo, sombras más marcadas y casitas con tejas

> [!info] 2026-12-03 · publicado · rama `juego-arte` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/62)

Después del [[PR 61 - Juego 1.0.5 gráficos como la ilustración islas de roca, pasto con textura, árboles y cascadas|PR #61]], Ale mandó una captura del mirador: todavía se veía raro comparado con la ilustración (las nubes de fondo, el sol, las sombras, la decoración, el pasto, «el arte en sí»). Lo que más desentonaba era la arena del jefe, una nube blanca enorme detrás.

**Cambios**
- **Todas las islas son de roca con pasto**: las islitas, la del cañón, la del salto largo, la del mirador lateral y la arena del Capitán Trueno (con pasto más ralo). Solo las nubes que se caen y la nube rebote siguen siendo de nube (avisan que se comportan distinto).
- **Nubes de dibujo**: los copos tienen borde definido (cúmulos, no algodón borroso), más contraste de luz y sombra, y las que pasan cerca de la cámara se desvanecen antes.
- **Sombras más marcadas**: menos luz de relleno del cielo y del entorno.
- **Menos velo del sol**: rayos y halo más suaves, y un poco más de contraste en los medios tonos (no se ve lavado).
- **Casitas** con paredes de estuco y techos de tejas en escamas (con relieve).
- Flecos de pasto más tupidos en la orilla y el borde redondeado del pasto menos estirado.
- Versión **1.0.6**.

**Pruebas**
- `npm run lint`, `npm test` y `npm run build:web` pasan.
- Probado en el navegador con renderizado por software: el mirador (la vista de la captura de Ale), el pueblo y las islitas.
