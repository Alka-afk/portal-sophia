---
tags: [portal-sophia, apuntes]
---
↑ [[Apuntes]]
# Cuaderno clínico (apuntes con IA)

### 📝 Apuntes Médicos — "Cuaderno Clínico" (`ApuntesMedicos.tsx`)
- **Crear un apunte manual:** título, asignatura, carpeta y contenido (Markdown + LaTeX). Se pueden adjuntar fotos, Word, TXT o PDF y **transcribirlos con IA**.
- **"✨ 1 Apunte IA"**: genera una guía clínica completa de 1 página, con tablas y mnemotecnias, a partir de un subtema. Sugerencias: Soplos cardíacos, Diuréticos y fisiología renal, TEP, Asma y broncodilatadores.
- **"📂 Subir lote de PDFs / Carpeta"**: cada PDF o Word se transcribe en su propio apunte dentro de una carpeta nueva, con su estado (pendiente / IA… / listo / error).
- **Carpetas temáticas:** crear, asignar o mover apuntes, y eliminar una carpeta junto con sus apuntes.
- Buscador por tema, carpeta o tag. Se puede marcar ⭐ favorito y eliminar.
- **Modo de lectura a pantalla completa** ("Modo Estudio Inmersivo").
- **Modo edición** de texto, con Markdown y LaTeX.
- **"Potenciar Apunte con Cinnabot IA"**: resumen ejecutivo, mnemotecnias o tabla comparativa.
- Visor de PDF y de imágenes ampliadas.

## IA que usa
`/api/gemini/generate-full-note`, `/api/gemini/enhance-note` y `/api/gemini/transcribe-note-images`. Ver [[Cerebro de Cinnabot (IA)]] y [[Rutas de la API]].

## Notas
- Es el componente más grande del proyecto (~2.000 líneas). Ver [[Deuda técnica]].
- En el [[Chat de Cinnabot]] se puede «Consultar un apunte» y preguntar solo sobre él.
- Desde el test clínico del chat se crea un apunte con «Puntos a reforzar».
- PR #18: el encabezado ya no se aprieta en tablet vertical.
