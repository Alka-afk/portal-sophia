---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Respaldos

## Lo que hay hoy (desde el PR #5)
- **Automático cada 3 días**: función programada de Netlify (`respaldo-auto.mts`), a las 09:00 UTC (≈ 06:00 en Chile), los días 1, 4, 7, 10… de cada mes. Solo corre en la versión publicada, y no repite si hubo un respaldo hace menos de 2,5 días.
- Botón **«Respaldar ahora»**.
- Respalda **todo Firestore**: el proyecto «horario» (`spaces`: horario, notas, apuntes, sesiones, cartas, lector, cuadernos…) y el proyecto «promedio» (calculadora).
- Se guarda comprimido (gzip) **dentro del mismo Firestore** (`spaces/zz-respaldo-…`, con índice en `sophia-respaldos-indice-v1`). Se conservan los últimos 10.
- **Panel de admin → 🛟 Respaldos**: lista con fecha y contenido. Al abrir uno se ve qué cambió («3 en el respaldo · 1 ahora») y se elige qué restaurar; los cuadernos aparecen con detalle por materia y apunte.
- **Antes de restaurar** se guarda un respaldo «antes de restaurar», así que se puede deshacer.
- Los dispositivos respetan la restauración (marca `restauradoEn`), aunque tuvieran cambios sin subir.

## Lo que falta
1. **Una copia fuera de Firestore**: si se pierde el proyecto de Firebase, los respaldos se van con él.
2. **Respaldar la biblioteca** (Netlify Blobs): los PDF de Sophia no tienen respaldo.
3. **Avisos** cuando un respaldo falla.

Falta decidir dónde guardar la copia: repo privado de GitHub, Google Drive o un servidor en casa. Ver [[Hoja de ruta]], fase 1.

## Cómo llegó a ser así
[[PR 05 - Respaldos de la nube 🛟 (cada 3 días + restaurar desde el panel de admin)|PR #5]] · los Cuadernos se sumaron en el [[PR 19 - Cuadernos apuntes por materia con tablero para escribir y dibujar|PR #19]].

## Código
`src/shared/backup.ts`, `netlify/functions/respaldo-auto.mts`, `BackupPanel.tsx`. Pruebas: `test/backup.test.ts`.
