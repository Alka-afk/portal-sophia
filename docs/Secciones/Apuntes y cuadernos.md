---
tags: [portal-sophia, seccion]
---
# Apuntes y cuadernos

## Apuntes médicos (`ApuntesMedicos.tsx`)
- Apuntes de texto con IA: generar un apunte completo, mejorarlo, transcribir fotos y armar flashcards, quiz o examen. Rutas `/api/gemini/*`, ver [[IA]].
- Markdown con fórmulas (KaTeX) y diagramas (Mermaid).
- Es el componente más grande del proyecto (~2.000 líneas). Ver [[Deuda técnica]].

## Cuadernos (`Cuadernos.tsx` + `components/cuaderno/`)
- Tipo GoodNotes: materias → apuntes → tablero para escribir y dibujar.
- Herramientas: lápiz, figuras, resaltador, imágenes y recortes de PDF (`PdfPanel`), y un Word convertido a PDF (`src/lib/docxPdf.ts`).
- La IA lee la letra escrita a mano y busca imágenes de ejemplo (`src/shared/ai/cuaderno.ts`).
- Cinnabot dentro del apunte (`CinnabotPanel.tsx`).
- Datos en Firestore (`sophia-cuadernos-indice-v1` y `sophia-cuaderno-p-<id>`); las imágenes van a la biblioteca de Blobs. Entran en los [[Respaldos]].
- Desde Discord se puede pedir «el apunte de fisiología del 12/11» (`src/shared/cuadernosBuscar.ts`).
