---
tags: [portal-sophia, historial, pr]
pr: 51
fecha: 2026-11-26
estado: publicado
rama: chat-profesora-y-archivo
---
↑ [[Historial completo]] · **Temas:** [[Chat de Cinnabot]] · [[Mi semestre]]
# PR #51: Cinnabot enseña como profesora con esquemas animados, y notas que se mueven y se archivan por semestre

> [!info] 2026-11-26 · publicado · rama `chat-profesora-y-archivo` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/51)

Ale pidió los mensajes más pegados a los lados, respuestas de Cinnabot mejor organizadas y un fondo más lindo. También pidió que Cinnabot enseñe como una doctora o profesora, paso a paso, con imágenes, esquemas y representaciones animadas. En las notas, pidió poder mover cada nota y cada materia a gusto, y archivar el semestre con su número.

**Chat**
- Mensajes y cuadro de texto hasta 1280 px de ancho.
- Cada respuesta es una «hoja de clase»: encabezado «Cinnabot · profe de medicina», contenido más grande y legible, acciones abajo.
- Fondo celeste con puntitos (estático: no gasta en modo liviano).
- `PROMPT_PROFESORA`, solo en el chat: idea en una frase → paso a paso → visual → ejemplo clínico → perla y error frecuente → pregunta para comprobar. Si la pregunta es simple, responde corto.
- Bloque `esquema`: Cinnabot escribe un esquema simple y el chat lo dibuja animado (`EsquemaAnimado`), con «Ver paso a paso», reproducir y dibujar de nuevo.

**Notas (Mi semestre)**
- Asa ⠿ para arrastrar materias (orden «Mi orden») y evaluaciones; una evaluación se puede soltar en otra materia. Funciona con mouse y con el dedo.
- «Archivar semestre» con número (N.º semestre nuevo en Ajustes), o 📦 por materia.
- «Semestres archivados» muestra el promedio y la nota de cada materia, y permite traerlo de vuelta.
- Nuevo documento `sophia-semestre-archivo-v1`, incluido en los respaldos.

**Pruebas**
- `semestre.test.ts` suma archivar, restaurar y mover (caso 13).
- `agente.test.ts` revisa el prompt de profesora.
- Prueba en el navegador: arrastrar materias y notas, archivar y ver el archivo, y la lección con esquema paso a paso.
- `npm test`, `lint` y `build:web` pasan.
