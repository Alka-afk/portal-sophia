---
tags: [portal-sophia, tecnico, datos]
---
↑ [[Técnico]]
# Datos y nube

### Los 3 proyectos de Firebase
| Proyecto | Uso | Cómo se accede |
|---|---|---|
| `hubsoph-produccion` | Login con Google, `users/{uid}`, `mensajes_sorpresa`, `dispositivos_activos` | SDK de Firebase |
| `horario-dc8c8` | "Espacios" por código: horario, notas del calendario, sesiones y apuntes; cartas y dispositivos de respaldo | API REST de Firestore (`spaces/{código}`) |
| `promedio-c6830` | Calculadora y `semestre.html` | SDK de Firebase (app aparte `promedioSemestre`) |

### Espacio en la nube (código)
- Código por defecto: **`soph-horario-2026-02`** (se cambia en Horario → Código Nube).
- Campos del documento: `schedule-v1`, `notes-v1` (notas del calendario), `sessions-v1` (sesiones de Cinnabot) y `medical-notes-v1` (apuntes).
- **Regla anti-pérdida:** si hay cambios sin subir (`sophia_space_dirty`), lo local gana y se sube después. Si no, se aplica lo de la nube.
- Al traer la nube, las tareas manuales se conservan: solo se agregan las que no existen.
- Cartas: espacio `sophia-cartas-space-2026`, campo `cartas-sorpresa-v1`. Dispositivos: campo `dispositivos-activos-v1` (máximo 20).

### Documentos de `spaces` agregados después
| Documento | Qué guarda | Nota |
|---|---|---|
| `sophia-fuentes-v1` | Fuentes de Cinnabot, incluido el lector (`lector-v1`) | [[Fuentes de Cinnabot]] |
| `sophia-lector-anotaciones-v1` · `sophia-lector-tablero-v1` | Subrayados, notas y tablero del Lector, compartidos | [[Lector comparado]] |
| `sophia-cuadernos-indice-v1` · `sophia-cuaderno-p-<id>` | Cuadernos: materias, apuntes y páginas | [[Cuadernos (tablero)]] |
| `sophia-preguntas-indice-v1` · `sophia-banco-<id>` · `sophia-preguntas-resultados-v1` | Bancos de preguntas y resultados de Sophia | [[Sección Preguntas]] |
| `sophia-portal-ajustes-v1` | Botones del menú ocultos y si el encabezado se esconde solo | [[Diseño, menú y atajos]] |
| `sophia-semestre-v1` · `sophia-semestre-estudio-v1` | Mi semestre (materias, clases, evaluaciones, recordatorios) y lo que Cinnabot preparó por examen | [[Mi semestre]] |
| `sophia-cinnabot-conversaciones-v1` · `sophia-cinnabot-memoria-v1` | Últimas 300 preguntas de Sophia (recortadas) y lo que Cinnabot aprendió (solo estudio) | [[Cinnabot aprende de Sophia]] |
| `sophia-respaldos-indice-v1` · `zz-respaldo-<fecha>-p<n>` | Respaldos comprimidos | [[Respaldos]] |
| `sophia-cartas-space-2026` | Cartas (`cartas-sorpresa-v1`, `cartas-borradas-v1`) y dispositivos (`dispositivos-activos-v1`) | [[Cartas de Ale]] |

En el servidor (Discord y voz) se leen por **Firestore REST** (`src/shared/sophiaData.ts`), igual que en los respaldos.

### Colecciones de `promedio-c6830`
`perfiles`, `evaluaciones`, `custom_evals`, `hidden_evals`, `custom_ramos`, `hidden_ramos`, `orden_evaluaciones`.

### Netlify Blobs: almacén «biblioteca»
- Archivos de la [[Biblioteca de documentos]] (trozos de hasta 3,5 MB + `index.json`) e imágenes de los cuadernos.
- Límites: 60 MB por archivo y 3 GB en total.
- ⚠️ No entra en los respaldos.

### Cloudflare Pages: `apps/`
Las apps y sus fuentes (`apps/fuentes/*.json`). Los PDF del lector están en `apps/lector/pdfs/`. **Todo es público.**

### Claves en el navegador (localStorage)
| Clave | Contenido |
|---|---|
| `sophia_profile_v5` | Perfil |
| `sophia_subjects_v5` | Ramos y evaluaciones (portal) |
| `sophia_schedule_v5` | Horario |
| `sophia_notes_v5` | Apuntes |
| `sophia_library_v5` | Biblioteca |
| `sophia_sessions_v5` | Sesiones de Cinnabot |
| `sophia_weekly_tasks_v5` | Tareas semanales |
| `sophia_calendar_notes_v5` | Notas del calendario |
| `nube-space-code` | Código del espacio |
| `sophia_space_dirty` / `sophia_local_updated_at` | Control de sincronización |
| `sophia_last_tab` | Última pestaña |
| `sophia_pomodoro_v2` | Estado del Pomodoro |
| `sophia_theme` | Tema |
| `sophia_share_presence` / `sophia_presence_notice_v1` | Actividad compartida |
| `sophia_portal_device_id`, `sophia_portal_visits`, `sophia_portal_first_seen` | Dispositivo |
| `sophia_cartas_guardadas_v2` | Cartas (copia local) |
| `currentProfileId` | Perfil activo en `semestre.html` |
| `sophia_groq_api_key`, `sophia_gemini_api_key`, `sophia_gemini_api_key_secondary`, `sophia_openrouter_api_key` | Claves de IA del navegador |
| `g_drive_token`, `g_drive_user_email`, `g_tasks_token` | Google Drive / Tasks |
| `spotify_access_token`, `spotify_token_expiry`, `spotify_code_verifier` | Spotify |


Además: el avance de cada banco de preguntas (por ejemplo, `fisiopato-banco2-v1`), la voz elegida en cada lugar, el modo de voz, el token de GitHub del panel de apps y las conversaciones por app.

## Quién ve qué
- Ale y Sophia comparten la nube: horario, apuntes, cuadernos, lector y cartas.
- Sophia decide si comparte su actividad ([[Panel de Ale y actividad compartida]]).
- Los datos de Sophia son personales: no se copian a logs, issues ni respuestas públicas.
