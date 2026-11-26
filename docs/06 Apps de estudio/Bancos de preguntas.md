---
tags: [portal-sophia, apps, preguntas]
---
↑ [[Apps]]
# Bancos de preguntas

| App | Slug | Materia | Qué tiene |
|---|---|---|---|
| ❓ Preguntas de Inmunología | `preguntas` | Inmunología | 144 preguntas de selección múltiple con respuesta y explicación, por documento |
| 🧠 Banco de Fisiopatología · 40 | `fisiopatologia-preg` | Fisiopatología | 40 preguntas en 7 temas, con pistas y explicación |
| 🧠 Banco de Fisiopatología · 75 | `banco-de-fisiopatologia-75-pregu` | Fisiopatología | 75 preguntas, misma plantilla |
| Quiz urinario | `quiz-urinario` | Renal / urinario | Quiz «pa ver si le sabes a la orinaa» |
| Simulacro gastro | `simulacro-gastro` | Gastroinmunología | Simulacro para medir cómo va para el examen |
| 🫁 Parcial Cardiopulmonar (parte de preguntas) | `parcial` | Fisiología | 65 preguntas de los bancos, junto a teoría y simuladores ([[Clases, simuladores y atlas]]) |

## La plantilla de los bancos de Fisiopatología
Es la que se va a reutilizar en la [[Sección Preguntas]]. Tiene el estilo del portal, con:
- 💡 pistas antes de responder;
- un mensaje al responder bien (con un dato extra) y una explicación al responder mal (cuál era la correcta, por qué y la trampa);
- filtro por tema, mezclar preguntas y alternativas, resultado por tema, «Repasar mis errores» y «Continuar donde quedé»;
- atajos: A–E para responder, P para la pista y ← → para moverse;
- avisos en las preguntas dudosas: sin clave confirmada, revisar, anulada o caso de clase.

Las preguntas van en un arreglo `PREGUNTAS`:
```js
{ n: 1,               // número
  t: "Endocrino",     // tema
  q: "Enunciado…",
  o: ["A…","B…",…],   // alternativas
  c: [1],             // índices correctos (puede haber más de uno)
  p: "Pista…",
  b: "Dato extra si responde bien",
  m: "Por qué la correcta y cuál era la trampa",
  flag: "sin" | "revisar" | "anulada" | "clase"   // aviso opcional
}
```
Cómo se armó a partir de un PDF de capturas con notas a mano: [[Banco de preguntas de Fisiopatología]].

## Ahora: la sección Preguntas
Los bancos nuevos ya no se hacen como apps: se suben en la [[Sección Preguntas]], que usa **una sola plantilla** (generada desde esta) y guarda cada respuesta en la nube. Los dos bancos de Fisiopatología se pueden importar ahí con un botón. Los bancos que siguen como apps guardan el avance solo en el dispositivo.

## Con Cinnabot
- Cinnabot busca dentro de las preguntas (fuentes `preguntas-inmuno`, `fisiopatologia-preg`, etc.): ver [[Fuentes de Cinnabot]].
- En [[Cinnabot con documentos]], si le pasan un banco, por cada pregunta la plantea, razona en voz alta descartando alternativas, da la respuesta y lleva a la teoría del otro documento.
- El modo **Quiz** del [[Modo voz en la página]] pregunta de a una y lleva la cuenta.
