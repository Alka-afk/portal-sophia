---
tags: [portal-sophia, datos]
---
# Datos: qué se guarda y dónde

## Firebase Firestore
Hay **dos proyectos** de Firebase:

**Proyecto «horario»**: colección `spaces`, un documento por cosa:
- Horario, notas del calendario, apuntes, sesiones de Pomodoro, cartas sorpresa, actividad compartida.
- `sophia-fuentes-v1`: fuentes de Cinnabot (ver [[Chat y fuentes]]).
- `sophia-lector-anotaciones-v1` y `sophia-lector-tablero-v1`: subrayados, notas y tablero del Lector comparado.
- `sophia-cuadernos-indice-v1` y `sophia-cuaderno-p-<id>`: [[Apuntes y cuadernos]].
- `sophia-respaldos-indice-v1` y `zz-respaldo-<fecha>-p<n>`: [[Respaldos]].
- Sincronización en el navegador: `src/lib/firebaseSpaceSync.ts` y `src/context/AppContext.tsx`.
- En el servidor (Discord) se lee por Firestore REST: `src/shared/sophiaData.ts`.

**Proyecto «promedio»**: la calculadora de notas (perfiles, evaluaciones, ramos). Ver `src/lib/promedioFirebase.ts` y [[Horario y calculadora]].

## Netlify Blobs: almacén «biblioteca»
- PDF, imágenes y resúmenes de la biblioteca de documentos, más las imágenes de los cuadernos.
- Cada archivo se parte en trozos de hasta 3,5 MB. Hay un `index.json` con nombre, materia, tamaño y resumen.
- Límites: 60 MB por archivo y 3 GB en total.
- Código: `src/shared/biblioteca.ts` y las rutas en `src/shared/bibliotecaHttp.ts`.
- ⚠️ **No entra en los respaldos.** Ver [[Deuda técnica]].

## Cloudflare Pages: `apps/`
- Páginas de estudio y sus «fuentes» (`apps/fuentes/*.json`, pedacitos de texto que Cinnabot busca).
- Los PDF del Lector están en `apps/lector/pdfs/`. **Son públicos.**

## En el navegador (localStorage)
- Claves de IA propias (Mi Perfil → IAs gratuitas), tema claro/oscuro, voz elegida y token de GitHub del panel de apps.
- Avance de los bancos de preguntas: cada app guarda el suyo en ese dispositivo y **no se sincroniza**. La [[Sección Preguntas]] busca resolver eso.

## Quién ve qué
- Ale y Sophia comparten la misma nube: apuntes, cuadernos y horario.
- Sophia controla si comparte su actividad con Ale (`PresenceCard`).
- El panel secreto (cartas) se abre con PIN. Ver [[Perfil, panel secreto y extras]].
