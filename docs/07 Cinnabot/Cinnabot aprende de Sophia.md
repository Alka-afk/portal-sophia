---
tags: [portal-sophia, cinnabot, memoria]
estado: hecho
---
↑ [[Cinnabot]]
# Cinnabot aprende de Sophia

**Qué hace:** Cinnabot sabe qué estudia Sophia, cómo le va, en qué falla y cuándo suele estudiar, y lo usa al responder en todos lados: chat del portal, Discord, voz de la página, [[Cinnabot 3D]] y [[Voz en llamadas de Discord|el programa del PC]]. Decisión de Ale: **sin página de perfil**. Cinnabot aprende solo, de lo que pasa.

## De dónde aprende
| Fuente | Qué saca | Cómo |
|---|---|---|
| Lo que Sophia le pregunta (Discord, chat, voz, 3D, PC) | Qué estudia, qué prepara, cómo le gusta que le expliquen, a qué temas vuelve | Se anota cada pregunta y una IA chica la resume en la **memoria** |
| [[Sección Preguntas]] | Temas que le cuestan y temas que domina, fallas recientes, última vez que practicó | Directo de `sophia-preguntas-resultados-v1` (`estadoPorTema`), sin IA |
| [[Biblioteca de documentos]] (fichas) | Lo último que subió y sus temas | Del índice de la biblioteca, sin IA |
| [[Horario, calendario y recordatorios|Horario]] | Pruebas de los próximos 14 días (prueba, certamen, examen, parcial, quiz, control…) | De los recordatorios, sin IA |
| [[Malla curricular]] | En qué semestre va, créditos aprobados, promedio de carrera, qué cursa, qué le quedó pendiente y qué se le viene | De `sophia-malla-v1` (`contextoMalla`), sin IA (PR #53) |
| Horas de las preguntas y respuestas | Hábito: «suele estudiar en la noche» | Se cuenta, sin IA |

**Solo aprende de Sophia.** En Discord también escribe Ale: se reconoce a Sophia por su nombre (Sophia, Sofía, Sofi…) o por su id (`DISCORD_SOPHIA_ID`, opcional). Lo que se pregunta en el portal cuenta como de ella. No anota saludos ni mensajes muy cortos.

## Cómo se guarda
En Firestore (proyecto del horario, colección `spaces`):
- `sophia-cinnabot-conversaciones-v1`: las últimas **300 preguntas**, recortadas a 300 caracteres, con fecha y canal (`discord`, `chat`, `voz`, `3d`, `pc`). No se guardan las respuestas.
- `sophia-cinnabot-memoria-v1`: lo que la IA sacó en limpio, en tres listas de máximo 10 frases:
  - **hechos** (qué estudia y en qué está);
  - **preferencias** (cómo le gusta aprender);
  - **observaciones** (patrones que se repiten).

**Cuándo se consolida** (gasta IA chica, `tier: fast`):
- después de una pregunta, si la memoria tiene más de **20 h** y hay **3 o más** preguntas nuevas;
- cada noche, con la tarea programada (ver abajo).

El prompt le prohíbe guardar salud, ánimo, relaciones, familia, dinero o datos personales: **solo estudio**. Los dos documentos entran en los [[Respaldos]] (grupo 🧠).

## Cómo lo usa
Antes de responder, `contextoSophia()` arma un bloque corto (≤ 1.500 caracteres, se guarda 5 min) que se suma al pedido de la IA:
- **Chat del portal**: va en el *system* (`conMemoria()` en `tasks.ts`).
- **Discord, voz de la página, 3D y programa del PC**: va dentro de `portalContext()`, que todos usan.

El bloque le dice que lo use para adaptar la respuesta y **no lo recite**. Si la pregunta toca un tema que le cuesta, lo explica con más cuidado y, si viene al caso, ofrece al final un repaso corto o unas preguntas (proactivo, pero con medida).

## Repaso inteligente
En [[Sección Preguntas]] → «Cómo vas» → **🧠 Repaso inteligente**: junta en una sola ronda las preguntas que falló la última vez y las que acierta menos de la mitad, de **todos los bancos** (máx. 30, sin anuladas). Cada respuesta cuenta para su banco original.

## Resumen de la noche (Discord)
La función programada `cinnabot-nocturno` corre a las **21:13 de Colombia** (02:13 UTC):
1. consolida la memoria (si hay preguntas nuevas);
2. prepara el material del examen más cercano de la semana ([[Mi semestre]]);
3. si existe `DISCORD_CANAL_RESUMEN`, manda **🌙 Resumen de hoy** a ese canal: cuántas preguntas respondió y con qué acierto, qué temas costaron, cuántas veces le preguntó a Cinnabot, qué subió, pruebas de la semana y qué repasar mañana. Sin IA. Si no hubo nada, no manda nada.

## Transparencia y control
- En Discord: **«qué sabes de mí»** muestra todo lo que sabe (memoria + lo que sale de preguntas, biblioteca y horario).
- **«olvida lo de …»** borra de la memoria lo que calce, y también las preguntas de donde salió (para que no lo vuelva a aprender). **«olvida todo»** la deja en blanco.
- `CINNABOT_MEMORIA=off` en Netlify apaga todo: no aprende ni usa lo aprendido.

> [!tip] Para Sophia
> Conviene contarle a Sophia que Cinnabot aprende de lo que le pregunta y que puede pedirle «qué sabes de mí» u «olvida …» cuando quiera.

## Variables
| Variable | Para qué | ¿Obligatoria? |
|---|---|---|
| `DISCORD_CANAL_RESUMEN` | Canal donde va el resumen de la noche | No (sin ella no hay resumen) |
| `DISCORD_SOPHIA_ID` | Id de Discord de Sophia (si su nombre no dice Sophia/Sofía) | No |
| `CINNABOT_MEMORIA` | `off` para apagar la memoria | No |

## Cómo llegó a ser así
- Idea del 26-11-2026 (fase 3 de la [[Hoja de ruta]]).
- [[PR 43 - Cinnabot aprende de Sophia memoria, contexto en todos lados, repaso inteligente y resumen de la noche|PR #43]]: memoria, contexto, «qué sabes de mí» y «olvida», repaso inteligente y resumen de la noche.
- Se apoya en [[PR 41 - Sección Preguntas subir un banco, Cinnabot arma las preguntas, revisar y jugar|#41]] (resultados por tema) y [[PR 42 - Biblioteca automática Cinnabot lee cada documento y arma su ficha|#42]] (fichas con temas).
- [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|PR #44]]: el resumen de la noche avisa del material que Cinnabot preparó para los exámenes ([[Mi semestre]]).
- [[PR 53 - Malla con avance, Cinnabot sabe en qué va y qué se le viene, y semestres que pasan a Mi semestre|PR #53 Malla con avance: Cinnabot sabe en qué va y qué se le viene, y semestres que pasan a Mi semestre]]: también sabe en qué va de la carrera ([[Malla curricular]]).

## Código
`src/shared/memoriaSophia.ts` (todo lo de arriba), `src/shared/ai/tasks.ts` (`conMemoria`), `src/shared/discord.ts` (`portalContext`, «qué sabes de mí» y «olvida»), `src/shared/preguntas.ts` (`porRepasar`, `armarRepaso`), `src/components/Preguntas.tsx`, `src/components/preguntas/Jugar.tsx`, `netlify/functions/cinnabot-nocturno.mts`. Se anota en `netlify/edge-src/ai.ts` y `server/app.ts`. Pruebas: `test/memoriaSophia.test.ts`.
