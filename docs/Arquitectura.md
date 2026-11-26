---
tags: [portal-sophia, arquitectura]
---
# Arquitectura

```
                 ┌───────────────────────────── Netlify (sophii.netlify.app) ─────────────────────────────┐
 Navegador/APK ──┤ Sitio React (dist/)   Edge Function ai.js (/api/*: IA, biblioteca, voz, discord…)       │
                 │                       Function api.ts (resto de /api/*)   respaldo-auto.mts (cada 3 días)│
                 └───────────┬───────────────────────────┬──────────────────────────────┬──────────────────┘
                             │                           │                              │
                  Firebase Firestore            Netlify Blobs "biblioteca"     IAs: Claude Haiku, Groq,
              (proyectos "horario" y "promedio")   (PDF, imágenes, resúmenes)   Gemini, OpenRouter, Deepgram
                             │
  Cloudflare Pages (hubsophh.pages.dev) ── carpeta apps/: páginas de estudio que el portal muestra en /apps/<slug>
  Cloudflare Browser Rendering ── fotos de apps y PDF para Discord
  Discord ── llama a /api/discord (comandos); el PC de Ale corre voz-pc/ para las llamadas de voz
  PC ── clase3d/ (Electron, Cinnabot 3D) usa /api/voice/* del portal
```

## Carpetas
| Carpeta | Qué es |
|---|---|
| `src/components/` | Pantallas React (una por sección) y componentes. Ver [[Hub y navegación]]. |
| `src/lib/` | Código solo del navegador: Firebase, Google, Spotify, voz, cliente de IA, apps. |
| `src/shared/` | Código **compartido** navegador + servidor: IA, biblioteca, Discord, respaldos, búsqueda, voz. |
| `src/shared/ai/` | Capa de IA: proveedores, failover, prompts y tareas. Ver [[IA]]. |
| `server/app.ts` + `server.ts` | Servidor Express para el PC (`npm run dev`). |
| `netlify/edge-src/ai.ts` | Fuente de la Edge Function (se empaqueta en `netlify/edge-functions/ai.js`). |
| `netlify/functions/` | `api.ts` (la misma API como Function) y `respaldo-auto.mts` (programada). |
| `apps/` | [[Apps de estudio]], publicadas por Cloudflare Pages. Todo lo que hay aquí es público. |
| `public/` | `horario.html`, `semestre.html`, `visor/` (generado desde el lector), `offline.html`, imágenes. |
| `clase3d/` | Cinnabot 3D (Vite + Three.js + Electron). También se publica en `/cinnabot3d/`. |
| `voz-pc/` | Bot de voz para llamadas de Discord, que corre en el PC de Ale. |
| `android-resources/` + `capacitor.config.json` | Cáscara del APK (Capacitor). Ver `APK.md`. |
| `test/` | Pruebas (`npm test`). Ver [[Pruebas]]. |

## Ideas clave
- **Un solo código de IA** para todos lados: `src/shared/` corre en el navegador, Express, Function y Edge. Por eso no puede usar APIs de Node.
- **La Edge Function** atiende la IA porque no tiene el corte de 10 s de las Functions del plan gratis.
- **Las apps viven aparte** (Cloudflare) para no gastar publicaciones de Netlify. Ver `APPS.md`.
- **El APK es una ventana al sitio en vivo**, así que se actualiza solo.
- **Cinnabot lee todo** lo que estudia Sophia con un buscador local BM25 (`src/shared/search.ts`), sin gastar IA. Ver [[Chat y fuentes]].

## Fuera de este repo
- **Conversor de archivos de Cinnabot**: programa en Python (Office/PDF sin LibreOffice). Todavía no vive en este repo. Traerlo es un pendiente de [[Hoja de ruta]].
- **Robot de escritorio** (ESP32-S3) para hablarle a Cinnabot. Firmware pendiente.
