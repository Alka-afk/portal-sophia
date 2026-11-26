---
tags: [portal-sophia, referencia]
---
↑ [[Técnico]] · [[Despliegue y variables]]
# Variables de entorno: plantillas completas

Resumen en [[Despliegue y variables]]. Aquí van las plantillas tal cual, sin valores.

## Portal (`.env.example`)
```ini
# ============ IA GRATUITA (usa al menos UNA; mientras más, más cuota) ============
# 1) Groq  →  https://console.groq.com/keys   (gratis, sin tarjeta, muy rápido, no entrena con tus datos)
GROQ_API_KEY=
# Opcional: la misma clave para la versión publicada SIN servidor (queda visible en el JavaScript del sitio)
# VITE_GROQ_API_KEY=

# 2) Gemini → https://aistudio.google.com/apikey  (gratis; maneja PDFs, imágenes y documentos grandes)
GEMINI_API_KEY=
# Opcionales (rotación automática si una se queda sin cuota)
GEMINI_API_KEY_SECONDARY=
GEMINI_API_KEY_BACKUP=
# GEMINI_API_KEYS=key1,key2

# 3) OpenRouter → https://openrouter.ai/keys  (gratis, último recurso: modelos ":free", ~50 pedidos/día)
OPENROUTER_API_KEY=

# ============ AJUSTES (todos opcionales) ============
# AI_PROVIDER_ORDER=groq,gemini,openrouter
# AI_RATE_LIMIT=80            # máx. consultas por IP cada 10 min (protege tu cuota si el sitio es público)
# AI_TIMEOUT_MS=45000
# GROQ_MAX_INPUT_TOKENS=5000  # sobre esto, el pedido se manda directo a Gemini
# Cambiar modelos sin tocar código si alguno se retira:
# Modelos: se prueban en orden y se salta solo el que Groq/Google haya retirado. Puedes poner varios separados por coma.
# GROQ_MODEL_SMART=openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b
# GROQ_MODEL_FAST=openai/gpt-oss-20b,qwen/qwen3.8-27b
# GEMINI_MODEL_SMART=gemini-2.5-flash,gemini-flash-latest
# GEMINI_MODEL_FAST=gemini-2.5-flash-lite,gemini-flash-lite-latest

# PIN del panel secreto: SHA-256 de tu PIN (ver SecretAdminPanel.tsx). Si no lo pones, se usa el actual.
# VITE_ADMIN_PIN_HASH=
```

## Voz en llamadas (`voz-pc/.env.ejemplo`)
```ini
# ===== Cinnabot en las llamadas de Discord =====
# No compartas este archivo: tiene el token del bot.

# El mismo token que pusiste en Netlify (Discord Developer Portal > Bot > Reset Token)
DISCORD_BOT_TOKEN=

# Clave para hablar con el portal. El instalador la crea sola:
# copia este valor en Netlify como variable VOZ_CLAVE.
VOZ_CLAVE=

PORTAL_URL=https://sophii.netlify.app

# Canal de voz donde entra solo (nombre o parte del nombre, o su id). Vacío = cualquiera.
CANAL_VOZ=
# auto = entra solo cuando alguien entra al canal · llamado = solo si escriben «cinnabot ven»
ENTRAR=auto
# Escribe en el chat de la llamada lo que oyó y lo que respondió (si / no)
ESCRIBIR_EN_CHAT=si
# Solo responde si dicen «Cinnabot» (si / no). Con «no»: si estás sola en la llamada responde a todo,
# y después de una respuesta puedes seguir hablándole ~25 s sin nombrarlo.
SOLO_CON_NOMBRE=si
# Con SOLO_CON_NOMBRE=no: responder aunque no lo nombren, con varias personas (si / no)
RESPONDER_SIEMPRE=no

# Voz: edge = voz de Microsoft (natural, gratis, usa internet) · piper = 100 % en tu PC (más robótica)
#      chatterbox = la más natural, en tu tarjeta de video (instalar con instalar-voz-natural.bat)
VOZ_MOTOR=edge
# Chatterbox: grabación de ~10 s de la voz que quieres (wav) en esta carpeta; vacío = su voz por defecto
VOZ_MUESTRA=
# Chatterbox: 0.25 tranquila · 0.5 normal · 0.8 muy expresiva
VOZ_EMOCION=0.5
# Chatterbox: ritmo (más bajo = más pausado)
VOZ_RITMO=0.5
VOZ_PIPER=es_AR-daniela-high
# otras locales: es_MX-claude-high, es_ES-davefx-medium, es_MX-ald-medium
VOZ_EDGE=es-CL-CatalinaNeural
# otras edge: es-CO-SalomeNeural, es-MX-DaliaNeural, es-CL-LorenzoNeural
VELOCIDAD=1.0
# Pausa entre frases (ms)
PAUSA_ENTRE_FRASES_MS=90
# Leer documentos: inteligente = la IA limpia cada página antes (sin encabezados, abreviaturas dichas bien)
#                  literal = lee todo tal cual (no gasta IA). También puedes decir «léelo tal cual».
LECTURA=inteligente

# Escucha (Whisper en la tarjeta de video)
WHISPER_MODELO=large-v3-turbo
# Cuánto silencio (ms) espera para dar por terminada una frase
SILENCIO_MS=900
```
