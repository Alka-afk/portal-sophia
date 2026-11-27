---
tags: [portal-sophia, historial, pr]
pr: 43
fecha: 2026-11-26
estado: publicado
rama: cinnabot-aprende
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot aprende de Sophia]] · [[Sección Preguntas]] · [[Cinnabot en Discord]] · [[Fuentes de Cinnabot]] · [[Cerebro de Cinnabot (IA)]]
# PR #43: Cinnabot aprende de Sophia: memoria, contexto en todos lados, repaso inteligente y resumen de la noche

> [!info] 2026-11-26 · publicado · rama `cinnabot-aprende` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/43)

Fase 3 de la [[Hoja de ruta]]. Cinnabot sabe qué estudia Sophia, cómo le va, en qué falla y cuándo estudia, y lo usa al responder en el chat, Discord, la voz de la página, el 3D y el programa del PC. Sin página de perfil.

**Qué aprende y de dónde**
- **Lo que pregunta** (Discord, chat, voz, 3D, PC): se anotan las últimas 300 preguntas (recortadas, sin las respuestas) y una IA chica las resume en una **memoria** de hechos, preferencias y observaciones. Solo estudio. Solo de Sophia: en Discord se reconoce por nombre o por `DISCORD_SOPHIA_ID`, así que Ale no cuenta.
- **Resultados de Preguntas**: temas que le cuestan y que domina, fallas recientes.
- **Biblioteca**: lo último que subió y sus temas (de las fichas).
- **Horario**: pruebas de los próximos 14 días.
- **Hábito**: a qué hora suele estudiar.

**Cómo lo usa**: un bloque de ≤ 1.500 caracteres (se guarda 5 min) en cada respuesta. Le pide no recitarlo, explicar con más cuidado lo que le cuesta y, si viene al caso, ofrecer un repaso corto.

**Control**
- En Discord: «qué sabes de mí» y «olvida lo de …» u «olvida todo».
- `CINNABOT_MEMORIA=off` apaga todo.

**🧠 Repaso inteligente** en Preguntas: junta las falladas de todos los bancos (máx. 30) y cada respuesta vuelve a su banco original.

**🌙 Resumen de la noche**: función programada `cinnabot-nocturno` (21:13 en Colombia). Consolida la memoria y, si existe `DISCORD_CANAL_RESUMEN`, manda el resumen del día a ese canal. El resumen no usa IA.

**Gasto de IA**: la memoria se resume como mucho una vez cada ~20 h (con 3+ preguntas nuevas) o en la noche, con un modelo chico. Lo demás sale directo de los datos.

**Técnico**
- `src/shared/memoriaSophia.ts`, `conMemoria()` en `tasks.ts` y el bloque en `portalContext()`.
- Se anota en la Edge Function y en Express (con `later`/`waitUntil`).
- `porRepasar` y `armarRepaso` en `preguntas.ts`. Los respaldos incluyen la memoria (grupo 🧠).
- El 3D manda `origen: "3d"`.

**Pruebas**
- `test/memoriaSophia.test.ts` (9): de quién aprende, registro, consolidar (y cuándo no gasta IA), contexto, chat con y sin memoria, «qué sabes de mí» y «olvida», resumen, repaso inteligente y pedidos de Discord.
- Las demás pruebas usan `CINNABOT_MEMORIA=off`, así que nunca tocan la memoria real.
- e2e: «Cómo vas» → 🧠 Repaso inteligente → jugar → las respuestas quedan en cardio #2 y renal #1.
- `npm test`, `lint` y `build:web` pasan.
