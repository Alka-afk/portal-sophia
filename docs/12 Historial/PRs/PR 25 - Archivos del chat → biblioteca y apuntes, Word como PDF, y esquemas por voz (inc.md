---
tags: [portal-sophia, historial, pr]
pr: 25
fecha: 2026-11-13
estado: publicado
rama: voz-archivos
---
↑ [[Historial completo]] · **Temas:** [[Biblioteca de documentos]] · [[Cuadernos (tablero)]] · [[Voz en llamadas de Discord]] · [[Apuntes por Discord y voz]]
# PR #25: Archivos del chat → biblioteca y apuntes, Word como PDF, y esquemas por voz (incluye #24)

> [!info] 2026-11-13 · publicado · rama `voz-archivos` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/25)

Archivos del chat de la llamada → biblioteca y apuntes, Word que se abre como PDF y esquemas por voz. **Incluye el PR #24**: con mergear este basta.

**Word → PDF (portal)**
- Al subir un Word (.docx) en la Biblioteca:
  - el navegador lo pasa a HTML con sus imágenes (mammoth, se carga solo cuando hace falta);
  - el portal lo imprime en PDF con Cloudflare (`POST /api/biblioteca/convertir/:id`).
- El PDF queda unido al Word:
  - en la lista se ve solo el Word, con el botón «Leer (PDF)»;
  - cambiar el nombre o la materia del Word también los cambia en su PDF, y borrar el Word borra su PDF;
  - la 2.ª vez abre al tiro.
- Los Word que llegan desde Discord se convierten la primera vez que se abren.
- Cuadernos:
  - «Adjuntar archivo» acepta Word (adjunta su versión en PDF);
  - si el apunte ya tenía un Word adjunto, el panel lo abre como PDF.

**Voz: archivos del chat**
- «Guárdalo en la biblioteca (de fisio)»: lo sube a la biblioteca con esa materia. Si es Word, el PC lo pasa a PDF de una vez.
- «Adjúntalo al apunte de fisio de hoy»: lo guarda en la biblioteca y lo agrega a los adjuntos de ese apunte, sin repetir.

**Voz: esquemas**
- Con «hazme un esquema de …», o «sí» cuando Cinnabot lo ofrece:
  - la IA arma el contenido (flujo con flechas, cajas por tema y una nota clave);
  - Cloudflare lo convierte en una imagen PNG;
  - el bot la deja en el chat de la llamada.

**Pruebas**
- biblioteca.test.ts: Word → PDF unido al Word, no repite la conversión, nombre y materia siguen al Word, se borra con él; foto de esquemas.
- cuadernos.test.ts: guardar y adjuntar sin repetir; esquema pedido y por «sí».
- voz-pc: guardar o adjuntar.
- e2e: un Word en la biblioteca se convierte en el navegador y abre el visor.

Hay que actualizar el programa del PC (zip nuevo).
