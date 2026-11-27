---
tags: [portal-sophia, deuda]
---
↑ [[Técnico]]
# Deuda técnica (inventario del 26-11-2026)

Estado general: **sano**. `npm run lint` pasa, `npm test` pasa entero y son unas 70.000 líneas en 269 archivos. Lo que sigue son riesgos ordenados por importancia.

## Alta
1. ~~**Respaldos frágiles.**~~ Resuelto con el respaldo externo en R2 (PR #39), una vez configuradas las claves. Ver [[Respaldos]].
2. ~~**Sin CI.**~~ Resuelto: `.github/workflows/pruebas.yml`.
3. ~~**Sin avisos de errores.**~~ Resuelto con el [[Registro de errores]] (PR #40).

## Media
4. **19 archivos con `@ts-nocheck`** (unas 13.500 líneas), heredados de la reconstrucción de la versión 1: `HorarioEscolar`, `BibliotecaMaterial`, `SecretAdminPanel`, `geminiClient`, `cartas`, `spotify`, `googleTasks`, `googleDrive`, `promedioFirebase`, `defaultData`, `fileExtract`, entre otros. Los errores de tipo ahí no se detectan.
5. **Componentes muy grandes**: `ApuntesMedicos.tsx` (~2.000 líneas), `HorarioEscolar.tsx` (~2.000) (el `AsistenteCinnabot.tsx` de ~1.500 se reemplazó en el PR #50 por `cinnabot/ChatCinnabot.tsx` + `Tarjetas.tsx` + `src/shared/agente.ts`). Cuesta cambiarlos sin romper algo.
6. **Plantillas de preguntas copiadas** (en parte resuelto: la [[Sección Preguntas]] usa una sola plantilla; las apps viejas siguen copiadas). Cada banco en `apps/` lleva su propia copia del HTML (unas 650–870 líneas cada una). Un arreglo hay que hacerlo N veces. Ver [[Sección Preguntas]].
7. **Avance de los quiz solo local** en las apps viejas. En la [[Sección Preguntas]] ya se guarda en la nube.
8. La prueba de voz llama a la red (Google Cloud TTS) en vez de simularla.

## Baja
9. El generado `netlify/edge-functions/ai.js` (~6.300 líneas) está versionado. Netlify lo regenera al publicar, pero si alguien lo edita a mano se pisa.
10. El conversor de archivos vive fuera del repo.
11. Fuentes e íconos vienen de Google Fonts, así que sin internet se ven como texto en el APK.
