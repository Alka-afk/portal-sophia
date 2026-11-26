---
tags: [portal-sophia, apps]
---
↑ [[Apps]]
# Lector comparado

| App | Slug | Qué es |
|---|---|---|
| 📖 Lector comparado | `lector` | Los 3 documentos de Inmunología traducidos y en original, con subrayado, notas, tablero de ideas y resúmenes. Los PDF están en `apps/lector/pdfs/` (1o/1t, 2o/2t, 3o/3t: original y traducción) |
| LECTOR 2 | `lector2` | Un cuarto documento (Fisiología), en español y original |

## Funciones
- Leer la traducción con el **original encima** (o con doble toque).
- Subrayados de colores con nota, tablero de ideas y resúmenes ampliados por documento.

## Lector compartido
Subrayados, notas y tablero se guardan en una nube común: Firestore `spaces/sophia-lector-anotaciones-v1` y `sophia-lector-tablero-v1`, con un campo por elemento. Se sincroniza cada 5 s en ambos sentidos, incluidas ediciones y borrados. Dentro de Claude, la versión web usa su propia base.

## Con Cinnabot
- Sus resúmenes son fuente de Cinnabot (`lector-resumenes`), y los subrayados y el tablero también (`lector-notas`). La app los publica en `spaces/sophia-fuentes-v1`. La versión web dentro de Claude no puede conectarse, así que tiene «🌸 → Copiar para Cinnabot» y el portal tiene «Pegar datos del visor». Ver [[Fuentes de Cinnabot]].
- «Muéstrame el resumen del documento 2 del lector comparado» en Discord manda foto, texto y enlace ([[Cinnabot en Discord]]).
- «Revisa lector comparado, el resumen del capítulo 1» en [[Clases con Cinnabot]].
- «Léeme el documento 2 del lector comparado» en las llamadas ([[Voz en llamadas de Discord]]).

## Derivados
El [[Visor de PDF y lector]] de la biblioteca se genera desde este lector (`scripts/visor-desde-lector.mjs`).
