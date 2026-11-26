---
tags: [portal-sophia, cinnabot, proyecto]
estado: hecho (fuera del repo)
---
↑ [[Archivos]] · [[Cinnabot]]
# Cinnabot Convertidor

Programa de escritorio para Windows (Python + Qt, empaquetado como `.exe`) para convertir archivos. Se hizo el 23-11-2026 en la conversación «Convertidor de archivos Cinnabot». **Todavía no vive en el repo.** Traerlo es un pendiente de [[Hoja de ruta]].

## Qué hace
- **Detecta el tipo de archivo por su contenido**, aunque esté mal nombrado. Acepta varios archivos o una carpeta entera, y también arrastrarlos sobre el ícono del programa.
- **A PDF**: Word (docx, doc, odt, rtf), PowerPoint (pptx, ppt, odp), Excel (xlsx, xls, ods, csv), imágenes (jpg, png, bmp, gif, tiff, webp), HTML y texto.
- **Desde PDF**: Word, PowerPoint, Excel (extrae las tablas), JPG, PNG, HTML y TXT. Un PDF de varias páginas pasado a imagen genera una carpeta con una imagen por página.
- **Entre formatos** (por ejemplo PowerPoint → PNG o PNG → JPG): pasa por PDF solo.
- Guarda en `Documentos\Cinnabot Convertidos\`, en subcarpetas PDF, Word, PowerPoint, Excel, Imagenes, Web y Texto. Con «Cambiar…» se elige otra carpeta y la recuerda. «Ordenar en carpetas» se puede desmarcar.
- Opción «Convertir al soltar». Convierte en segundo plano, así que nunca se congela.
- **Cinnabot en la ventana**: sonríe mientras espera, pone cara concentrada al convertir (la flecha brilla) y le salen ojos de corazón al terminar. Se rediseñó para que se pareciera al Cinnabot real: robot rosado con forma de huevo, cara blanca, pantalla negra tipo píldora y orejas de paleta.

## Office
- Usa **Microsoft Office** si está instalado (mejor calidad). Si no, **LibreOffice**.
- Si no hay ninguno de los dos, tiene un **conversor propio** para .docx, .pptx y .xlsx: arma el documento como HTML y lo imprime a PDF con Microsoft Edge.
  - Word: texto, tablas, imágenes, tamaño de página y márgenes.
  - PowerPoint: una página por diapositiva, con títulos, viñetas e imágenes.
  - Excel: una página horizontal por hoja, con negritas, colores y fechas.
- Los formatos antiguos (.doc, .ppt, .xls) necesitan Office o LibreOffice; la app avisa.

## Instalar
Python con «Add python.exe to PATH» → descomprimir `CinnabotConvertidor.zip` → doble clic en **«1 - Crear el programa (.exe).bat»**. Deja un acceso directo en el Escritorio. Para actualizar, se reemplaza la carpeta y se vuelve a correr el `.bat`.

## Relación con el portal
Es la pieza que convierte los bancos en PowerPoint u otros formatos para la [[Sección Preguntas]].
