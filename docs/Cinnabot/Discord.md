---
tags: [portal-sophia, cinnabot, discord]
---
# Cinnabot en Discord

Funciona sin ningún programa prendido 24/7: Discord llama a `https://sophii.netlify.app/api/discord` en cada interacción. Código en `src/shared/discord.ts`, `discordApi.ts` y `discordLibrary.ts`.

## Comandos
| Comando | Qué hace |
|---|---|
| `/cinnabot pregunta [archivo] [pensar]` | Pregunta a la IA; acepta imagen o PDF, y `pensar` usa el modelo con razonamiento |
| `/horario`, `/notas` | Datos del portal, sin IA (`src/shared/sophiaData.ts`) |
| `/guardar archivo [nombre] [materia]` | Guarda en la biblioteca de documentos |
| `/biblioteca [buscar]`, `/archivo buscar` | Busca y manda un archivo (si pesa más de 10 MB, manda el enlace) |
| Clic derecho → Apps → «Preguntar a Cinnabot» | Pregunta sobre ese mensaje |
| Clic derecho → Apps → «Guardar en la biblioteca» | Guarda los adjuntos; si es un resumen de Cinnabot, lo convierte a PDF |

- **«Muéstrame el resumen del documento 2 del lector comparado»**: manda una foto de la app en esa parte (Cloudflare Browser Rendering), el texto y el enlace al portal.
- Responde «Cinnabot está pensando…» al tiro (Discord exige respuesta en 3 s) y después edita el mensaje con la respuesta.
- Registrar los comandos: abrir `/api/discord` (GET) después de publicar. Ver [[Despliegue y variables]].

## Voz en llamadas
La corre el PC de Ale (`voz-pc/`), que llama a `/api/voz`. Ver [[Cinnabot 3D y voz en el PC]].

## Oportunidad
Discord es donde Sophia más conversa con Cinnabot, así que es la principal fuente para [[Cinnabot aprende de Sophia]].
