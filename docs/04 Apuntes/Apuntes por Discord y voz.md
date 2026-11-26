---
tags: [portal-sophia, apuntes, cinnabot]
---
↑ [[Apuntes]] · también en [[Cinnabot en Discord]] y [[Voz en llamadas de Discord]]
# Apuntes por Discord y voz

Todo esto escribe en los [[Cuadernos (tablero)]].

## Leer un apunte
- «Háblame del apunte de fisiología del 12/11» busca por materia, fecha (12/11, «3 de noviembre», hoy, ayer, días de la semana) o tema. Si no existe, ofrece los que sí hay.
- Agrega un enlace que abre el apunte en el portal (`/?cuaderno=<id>`).
- **Lo escrito a mano también se lee**: Cloudflare toma una foto limpia de la página y la IA la lee. Con «muéstrame», «foto» o «transcribe», además adjunta la imagen.
- En llamadas: «léeme mi apunte de fisio de ayer», también lo escrito a mano.

## `/apuntar` (Discord)
- Se elige el cuaderno (con autocompletado), se escribe el texto y, opcionalmente, el apunte, o «＋ Apunte nuevo» con la fecha de hoy. Sin apunte, usa el último.
- La nota queda al final, 2–3 renglones debajo de lo último, con «💬 Discord · quién · hora» y el texto subrayado en morado. Si no cabe, pasa a una página nueva.
- Si el apunte está abierto en el portal, al guardar se juntan las notas de Discord, en vez de pisarse.

## Por voz en las llamadas
- **Anotar**: «Anota en el cuaderno de fisio que el potasio sale en la fase tres» (PR #21).
- **Crear** (PR #23):
  - «Crea un apunte nuevo en fisio llamado Potencial de acción: …» crea el apunte con ese título y ese texto.
  - «Crea un apunte en bioquímica con el resumen de este archivo» (o «de lo que leíste»): la IA arma un apunte con títulos y viñetas, titulado «Resumen: <archivo>», repartido en varias páginas si es largo.
  - «Crea un apunte en fisio con eso» y «guarda eso en el cuaderno de fisio» guardan lo último que respondió Cinnabot.
  - «Crea un apunte en fisio», sin contenido, crea uno vacío con la fecha de hoy.
  - Si no reconoce el cuaderno, pregunta cuál y nombra los que hay.
  - Formato: los «## » quedan en negrita morada y los «- » como viñetas; cada sección va en su propio cuadro, y arriba lleva «Creado desde Discord · quién · hora».
- **También entiende** «sube el apunte…», «súbelo como apunte» y «guárdalo como apunte» (PR #24).
- **Dicho de cualquier forma** (PR #26): si la frase tiene un verbo de escribir (crea, agrega, sube, pon, guarda, anota…) y habla de un cuaderno, apunte o nota, en cualquier orden, una IA rápida la interpreta. Recibe la lista de cuadernos y devuelve:
  - si hay que crear un apunte o agregar a uno;
  - el cuaderno exacto («prueba a 1» = «pruebaa1»);
  - el título y el texto dictado;
  - si hay que usar «eso» o el archivo.
  - Responde corto («Listo, creé el apunte…»), sin leer el contenido. Si la IA no responde, siguen las reglas de antes.
- **Arma contenido** (PR #27): distingue lo que ella **dicta**, «guarda **eso**» y lo que le pide que **haga** («hazme un resumen de…», «saca el tratamiento de este documento»).
  - La fuente puede ser el archivo del chat o lo que se está leyendo, un documento de la biblioteca (PDF o imagen; un Word por su versión PDF), una parte de una app, uno de sus apuntes, la conversación o conocimiento médico.
  - Queda en un apunte nuevo o al final de uno existente (`anexarTexto`, que sigue en páginas nuevas si no cabe).
  - Mientras lo arma dice «Va, lo preparo y te aviso».
- **Borrar y mover** (PR #27):
  - «Borra el apunte de Krebs» pide confirmación («sí, bórralo» o «no»), válida por 60 s y solo de la misma persona.
  - «Mueve el apunte de ayer a bioquímica». El apunte se busca por título, aunque digan mal el cuaderno.
- **Archivos del chat** (PR #25): «adjúntalo al apunte de fisio de hoy» lo guarda en la biblioteca y lo agrega a los adjuntos del apunte, sin repetirlo.

## Guardar una clase como apunte
- **Modo voz de la página**: botón «Guardar como apunte». Sophia elige el cuaderno y `/api/voice/guardar` convierte la charla en un apunte con la etiqueta «🎙️ Clase por voz» (PR #30).
- **[[Cinnabot 3D]]**: guarda la clase en un cuaderno (PR #31). En el lector, «💾 Crear apunte» junta lo que explicó, sus preguntas y las respuestas de Sophia; `/api/voice/guardar` acepta `origen` y `documentos` (PR #37, todavía abierto).

## Cómo llegó a ser así
[[PR 20 - Cuadernos girar fotos, portadas, Cinnabot en el apunte y apuntes desde Discord|#20]] · [[PR 21 - Cinnabot en las llamadas de Discord (programa para el PC)|#21]] · [[PR 23 - Voz crear apuntes nuevos por voz|#23]] · [[PR 24 - Voz solo responde cuando lo nombran|#24]] · [[PR 25 - Archivos del chat → biblioteca y apuntes, Word como PDF, y esquemas por voz (inc|#25]] · [[PR 26 - Voz entiende «agrega este apunte» dicho de cualquier forma|#26]] · [[PR 27 - Voz arma resúmenessaca info de documentos, y borrar o mover apuntes|#27]] · [[PR 30 - Modo voz v2 modos de estudio, en vivo, apuntes, esquemas y guardar la clase|#30]] · [[PR 31 - Cinnabot Clases 3D programa de escritorio con Cinnabot en 3D|#31]] · [[PR 37 - Cinnabot 3D biblioteca, apunte de la clase, elegir voz y miniventana en segundo|#37]]

## Código
`src/shared/cuadernos.ts` (`crearApunte`, `anexarTexto`), `src/shared/cuadernosBuscar.ts`, `src/shared/voz.ts`, `src/shared/discord.ts`.
