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
- [x] Tarea programada: resumen de la noche en Discord (PR #43). Falta un repaso semanal.

## Horario y notas juntos
- [x] [[Mi semestre]]: horario editable arrastrando, notas por materia, calendario con exámenes y material de Cinnabot desde una semana antes (PR #44, en prueba).
- Cuando se use como oficial: retirar el horario y la calculadora viejos.

## Fase 3: Cinnabot conoce a Sophia
- [x] [[Cinnabot aprende de Sophia]]: aprende de lo que le pregunta (Discord, chat, voz, 3D, PC), de los resultados de las preguntas, de la biblioteca y del horario, sin página de perfil. Lo usa en todos lados, con «qué sabes de mí» y «olvida …» (PR #43).
- [x] Repaso de lo que falla: **🧠 Repaso inteligente** junta las falladas de todos los bancos (PR #43).
- [x] Resumen de la noche en Discord, sin IA (PR #43; falta poner `DISCORD_CANAL_RESUMEN`).
- Repaso **espaciado** de verdad (que cada pregunta vuelva a los 1, 3, 7 días según cómo le fue) y de las flashcards de las fichas.
- Razonamiento profundo: que el modo «pensar» busque también en sus apuntes y fichas más parecidos antes de responder.

## Fase 4 (más adelante)
- APK para la tablet con recordatorios y notificaciones aunque esté cerrada (Capacitor Local Notifications).
- Modo sin internet (fuentes e íconos incluidos en el proyecto).
