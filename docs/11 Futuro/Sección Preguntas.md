---
tags: [portal-sophia, idea]
estado: propuesta
---
↑ [[Hoja de ruta]] · [[Bancos de preguntas]]
# Idea: sección Preguntas

**Objetivo:** Ale (o Sophia) sube un banco de preguntas en cualquier formato (PDF, fotos, Word, texto), la IA lo analiza y arma preguntas de alternativas, y se juegan con el diseño del banco de Fisiopatología, todo dentro del portal.

## Flujo
1. **Subir**: Preguntas → «Nuevo banco» → arrastrar los archivos y elegir la materia. Los archivos quedan también en la [[Archivos|biblioteca de documentos]].
2. **Analizar** (IA):
   - Leer el banco, incluidas las páginas escaneadas y la letra a mano, como se hizo con el de Fisiopatología.
   - Detectar enunciado, alternativas, clave, tema y notas del banco.
   - Escribir pista, explicación si responde bien y explicación si responde mal.
   - Marcar con avisos (`sin`, `revisar`, `anulada`, `clase`) las preguntas sin clave segura, en vez de inventar.
   - Si el banco no trae alternativas, generarlas (distractores plausibles).
3. **Revisar**: vista previa con las preguntas marcadas para revisar primero. Ale puede corregir la clave o el texto antes de publicar.
4. **Jugar**: la misma plantilla de siempre (ver [[Apps]]): pistas, explicación, filtros por tema, mezclar, repasar errores y atajos.

## Cambios técnicos
- **Una sola plantilla** (componente o HTML único) que recibe `PREGUNTAS` como datos, en vez de copiar ~800 líneas por banco. Los bancos actuales se migran solos, porque ya usan ese formato.
- **Bancos guardados como datos**: JSON en Firestore o Blobs, con id, materia, preguntas y fecha.
- **Resultados en la nube**: cada respuesta guarda `{banco, pregunta, tema, correcta, usóPista, tiempo, fecha}`. Así:
  - el avance se ve en todos los dispositivos;
  - Cinnabot sabe en qué temas falla Sophia (ver [[Cinnabot aprende de Sophia]]);
  - se puede armar «repaso de lo que más fallo» mezclando bancos.
- Bancos largos: analizar por trozos para no chocar con la cuota ni con los tiempos de la IA.

## Preguntas abiertas
- ¿Se publican también como app en Cloudflare (enlace compartible) o solo dentro del portal?
- ¿Modo examen con tiempo, además del modo estudio?
