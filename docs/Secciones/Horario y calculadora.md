---
tags: [portal-sophia, seccion]
---
# Horario y calculadora de notas

## Horario (`HorarioEscolar.tsx`)
- Horario semanal de clases, calendario con notas y recordatorios, y Google Tasks (`src/lib/googleTasks.ts`).
- Vistas HTML aparte: `public/horario.html` y `public/semestre.html` (`HorarioHtmlView`, `SemestreHtmlView`).
- Los recordatorios solo avisan con la pestaña abierta («Recordarme en esta pestaña»). Las notificaciones reales quedan para la fase 4 de [[Hoja de ruta]].
- Cinnabot lo lee: «hoy» y «mañana» en [[Chat y fuentes]], y `/horario` en [[Discord]].

## Calculadora de notas (`CalculadoraNotas.tsx`, `EvaluacionRow.tsx`)
- Ramos, evaluaciones y pesos (los de cada materia por defecto están en `src/shared/defaultEvals.ts`).
- Se guarda en el proyecto Firebase «promedio» (`src/lib/promedioFirebase.ts`). Ver [[Datos]].
- En Discord, `/notas` y «¿qué nota necesito?» se calculan con código, no con IA, para que sean exactos (`src/shared/sophiaData.ts`).

⚠️ Ambos componentes tienen `@ts-nocheck`. Ver [[Deuda técnica]].
