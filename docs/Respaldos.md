---
tags: [portal-sophia, respaldos]
---
# Respaldos

## Lo que hay hoy
- `src/shared/backup.ts` respalda **Firestore** completo: proyecto «horario» (`spaces`) y proyecto «promedio».
- **Automático cada 3 días** (`netlify/functions/respaldo-auto.mts`, a las 09:00 UTC). No se repite si hubo uno hace menos de 2,5 días.
- Se guarda comprimido (gzip) **dentro del mismo Firestore** (`spaces/zz-respaldo-…`) y se conservan los últimos 10.
- Panel de admin → **Respaldos** (`BackupPanel.tsx`): ver, crear y restaurar. Antes de restaurar, guarda el estado actual para poder deshacer.

## Lo que falta (ver [[Deuda técnica]])
1. **Copia fuera de Firestore.** Si se pierde el proyecto de Firebase o alguien borra la colección, los respaldos se van con él.
2. **La biblioteca (Netlify Blobs) no se respalda.** Ahí están los PDF y resúmenes de Sophia.
3. **No hay aviso cuando un respaldo falla.**

La propuesta para resolverlo está en [[Hoja de ruta]] (fase 1).
