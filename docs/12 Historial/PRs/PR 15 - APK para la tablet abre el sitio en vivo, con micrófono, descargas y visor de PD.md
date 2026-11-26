---
tags: [portal-sophia, historial, pr]
pr: 15
fecha: 2026-11-09
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[App Android (tablet)]] · [[Visor de PDF y lector]] · [[Biblioteca de documentos]]
# PR #15: APK para la tablet: abre el sitio en vivo, con micrófono, descargas y visor de PDF

> [!info] 2026-11-09 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/15)

- La app de Android ahora **abre el sitio en vivo** (`server.url`), así que se actualiza sola con cada publicación de Netlify y no lleva claves adentro.
- Permiso de **micrófono** para el modo voz y las clases.
- **Descargas** a la carpeta Descargas, y el **botón atrás** vuelve a la página anterior (MainActivity propia).
- Pantalla **«Sin conexión»** con botón para reintentar.
- **Biblioteca**: visor de PDF con pdf.js en tablet, teléfono y APK, porque Android no muestra PDF en un iframe. Probado en un Chrome que simula una tablet Android.
- El workflow solo compila cuando cambia la parte de Android, y deja **Portal-Sophia.apk en Releases** (enlace fijo).
- Se verificó que Capacitor 8 genera el proyecto con esta configuración. El APK completo se compila en GitHub Actions al hacer merge.
