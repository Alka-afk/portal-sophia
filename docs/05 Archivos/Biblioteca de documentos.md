---
tags: [portal-sophia, archivos]
---
↑ [[Archivos]]
# Biblioteca de documentos

Se abre en Apps → 📚 Biblioteca (`/apps/documentos`). Vive en el portal, no en Cloudflare.

## Qué hace
- Guarda PDF, Word, imágenes y resúmenes: hasta **60 MB por archivo y 3 GB en total**.
- Se sube arrastrando o con un botón, eligiendo la materia.
- Tiene buscador, filtros por materia y visor de PDF, imágenes y Markdown ([[Visor de PDF y lector]]).
- Cada archivo se puede descargar, copiar su enlace, renombrar o borrar.
- **🔗 Juntar dos PDF** (traducción + original): se leen como en el Lector comparado. Se pueden separar, y si se borra uno, el otro queda suelto.
- **Word → PDF**: al subir un .docx, el navegador lo pasa a HTML con sus imágenes (mammoth, que se carga solo cuando hace falta) y el portal lo imprime en PDF con Cloudflare (`POST /api/biblioteca/convertir/:id`).
  - El PDF queda unido al Word: en la lista solo se ve el Word, con el botón «Leer (PDF)».
  - Renombrar el Word o cambiarle la materia también cambia su PDF, y borrar el Word borra su PDF.
  - Desde la segunda vez abre al tiro. Los Word que llegan desde Discord se convierten la primera vez que se abren.

## Desde Discord y las llamadas
- `/guardar archivo [nombre] [materia]`, `/biblioteca [buscar]` y `/archivo buscar` (manda el archivo; si pesa más de 10 MB, manda el enlace).
- Clic derecho → Apps → **Guardar en la biblioteca**: guarda los adjuntos. Si es un resumen de Cinnabot, lo convierte a PDF; sin Cloudflare, lo guarda como `.md`.
- `/cinnabot`: «resume el PDF de … de la biblioteca» lee ese archivo.
- Llamadas: «guárdalo en la biblioteca (de fisio)» sube el archivo del chat con esa materia; si es Word, el PC lo pasa a PDF de una vez.

## Cómo funciona por dentro
- **Netlify Blobs**, almacén «biblioteca». Cada archivo se parte en trozos de hasta 3,5 MB, y un `index.json` guarda nombre, materia, tamaño y un resumen corto.
- **Rápido**: las descargas aceptan `Range` (206), así que el visor trae solo lo que necesita. Los trozos se leen del caché de Netlify, se adelanta el siguiente, y el navegador los guarda (`immutable`).
- **Token vencido**: se pide un almacén nuevo en cada operación, con el permiso vigente de esa petición, y si vence se reintenta una vez.
- También guarda las imágenes de los [[Cuadernos (tablero)]].
- ⚠️ **No entra en los [[Respaldos]].**

## Cómo llegó a ser así
- [[PR 14 - Biblioteca de documentos y Discord guardar, pedir archivos y «muéstrame…» con fo|PR #14]]: la biblioteca y sus comandos de Discord.
- [[PR 15 - APK para la tablet abre el sitio en vivo, con micrófono, descargas y visor de PD|PR #15]]: visor de PDF con pdf.js en tablet, teléfono y APK, y descargas a la carpeta Descargas.
- [[PR 16 - Biblioteca arreglar «Token expired» al ver los documentos|PR #16]]: arreglo del error «Token expired», que aparecía un rato después de subir archivos.
- [[PR 17 - Biblioteca abrir más rápido y leer los PDF en el lector (pantalla completa, nota|PR #17]]: abre más rápido, los PDF se leen en el lector, se pueden juntar dos PDF y hay visor de imágenes y textos a pantalla completa.
- [[PR 25 - Archivos del chat → biblioteca y apuntes, Word como PDF, y esquemas por voz (inc|PR #25]]: Word como PDF y guardar desde las llamadas.

## Ideas
- Mover el almacenamiento a un servidor en la casa de Ale, para no depender de los 3 GB.
- Que cada archivo que entra se procese solo (materia, resumen, flashcards, búsqueda): [[Hoja de ruta]], fase 2.

## Código
`BibliotecaDocs.tsx`, `src/shared/biblioteca.ts`, `src/shared/bibliotecaHttp.ts`, `src/shared/discordLibrary.ts`, `src/lib/docxPdf.ts`, `src/shared/cfBrowser.ts`. Pruebas: `test/biblioteca.test.ts`.
