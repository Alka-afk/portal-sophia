---
tags: [portal-sophia, hoja-de-ruta]
estado: en curso
---
↑ [[00 Inicio|Inicio]]
# Hoja de ruta

## Fase 1: ordenar la base ✅ en curso
- [x] Inventario del proyecto y documentación en `docs/` (bóveda de Obsidian) + `CLAUDE.md`.
- [x] **CI**: GitHub Actions corre `lint`, `test` y `build:web` en cada PR.
- [x] **Respaldos de verdad**: copia diaria en Cloudflare R2 de Firestore y de la biblioteca, con avisos por correo y Discord ([[Respaldos]], PR #39). Falta que Ale cree las claves.
- [x] **Avisos de errores**: panel 🐞 Errores y `#log-cinnabot` ([[Registro de errores]], PR #40).
- [ ] Copiar `docs/` a la bóveda de Obsidian de Ale.
- [ ] Traer el conversor de archivos al repo.

## Fase 2: Cinnabot procesa todo lo que entra
- [x] Al subir un archivo (portal o Discord): Cinnabot detecta la materia, lo etiqueta, lo resume, arma flashcards y lo deja buscable ([[Biblioteca de documentos]], PR #42).
- Búsqueda en **toda** la biblioteca: ya se busca por las fichas (temas y conceptos); falta el texto completo de los PDF y la búsqueda semántica (embeddings).
- [x] [[Sección Preguntas]]: subir un banco → Cinnabot arma las preguntas → revisar → jugar con la plantilla, con resultados en la nube (PR #41).
- Tareas programadas (Netlify Scheduled Functions): resumen diario en Discord (clases, pendientes, repaso que toca) y repaso semanal.

## Fase 3: Cinnabot conoce a Sophia
- [[Cinnabot aprende de Sophia]]: aprende de las conversaciones de Discord, los archivos y los resultados de las preguntas, sin una página de perfil.
- Razonamiento profundo: arma el contexto (perfil + apuntes relevantes + historial) y manda las preguntas difíciles a un modelo que razona más.
- Repaso espaciado de lo que falla.

## Fase 4 (más adelante)
- APK para la tablet con recordatorios y notificaciones aunque esté cerrada (Capacitor Local Notifications).
- Modo sin internet (fuentes e íconos incluidos en el proyecto).
