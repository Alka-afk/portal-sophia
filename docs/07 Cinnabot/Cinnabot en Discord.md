---
tags: [portal-sophia, cinnabot, discord]
---
↑ [[Cinnabot]]
# Cinnabot en Discord (texto)

Funciona **sin ningún programa prendido**: Discord llama a `https://sophii.netlify.app/api/discord` en cada interacción, y la Edge Function comprueba la firma Ed25519. Las llamadas de voz son aparte: [[Voz en llamadas de Discord]].

## Comandos
| Comando | Qué hace |
|---|---|
| `/cinnabot pregunta [archivo] [pensar]` | Pregunta con la misma IA del portal (Haiku / Groq / Gemini). `archivo` acepta imagen o PDF; `pensar` usa razonamiento |
| Clic derecho → Apps → **Preguntar a Cinnabot** | Lee ese mensaje, con sus imágenes, y responde |
| `/horario` (ahora, hoy, mañana, semana, recordatorios) | Datos del horario, sin IA ([[Horario, calendario y recordatorios]]) |
| `/notas [materia]` | Notas, con las cuentas hechas por código ([[Calculadora y notas]]) |
| `/guardar archivo [nombre] [materia]` | Guarda en la [[Biblioteca de documentos]], y después Cinnabot cuenta lo que entendió (✨ ficha) |
| `/biblioteca [buscar]` · `/archivo buscar` | Busca y manda un archivo (más de 10 MB → enlace) |
| Clic derecho → Apps → **Guardar en la biblioteca** | Guarda los adjuntos; un resumen de Cinnabot se convierte a PDF |
| `/apuntar` | Anota en un cuaderno ([[Apuntes por Discord y voz]]) |

## Lo que entiende `/cinnabot`
- «¿Qué clase tengo mañana?», «¿cómo voy en Bioquímica?», «¿qué nota necesito para pasar?»: aprueba con 3,0 y la escala llega hasta 5,0.
- **Temas de estudio**: busca en las apps y en los apuntes, responde con ese material y agrega enlaces que abren la app justo en esa sección (`/apps/<app>?ir=…`).
- «Resume el PDF de … de la biblioteca».
- **«Muéstrame el resumen del documento 2 del lector comparado»**: manda una foto de la app en esa parte, todo el texto (y el `.md` completo si es largo) y el enlace.
- «Háblame del apunte de fisiología del 12/11», también lo escrito a mano, con foto si se pide.
- **«Qué sabes de mí»** muestra lo que Cinnabot sabe de cómo estudia Sophia, y **«olvida lo de …»** (u «olvida todo») lo borra. Sin IA. Ver [[Cinnabot aprende de Sophia]].

Cada pregunta de Sophia (no la de Ale) queda anotada para que Cinnabot aprenda, y todas las respuestas usan lo que sabe de ella. Cada noche puede mandar un **🌙 Resumen de hoy** al canal `DISCORD_CANAL_RESUMEN`.

## Cómo responde
- Primero aparece «Cinnabot está pensando…» (Discord exige respuesta en 3 s) y después se edita el mensaje con la respuesta.
- Las respuestas largas se reparten en varios mensajes de hasta 2.000 caracteres, sin romper bloques de código.
- Las fotos y los PDF usan Cloudflare Browser Rendering (gratis, 10 min al día ≈ 60–100 fotos). Sin `CF_ACCOUNT_ID` y `CF_BROWSER_TOKEN`, manda solo el texto.

## Configuración
- Variables: `DISCORD_PUBLIC_KEY` (obligatoria), `DISCORD_BOT_TOKEN`, `DISCORD_APP_ID` (opcional: se saca del token). Opcionales: `PORTAL_TZ`, `SOPHIA_PERFIL`, `SOPHIA_HORARIO_SPACE`, `DISCORD_COMMANDS`, `DISCORD_RULES`, `DISCORD_MAX_UPLOAD`, `DISCORD_CANAL_RESUMEN` (resumen de la noche) y `DISCORD_SOPHIA_ID` (para reconocerla si su nombre no dice Sophia).
- **Registrar comandos**: abrir `/api/discord` después de publicar. Muestra el estado (`publicKey`, `botToken`, `comandos`, `cloudflareFotos`, `listo`) sin claves. Después, Ctrl+R en Discord.
- **Interactions Endpoint URL** del Developer Portal: `https://sophii.netlify.app/api/discord`.
- **Invitar al bot**: Installation → Guild Install con los scopes `applications.commands` y `bot`.
- **Ícono**: General Information → App Icon ([[Quién es Cinnabot]]).

## Cómo llegó a ser así
- [[PR 12 - Cinnabot en Discord (cinnabot y «Preguntar a Cinnabot»)|#12]]: `/cinnabot` y «Preguntar a Cinnabot».
- [[PR 13 - Cinnabot en Discord horario, notas y búsqueda en las apps|#13]]: horario, notas y búsqueda en las apps.
- [[PR 14 - Biblioteca de documentos y Discord guardar, pedir archivos y «muéstrame…» con fo|#14]]: biblioteca y «muéstrame…».
- [[PR 18 - Clases más estables + arreglos de interfaz para tablet y PC|#18]]: la zona horaria de Colombia.
- [[PR 20 - Cuadernos girar fotos, portadas, Cinnabot en el apunte y apuntes desde Discord|#20]]: apuntes y `/apuntar`.
→ [[PR 43 - Cinnabot aprende de Sophia memoria, contexto en todos lados, repaso inteligente y resumen de la noche|PR #43]]: aprende de lo que pregunta Sophia, «qué sabes de mí», «olvida …» y resumen de la noche.
→ [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|PR #44]]: `/horario`, `/notas` y las preguntas leen [[Mi semestre]] si está marcado como oficial.

## Canal #log-cinnabot
El bot avisa ahí los errores nuevos del portal, del servidor, de Discord, de la voz y de los respaldos ([[Registro de errores]]). Necesita permiso para ver el canal y enviar mensajes.

## Oportunidad
Discord es donde Sophia más conversa con Cinnabot, así que es la principal fuente para [[Cinnabot aprende de Sophia]].

## Código
`src/shared/discord.ts`, `discordApi.ts`, `discordLibrary.ts`, `sophiaData.ts`, `cuadernosBuscar.ts`, `cfBrowser.ts`, `esquema.ts`. Pruebas: `test/discord.test.ts`, `test/sophiaData.test.ts`, `test/biblioteca.test.ts`.
