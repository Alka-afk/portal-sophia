---
tags: [portal-sophia, archivos]
---
↑ [[Archivos]]
# Mis documentos y Google Drive

La sección «Biblioteca» del menú tiene tres subpestañas: **Mis documentos**, **Biblioteca pública** ([[Biblioteca médica pública]]) y **Google Drive**.

### 📚 Biblioteca (`BibliotecaMaterial.tsx` + `BibliotecaPublica.tsx`)
Tiene una cabecera de cristal con aurora animada, el botón "Subir PDF / archivo" y **3 sub-pestañas** con una píldora que se desliza:

**a) Mis documentos**
- Tarjetas por especialidad: Anatomía (Atlas & Cortes), Farmacología (Guías & LADME), Patología (Biopsias & H&E), Clínica Médica (Semiología) y Pediatría (Dosis & TEP).
- Buscador por título o materia y filtros por categoría.
- Por cada documento: **Leer**, **Preguntar a Cinnabot**, **Eliminar**.
- Subir un documento con título, categoría, tamaño y descripción.
- Lector integrado (ver [[Ideas sueltas]]).

**b) Biblioteca pública** (detalle en [[Biblioteca médica pública]])
- Europe PMC + MedlinePlus en español, con estantes por especialidad, aviso cuando algo está en inglés y botón **"Resumir en español"**.

**c) Google Drive**
- "Google Drive Médico de Sophia 🌸", en modo conectado o "Modo Local / Desconectado".
- Vincular Drive real (OAuth), cambiar de cuenta, crear carpetas y subir archivos reales a Drive.
- Filtros por carpeta. Carpetas de ejemplo: Libros Médicos, Pediatría & Guías, Farmacología & LADME, Exámenes & Prácticas.
- Por archivo: Preguntar a Cinnabot, Abrir en Drive, Importar a Mis documentos y Quitar de la vista.
- Archivos de ejemplo: Harrison, Nelson, Goodman & Gilman.

## Notas
- Arreglo de la v2: en tablet vertical las tarjetas de Drive se desarmaban; ahora son tarjetas de columna con botones táctiles.
- Pendiente de la v2.0: el lector de «Mis documentos» mostraba capítulos de ejemplo fijos, y había datos de ejemplo en Drive y en la Biblioteca (Harrison, Nelson, Goodman…). Ver [[Ideas sueltas]].
- La biblioteca nueva, con almacenamiento real, es la [[Biblioteca de documentos]].
- `BibliotecaMaterial.tsx` tiene `@ts-nocheck` ([[Deuda técnica]]).

## Código
`BibliotecaMaterial.tsx`, `src/lib/googleDrive.ts`, `src/lib/fileExtract.ts`.
