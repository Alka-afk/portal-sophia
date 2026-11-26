---
tags: [portal-sophia, cinnabot, voz, discord]
---
↑ [[Voz de Cinnabot]] · también en [[Cinnabot en Discord]]
# Cinnabot en las llamadas de Discord

Cinnabot entra a las llamadas de Discord: escucha, responde con voz, lee documentos y anota en los cuadernos. **La voz corre en el PC de Ale** (con la GPU), y el portal pone los datos y la IA. Instalación paso a paso: [[Guía - Voz en llamadas]].

## Cómo está armado
- **Portal**: `POST /api/voz`, protegido con `VOZ_CLAVE`. Su cerebro está en `src/shared/voz.ts`:
  - conversar con los datos del portal (horario, notas, apuntes y apps), con historial y con los archivos del chat;
  - «léeme…» devuelve el texto de un apunte (lo escrito a mano se lee con la foto de Cloudflare), de una parte de una app o de un archivo de la biblioteca;
  - anotar, crear, mover y borrar apuntes ([[Apuntes por Discord y voz]]);
  - `modo: "transcribir"` pasa a texto una página escaneada;
  - `modo: "preparar-lectura"` deja una página lista para leer en voz alta;
  - `stream: true` permite hablar mientras la IA escribe;
  - `GET /api/voz` dice si la clave está configurada, sin revelarla.
- **PC** (`voz-pc/`):
  - `servicio/servicio.py`: Whisper large-v3-turbo en la GPU, voz (Edge, Piper o Chatterbox) y lectura de PDF, Word e imágenes (OCR vía portal);
  - `bot/`: discord.js + @discordjs/voice (con DAVE). Pasa el audio de 48 kHz estéreo a 16 kHz mono para Whisper;
  - `panel/`: panel para encender y apagar;
  - los `.bat` para instalar, iniciar, detener, crear el acceso directo, iniciar con Windows e instalar la voz natural.

## Cuándo responde
- Entra solo cuando alguien entra al canal (`ENTRAR=auto`), o con «cinnabot ven» (`ENTRAR=llamado`). `CANAL_VOZ` limita a un canal.
- **Solo responde cuando lo nombran** («Cinnabot, …»), aunque haya una sola persona (`SOLO_CON_NOMBRE=si`, por defecto desde el PR #24).
  - Sin nombrarlo, solo acepta órdenes mientras habla, y un «sí» justo después de «¿sigo leyendo?».
  - Con `SOLO_CON_NOMBRE=no` vuelve el comportamiento de antes: si estás sola responde a todo, y después de responder escucha ~25 s sin nombre. `RESPONDER_SIEMPRE` amplía eso a varias personas.
- Entiende el nombre aunque Whisper lo escriba mal («Sinabot», «cina bot», «cinnamon bot»…) y quita «oye Cinnabot» del principio o del final.
- **Whisper ya no inventa frases con el nombre**: con ruido, a veces repetía la pista que se le da (que dice «Cinnabot») y el bot hablaba solo. Ahora esas frases se descartan.
- **En la ventana** se ve qué oyó: 👂 empieza a escuchar, 💤 oyó pero lo ignoró, 🔇 audio muy bajito, 🤷 no entendió. Con `ESCRIBIR_EN_CHAT` también lo escribe en el chat de la llamada.

## Qué se le puede decir
- «Cinnabot, ¿qué clase tengo mañana?» · «¿cómo voy en fisiología?» · «explícame la repolarización».
- «Léeme el documento 2 del lector comparado» · «léeme el PDF de bioquímica de la biblioteca» · «léeme mi apunte de fisio de ayer».
- Apuntes: «anota en el cuaderno de fisio que…», «crea un apunte…», «guárdalo como apunte», «borra / mueve el apunte…» ([[Apuntes por Discord y voz]]).
- **Archivos en el chat de la llamada** (PDF, Word o foto): «léelo», «resúmelo», «hazme preguntas de esto», «guárdalo en la biblioteca de fisio», «adjúntalo al apunte de fisio de hoy».
- **Esquemas**: «hazme un esquema de…», o «sí» cuando Cinnabot lo ofrece. La IA arma el contenido (flujo con flechas, cajas por tema y una nota clave), Cloudflare lo convierte en PNG y el bot lo deja en el chat.
- **Órdenes mientras habla o lee**: «para», «sigue», «repite», «más lento», «más rápido», «sáltate esto», «vuelve», «desde el principio», «chao Cinnabot».

## Lectura de documentos
- **Página por página, sin pausas**: la IA deja cada página lista para leer en voz alta. Quita encabezados, el nombre de la universidad y los números de página, une las líneas cortadas y dice las abreviaturas como se pronuncian (HTA → hipertensión arterial, PA 150/90 → 150 sobre 90). No resume.
  - Prepara las 2 primeras páginas al empezar y siempre va una adelante.
  - Sintetiza la frase siguiente mientras suena la actual, y deja lista la primera frase de la página siguiente.
  - Une las líneas de los formularios («Nombre:\nJuan» se dice como una frase).
  - Recorta el silencio de cada audio y deja una pausa pareja (`PAUSA_ENTRE_FRASES_MS`).
- **Órdenes**: «siguiente página», «página anterior», «página 3», «léelo tal cual» (sin IA, igual que `LECTURA=literal`).
- **Entiende lo que lee**: si le preguntan algo durante la lectura, o hasta 30 min después, recibe el texto limpio de las páginas cercanas, en qué página va y lo último que leyó. Responde «explica eso», «repite la pregunta 2» o «¿cuál es el diagnóstico?», y con «sí» o «sigue» retoma donde iba.

## Errores
Los errores del bot van al [[Registro de errores]] (origen «voz-pc»), como mucho uno igual cada 10 min.

## Panel para encender y apagar (PR #28)
- `Cinnabot.vbs` abre `panel/Cinnabot.ps1` sin ventana negra; usa lo que trae Windows.
- Muestra el estado (encendido, encendiendo o apagado), tiene botones Encender, Apagar, Reiniciar y Carpeta, y muestra en vivo lo que oye y responde (`logs/bot.log`).
- Casilla «Encender solo al prender el PC».
- Ícono junto al reloj que cambia de color si está apagado: doble clic abre el panel; con clic derecho se enciende, se apaga o se cierra el panel.
- Cerrar la ventana no apaga a Cinnabot, y solo se puede abrir un panel a la vez.
- `crear-acceso-directo.bat` pone el ícono en el escritorio (lo crea `instalar.bat`), e `inicio-con-windows.bat` abre el panel en modo auto. Íconos `cinnabot.ico` y `cinnabot-apagado.ico`.

## Voz natural con Chatterbox (PR #29)
- Chatterbox (Resemble AI, licencia MIT) corre aparte, con su propio Python (`servicio/.venv-cb`, PyTorch 2.6 + CUDA 12.4), para no tocar Whisper.
- Lo arranca `servicio.py` cuando `VOZ_MOTOR=chatterbox`. Si no responde o está cargando, usa Edge, y si tampoco, Piper.
- `instalar-voz-natural.bat` instala PyTorch y `chatterbox-tts==0.1.7`, genera `voz-prueba.wav` para escucharlo y pregunta si se quiere usar.
- Ajustes: `VOZ_MUESTRA` (grabación de ~10 s para copiar una voz), `VOZ_EMOCION` y `VOZ_RITMO`.

Todos los ajustes del `.env` están en [[Variables de entorno (plantillas)]].

## Cómo llegó a ser así
- [[PR 21 - Cinnabot en las llamadas de Discord (programa para el PC)|#21]]: el programa y `/api/voz`.
- [[PR 22 - Voz leer PDFs página por página, sin pausas (y respuesta en vivo)|#22]]: lectura página por página y respuesta en vivo.
- [[PR 23 - Voz crear apuntes nuevos por voz|#23]]: crear apuntes por voz.
- [[PR 24 - Voz solo responde cuando lo nombran|#24]]: solo responde con el nombre, y el filtro de ecos de Whisper.
- [[PR 25 - Archivos del chat → biblioteca y apuntes, Word como PDF, y esquemas por voz (inc|#25]]: archivos del chat y esquemas.
- [[PR 26 - Voz entiende «agrega este apunte» dicho de cualquier forma|#26]]: entiende «agrega este apunte» dicho de cualquier forma.
- [[PR 27 - Voz arma resúmenessaca info de documentos, y borrar o mover apuntes|#27]]: arma contenido, borra y mueve apuntes.
- [[PR 28 - Voz panel para encender y apagar Cinnabot|#28]]: el panel.
- [[PR 29 - Voz opción de voz natural con Chatterbox (incluye el panel 28)|#29]]: Chatterbox.
- [[PR 35 - Voz Sophia se pronuncia «Sofía» + botón para cerrar el compañero|#35]]: «Sofía».
- Varios de estos cambios necesitan actualizar el programa del PC con el zip nuevo: #24, #25 y #27.

## Código
`voz-pc/` (bot, servicio, panel y `.bat`), `src/shared/voz.ts`, `src/shared/cuadernos.ts`. Pruebas: `voz-pc/bot/prueba.test.mjs`, `test/cuadernos.test.ts`.
