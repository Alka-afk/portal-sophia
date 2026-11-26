---
tags: [portal-sophia, rama, preguntas]
---
↑ [[00 Inicio|Inicio]] · [[Apps]] · [[Bancos de preguntas]]
# ❓ Sección Preguntas

Una sección del menú, **Preguntas**, que funciona así: se sube un banco tal como lo mandaron (PDF, Word o fotos), Cinnabot lo convierte en preguntas de alternativas con pista y explicación, Ale o Sophia revisan las dudosas, y se juega con **el mismo diseño del [[Banco de preguntas de Fisiopatología]]**. Cada respuesta queda guardada en la nube.

## 1. Subir
«Nuevo banco» → arrastrar uno o varios archivos → nombre, materia e ícono → **«Que Cinnabot arme las preguntas»**.
- **PDF**: cada página se dibuja como imagen (pdf.js) y se le saca el texto que tenga. Así funciona igual con PDF de texto, con capturas y con escaneos con letra a mano.
- **Word (.docx)**: el texto y las imágenes en orden (mammoth). Cada captura pegada en el Word va como su propia «página», junto al texto que la precede.
- **Fotos** (jpg, png, webp…): una página por foto.
- **Texto** (.txt, .md): por trozos.
- **PowerPoint, .doc o Excel**: pide pasarlos primero a PDF (por ejemplo con el [[Cinnabot Convertidor]]).

## 2. Cinnabot lee (por lotes)
- El documento se manda en lotes de 3 páginas con imagen (o 5 de solo texto) que **se traslapan en 1 página**, para no cortar preguntas. Cada lote es un `POST /api/preguntas/extraer` que responde en vivo, con latidos.
- Usa el modelo inteligente con visión, con Gemini primero porque lee mejor capturas y letra a mano; nunca Groq cuando hay imágenes. Ver [[Cerebro de Cinnabot (IA)]].
- Por cada pregunta saca: enunciado, alternativas sin la letra, correcta(s), tema, pista, explicación si responde bien y si responde mal, página, y si necesita una figura o tabla.
- **Cómo decide la correcta**:
  1. Si el banco la marca (subrayado, círculo, resaltado, ✓, letra escrita al lado, «R: B», negrita), usa esa. Si le parece discutible, la deja con el aviso 🤔 *discutible* y lo explica.
  2. Las notas a mano («anulada», «revisar», «la vimos en clase») pasan a avisos.
  3. Sin marca, la deduce con razonamiento médico y la deja con 🤖 *deducida por la IA* y una nota de por qué.
  4. Si hay una **clave de respuestas** («1-B, 2-D…»), se aplica al final y quita ese aviso.
- Verdadero/Falso → dos alternativas. Pregunta abierta → crea 4 alternativas plausibles (🧩 *alternativas creadas*).
- **Figuras**: si la pregunta necesita un gráfico o imagen, la página se sube a la biblioteca (`/api/biblioteca/imagen`) y se muestra en la pregunta. Las tablas se transcriben.
- Si un lote falla, reintenta (respetando la espera de las IAs) y al final avisa qué lotes no pudo leer.
- Las preguntas repetidas por el traslape se juntan, quedándose con la versión más completa.

## 3. Revisar
- Abre en **«Para revisar»**: las que no tenían la correcta marcada, las deducidas por Cinnabot, las de alternativas creadas y las que el banco marcaba para revisar.
- Arriba, un resumen: cuántas encontró, si usó la clave y cuántos lotes no pudo leer.
- En cada pregunta se puede:
  - tocar la letra para marcar o quitar la correcta (puede haber varias);
  - corregir el enunciado y las alternativas, y agregar o quitar alternativas;
  - cambiar el tema y editar la pista y las explicaciones;
  - cambiar el aviso, borrar la pregunta, o tocar **«Está bien»** para confirmarla.
- «＋ Pregunta» agrega una a mano.
- **Guardar** deja el borrador. **Publicar y jugar** lo publica, pero no deja hacerlo si falta marcar una correcta.

## 4. Jugar
- `public/preguntas/jugar.html` es la plantilla del Banco de Fisiopatología, generada con `scripts/plantilla-preguntas.mjs` (no se edita a mano). Las preguntas le llegan del portal por `postMessage`.
- Tiene todo lo del banco original: pistas, «¡Bien ahí!» con dato extra, explicación y trampa, filtro por tema, mezclar preguntas y alternativas, resultado por tema, «Repasar mis errores», «Continuar donde quedé», atajos A–E / P / ← →, y modo claro y oscuro (parte con el del portal).
- Botones para volver a los bancos, revisar y pantalla completa.

## 5. Resultados («Cómo vas»)
- Cada respuesta (banco, pregunta, tema, si acertó, si pidió pista y fecha) se guarda en la nube cada pocos segundos. Si falla, se reintenta.
- **Cómo vas**: el dominio por tema, según la última respuesta a cada pregunta. Lo que más cuesta va primero, con un consejo.
- En cada banco se ve cuántas lleva respondidas y qué porcentaje bien.
- Es la primera pieza de [[Cinnabot aprende de Sophia]]: con esto Cinnabot podrá saber en qué falla.

## Bancos que ya estaban en Apps
Los dos bancos de Fisiopatología (40 y 75) se importan con un botón («📥 Bancos que ya tenías en Apps»). Salen de `public/preguntas/importar/*.json`, generados con `scripts/exportar-bancos-apps.mjs`. Las apps originales siguen en [[Apps]].

## Datos
| Documento (Firestore `spaces`) | Qué guarda |
|---|---|
| `sophia-preguntas-indice-v1` | Lista de bancos: título, materia, ícono, cuántas preguntas, temas, dudosas, estado y origen |
| `sophia-banco-<id>` | Las preguntas del banco y los emojis de sus temas |
| `sophia-preguntas-resultados-v1` | Por banco y pregunta: intentos, aciertos, última respuesta, tema y pistas, más el historial de las últimas 400 respuestas |

Entran en los [[Respaldos]] (grupo «❓ Preguntas»), tanto los internos como el externo en R2.

## 🧠 Repaso inteligente
En «📈 Cómo vas» aparece **🧠 Repaso inteligente · N preguntas que fallaste** cuando hay algo para repasar:
- junta las que falló la última vez y las que acierta menos de la mitad, de **todos los bancos** (máx. 30, las más falladas primero, sin anuladas);
- se juega con la misma plantilla; no tiene botón «Revisar» porque no es un banco guardado;
- cada respuesta se guarda en su **banco y número originales** (`banco.repaso` → `porRepasar`, `armarRepaso` en `preguntas.ts`).

Cinnabot también usa estos resultados al responder en el chat, Discord y la voz: [[Cinnabot aprende de Sophia]].

## Pendiente e ideas
- Modo examen con tiempo.
- Repaso **espaciado** (que cada pregunta vuelva a los días según cómo le fue). Ya existe el repaso de las falladas mezclando bancos (arriba).
- Bancos muy largos (más de 300 preguntas) pueden acercarse al límite de ~950 KB por documento.

## Código
`src/components/Preguntas.tsx`, `src/components/preguntas/` (`Nuevo`, `Revisar`, `Jugar`), `src/lib/preguntasLeer.ts`, `src/shared/preguntas.ts`, `src/shared/ai/preguntasIA.ts`, `public/preguntas/`, `scripts/plantilla-preguntas.mjs`, `scripts/exportar-bancos-apps.mjs`. Pruebas: `test/preguntas.test.ts`.

## Cómo llegó a ser así
Idea del 26-11-2026 → [[PR 41 - Sección Preguntas subir un banco, Cinnabot arma las preguntas, revisar y jugar|PR #41]]
→ [[PR 43 - Cinnabot aprende de Sophia memoria, contexto en todos lados, repaso inteligente y resumen de la noche|PR #43]]: 🧠 Repaso inteligente, y Cinnabot usa los resultados al responder.
→ [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|PR #44]]: los bancos «📅 Prep» que arma Cinnabot para cada examen, y «Practicar» desde Mi semestre abre el banco directo.
