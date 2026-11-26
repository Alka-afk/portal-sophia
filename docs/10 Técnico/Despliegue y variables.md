---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Despliegue y variables

## Dónde se publica cada cosa
| Servicio | Qué publica | Cuándo |
|---|---|---|
| **Netlify** (`sophii.netlify.app`) | Sitio, `/cinnabot3d/`, Edge Function, Function y tareas programadas (respaldo cada 3 días y `cinnabot-nocturno` cada noche) | En cada push a `main` que toque algo fuera de `apps/` y `*.md` |
| **Cloudflare Pages** (`hubsophh.pages.dev`) | La carpeta `apps/` | En cada cambio en `apps/` |
| **GitHub Actions** | Pruebas en cada PR (`pruebas.yml`), el APK (`android-apk.yml`) y el respaldo externo diario (`respaldo-externo.yml`) | Ver [[Pruebas y CI]], [[App Android (tablet)]] y [[Respaldos]] |
| **Firebase** | Firestore (3 proyectos) e inicio de sesión con Google | — |
| **Discord** | Interacciones → `/api/discord` | Los comandos se registran abriendo esa URL |
| **PC de Ale** | `voz-pc/` (llamadas) | Con el panel o los `.bat` |
| **PC de Sophia** | `Cinnabot-Clases-3D.exe` | Se reemplaza el `.exe` |

El plan gratis de Netlify da 300 créditos al mes, y cada publicación cuesta unos 15. Por eso `netlify.toml` salta las publicaciones que no cambian código.

## Comandos
| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local (Express + Vite) en el puerto 3000; sirve `apps/` en `/a/` |
| `npm run build:web` | Lo que usa Netlify: sitio + `build:3d` + `build:edge` |
| `npm run build` | Web + servidor (`server-dist/server.cjs`) |
| `npm start` | Corre el servidor compilado |
| `npm run lint` | Revisión de tipos |
| `npm test` | Todas las pruebas |
| `npm run build:edge` · `npm run build:3d` | Edge Function · Cinnabot 3D web |

## Variables (Netlify)
- **IA**: `GROQ_API_KEY`, `GEMINI_API_KEY` (+ `_SECONDARY`, `_BACKUP`, `GEMINI_API_KEYS`), `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY` / `CLAUDE_API_KEY`, `ANTHROPIC_MODEL`, `ANTHROPIC_BASE_URL`.
  - Ajustes: `AI_PROVIDER_ORDER`, `AI_RATE_LIMIT`, `AI_TIMEOUT_MS`, `GROQ_MAX_INPUT_TOKENS`, `*_MODEL_SMART` / `*_MODEL_FAST` / `GROQ_MODEL_VISION`, `OPENROUTER_MODEL`.
- **Voz**: `DEEPGRAM_API_KEY` (+ `DEEPGRAM_BASE_URL`) y `GOOGLE_TTS_API_KEY`.
- **Clases**: `YOUTUBE_API_KEY`.
- **Discord**: `DISCORD_PUBLIC_KEY` (obligatoria), `DISCORD_BOT_TOKEN`, `DISCORD_CANAL_LOG` (canal de errores, por defecto `#log-cinnabot`), `DISCORD_APP_ID`, `DISCORD_COMMANDS`, `DISCORD_RULES`, `DISCORD_MAX_UPLOAD`, `DISCORD_API_BASE`, `DISCORD_CANAL_RESUMEN` (resumen de la noche) y `DISCORD_SOPHIA_ID` (opcional).
- **Datos de Sophia**: `PORTAL_TZ`, `SOPHIA_PERFIL`, `SOPHIA_HORARIO_SPACE`, `CINNABOT_MEMORIA` (`off` apaga la memoria de Cinnabot), `PORTAL_SEMESTRE` (`off`: Discord y Cinnabot ignoran Mi semestre).
- **Cloudflare**: `CF_ACCOUNT_ID`, `CF_BROWSER_TOKEN` (`CF_API_BASE`).
- **Voz del PC**: `VOZ_CLAVE`.
- **Panel de admin (servidor)**: `ADMIN_PIN_HASH`, la huella del PIN para ver los errores. Si no está, usa `VITE_ADMIN_PIN_HASH`.
- **Sitio** (va dentro del JavaScript, así que no puede ser secreta): `VITE_APPS_ORIGIN`, `VITE_ADMIN_PIN_HASH`, `VITE_GROQ_API_KEY` (no se recomienda) y `VITE_API_BASE`.
- **Servidor del PC**: `CORS_ORIGINS`, `PORT`, `BODY_LIMIT`.

## Secretos de GitHub Actions
- Respaldo externo: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `NETLIFY_SITE_ID`, `NETLIFY_TOKEN` y, opcional, `DISCORD_WEBHOOK_RESPALDOS`. Variable opcional: `R2_BUCKET`. Ver [[Respaldos]].
- APK: variable `APP_URL`.

Plantillas completas: [[Variables de entorno (plantillas)]].

## Checklist de una publicación
1. PR → `lint`, `test` y `build:web` en verde (el CI lo revisa solo).
2. Merge a `main` → Netlify publica (1–2 min).
3. Si cambiaron los comandos de Discord: abrir `/api/discord` y apretar Ctrl+R en Discord.
4. Si cambiaron variables: Netlify → Deploys → **Trigger deploy**.
5. Si cambió `voz-pc/`: actualizar el programa del PC con el zip nuevo.
6. Si cambió `clase3d/`: armar el `.exe` nuevo (`npm run dist` en `clase3d/`).
