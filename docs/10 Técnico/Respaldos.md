---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Respaldos

## Lo que hay hoy (desde el PR #5)
- **Automático cada 3 días**: función programada de Netlify (`respaldo-auto.mts`), a las 09:00 UTC (≈ 06:00 en Chile), los días 1, 4, 7, 10… de cada mes. Solo corre en la versión publicada, y no repite si hubo un respaldo hace menos de 2,5 días.
- Botón **«Respaldar ahora»**.
- Respalda **todo Firestore**: el proyecto «horario» (`spaces`: horario, notas, apuntes, sesiones, cartas, lector, cuadernos, bancos de preguntas y resultados, memoria de Cinnabot, Mi semestre…) y el proyecto «promedio» (calculadora).
- Se guarda comprimido (gzip) **dentro del mismo Firestore** (`spaces/zz-respaldo-…`, con índice en `sophia-respaldos-indice-v1`). Se conservan los últimos 10.
- **Panel de admin → 🛟 Respaldos**: lista con fecha y contenido. Al abrir uno se ve qué cambió («3 en el respaldo · 1 ahora») y se elige qué restaurar; los cuadernos aparecen con detalle por materia y apunte.
- **Antes de restaurar** se guarda un respaldo «antes de restaurar», así que se puede deshacer.
- Los dispositivos respetan la restauración (marca `restauradoEn`), aunque tuvieran cambios sin subir.

## Respaldo externo (Cloudflare R2), desde el PR #39
Una copia **fuera de Firebase y de Netlify**, todos los días a las 07:17 UTC (≈ 04:17 en Chile), con GitHub Actions (`.github/workflows/respaldo-externo.yml`). También se puede correr a mano: Actions → Respaldo externo → Run workflow.

**Por qué R2:** es de Cloudflare, donde ya están las apps. Da 10 GB gratis, no cobra por descargar y alcanza para los 3 GB de la biblioteca más años de Firestore. Un repo de GitHub no está hecho para gigas de PDF, y con Google Drive el programa tendría que usar tu cuenta personal con un permiso que puede vencer.

| Qué | Dónde queda en R2 | Cuánto se guarda |
|---|---|---|
| Firestore: proyectos `horario-dc8c8` y `promedio-c6830` (lo mismo que el respaldo interno) | `firestore/<fecha>.json.gz` | Los últimos 30 y el más nuevo de cada mes, para siempre |
| Cada archivo de la biblioteca (PDF, Word, imágenes, trozos) | `biblioteca/objetos/<clave>` | Solo se copia lo nuevo o lo que cambió. **Lo que se borra en Netlify no se borra aquí**: queda marcado en el manifiesto |
| Lista de la biblioteca de cada día | `biblioteca/indices/<fecha>.json` | Igual que Firestore. Sirve para recuperar archivos borrados |
| Qué hay copiado | `biblioteca/manifiesto.json` | — |

**Avisos:** si el trabajo falla o encuentra algo raro, termina en rojo y GitHub le manda un correo a Ale. También queda en el [[Registro de errores]] (panel 🐞 Errores y `#log-cinnabot`), y si existe `DISCORD_WEBHOOK_RESPALDOS`, también avisa por ese webhook. Lo raro es:
- Firestore con menos del 70 % de los documentos de ayer;
- una foto de Firestore vacía (no se guarda);
- la biblioteca vacía cuando antes tenía archivos;
- archivos que no se pudieron copiar.

### Configurar (una sola vez)
1. **Cloudflare → R2** → *Create bucket* → nombre `portal-sophia-respaldos` (otro nombre: variable `R2_BUCKET` en GitHub).
2. **R2 → Manage API tokens → Create API token** con permiso *Object Read & Write* solo para ese bucket. Copia el *Access Key ID* y el *Secret Access Key*.
3. **Netlify**: el *Site ID* está en Site configuration → General. Crea un token personal en User settings → Applications → *Personal access tokens*.
4. **GitHub → repo → Settings → Secrets and variables → Actions → New repository secret**:
   - `R2_ACCOUNT_ID` (el mismo `CF_ACCOUNT_ID` de Netlify);
   - `R2_ACCESS_KEY_ID` y `R2_SECRET_ACCESS_KEY`;
   - `NETLIFY_SITE_ID` y `NETLIFY_TOKEN`;
   - opcional: `DISCORD_WEBHOOK_RESPALDOS` (Discord → canal → Integraciones → Webhooks).
5. Actions → **Respaldo externo** → *Run workflow*. El resumen aparece en la página del trabajo.

Mientras falten las claves, el trabajo termina en verde con un aviso de que no está configurado.

### Recuperar
En el PC, con las mismas variables en la terminal:
```bash
npx tsx scripts/respaldo/restaurar.ts listar
npx tsx scripts/respaldo/restaurar.ts firestore ultimo                      # muestra los grupos
npx tsx scripts/respaldo/restaurar.ts firestore 2026-11-26 apuntes cuadernos --si
npx tsx scripts/respaldo/restaurar.ts biblioteca                             # devuelve los archivos que faltan
npx tsx scripts/respaldo/restaurar.ts biblioteca --indice 2026-11-20 --si    # además vuelve a la lista de esa fecha
```
Restaurar Firestore primero guarda un respaldo «antes de restaurar» en la nube, así que se puede deshacer desde el panel.

## Lo que falta
- El proyecto `hubsoph-produccion` (`users/{uid}`, `mensajes_sorpresa`, `dispositivos_activos`) no entra en ningún respaldo. Las cartas igual están cubiertas, porque se guardan también en `horario-dc8c8`.
- Que Ale cree el bucket y las claves (arriba).
- Probarlo contra R2 y Netlify reales: las pruebas usan un R2 y una biblioteca de mentira.

## Cómo llegó a ser así
[[PR 05 - Respaldos de la nube 🛟 (cada 3 días + restaurar desde el panel de admin)|PR #5]] · respaldo externo en R2: [[PR 39 - Respaldo externo diario en Cloudflare R2 (Firestore + biblioteca)|PR #39]] · los Cuadernos se sumaron en el [[PR 19 - Cuadernos apuntes por materia con tablero para escribir y dibujar|PR #19]].
→ [[PR 43 - Cinnabot aprende de Sophia memoria, contexto en todos lados, repaso inteligente y resumen de la noche|PR #43]]: los respaldos incluyen la memoria de Cinnabot (grupo 🧠).
→ [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|PR #44]]: incluye Mi semestre (grupo 🗓️).

## Código
`scripts/respaldo/` (`externo.ts`, `conexiones.ts`, `respaldar.ts`, `restaurar.ts`), `.github/workflows/respaldo-externo.yml`, `src/shared/backup.ts`, `netlify/functions/respaldo-auto.mts`, `BackupPanel.tsx`. Pruebas: `test/backup.test.ts`, `test/respaldoExterno.test.ts`.
