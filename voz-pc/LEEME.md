# Cinnabot en las llamadas de Discord 🎧🌸

Programa para tu PC: Cinnabot entra a la llamada, escucha, responde con voz, lee documentos
y anota en los cuadernos. Escuchar y hablar lo hace **tu tarjeta de video**; lo que piensa
(con el horario, las notas, los apuntes y la biblioteca) sigue viniendo del portal.

Funciona mientras el PC esté prendido. Sophia no instala nada: entra a la llamada y le habla.

## Instalar (una vez)

1. **Discord Developer Portal → tu app → Bot**
   - Activa **Message Content Intent** (para que pueda recibir archivos en el chat de la llamada).
   - Si no tienes el token a mano: **Reset Token** y cópialo. Si lo cambias, cámbialo también en Netlify.
2. Descomprime esta carpeta en un lugar fijo, por ejemplo `C:\CinnabotVoz`.
3. Doble clic en **`instalar.bat`**.
   - Si instala Node o Python, te pide cerrar y abrirlo de nuevo.
   - La primera vez baja ~3–4 GB (Whisper, CUDA y la voz). Tarda.
4. Al final se abre el Bloc de notas con el archivo `.env`:
   - Pega tu `DISCORD_BOT_TOKEN=` y guarda.
   - Copia el valor de `VOZ_CLAVE=` (lo creó el instalador).
5. **Netlify → Site configuration → Environment variables → Add variable**:
   `VOZ_CLAVE` = ese mismo valor. Luego **Deploys → Trigger deploy**.
6. En el escritorio queda el ícono **Cinnabot** (si no, abre `crear-acceso-directo.bat`). Ábrelo y toca
   **Encender**. Ese panel muestra si está encendido y lo que oye y responde; al cerrarlo queda junto al
   reloj (clic derecho en el ícono para encender o apagar). La casilla «Encender solo al prender el PC»
   lo deja automático.

   Para ver todo en una ventana negra (si algo falla), usa **`iniciar.bat`**. Debería decir:
   - `🔊 Servicio de voz: … en la tarjeta de video`
   - `🌐 Portal conectado`
   - `✅ Conectado como Cinnabot…`
   - Si dice que el bot no está en ningún servidor (o no puede entrar a la llamada),
     abre el enlace de invitación que muestra: le da permiso de conectarse y hablar.

Para que arranque solo al prender el PC: la casilla del panel (o **`inicio-con-windows.bat`**).
Para apagarlo: botón **Apagar** del panel (o **`detener.bat`**).

## Usarlo

Entra a un canal de voz y Cinnabot entra solo (o escribe «cinnabot ven» en un chat).
Solo responde cuando dicen «**Cinnabot**, …» (aunque estés sola). Sin nombrarlo solo entiende
«para», «sigue», «repite»… mientras está hablando o leyendo. Si prefieres que te responda a todo
cuando estás sola: `SOLO_CON_NOMBRE=no` en el `.env`.

- «Cinnabot, ¿qué clase tengo mañana?» · «¿cómo voy en fisiología?»
- «Cinnabot, explícame la repolarización»
- «Léeme el documento 2 del lector comparado» · «léeme el PDF de bioquímica de la biblioteca»
- «Léeme mi apunte de fisio de ayer» (también lo escrito a mano)
- «Anota en el cuaderno de fisio que el potasio sale en la fase tres»
- Manda un PDF, Word o foto **al chat de la llamada** → «léelo», «resúmelo», «hazme preguntas de esto»,
  «**guárdalo en la biblioteca** (de fisio)», «**adjúntalo al apunte** de fisio de hoy» (un Word se pasa a PDF)
- Que él **arme** el apunte: «hazme un apunte en fisio con el resumen de este documento», «saca el
  tratamiento del PDF de diabetes y ponlo en un apunte», «agrega al apunte de hoy las preguntas de repaso».
- «**Borra** el apunte de Krebs» (pide confirmar: «sí, bórralo») · «**Mueve** el apunte de ayer a bioquímica».
- «Cinnabot, hazme un **esquema** de …» (o «sí» cuando te lo ofrece) → deja la imagen en el chat de la llamada
- Mientras habla o lee: «**para**», «**sigue**», «**repite**», «**más lento**», «**más rápido**»,
  «**sáltate esto**», «**vuelve**», «**desde el principio**», «**chao Cinnabot**»
- Mientras lee (o al terminar), puedes preguntarle sobre lo que está leyendo: «Cinnabot, explícame mejor eso»,
  «repite la pregunta 2», «¿qué significa lo de la troponina?», «¿cuál sería el diagnóstico?».
  Sabe en qué página va y qué fue lo último que leyó. Después dile «sí» o «sigue» y continúa donde iba.
- Lee **página por página**: mientras lee una, la IA prepara la siguiente (quita encabezados, nombre de
  la universidad, números de página, y dice «HTA» como «hipertensión arterial»). «Siguiente página»,
  «página anterior», «página 3». Para que lea todo tal cual: «léelo tal cual» (o `LECTURA=literal`).

## Ajustes (`.env`)

- `CANAL_VOZ=Estudio` → solo entra a ese canal.
- `ENTRAR=llamado` → solo entra si escriben «cinnabot ven».
- `VOZ_MOTOR=edge` (por defecto) → voz de Microsoft, natural, chilena (Catalina). Usa internet;
  si se cae, habla con la voz local. `VOZ_MOTOR=piper` → voz 100 % de tu PC (más robótica).
- Responde **mientras la IA escribe**: dice la primera frase apenas está lista.
- **Voz más natural (Chatterbox, gratis, en tu tarjeta de video):** abre `instalar-voz-natural.bat`.
  Instala, te hace escuchar una prueba (`voz-prueba.wav`) y te pregunta si la quieres usar.
  Por defecto Chatterbox habla con voz de hombre: abre **`voz-de-mujer.bat`** y elige una voz
  (Catalina, Salomé, Dalia o Elena) o tu propia grabación.
  Para darle otra voz: graba ~10 s hablando en español, guárdalo como `muestra.wav` en esta carpeta y
  pon `VOZ_MUESTRA=muestra.wav` (y reinicia). `VOZ_EMOCION` y `VOZ_RITMO` la ajustan.
  Si Chatterbox no responde, usa la voz de Edge mientras tanto. Para volver: `VOZ_MOTOR=edge`.
- `ESCRIBIR_EN_CHAT=no` → no escribe en el chat lo que oyó y respondió.

Después de cambiar algo: `detener.bat` y `iniciar.bat`.

## Si algo falla

- Ventana de `iniciar.bat` (o `logs\bot.log` y `logs\servicio.log` si arrancó sin ventanas).
- «sin GPU»: el instalador no pudo poner CUDA; funciona igual, pero más lento.
- «Clave incorrecta»: `VOZ_CLAVE` del `.env` y de Netlify no son iguales (y haz deploy).
- No entra a la llamada: vuelve a invitar al bot con el enlace que muestra al iniciar.

No compartas el `.env`: tiene el token del bot.
