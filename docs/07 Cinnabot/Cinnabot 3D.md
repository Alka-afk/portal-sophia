---
tags: [portal-sophia, cinnabot]
---
↑ [[Cinnabot]]
# Cinnabot 3D (Cinnabot Clases 3D)

Programa de escritorio pensado para el PC de Sophia (HP Victus, RTX 3050 de 4 GB, 16 GB de RAM). Usa Vite, Three.js y Electron, y se empaqueta como `Cinnabot-Clases-3D.exe` (portable, ~111 MB). También existe en la web, en `/cinnabot3d/`. Guía: [[Guía - Cinnabot 3D]].

## Cinnabot en 3D
- **Modelo de Blender**: `clase3d/modelo/cinnabot.blend` → `public/cinnabot.glb`.
- **Cara animada** en la pantalla del visor, dibujada en un canvas: expresiones (feliz, explica, piensa, confundido, sorprendido, celebra, preocupado), parpadeo, mirada y boca que se mueve con la voz. *La cara estaba al revés y se corrigió en el PR #33.*
- **Movimiento**:
  - flota, se balancea al hablar, y las orejas cuelgan con «gravedad», rebotan con resorte y se alzan cuando está feliz;
  - saluda, señala la pizarra, celebra y se encoge de hombros, y la antena brilla al pensar y al escuchar;
  - se acerca a la cámara para hablar y saluda con la mano en alto (PR #33);
  - salta (se estira al subir y se aplasta al caer) y gira cuando celebra;
  - gesticula según la frase: palmas arriba si pregunta, brazos abiertos o un saltito si exclama, explica con la mano en el resto;
  - aplaude y se estira, y cuando está libre mira alrededor, se asoma, saluda y da saltitos.

## Las ventanas
1. **Clase (salón)**:
   - un salón pastel con pizarra que muestra HTML real (CSS3D): el esquema se dibuja al ritmo de la voz y Cinnabot lo señala; también muestra imágenes reales y un boceto mientras prepara;
   - subtítulo de la frase actual;
   - **el tema es opcional**: si se deja vacío, Cinnabot propone 3 o 4 temas de la materia (según sus apuntes) y pregunta cuál quiere. Enter en cualquiera de los dos campos empieza la clase (PR #32);
   - «Guardar la clase como apunte» en un cuaderno.
2. **🫧 Compañero flotante** (PR #34):
   - miniventana transparente siempre encima, que aparece sin quitarle el foco a la ventana en que se está. Se arrastra tomando a Cinnabot;
   - vive solo: se mueve, salta, saluda y mira para los lados;
   - **palabra clave**: responde cuando lo nombran. Si solo le dicen «Cinnabot», contesta «¿sí?» y escucha lo que sigue; después de responder, se le puede contestar unos segundos sin nombrarlo. Tolera cómo lo escribe Whisper (Cinabot, Sina bot, Zinnabot…) sin confundirlo con «sinapsis»;
   - los esquemas y las imágenes aparecen flotando a su lado, y la ventana crece solo cuando hace falta, para no tapar clics;
   - menú al pasar el mouse: 👂 micrófono, ⌨️ escribirle, 📄 documento, 📚 biblioteca, 🎓 clase y 🏠 volver;
   - botón ✕ para cerrarlo del todo: se despide con la mano y cierra todas las ventanas (PR #35). Antes solo se cerraba desde el administrador de tareas.
3. **📄 Lector de documentos**: ver [[Cinnabot con documentos]]. Tiene sus propios botones —, ▢ y ✕, sin el marco de Windows, y una miniventana en segundo plano (PR #37).

## Cerebro y voz
- **Cerebro**: `/api/voice/clase` del portal (modos, apuntes, biblioteca y horario). De respaldo, IA local con **Ollama** (`qwen3:4b`), en modo automático, solo portal o solo local. Las instrucciones vienen de `src/shared/vozPrompts.ts`.
- **Voz**: Edge (gratis y natural, generada en el programa), la del portal o la del sistema. Habla mientras la IA escribe, frase por frase. Desde el PR #37 también se elige entre Edge, Deepgram, Gemini y la del navegador.
- **Escucha** con palabra clave (`clase3d/src/escucha.ts`).
- **En la web** (`/cinnabot3d/`) usa la voz del portal y oculta lo que es solo del escritorio (Edge, compañero). Se arma con `npm run build:3d`, incluido en `build:web`, sin instalar `clase3d/` (por eso `three` y `jszip` están en la raíz).

## Errores
Los errores del programa y de `/cinnabot3d/` van al [[Registro de errores]] (origen «cinnabot3d»).

## Cómo llegó a ser así
- [[PR 31 - Cinnabot Clases 3D programa de escritorio con Cinnabot en 3D|#31]]: el programa.
- [[PR 32 - Cinnabot 3D se puede escribir el tema y es opcional|#32]]: el tema opcional.
- [[PR 33 - Cinnabot 3D cara al derecho y mucho más animado|#33]]: la cara al derecho y mucho más movimiento.
- [[PR 34 - Cinnabot 3D compañero flotante con palabra clave y lector de documentos guiado|#34]]: el compañero y el lector.
- [[PR 35 - Voz Sophia se pronuncia «Sofía» + botón para cerrar el compañero|#35]]: el botón ✕ y «Sofía».
- [[PR 36 - Cinnabot con documentos razona, varios archivos, clase preparada y versión web|#36]]: los documentos y la versión web.
- [[PR 37 - Cinnabot 3D biblioteca, apunte de la clase, elegir voz y miniventana en segundo|#37]]: biblioteca, apunte, voz y miniventana (abierto).
- Durante las pruebas también se arregló que los archivos se sirvan con su tipo MIME (sin eso no corría el worker de PDF) y que pdf.js dibuje aunque la ventana esté tapada.

## Código
`clase3d/` (`main.ts`, `escena.ts`, `cara.ts`, `clase.ts`, `companero.ts`, `lector.ts`, `documentos.ts`, `pizarra.ts`, `voz.ts`, `escucha.ts`, `cerebro.ts`, `ajustes.ts`, `archivos.ts`, `electron/`).
