# Cinnabot y el Reino Nublar (juego 3D, en obra)

El juego sorpresa del portal. Por ahora vive **aparte** y no se publica: el botón rojo «?» del portal solo muestra la pantalla «En mantención».

```bash
npm run juego        # http://localhost:5180 (recarga en vivo; deja window.__reino para pruebas)
npm run build:juego  # arma juego3d/dist/ (página estática)
```

Opciones en la dirección:
- `?jugar` salta el título;
- `?calidad=alta|media|baja` elige los gráficos (también desde la pausa; baja se activa sola en equipos sin tarjeta gráfica);
- `?depurar` deja `window.__reino` también en la versión armada.

La música usa notas grabadas de instrumentos en `publico/musica/` (créditos en `publico/musica/CREDITOS.md`).

El modelo de Cinnabot se toma de `../clase3d/public/cinnabot.glb` y la cara es una copia de `../clase3d/src/cara.ts`.

La historia, las mecánicas, el capítulo 1 y el mapa del código están en `docs/08 Extras para Sophia/Cinnabot y el Reino Nublar (juego 3D).md`. La prueba de física es `test/juego.test.ts` (corre con `npm test`).
