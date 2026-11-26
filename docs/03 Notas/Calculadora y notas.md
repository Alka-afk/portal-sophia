---
tags: [portal-sophia, rama, notas]
---
↑ [[00 Inicio|Inicio]]

> [!tip] Versión nueva
> [[Mi semestre]] junta este calculadora con el resto (horario, notas y calendario) y le suma edición arrastrando, exámenes con % y material de Cinnabot. Mientras se prueba, esto sigue igual; si se marca «oficial», Cinnabot y Discord leen la versión nueva.

# 🧮 Calculadora y notas

### 🧮 Calculadora de Notas (`CalculadoraNotas.tsx` + `EvaluacionRow.tsx`)
- Escala chilena/colombiana **1.0–5.0**.
- **Perfiles** (varias personas): crear un perfil con nombre y emoji, y marcar cuál está activo.
- **Ramos:** crear y eliminar ramos del perfil.
- **Evaluaciones:** por cada una se ve nota, peso (%) y ponderación. Se pueden agregar, eliminar y reordenar (subir / bajar).
- **Totales por ramo:** peso total configurado, % evaluado, nota final acumulada y **promedio actual**.
- **Sincronización en vivo con Firestore** (proyecto `promedio-c6830`), con un botón "Sincronizar BD" para forzar la actualización.
- Botón **"Ver semestre.html 🌸"**: abre la vista interactiva de `semestre.html` dentro del portal.
- Comparte los datos con `semestre.html`: lo que se cambia en una aparece en la otra.

### `semestre.html` — "Notas Sophiaa"
- Página original de notas con perfiles, ramos y evaluaciones. Se pueden **arrastrar para reordenar** (SortableJS).
- Usa Firebase directo desde el CDN (proyecto `promedio-c6830`).
- **Plan de estudios base:** Bioquímica, Anatomía, Histoembriología y Lengua y cultura, cada una con sus evaluaciones y pesos.
  - Bioquímica: 4 parciales de 20 %, quizzes 1–4 de 3 %, quiz 5 de 6 % y seminario de 8 %.
- Rediseño v2: cielo y cristal, Baloo 2, campos más grandes para tablet, tarjetas de 1 a 3 columnas y modo oscuro sincronizado.
- Ícono de pestaña: `chococat.ico`.


### Colecciones de `promedio-c6830`
`perfiles`, `evaluaciones`, `custom_evals`, `hidden_evals`, `custom_ramos`, `hidden_ramos`, `orden_evaluaciones`.

## Cinnabot y las notas
- **En el chat**: las notas y promedios del perfil activo son una fuente, con cuánto falta para aprobar con 3,0 ([[Fuentes de Cinnabot]]).
- **En Discord**: `/notas [materia]` y «¿cómo voy en Bioquímica?» o «¿qué nota necesito para pasar?». **Las cuentas las hace el código, no la IA**: aprueba con 3,0 y la escala llega hasta 5,0. Variable `SOPHIA_PERFIL` (por defecto, el perfil que se llame «Soph…»). Ver [[Cinnabot en Discord]].
- **En llamadas**: «¿cómo voy en fisiología?» ([[Voz en llamadas de Discord]]).

## Cómo llegó a ser así
- **v2**: `semestre.html` rediseñado (lógica y Firebase intactos) con tema sincronizado.
- La calculadora pasó a ser fuente de Cinnabot (sección 6e de [[Registro detallado v2 (CAMBIOS)]]).
- [[PR 13 - Cinnabot en Discord horario, notas y búsqueda en las apps|PR #13]]: `/notas` y las preguntas de notas en Discord.
- [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|PR #44]]: nace [[Mi semestre]], que reúne horario y notas (esto queda igual mientras se prueba).

## Código
`CalculadoraNotas.tsx`, `EvaluacionRow.tsx` (ambos `@ts-nocheck`), `src/lib/promedioFirebase.ts`, `src/shared/defaultEvals.ts`, `public/semestre.html`, `SemestreHtmlView.tsx`, `src/shared/sophiaData.ts`.
