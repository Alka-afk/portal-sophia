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

## ✨ Ficha de Cinnabot (procesamiento automático)
Cada documento que entra lo lee Cinnabot solo y le arma una **ficha**:
- **materia** (si no se eligió una), **temas** (3 a 8), **resumen** corto y **resumen de estudio** en markdown, con «💡 Perla clínica»;
- **conceptos clave** (5 a 12, con su idea en una oración);
- **flashcards** (8 a 15), para practicar ahí mismo;
- si **parece un banco de preguntas**, un botón para convertirlo en banco interactivo en la [[Sección Preguntas]].

**Cuándo se procesa:**
- **Al subirlo en el portal**, y en general mientras la biblioteca está abierta: una fila automática lee de a uno lo que falta («✨ Cinnabot está leyendo N documentos…»). Si las IAs están sin cuota, espera el tiempo que piden y sigue.
- **Al guardarlo desde Discord** (`/guardar` o clic derecho → «Guardar en la biblioteca»): después de guardarlo, Cinnabot manda un segundo mensaje con lo que entendió: resumen, temas y flashcards. Si falla, queda en la fila del portal.
- Lo que llega desde las llamadas se procesa la próxima vez que se abra la biblioteca.

**En cada tarjeta** se ve el estado:
- ✨ **Ficha** con sus temas → abre el panel (resumen, conceptos y flashcards con «me la sabía / no me la sabía», mezclar y repasar las que no sabía);
- ⏳ en la fila;
- ✨ leyendo;
- ⚠️ no se pudo, con el motivo y **Reintentar**;
- 💤 omitido (por qué).

En el panel, **🔁 Volver a leer** rehace la ficha.

**Qué lee:**
- PDF, imágenes y texto, hasta 15 MB: la IA recibe el archivo entero, con Gemini primero.
- Un **Word** se lee a través de su versión en PDF. Mientras no la tenga, queda omitido y vuelve solo a la fila cuando la tiene.
- Otros tipos se omiten.

**Para qué sirve después:**
- El **buscador** de la biblioteca y `/biblioteca` en Discord también buscan por temas y conceptos.
- **Cinnabot en el chat** consulta las fichas como fuente «Biblioteca» ([[Fuentes de Cinnabot]]).
- Las fallas van al [[Registro de errores]]: si es falta de cuota, como aviso.

**Dónde se guarda:** la ficha completa en Netlify Blobs (`ficha/<id>`). En el índice quedan `estado`, `procesado`, `temas`, `claves`, `esBanco` y `nota`. Al borrar el documento se borra su ficha.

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
- [[PR 42 - Biblioteca automática Cinnabot lee cada documento y arma su ficha|#42 Biblioteca automática: Cinnabot lee cada documento y arma su ficha]]: Cinnabot arma la ficha de cada documento.
- [[PR 25 - Archivos del chat → biblioteca y apuntes, Word como PDF, y esquemas por voz (inc|PR #25]]: Word como PDF y guardar desde las llamadas.

## Ideas
- Mover el almacenamiento a un servidor en la casa de Ale, para no depender de los 3 GB.
- Búsqueda semántica dentro del texto completo de los PDF.
- Guardar el avance de las flashcards (repaso espaciado), como en la [[Sección Preguntas]].

## Código
`BibliotecaDocs.tsx`, `src/components/biblioteca/Fichas.tsx`, `src/shared/bibliotecaFicha.ts`, `src/shared/biblioteca.ts`, `src/shared/bibliotecaHttp.ts`, `src/shared/discordLibrary.ts`, `src/lib/docxPdf.ts`, `src/shared/cfBrowser.ts`. Pruebas: `test/biblioteca.test.ts`, `test/bibliotecaFicha.test.ts`.
