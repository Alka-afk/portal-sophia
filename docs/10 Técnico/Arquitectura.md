---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Arquitectura

```
                 ┌───────────────────────────── Netlify (sophii.netlify.app) ─────────────────────────────┐
 Navegador/APK ──┤ Sitio React (dist/)   Edge Function ai.js (/api/*: IA, biblioteca, voz, discord…)       │
                 │ /cinnabot3d/ (web)    Function api.ts (resto de /api/*)   respaldo-auto.mts (cada 3 días)│
                 └───────────┬───────────────────────────┬──────────────────────────────┬──────────────────┘
                             │                           │                              │
          Firebase: hubsoph-produccion,          Netlify Blobs "biblioteca"     IAs: Claude Haiku, Groq,
          horario-dc8c8, promedio-c6830          (PDF, Word, imágenes…)         Gemini, OpenRouter, Deepgram
                             │
  Cloudflare Pages (hubsophh.pages.dev) ── apps/: páginas de estudio que el portal muestra en /apps/<slug>
  Cloudflare Browser Rendering ── fotos de apps, PDF, Word → PDF, esquemas en PNG
  Discord ── llama a /api/discord (texto) · el PC de Ale corre voz-pc/ (llamadas) y llama a /api/voz
  PC ── clase3d/ (Electron, Cinnabot 3D) usa /api/voice/* · Ollama opcional · Cinnabot Convertidor
```

## Carpetas del repo
| Carpeta | Qué es |
|---|---|
| `src/components/` | Pantallas React (una por sección) y componentes |
| `src/lib/` | Código solo del navegador: Firebase, Google, Spotify, voz, cliente de IA, apps, fuentes |
| `src/shared/` | Código **compartido** entre el navegador y el servidor: IA, biblioteca, Discord, respaldos, búsqueda, voz, cuadernos |
| `src/shared/ai/` | Capa de IA: proveedores, failover, prompts, tareas, clases y cuadernos |
| `server/app.ts` + `server.ts` | Servidor Express para el PC (`npm run dev`) |
| `netlify/edge-src/ai.ts` | Fuente de la Edge Function (se empaqueta en `netlify/edge-functions/ai.js`) |
| `netlify/functions/` | `api.ts` (la API como Function), `respaldo-auto.mts` (programada, cada 3 días) y `cinnabot-nocturno.mts` (programada, cada noche: memoria, material de exámenes y resumen) |
| `apps/` | [[Apps]], publicadas por Cloudflare Pages. Todo es público |
| `public/` | `horario.html`, `semestre.html`, `visor/` (generado), `offline.html`, imágenes |
| `clase3d/` | [[Cinnabot 3D]] |
| `juego3d/` | [[Cinnabot y el Reino Nublar (juego 3D)]]: proyecto Vite aparte (`npm run juego`), no se publica |
| `voz-pc/` | [[Voz en llamadas de Discord]] |
| `android-resources/` + `capacitor.config.json` | [[App Android (tablet)]] |
| `scripts/` | `visor-desde-lector.mjs` |
| `test/` | [[Pruebas y CI]] |
| `docs/` | Esta documentación, con `CLAUDE.md` en la raíz |

## Ideas clave
- **Un solo código de IA para todos lados**: `src/shared/` corre en el navegador, Express, la Function y la Edge Function, así que no puede usar APIs de Node.
- **La Edge Function** atiende la IA porque no tiene el corte de 10 s de las Functions del plan gratis. En respuestas largas manda latidos cada 8 s.
- **Las apps viven aparte** (Cloudflare) para no gastar publicaciones de Netlify.
- **El APK es una ventana al sitio en vivo**, así que se actualiza solo.
- **Cinnabot busca en local** (BM25) y manda a la IA solo lo relevante.
- **Las instrucciones de Cinnabot no dependen del servidor** (`vozPrompts`, `docPrompt`, `docsPrompts`), para que el programa 3D las use con la IA local.

## Tecnología
React 19, TypeScript, Vite 6, Tailwind v4, motion, react-markdown + KaTeX + Mermaid, Firebase 12, Express, `@netlify/blobs`, pdf.js, mammoth, jszip, Three.js, Electron, Capacitor 8, discord.js, Whisper, Piper / Edge / Chatterbox. Pruebas con `tsx`.

## Fuera del repo
[[Cinnabot Convertidor]] (Python) y el firmware del [[Robot de escritorio]] (pendiente).

## Dónde estaba el proyecto en el PC (a la fecha de la v2.0)
## Dónde vive el proyecto

| Qué | Dónde |
|---|---|
| Proyecto actual (v2) | `C:\Users\Alkaa\Downloads\untitled\portal-sophia-v2` |
| Repositorio GitHub (privado) | `Alka-afk/portal-sophia`, rama `main` |
| Código original recuperado | `C:\Users\Alkaa\Downloads\untitled` (incluye `_respaldo_original` y `servidor-ia-gratis`) |
| Sitio publicado antiguo (descarga de Netlify) | `C:\Users\Alkaa\Downloads\deploy-6a94a46f17fd480cb3beda69` |
| Hub externo enlazado ("Hub Sophh", en construcción) | https://hubsophh.netlify.app |
| Guías dentro del proyecto | `README.md`, `CAMBIOS.md`, `APK.md` |

> [!warning] La copia buena del flujo de GitHub es la del repositorio
> La copia local de `.github\workflows\android-apk.yml` es la versión antigua (todavía usa `android-actions/setup-android`, que falla). La corregida está solo en GitHub.

> [!note] Hoy se trabaja directo sobre el repo de GitHub (`Alka-afk/portal-sophia`). Los ejecutables y programas viven en: `Downloads\Cinnabot3D\` (Cinnabot 3D), la carpeta de `voz-pc` (por ejemplo `C:\CinnabotVoz`), `Documents\Robot_Sophia\` (robot) y `Documents\Cinnabot Convertidos\` (salida del convertidor).
