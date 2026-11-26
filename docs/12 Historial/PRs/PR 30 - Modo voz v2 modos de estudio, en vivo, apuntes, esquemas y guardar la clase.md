---
tags: [portal-sophia, historial, pr]
pr: 30
fecha: 2026-11-21
estado: publicado
rama: estudio
---
↑ [[Historial completo]] · **Temas:** [[Modo voz en la página]] · [[Clases con Cinnabot]] · [[Quién es Cinnabot]] · [[Apuntes por Discord y voz]]
# PR #30: Modo voz v2: modos de estudio, en vivo, apuntes, esquemas y guardar la clase

> [!info] 2026-11-21 · publicado · rama `estudio` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/30)

Rediseño del modo voz de la página (el "bot de estudio" que usa Sophia), para que sea más rápido, piense más y sea más versátil.

**Modos** (botones arriba; se recuerda el último)
- ⚡ **Rápido**: dudas cortas. Usa un modelo rápido y respuestas de 2 a 4 oraciones.
- 🎓 **Clase**: explica a fondo.
  - Usa el modelo "smart" con razonamiento medio y hasta 1400 tokens.
  - Siempre da un ejemplo clínico y una analogía, menciona el error típico y termina con una pregunta de comprobación.
- ❓ **Quiz**: pregunta una cosa a la vez, corrige explicando, sube la dificultad y lleva la cuenta.
- 🩺 **Caso clínico**: presenta un paciente, revela los datos cuando ella los pide y la guía hasta el diagnóstico y el manejo.
- 🔁 **Repaso**: lo esencial para el examen, con trucos para recordar.

**Más rápido aunque piense más: respuesta en vivo**
- `POST /api/voice/clase` responde en NDJSON: el texto va llegando y, al final, el esquema o la imagen si los hay.
- La página corta el texto en frases y cada frase se pide a la voz natural apenas llega. La primera frase se corta en una coma, así que suena en ~1–2 s.
- Tocar a Cinnabot interrumpe también mientras está pensando (cancela la respuesta).
- Si el portal todavía no tiene la ruta nueva, vuelve a `/api/voice/chat`.

**Usa lo de Sophia**
- Le pasa a la IA el contexto del portal: horario, notas, apuntes y apps (si tarda más de 3,5 s, sigue sin eso).
- Si la pregunta nombra la biblioteca, un PDF o un documento, adjunta ese PDF.
- Se mantienen los fragmentos de la app abierta y la captura de pantalla.

**Esquemas en pantalla**
- La IA puede terminar con `ESQUEMA: tema`. El servidor arma el JSON y la página lo dibuja en un iframe aislado con la misma plantilla que Discord (`src/shared/esquema.ts`, versión que se adapta al ancho).

**Cinnabot animado**
- Expresiones nuevas en el logo, armadas con las mismas piezas del SVG (`expr`):
  - feliz: ojos ^ ^ y mejillas;
  - piensa: ojos entrecerrados y puntitos;
  - confundido: un ojo chico, boca ondulada y «?»;
  - sorprendido: ojos grandes y boca «o»;
  - celebra: brillos y orejas que aletean;
  - preocupado: orejas caídas y boca triste.
- La mirada se mueve con `--cb-look-x/-y`.
- La IA abre cada respuesta con `GESTO: …`, y el servidor lo avisa en vivo (`{gesto}`).
- Movimientos solos según la fase:
  - pensando: mira hacia arriba de un lado a otro y ladea la cabeza;
  - hablando: se balancea y mira a Sophia o al esquema;
  - si no entendió el audio: pone cara de confundido;
  - en el quiz: celebra o se preocupa según la respuesta.
- **Esquema al lado mientras habla:**
  - `ESQUEMA:` va al principio de la respuesta, y el servidor empieza a armarlo en paralelo a la voz (`{preparando}`, `{esquema}`);
  - Cinnabot se corre a un lado y mira hacia allá, con un lápiz que bocetea mientras se arma;
  - después el esquema se dibuja paso a paso (`EsquemaAnimado`): título, pasos con flechas que se trazan, cajas que saltan, puntos y nota;
  - en pantallas angostas queda abajo.
- Botón de **pantalla completa**.

**Decide solo cuándo usar la pantalla**
- El prompt le da criterios para mostrar sin que se lo pidan:
  - un **esquema** (siempre con nota clave) cuando explica un mecanismo, una clasificación, una comparación, un algoritmo o algo de 3 o más partes;
  - una **imagen** cuando ver algo ayuda a entender o reconocer: anatomía, histología, signos, lesiones, radiografías, ECG.
- Puede usar los dos en la misma respuesta.
- Si Sophia lo pide («esquema», «diagrama», «cuadro», «muéstrame», «foto», «cómo se ve») y la IA no lo puso, el servidor lo hace igual (`PIDE_ESQUEMA`, `PIDE_IMAGEN`, `imagenPara`).

**Guardar la clase como apunte**
- Botón «Guardar como apunte»: Sophia elige un cuaderno y `POST /api/voice/guardar` convierte la charla en un apunte de estudio (`crearApunte`, con etiqueta «🎙️ Clase por voz»).

**Escuchar**
- Sigue usando Whisper large-v3-turbo de Groq, que es el mismo modelo del PC de Ale. Si Groq llega a su límite, ahora usa Deepgram Nova-3 de respaldo (con `DEEPGRAM_API_KEY`).
- No hace falta el PC encendido.

**Pruebas**
- test/vozClase.test.ts, con IA simulada:
  - en vivo, por pedazos;
  - el modo Clase quita el límite corto y deja el esquema;
  - el modo Rápido es corto;
  - cada modo lleva sus reglas;
  - la línea ESQUEMA no se lee en voz alta.
- e2e (Playwright, micrófono simulado): elegir modo, 3 frases a la voz mientras llega la respuesta, el esquema se ve, guardar en un cuaderno.
- Arreglada una prueba de cuadernos que dependía de la fecha del día.

### Clases con Cinnabot (pizarra)
- La pizarra ya no usa Mermaid (salía como código crudo): ahora el esquema animado se **dibuja al ritmo de la voz**. Cada parte aparece cuando Cinnabot la nombra y se resalta mientras habla de ella; la nota clave sale al final. Si la IA igual manda Mermaid, se convierte al esquema.
- La voz va frase por frase y prepara las 2 siguientes mientras suena la actual, así no queda en silencio después de un punto (antes pedía todo el resto de una vez).
- En el modo voz, el esquema también se va armando al ritmo de lo que dice.
