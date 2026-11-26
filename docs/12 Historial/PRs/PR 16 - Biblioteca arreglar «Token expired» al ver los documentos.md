---
tags: [portal-sophia, historial, pr]
pr: 16
fecha: 2026-11-11
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Biblioteca de documentos]]
# PR #16: Biblioteca: arreglar «Token expired» al ver los documentos

> [!info] 2026-11-11 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/16)

**Error:** `Netlify Blobs has generated an internal error (Failed to decode token: Token expired)`. Aparecía un rato después de subir archivos.

**Causa:** el almacén de Netlify Blobs se guardaba en memoria entre peticiones, y el permiso (token) que traía vencía.

**Arreglo:**
- Se pide un almacén nuevo en cada operación, con el permiso vigente de esa petición.
- Si el permiso vence, se reintenta una vez.

**Prueba:** se simuló un cambio de token entre peticiones contra la Edge Function compilada. La versión anterior da 401 y la nueva responde bien. Los archivos ya guardados no se pierden.
