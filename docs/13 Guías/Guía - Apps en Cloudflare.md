---
tags: [portal-sophia, guia]
fuente: APPS.md
---
↑ [[00 Inicio|Inicio]]
> [!note] Copia de `APPS.md` del repo (26-11-2026).

# Apps de estudio en Cloudflare Pages (gratis)

Las apps (Clase, Preguntas, Atlas, Parcial, Lector y las que agregues) viven en la carpeta `apps/` del repositorio
y se publican en **Cloudflare Pages**. El portal las muestra en **`/apps/<app>`** (por ejemplo `tusitio.netlify.app/apps/clase`).

**Por qué Cloudflare:** Netlify gratis da 300 créditos al mes y cada publicación cuesta 15 (unas 20 al mes).
Cloudflare Pages gratis permite 500 publicaciones al mes y no cobra por tráfico. Así, agregar apps no gasta Netlify.
Además, `netlify.toml` le dice a Netlify que **no publique** cuando un cambio solo toca `apps/` o archivos `.md`.

## Configurar una sola vez (≈ 5 minutos)
1. Crea una cuenta gratis en **https://dash.cloudflare.com/sign-up** (no pide tarjeta).
2. En el panel: **Workers & Pages → Create → Pages → Connect to Git** (o «Import an existing Git repository»).
3. Autoriza GitHub y elige el repositorio **`Alka-afk/portal-sophia`**.
4. Configuración:
   - **Project name:** `hubsophh` ← importante: el portal busca las apps en `https://hubsophh.pages.dev`.
   - **Production branch:** `main`
   - **Framework preset:** None
   - **Build command:** *(vacío)*
   - **Build output directory:** `apps`
5. **Save and Deploy.** En ~1 minuto abre `https://hubsophh.pages.dev`: debe mostrar la lista de apps.
6. (Recomendado) En el proyecto: **Settings → Builds → Build watch paths → Include paths:** `apps/*`.
   Así Cloudflare solo publica cuando cambian las apps.

> Si el nombre `hubsophh` ya está tomado, usa otro y agrega en Netlify
> (*Site configuration → Environment variables*) `VITE_APPS_ORIGIN = https://<tu-nombre>.pages.dev`,
> y en el APK la misma variable en GitHub (*Settings → Secrets and variables → Actions → Variables*).

## Agregar una app nueva (sin depender de nadie)
Usa el **panel de apps** del portal:
1. Abre el Panel Secreto (doble clic en la nube ☁️ de arriba, o `Ctrl + Shift + S`) → pestaña **🧩 Apps**.
2. **La primera vez**, conecta GitHub: el panel muestra los 5 pasos para crear la llave (token) con permiso
   *Contents: Read and write* solo para `portal-sophia`. La llave queda guardada solo en ese navegador.
3. **Nueva app** → arrastra el `.html` → revisa nombre, `@`, ícono, color y materia → **Publicar**.
   - El panel lee la página (también pestañas ocultas y el texto que guarda en su código) y te muestra
     los «pedacitos» que leerá Cinnabot antes de publicar.
   - Sube todo en un solo commit a GitHub; Cloudflare publica en ~1 minuto y el panel avisa cuando está lista.
4. **Mis apps** → editar, ocultar (sale de Apps y de Cinnabot sin borrarse) o eliminar.

Los cambios en `apps/` **no** gastan publicaciones de Netlify (ver `netlify.toml`).
A mano también se puede: sigue `apps/README.md`.

## En tu PC
`npm run dev` sirve la carpeta `apps/` en `http://localhost:3000/a/…`, así que puedes probar apps nuevas antes de subirlas.

## Ojo
- Todo lo que está en `apps/` es **público** para quien tenga el enlace, incluidos los PDF del Lector comparado.
- El portal es una página web normal: el inicio de sesión de Google y Spotify no cambia.
