---
tags: [portal-sophia, seccion]
---
# Apps de estudio

Páginas HTML independientes en `apps/<slug>/index.html`, publicadas por Cloudflare Pages (`hubsophh.pages.dev`). El portal las muestra en `/apps/<slug>` con un botón de Cinnabot encima (`AppsSection.tsx`, `src/lib/apps.ts`). Detalle completo en `APPS.md`.

## Catálogo (`apps/apps.json`)
Clase de Inmunología, Preguntas de Inmunología, Atlas 3D, Parcial Cardiopulmonar, Lector comparado (y lector2), Enfermedades renales, Gastroinmunología, Microlinfocitotoxicidad, Quiz urinario, Simulacro gastro, Papoi y dos bancos de Fisiopatología (40 y 75 preguntas).

## Cómo Cinnabot las lee
- `src/lib/appExtract.ts` abre la página en un iframe aislado, deja correr su JavaScript y la parte en «pedacitos» de texto.
- Los pedacitos quedan en `apps/fuentes/<slug>.json`, con un índice en `apps/fuentes/index.json`, y los usa el buscador de [[Chat y fuentes]].
- En [[Discord]], «muéstrame…» saca una foto de la parte pedida con Cloudflare Browser Rendering.

## Publicar una app
Panel secreto → 🧩 Apps → **Nueva app** → arrastrar el `.html`. El panel sube todo en un solo commit (`src/lib/appPublisher.ts`) y Cloudflare la publica en ~1 minuto.

## Plantilla de banco de preguntas
`apps/fisiopatologia-preg/` y `apps/banco-de-fisiopatologia-75-pregu/` usan la **misma plantilla** (estilo del portal, pistas, explicación al responder, filtro por tema, mezclar, repasar errores, atajos de teclado). Las preguntas van en un arreglo `PREGUNTAS`:

```js
{ n: 1,               // número
  t: "Endocrino",     // tema
  q: "Enunciado…",
  o: ["A…","B…",…],   // alternativas
  c: [1],             // índices correctos (puede haber más de uno)
  p: "Pista…",
  b: "Dato extra si responde bien",
  m: "Por qué la correcta y cuál era la trampa",
  flag: "sin" | "revisar" | "anulada" | "clase"   // aviso opcional
}
```

Hoy cada banco lleva su propia copia del HTML. La [[Sección Preguntas]] propone una sola plantilla que reciba las preguntas como datos.
