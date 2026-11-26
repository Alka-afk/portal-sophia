---
tags: [portal-sophia, despliegue]
---
# Despliegue y variables

## Dónde vive cada cosa
| Servicio | Qué publica | Cuándo |
|---|---|---|
| **Netlify** (`sophii.netlify.app`) | Sitio, Edge Function, Function y respaldo programado | En cada push a `main` que toque algo fuera de `apps/` y `*.md` |
| **Cloudflare Pages** (`hubsophh.pages.dev`) | Carpeta `apps/` | En cada cambio en `apps/` |
| **GitHub Actions** | APK de Android (`.github/workflows/android-apk.yml`) | Cuando cambia la cáscara Android, o a mano |
| **Firebase** | Firestore (2 proyectos) e inicio de sesión con Google | — |
| **Discord** | Interacciones → `https://sophii.netlify.app/api/discord` | Los comandos se registran abriendo esa URL (GET) |

El plan gratis de Netlify da 300 créditos al mes, y cada publicación cuesta unos 15. Por eso `netlify.toml` salta las publicaciones que no cambian código.

## Variables de entorno (Netlify)
- **IA**: `GROQ_API_KEY`, `GEMINI_API_KEY` (+ `_SECONDARY`, `_BACKUP`, `GEMINI_API_KEYS`), `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `DEEPGRAM_API_KEY`. Ajustes: `AI_PROVIDER_ORDER`, `AI_RATE_LIMIT`, `AI_TIMEOUT_MS`, `*_MODEL_SMART`/`*_MODEL_FAST`.
- **Discord**: `DISCORD_PUBLIC_KEY` (obligatoria), `DISCORD_BOT_TOKEN`, `DISCORD_APP_ID`. Opcionales: `DISCORD_COMMANDS`, `DISCORD_RULES`, `DISCORD_MAX_UPLOAD`.
- **Cloudflare Browser Rendering**: `CF_ACCOUNT_ID` y `CF_BROWSER_TOKEN`, para las fotos y los PDF en Discord.
- **Voz del PC**: `VOZ_CLAVE`, la clave que usa `voz-pc/` para llamar a `/api/voz`.
- **Sitio** (se incrusta en el JavaScript, así que no debe ser secreto): `VITE_APPS_ORIGIN`, `VITE_ADMIN_PIN_HASH`.

Plantilla con comentarios: `.env.example`.

## Checklist de una publicación
1. PR → `npm run lint` y `npm test` en verde.
2. Merge a `main` → Netlify publica (1–2 min).
3. Si cambian los comandos de Discord: abrir `/api/discord` y recargar Discord con Ctrl+R.
4. Si cambian variables: Netlify → Deploys → **Trigger deploy**.
