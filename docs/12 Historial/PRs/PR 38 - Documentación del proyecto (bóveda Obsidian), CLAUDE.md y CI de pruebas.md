---
tags: [portal-sophia, historial, pr]
pr: 38
fecha: 2026-11-26
estado: abierto
rama: docs-y-base
---
↑ [[Historial completo]] · **Temas:** [[Técnico]] · [[Pruebas y CI]]
# PR #38: Documentación del proyecto (bóveda Obsidian), CLAUDE.md y CI de pruebas

> [!info] 2026-11-26 · abierto · rama `docs-y-base` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/38)

Primer paso de **ordenar la base**.

**Documentación (`docs/`)**, que se abre como bóveda de Obsidian:
- `Inicio.md` es el mapa; desde ahí se llega a todo con enlaces `[[...]]`.
- Arquitectura, Datos, IA, Despliegue y variables, Respaldos, Pruebas y Deuda técnica (el inventario de hoy).
- Una nota por sección del portal (`Secciones/`) y por cada parte de Cinnabot (`Cinnabot/`).
- `Hoja de ruta.md` con las 4 fases, e `Ideas/` con la sección Preguntas y «Cinnabot aprende de Sophia».

**`CLAUDE.md`**: reglas del repo. Indica leer `docs/` primero y actualizar la nota de cada cosa en el mismo PR que la cambia.

**CI** (`.github/workflows/pruebas.yml`): `lint`, `test` y `build:web` en cada PR y en cada push a `main`. Las IAs son simuladas, así que no necesita claves.

**`npm test`** ahora incluye `netlify-fn.test.ts`, que antes quedaba afuera.

No cambia nada del sitio publicado. Solo se agregan `.md` y el workflow; `package.json` cambia solo el script de pruebas.
