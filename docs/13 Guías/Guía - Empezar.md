---
tags: [portal-sophia, guia]
fuente: README.md
---
↑ [[00 Inicio|Inicio]]
> [!note] Copia de `README.md` del repo (26-11-2026).

# 🌸 Portal Médico Sophia — versión 2

Portal de estudio para medicina: horario, calculadora de notas, apuntes, biblioteca (PubMed), tutor con IA (Cinnabot),
Pomodoro, Google Tasks, Spotify y cartas sorpresa. Reconstruido desde la versión publicada en Netlify, rediseñado con
estilo *liquid glass*, modo oscuro y con IA **gratuita y de bajo consumo**.

## Empezar (en tu PC)
```bash
npm install
cp .env.example .env      # en Windows: copy .env.example .env
# Edita .env y pega al menos UNA key gratuita (Groq y/o Gemini). Mira "IA gratuita" abajo.
npm run dev               # → http://localhost:3000
```
Otros comandos: `npm run lint` (revisa tipos), `npm test` (pruebas de la IA con proveedores simulados, no gastan cuota),
`npm run build` (sitio + servidor), `npm run build:web` (solo el sitio, lo que usa Netlify).

## IA gratuita (de bajo consumo)
| Prioridad | Proveedor | Para qué | Key gratis |
|---|---|---|---|
| 1 | **Groq** | Chat, flashcards, quiz, traducciones (rápido, sin tarjeta, no entrena con tus datos) | https://console.groq.com/keys |
| 2 | **Gemini** | PDFs, documentos largos, imágenes grandes y respaldo | https://aistudio.google.com/app/apikey |
| 3 | **OpenRouter** | Último recurso (modelos `:free`, ~50 pedidos/día) | https://openrouter.ai/keys |

- **En tu PC / con servidor:** las keys van en `.env` y nunca llegan al navegador.
- **Sin servidor (Netlify):** el sitio usa una **Netlify Function** (`netlify/functions/api.ts`) con las keys de las variables de entorno de Netlify.
  Si prefieres no usar la función, cada persona puede pegar sus keys en **Mi Perfil → IAs gratuitas** (se guardan solo en ese navegador).
- En Groq cada modelo tiene su **propia cuota gratis** (200.000 tokens/día cada uno). El portal usa primero `gpt-oss-120b` (el más preciso), y cuando se agota pasa a `gpt-oss-20b` y luego a `qwen3.8-27b`, antes de saltar a Gemini.
- Si una IA se queda sin cuota, el portal pasa solo a la siguiente. Estado en vivo: `/api/ai/status` (no muestra keys).
- Ahorro: modelos chicos para tareas simples, prompt compacto, historial recortado, caché, PubMed solo traduce si hace falta y límite por IP.
- Cambiar modelos sin tocar código: variables `GROQ_MODEL_SMART`, `GEMINI_MODEL_SMART`, etc. (ver `.env.example`).

> Privacidad: el plan gratis de Gemini permite a Google usar los datos para mejorar sus productos; Groq no entrena con ellos.
> Si prefieres evitar Gemini: `AI_PROVIDER_ORDER=groq,openrouter` (los PDFs y documentos muy grandes no se podrán procesar).

## Publicar en Netlify
1. Sube el proyecto a GitHub (o arrastra la carpeta) y conéctalo a Netlify. `netlify.toml` ya trae el build y las redirecciones.
2. *Site settings → Environment variables*: agrega `GROQ_API_KEY` y/o `GEMINI_API_KEY` (y opcionalmente `OPENROUTER_API_KEY`).
3. Firebase → *Authentication → Settings → Authorized domains*: agrega el dominio de tu sitio de Netlify (si no, el inicio de sesión con Google falla).
4. Límite: las funciones del plan gratis duran ~10 s (hasta 26 s configurable). Los exámenes de 20–30 preguntas o varios PDFs seguidos pueden pasarse;
   para eso conviene alojar el servidor en Render/Railway/Fly y apuntar `/api/*` ahí.

## Atajos
| Atajo | Acción |
|---|---|
| `Ctrl/⌘ + K` | Paleta de comandos: navegar, buscar apuntes/tareas/clases/materias y ejecutar acciones |
| `Ctrl + Shift + S` o `Ctrl + Alt + M` | Panel secreto de cartas (pide PIN) · también doble clic en la nubecita ☁️ |
| Botón ☀️/🌙 | Modo claro / oscuro (se acuerda tu elección; por defecto sigue al sistema) |

## Estructura
```
src/
  App.tsx                    Estructura principal, pestañas con carga bajo demanda, atajos
  index.css                  Sistema de diseño: tokens, liquid glass, animaciones, modo oscuro
  theme-tokens.css           Colores claro/oscuro generados automáticamente (no editar a mano)
  context/AppContext.tsx     Estado global (reescrito y corregido)
  components/                Pantallas (Hub, Horario, Calculadora, Cinnabot, Biblioteca, Apuntes, Perfil, modales)
  lib/                       Firebase, Google Tasks/Drive, Spotify, cartas, dispositivos, cliente de IA, toasts, tema
  shared/ai/                 Capa de IA (proveedores, failover, prompts, tareas) — la usan el servidor y el navegador
server/app.ts                Rutas /api/... (Express)
server.ts                    Servidor de desarrollo/producción
netlify/functions/api.ts     La misma API como Netlify Function
test/                        Pruebas de la IA y de la función de Netlify
public/                      horario.html, semestre.html, imágenes
```
Más detalle de cada cambio en **CAMBIOS.md**.
