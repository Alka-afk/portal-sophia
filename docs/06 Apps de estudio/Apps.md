---
tags: [portal-sophia, rama, apps]
---
↑ [[00 Inicio|Inicio]]
# 🧩 Apps de estudio

Las apps son páginas de estudio independientes (HTML) hechas a la medida de cada materia: bancos de preguntas, clases interactivas, simuladores 3D y lectores. Viven en la carpeta `apps/` del repo, las publica **Cloudflare Pages** (`hubsophh.pages.dev`), y el portal las muestra dentro de su sección **Apps**, en `/apps/<slug>`.

## Ramas
- [[Bancos de preguntas]]: Preguntas de Inmunología, Fisiopatología (40 y 75), Quiz urinario, Simulacro gastro y las preguntas del Parcial. Detalle de cómo se hizo uno: [[Banco de preguntas de Fisiopatología]].
- [[Clases, simuladores y atlas]]: Clase de Inmunología, Gastroinmunología, Enfermedades renales, Parcial Cardiopulmonar, Atlas 3D, Microlinfocitotoxicidad y papoi.
- [[Lector comparado]]: los documentos traducidos y en original (lector y lector2).
- [[Publicar y conectar apps]]: cómo se suben, cómo las lee Cinnabot y cómo se abren en una parte exacta.
- [[Catálogo de apps]]: la lista completa.

## Cómo se ven en el portal
- **Catálogo con búsqueda**. Se llega desde la barra lateral, la tarjeta del Hub, la paleta de comandos o `Alt+5`.
- **Visor**: la app ocupa la pantalla, con «← Apps», pantalla completa (sale con `Esc`) y «abrir en pestaña nueva». Funcionan el botón Atrás y los enlaces directos.
- **«Preguntar a Cinnabot»** en cada app: abre un cajón lateral que responde **solo con el contenido de esa app**, con citas. La conversación se guarda por app, y «Continuar» la pasa al [[Chat de Cinnabot]].
- En el chat, `@` elige una app: `@clase`, `@preguntas`, `@atlas`, `@parcial`, `@lector`, etc.
- Dentro de Apps también vive la [[Biblioteca de documentos]] (📚).

## Por qué en Cloudflare
El plan gratis de Netlify da unas 20 publicaciones al mes (300 créditos, 15 por publicación). El de Cloudflare permite 500 y no cobra el tráfico. Netlify ignora los cambios que solo tocan `apps/`. Ver [[Guía - Apps en Cloudflare]].

> [!warning] Todo lo que está en `apps/` es público
> Quien tenga el enlace puede abrirlo, incluidos los PDF del Lector comparado.

## Cómo llegó a ser así
- **v2, sección 6f**: se crea la sección Apps con 5 apps (Clase, Preguntas, Atlas, Parcial y Lector) y Cinnabot en cada una.
- **6g**: panel para publicar apps desde el portal ([[Publicar y conectar apps]]).
- [[PR 07 - Clases abrir tus apps en la sección pedida 📚|PR #7]]: guía `_cinnabot.js` en todas las apps, para que [[Clases con Cinnabot]] las abra en una parte.
- [[PR 13 - Cinnabot en Discord horario, notas y búsqueda en las apps|PR #13]]: enlaces `/apps/<app>?ir=…` y búsqueda en las apps desde Discord.
- [[PR 14 - Biblioteca de documentos y Discord guardar, pedir archivos y «muéstrame…» con fo|PR #14]]: «muéstrame…» manda una foto de una parte de la app.
- Después se publicaron más apps desde el panel: renal, papoi, quiz urinario, lector 2, simulacro gastro, gastroinmunología, microlinfocitotoxicidad y los bancos de Fisiopatología.

## Código
`AppsSection.tsx`, `src/lib/apps.ts`, `AppPublisher.tsx`, `src/lib/appPublisher.ts`, `src/lib/appExtract.ts`, `apps/apps.json`, `apps/fuentes/`, `apps/_cinnabot.js`, `apps/_headers`.
