---
tags: [portal-sophia, cinnabot, voz]
---
↑ [[Voz de Cinnabot]]
# Modo voz en la página (el «bot de estudio»)

Botón **Hablar** en el chat de Cinnabot y en el de cada app. Hay una explosión de colores, después queda solo Cinnabot en pantalla, y se puede volver cuando se quiera.

## Lo básico (desde el PR #1)
- **Escucha sola**: detecta cuándo Sophia termina de hablar, graba cada frase (WAV de 16 kHz) y la transcribe con Whisper de Groq. Funciona en Brave.
- **«Ver mi pantalla»**: en cada pregunta mira lo que tiene delante («mira esto», «explícame esto»).
- Responde en voz alta y la boca de Cinnabot se mueve.
- Al salir, la conversación queda escrita en el chat.
- **Velocidad**: Normal 100 %, Rápido 125 %, Muy rápido 150 % y una barra ajustable (80–175 %). El primer trozo es corto (~1 s hasta que empieza a hablar) y los siguientes se generan mientras habla. No lee las citas [2] (PR #2).

## Modos (v2, PR #30; recuerda el último)
- ⚡ **Rápido**: dudas cortas, con un modelo rápido y respuestas de 2 a 4 oraciones.
- 🎓 **Clase**: explica a fondo con el modelo «smart» (razonamiento medio, hasta 1.400 tokens). Siempre da un ejemplo clínico y una analogía, menciona el error típico y termina con una pregunta de comprobación.
- ❓ **Quiz**: pregunta de a una, corrige explicando, sube la dificultad y lleva la cuenta.
- 🩺 **Caso clínico**: presenta un paciente, revela los datos cuando ella los pide y la guía hasta el diagnóstico y el manejo.
- 🔁 **Repaso**: lo esencial para el examen, con trucos para recordar.

## En vivo
- `POST /api/voice/clase` responde en NDJSON: el texto va llegando y al final llega el esquema o la imagen, si los hay.
- La página corta el texto en frases y pide cada una a la voz apenas llega. La primera se corta en una coma, así que suena en ~1–2 s.
- Tocar a Cinnabot lo interrumpe, incluso mientras piensa (cancela la respuesta).
- Si el portal no tiene la ruta nueva, vuelve a `/api/voice/chat`.

## Usa lo de Sophia
- Contexto: horario, notas, apuntes y apps. Si tarda más de 3,5 s, sigue sin eso.
- Si la pregunta nombra la biblioteca, un PDF o un documento, adjunta ese PDF.
- Fragmentos de la app abierta y la captura de pantalla.

## Esquemas e imágenes en pantalla
- La IA abre la respuesta con `ESQUEMA: tema`. El servidor arma el esquema en paralelo a la voz (`{preparando}`, `{esquema}`) y la página lo dibuja en un iframe aislado, con la misma plantilla que Discord (`src/shared/esquema.ts`).
- Cinnabot se corre a un lado y mira hacia allá, con un lápiz que bocetea mientras se arma. Después el esquema se dibuja paso a paso (`EsquemaAnimado`): título, pasos con flechas que se trazan, cajas que saltan, puntos y nota, **al ritmo de lo que dice**. En pantallas angostas queda abajo.
- **Decide solo** cuándo mostrar algo:
  - un esquema (siempre con nota clave) para mecanismos, clasificaciones, comparaciones, algoritmos o cosas de 3 o más partes;
  - una imagen para anatomía, histología, signos, lesiones, radiografías o ECG.
  - Si Sophia lo pide («esquema», «cuadro», «muéstrame», «foto», «cómo se ve») y la IA no lo puso, el servidor lo hace igual.
- Botón de pantalla completa.

## Cinnabot animado
- La IA abre cada respuesta con `GESTO: …`, y el servidor lo avisa en vivo (`{gesto}`). Las expresiones están en [[Quién es Cinnabot]].
- **Movimientos según la fase**:
  - pensando: mira hacia arriba de un lado a otro y ladea la cabeza;
  - hablando: se balancea y mira a Sophia o al esquema;
  - si no entendió el audio: pone cara de confundido;
  - en el quiz: celebra o se preocupa.

## Guardar como apunte
Botón «Guardar como apunte» → elige un cuaderno → `/api/voice/guardar` arma un apunte con la etiqueta «🎙️ Clase por voz». Ver [[Apuntes por Discord y voz]].

## Voces
Menú con tres pestañas (Deepgram, Gemini y Navegador). El chat parte con Gemini, que es gratis. Ver [[Voces y gasto de créditos]].

## Cómo llegó a ser así
[[PR 01 - Modo voz de Cinnabot (experimental)|#1]] · [[PR 02 - Voz más rápida + control de velocidad|#2]] · [[PR 11 - Elegir la voz en el chat y en las clases (Deepgram, Gemini o navegador)|#11]] · [[PR 30 - Modo voz v2 modos de estudio, en vivo, apuntes, esquemas y guardar la clase|#30]]

## Código
`VoiceMode.tsx`, `src/lib/voice.ts`, `src/lib/speaker.ts`, `VoicePicker.tsx`, `src/shared/vozClase.ts`, `src/shared/vozPrompts.ts`, `src/shared/esquema.ts`, `EsquemaAnimado.tsx`. Pruebas: `test/voice.test.ts`, `test/vozClase.test.ts`.
