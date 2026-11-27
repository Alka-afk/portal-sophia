---
tags: [portal-sophia, referencia]
---
↑ [[Técnico]] · [[Despliegue y variables]]
# Rutas de la API

Todas viven en `/api/*`. Publicado: Edge Function (`netlify/edge-src/ai.ts`) y, lo que no atiende, `netlify/functions/api.ts`. En el PC: `server/app.ts`. Ver [[Cerebro de Cinnabot (IA)]].

| Ruta | Para qué |
|---|---|
| `/api/biblioteca/procesar/<id>` | Cinnabot lee un documento y arma su ficha (NDJSON con latidos) |
| `/api/biblioteca/ficha/<id>` | Ver la ficha de un documento |
| `/api/cinnabot` | Chat de Cinnabot con acciones: planifica, ejecuta herramientas (apuntes, preguntas, exámenes, biblioteca…) y responde en vivo (NDJSON) ([[Chat de Cinnabot]], PR #50) |
| `/api/semestre/preparar` | Cinnabot prepara un examen de Mi semestre: guía y preguntas (NDJSON) |
| `/api/preguntas/extraer` | Leer un lote de páginas de un banco y sacar las preguntas (NDJSON) |
| `/api/errores` | Registro de errores (POST reportar; GET/PATCH/DELETE con PIN) |
| `/api/ai/diag` | Diagnóstico de IA |
| `/api/ai/status` | Estado de cada IA (sin claves) |
| `/api/biblioteca` | Biblioteca de documentos (listar, ver, borrar…) |
| `/api/biblioteca/` | Biblioteca: ruta base (+ id) |
| `/api/biblioteca/archivo/` | Descargar o ver un archivo |
| `/api/biblioteca/convertir/` | Convertir (Word → PDF, resumen → PDF) |
| `/api/biblioteca/imagen` | Imágenes (cuadernos) |
| `/api/biblioteca/imagen/` | Ver una imagen guardada |
| `/api/biblioteca/subir` | Subir a la biblioteca (por trozos) |
| `/api/clase/animation` | Clases: animación dibujada por la IA |
| `/api/clase/turn` | Clases: siguiente turno |
| `/api/clase/video` | Clases: video corto de YouTube |
| `/api/cuaderno/imagen` | Imagen de ejemplo para un apunte |
| `/api/cuaderno/leer` | Leer letra a mano |
| `/api/discord` | Discord: GET registra comandos, POST recibe interacciones |
| `/api/gemini/chat` | Chat de Cinnabot |
| `/api/gemini/chat/stream` | Chat con streaming |
| `/api/gemini/comprehensive-test` | Examen completo (lotes de 5) |
| `/api/gemini/enhance-note` | Mejorar apunte |
| `/api/gemini/flashcards` | Flashcards |
| `/api/gemini/generate-full-note` | Apunte completo de 1 página |
| `/api/gemini/generate-image` | Ilustración |
| `/api/gemini/quiz` | Quiz |
| `/api/gemini/transcribe-note-images` | Fotos/documentos → apunte |
| `/api/health` | Salud del servidor |
| `/api/library/search` | Biblioteca pública |
| `/api/library/summarize` | Resumir artículo en español |
| `/api/medical/pubmed-search` | PubMed con traducción |
| `/api/voice/chat` | Modo voz: chat |
| `/api/voice/clase` | Modo voz v2 / clase (lo usa Cinnabot 3D) |
| `/api/voice/docs` | Razonar sobre documentos (mapa y pasos) |
| `/api/voice/documento` | Explicar un documento recorriéndolo |
| `/api/voice/guardar` | Guardar la clase de voz como apunte |
| `/api/voice/speak` | Texto → voz (Gemini/Deepgram) |
| `/api/voice/transcribe` | Voz → texto (Whisper) |
| `/api/voz` | Cerebro de la voz en llamadas (voz-pc, con VOZ_CLAVE) |
