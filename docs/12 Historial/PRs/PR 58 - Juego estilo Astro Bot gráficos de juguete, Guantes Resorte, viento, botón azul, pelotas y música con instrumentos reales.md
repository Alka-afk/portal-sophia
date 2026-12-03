---
tags: [portal-sophia, historial, pr]
pr: 58
fecha: 2026-12-03
estado: publicado
rama: juego-astro
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]] · [[Pruebas y CI]]
# PR #58: Juego estilo Astro Bot: gráficos de juguete, Guantes Resorte, viento, botón azul, pelotas y música con instrumentos reales

> [!info] 2026-12-03 · publicado · rama `juego-astro` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/58)

Ale pidió gráficos que parezcan de verdad un juego como Astro Bot, mecánicas menos sencillas y otra música (la anterior era fea y genérica). El juego sigue aparte del portal (`juego3d/`).

**Gráficos**
- Plástico brillante con reflejos (mapa de entorno) en vez de toon con contorno.
- Cinnabot con barniz y visor de vidrio que refleja.
- Nubes aterciopeladas y monedas doradas con borde.
- Postprocesado (`post.ts`): oclusión ambiental, bloom, tilt-shift tipo maqueta, color, viñeta y rayos de sol.
- Calidad alta, media o baja, que se cambia en la pausa.

**Mecánicas**
- **Guantes Resorte**: el puño sale con resorte y apunta solo; se engancha de argollas para cruzar el barranco (reemplaza la plataforma que iba y venía).
- **Corriente de aire** en el prado: planeando dentro se sube a una islita nueva con el **Cristal del viento**.
- **Botón azul** en el pueblo: 8 monedas azules contra el reloj dan el **Cristal de las monedas azules**.
- **Pelotas** que se empujan y patean, y que derriban enemigos.
- **Rodar** (agachado + E).
- El capítulo pasa de 3 a 5 cristales.

**Música**
- Notas grabadas de 10 instrumentos (paquetes MIT de tonejs-instruments, recortadas y comprimidas en `juego3d/publico/musica/`).
- Sampler propio con reverb (`musica.ts`).
- Tres temas originales: «Pradera Pompón» (jazz juguetón con swing), «Capitán Trueno» (orquesta) y «¡Victoria!».

**Pruebas**
- `test/juego.test.ts` suma:
  - el barranco pide los guantes y se cruza enganchado;
  - la corriente lleva a la islita;
  - rodar funciona.
- Pruebas en el navegador:
  - los guantes;
  - el enganche a la argolla;
  - el botón azul y su cuenta;
  - patear una pelota;
  - el combate, el jefe y el final.
