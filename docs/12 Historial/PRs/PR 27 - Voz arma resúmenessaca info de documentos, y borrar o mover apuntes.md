---
tags: [portal-sophia, historial, pr]
pr: 27
fecha: 2026-11-13
estado: publicado
rama: voz-generar
---
↑ [[Historial completo]] · **Temas:** [[Apuntes por Discord y voz]] · [[Voz en llamadas de Discord]] · [[Cerebro de Cinnabot (IA)]]
# PR #27: Voz: arma resúmenes/saca info de documentos, y borrar o mover apuntes

> [!info] 2026-11-13 · publicado · rama `voz-generar` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/27)

Con «hazme un resumen de…» o «saca tal información del documento», Cinnabot pegaba la frase tal cual en el apunte. Ahora arma el contenido que se le pide. También puede borrar y mover apuntes por voz.

**Arma el contenido**
- El intérprete (`/api/voz`) ahora distingue tres casos: lo que ella **dicta**, «guarda **eso**» y lo que le pide que **haga** (`usar: "generar"`, con `pedido`, `fuente` y `documento`).
- La fuente puede ser:
  - el archivo del chat o lo que se está leyendo;
  - un documento de la biblioteca (PDF o imagen, que se le pasan a la IA; un Word se usa por su versión en PDF) o una parte de una app;
  - uno de sus apuntes;
  - la conversación;
  - conocimiento médico.
- La IA escribe exactamente lo pedido, con título, «## secciones» y «- viñetas», y queda en:
  - un **apunte nuevo**, o
  - **al final de un apunte existente** (`anexarTexto`: debajo de lo último, sigue en páginas nuevas si no cabe).
- Mientras lo arma, Cinnabot dice «Va, lo preparo y te aviso», y al terminar avisa corto.

**Borrar y mover**
- «Borra el apunte de Krebs» pide confirmación: «sí, bórralo» o «no». La confirmación vale 60 s y solo de la misma persona.
- «Mueve el apunte de ayer a bioquímica».
- El apunte se busca por título, aunque digan mal el cuaderno.

**Conexión**: en respuestas largas, como resumir un PDF, la Edge Function manda señales de vida cada 8 s para que no se corte.

**Pruebas** (IA simulada, test/cuadernos.test.ts)
- «saca el tratamiento de este documento y hazme un apunte»: le pasa el documento a la IA, crea el apunte con lo que ella escribió y no pega la frase.
- «agrega al apunte de fisio…»: agrega al final del apunte.
- Borrar: no borra hasta que se confirma.
- Mover: queda en el otro cuaderno.

Hay que actualizar el programa del PC (zip nuevo: confirmar borrado y no repetir el «lo preparo»).
