---
tags: [portal-sophia, historial]
version: 2.0.0
actualizado: 2026-11-05
---
↑ [[Historial completo]]
> [!warning] Documentación completa del 5 de noviembre de 2026 (versión 2.0), en una sola nota.
> Cada sección ya está copiada en su nota del árbol (Horario, Calculadora, Cinnabot, etc.), junto con lo que cambió después. Se deja aquí como registro.


# 🌸 Portal Médico Sophia — Documentación completa

> [!note] Respaldo
> Esta es la versión en una sola nota. La versión dividida para la vista gráfica empieza en [[00 Inicio|Inicio]].

> [!abstract] En una frase
> Portal web de estudio de medicina hecho para Sophia, con estética **Cinnamoroll** y **liquid glass**: horario, notas y promedios, apuntes, biblioteca médica, tutor de IA (**Cinnabot**), Pomodoro, música, cartas sorpresa y un panel secreto. Funciona en laptop, tablet y teléfono, se publica en **Netlify** y también se compila como **APK de Android**.

> [!info] Estado al 5 de noviembre de 2026
> - Versión **2.0.0**, reconstruida desde el sitio publicado (el código original se había perdido).
> - Probado con servicios **simulados**. Falta probar con las cuentas reales: Firebase, Google, Spotify, Europe PMC y MedlinePlus.
> - APK compilado con éxito en GitHub Actions, sin probar todavía en un dispositivo.

---

## 📑 Índice
1. 1. Dónde vive el proyecto
2. 2. Tecnología
3. 3. Diseño y navegación
4. 4. Pestañas del portal
5. 5. Funciones globales
6. 6. Páginas HTML independientes
7. [[Datos y nube]]
8. 8. Inteligencia artificial
9. [[Biblioteca médica pública]]
10. 10. Servidor, despliegue y pruebas
11. 11. App de Android (APK)
12. 12. Seguridad y privacidad
13. 13. Historial de cambios
14. [[Ideas sueltas]]
15. 15. Ideas futuras
16. 16. Mapa de archivos

---

## 1. Dónde vive el proyecto

| Qué | Dónde |
|---|---|
| Proyecto actual (v2) | `C:\Users\Alkaa\Downloads\untitled\portal-sophia-v2` |
| Repositorio GitHub (privado) | `Alka-afk/portal-sophia`, rama `main` |
| Código original recuperado | `C:\Users\Alkaa\Downloads\untitled` (incluye `_respaldo_original` y `servidor-ia-gratis`) |
| Sitio publicado antiguo (descarga de Netlify) | `C:\Users\Alkaa\Downloads\deploy-6a94a46f17fd480cb3beda69` |
| Hub externo enlazado ("Hub Sophh", en construcción) | https://hubsophh.netlify.app |
| Guías dentro del proyecto | `README.md`, `CAMBIOS.md`, `APK.md` |

> [!warning] La copia buena del flujo de GitHub es la del repositorio
> La copia local de `.github\workflows\android-apk.yml` es la versión antigua (todavía usa `android-actions/setup-android`, que falla). La corregida está solo en GitHub.

---

## 2. Tecnología

- **Interfaz:** React 19 + TypeScript + Vite 6.
- **Estilos:** Tailwind CSS v4 (modo oscuro con la clase `.dark`) y un sistema de diseño propio en `src/index.css` y `src/theme-tokens.css`.
- **Animaciones:** `motion/react` (píldoras que se deslizan con `layoutId`, entradas escalonadas).
- **Contenido:** `react-markdown` + `remark-gfm` (tablas), `remark-math` + `rehype-katex` (fórmulas LaTeX), `mermaid` (diagramas).
- **Archivos:** `mammoth` (Word .docx). Los PDF se envían a la IA en base64 y las imágenes se comprimen a JPEG.
- **Datos:** Firebase (Auth + Firestore) en **3 proyectos** distintos. Detalle en [[Datos y nube]].
- **Servidor:** Express (`server.ts` + `server/app.ts`). En Netlify corre como función con `serverless-http`.
- **Efectos:** `canvas-confetti`, sonido de alarma (`src/lib/audio.ts`).
- **Android:** Capacitor 8.
- **Pruebas:** `tsx` (pruebas propias, sin framework).

---

## 3. Diseño y navegación

### Estilo visual
- **Paleta Cinnamoroll:** celeste `#4db6f2` (marca) y rosado `#ff9ac7` (rubor), sobre un cielo celeste→rosa.
- **Cielo animado (`SkyDecor`):** nubes que flotan y, en modo oscuro, cielo nocturno con estrellas. Solo anima `transform` y `opacity`, para no gastar rendimiento.
- **Liquid glass:** tarjetas de cristal con desenfoque, saturación, borde de luz degradado, brillo interior y un reflejo que sigue al cursor (solo con ratón). Clases: `.liquid-glass`, `.liquid-glass-subtle`, `.liquid-glass-interactive`, `.materia-card`, `.glass-pill-btn`, `.input-soft`.
- **Sombras por capas:** `--shadow-sm`, `--shadow-md`, `--shadow-lg`.
- **Animaciones utilitarias:** `.stagger` (entrada escalonada), `.skeleton` (carga con brillo), `.float-animation`, `.lib-aurora` (aurora de la biblioteca), `.lib-gradient-text` (texto degradado animado).
- **Accesibilidad:** respeta "reducir movimiento" y "reducir transparencia", enlace "Saltar al contenido", objetivos táctiles de 42–44 px y estilos de impresión.
- **Tipografías:** Baloo 2 (títulos), Nunito / Nunito Sans (texto) e iconos Material Symbols. Se cargan desde Google Fonts, así que sin internet los iconos aparecen como texto.

### Tema claro / oscuro
- Botón de tema con 3 modos: **claro / oscuro / sistema**. Se guarda en `sophia_theme`.
- Un script en `index.html` aplica el tema **antes** de pintar la página, así no hay parpadeo blanco.
- `horario.html` y `semestre.html` siguen el mismo tema, también cuando cambia en otra pestaña.

### Navegación adaptable (`Sidebar.tsx`)
| Pantalla | Navegación |
|---|---|
| ≥ 1280 px (laptop grande) | Barra lateral completa: avatar, saludo, secciones agrupadas (Estudio / Aprender / Yo), tarjeta de Spotify, Inspiración, iniciar o cerrar sesión |
| 768–1279 px (tablet horizontal, laptop chica) | Riel de iconos de 5.5 rem |
| < 768 px (tablet vertical, teléfono) | Dock inferior |

**Las 7 pestañas, en orden:** Hub Central · Horario Escolar · Calculadora de Notas · Asistente Cinnabot · Biblioteca · Apuntes Médicos · Mi Perfil.
- La última pestaña abierta se recuerda (`sophia_last_tab`).
- Las pestañas se cargan bajo demanda, con un esqueleto mientras cargan y un **ErrorBoundary** por si algo falla.

### Barra superior (en `App.tsx`)
- Título "Portal Médico **Sophia :)**" y subtítulo "Cinnamoroll Medical Scholar 🌸".
- Indicador verde **"Actividad compartida"** (ver [[Panel de Ale y actividad compartida]]).
- Botón **Buscar** (abre la paleta de comandos), botón **Carta Especial** (solo si hay carta hoy), **Pomodoro** rápido y cambio de tema.

### Atajos de teclado
| Atajo | Acción |
|---|---|
| `Ctrl+K` / `⌘K` | Paleta de comandos |
| `Alt+1` … `Alt+7` | Ir a cada pestaña |
| `Ctrl+Shift+S` o `Ctrl+Alt+M` | Abrir el panel secreto |
| `novio()` en la consola | Abrir el panel secreto |
| `Esc` | Cerrar la paleta o los modales |

### Paleta de comandos (`CommandPalette.tsx`)
- Busca apuntes, tareas, clases y sesiones de Cinnabot.
- Comandos: ir a cada pestaña, iniciar / pausar / abrir Pomodoro, inspiración del día, modo claro / oscuro, conectar Google Tasks, iniciar o cerrar sesión con Google.

### Notificaciones
- Toasts propios (`lib/toast.ts` + `Toaster.tsx`) de tipo éxito, error e información. Reemplazaron 16 `alert()` que bloqueaban la página.

---

## 4. Pestañas del portal

### 4.1 🏠 Hub Central (`HubCentral.tsx`)
- Saludo y avatar de Sophia, con el **semestre activo**.
- **Inspiración diaria** (abre la ventana de inspiración).
- Tarjeta **Tutor IA Cinnabot**.
- **Pomodoro Clínico** integrado: ±1 minuto, reiniciar y saltar fase.
- **Rendimiento global**: promedio actual con acceso a la Calculadora.
- Accesos rápidos: Horario, Apuntes (LADME y Fisiología), Calculadora (simular la nota mínima, escala 5.0), Biblioteca (PubMed y archivos).
- **Lista de metas y tareas**:
  - Modo "Conectado con Google ✨" o "Modo Nube Local Sophia 🌸".
  - Agregar, completar y eliminar tareas, sincronizar con Google Tasks y elegir la cuenta de Google.
- Botón **"Abrir Hub Sophh"** (sitio externo, con aviso de que está en construcción).

### 4.2 📅 Horario Escolar (`HorarioEscolar.tsx`)
- **Grilla semanal proporcional:** cada clase ocupa su franja real. Por ejemplo, 14:00–18:00 ocupa 4 horas.
- El día de hoy se marca con "HOY".
- Encabezado del semestre: "🇨🇴 Semestre 2026-2 • Medicina Pediátrica", zona horaria de Colombia (UTC-5, `America/Bogota`).
- **Estado en vivo:** "En clase ahora" con la hora de término, barra de progreso y tiempo restante; si no, la próxima clase de hoy o "¡Clases de hoy finalizadas!".
- **Progreso del semestre:** nombre, fechas de inicio y fin, porcentaje y días restantes, editables en "Configurar Semestre". Estados: "Próximo a iniciar ⏳" y "¡Semestre finalizado! 🎉".
- **Agregar o editar clase**, con estos campos:
  - Nombre del ramo y materia base (Semiología, Farmacología, Biología Molecular, Fisiología, Pediatría, Patología u Otra).
  - Día y horas de inicio y fin (HH:MM).
  - Ubicación o aula.
  - Modalidad: clase magistral, laboratorio, práctica clínica / hospital, sesión de estudio o examen / evaluación.
  - Color del bloque e ícono.
- **Restablecer a 14 clases** (el horario predeterminado de Sophia).
- **Subir horario (.html o JSON):** importa clases desde el archivo `horario.html`.
- **Exportar .ICS** para Google Calendar o Apple Calendar. Usa hora local, escapa los caracteres especiales y respeta el formato.
- **Código Nube (Firebase):** el mismo código en el celular, la tablet y el computador; permite subir el horario a la nube y descargarlo.
- **Mi Calendario mensual:** notas y recordatorios por día, con hora y repetición (no se repite, diario, semanal o mensual), "Recordarme en esta pestaña", marcar como completado y eliminar.
- **Próximos recordatorios** (uno por semana).
- **Esta semana:** metas y tareas semanales ("Prioridad Semanal 🌸"), con sugerencias rápidas.
- Botón **"Ver horario.html 📅"**, que cambia a la vista del `horario.html` original dentro del portal.
- Botón ❤️ con un **mensaje cariñoso** aleatorio.

> [!note] Horario predeterminado (14 clases)
> - **Lunes:** Semiología Práctica 06–08 · Farmacología Teoría 09–11 · Biología Molecular 11–13 · Fisiología Teoría 14–18
> - **Martes:** Biología Molecular Laboratorio 07–09 · Fisiología Teoría 2 13–18
> - **Miércoles:** Semiología Práctica 06–08 · Farmacología Teoría 09–11 · Fisiología Teoría 14–18
> - **Jueves:** Semiología Práctica 06–08 · Fisiología Práctica 14–16
> - **Viernes:** Semiología Práctica 06–08 · Biología Molecular 10–12 · Fisiología Teoría 14–18

### 4.3 🧮 Calculadora de Notas (`CalculadoraNotas.tsx` + `EvaluacionRow.tsx`)
- Escala chilena/colombiana **1.0–5.0**.
- **Perfiles** (varias personas): crear un perfil con nombre y emoji, y marcar cuál está activo.
- **Ramos:** crear y eliminar ramos del perfil.
- **Evaluaciones:** por cada una se ve nota, peso (%) y ponderación. Se pueden agregar, eliminar y reordenar (subir / bajar).
- **Totales por ramo:** peso total configurado, % evaluado, nota final acumulada y **promedio actual**.
- **Sincronización en vivo con Firestore** (proyecto `promedio-c6830`), con un botón "Sincronizar BD" para forzar la actualización.
- Botón **"Ver semestre.html 🌸"**: abre la vista interactiva de `semestre.html` dentro del portal.
- Comparte los datos con `semestre.html`: lo que se cambia en una aparece en la otra.

### 4.4 🤖 Asistente Cinnabot (`AsistenteCinnabot.tsx` + `ChatMessage.tsx`)
- **Sesiones de repaso:** varias conversaciones por tema ("Nuevo Tema de Estudio"). El panel se puede mostrar u ocultar para leer a pantalla completa, y cada sesión se puede eliminar.
- **Chat:** responde con Markdown, tablas, fórmulas LaTeX (KaTeX) y diagramas Mermaid. Cada respuesta tiene botones **Copiar** y **Verificar Respuesta**.
- **Archivos adjuntos:** Word (.docx), PDF, texto (txt, md, csv, json, rtf…) o fotos de clase. También se puede **pegar con Ctrl+V**.
- **Consultar un apunte:** se adjunta un apunte del Cuaderno Clínico y se pregunta solo sobre él, para gastar menos.
- **Acciones rápidas:**
  - Generar ilustración IA, con imágenes gratuitas de Pollinations (modelo FLUX).
  - Generar flashcards.
  - Mnemotecnia.
  - Caso clínico pediátrico.
  - Sugerencias como "Triángulo TEP y Caso Clínico" y "Dosis Ponderal y LADME".
- **📝 Test Clínico IA:**
  - Tres tamaños: Repaso rápido (10, ~5 min), Examen estándar (20, ~15 min) y Simulador completo (30, ~25 min).
  - Casos clínicos con 4 opciones, armados a partir de la conversación de la sesión.
  - Nota de **1.0 a 5.0** con mensaje según el desempeño, desglose de aciertos y, para cada error, tu respuesta, la correcta y la justificación médica.
  - Botones "+10 preguntas" y "Nuevo test".
  - **"Crear Apunte con Puntos a Reforzar"**: guarda lo que falló como un apunte nuevo.
- Las imágenes adjuntas o generadas se pueden ampliar y abrir en HD.

### 4.5 📚 Biblioteca (`BibliotecaMaterial.tsx` + `BibliotecaPublica.tsx`)
Tiene una cabecera de cristal con aurora animada, el botón "Subir PDF / archivo" y **3 sub-pestañas** con una píldora que se desliza:

**a) Mis documentos**
- Tarjetas por especialidad: Anatomía (Atlas & Cortes), Farmacología (Guías & LADME), Patología (Biopsias & H&E), Clínica Médica (Semiología) y Pediatría (Dosis & TEP).
- Buscador por título o materia y filtros por categoría.
- Por cada documento: **Leer**, **Preguntar a Cinnabot**, **Eliminar**.
- Subir un documento con título, categoría, tamaño y descripción.
- Lector integrado (ver [[Ideas sueltas]]).

**b) Biblioteca pública** (detalle en [[Biblioteca médica pública]])
- Europe PMC + MedlinePlus en español, con estantes por especialidad, aviso cuando algo está en inglés y botón **"Resumir en español"**.

**c) Google Drive**
- "Google Drive Médico de Sophia 🌸", en modo conectado o "Modo Local / Desconectado".
- Vincular Drive real (OAuth), cambiar de cuenta, crear carpetas y subir archivos reales a Drive.
- Filtros por carpeta. Carpetas de ejemplo: Libros Médicos, Pediatría & Guías, Farmacología & LADME, Exámenes & Prácticas.
- Por archivo: Preguntar a Cinnabot, Abrir en Drive, Importar a Mis documentos y Quitar de la vista.
- Archivos de ejemplo: Harrison, Nelson, Goodman & Gilman.

### 4.6 📝 Apuntes Médicos — "Cuaderno Clínico" (`ApuntesMedicos.tsx`)
- **Crear un apunte manual:** título, asignatura, carpeta y contenido (Markdown + LaTeX). Se pueden adjuntar fotos, Word, TXT o PDF y **transcribirlos con IA**.
- **"✨ 1 Apunte IA"**: genera una guía clínica completa de 1 página, con tablas y mnemotecnias, a partir de un subtema. Sugerencias: Soplos cardíacos, Diuréticos y fisiología renal, TEP, Asma y broncodilatadores.
- **"📂 Subir lote de PDFs / Carpeta"**: cada PDF o Word se transcribe en su propio apunte dentro de una carpeta nueva, con su estado (pendiente / IA… / listo / error).
- **Carpetas temáticas:** crear, asignar o mover apuntes, y eliminar una carpeta junto con sus apuntes.
- Buscador por tema, carpeta o tag. Se puede marcar ⭐ favorito y eliminar.
- **Modo de lectura a pantalla completa** ("Modo Estudio Inmersivo").
- **Modo edición** de texto, con Markdown y LaTeX.
- **"Potenciar Apunte con Cinnabot IA"**: resumen ejecutivo, mnemotecnias o tabla comparativa.
- Visor de PDF y de imágenes ampliadas.

### 4.7 👤 Mi Perfil (`MiPerfil.tsx`)
- Foto de perfil a elegir entre `cinna.gif`, `cinna2.gif` o una URL.
- Nombre, nivel (por ejemplo "Estudiante MS2"), semestre, hospital / sede, biografía, email y teléfono / WhatsApp.
- **Contacto profesional** y **Descargar CV Médico**.
- **Mis valores y principios:** tarjetas con título, descripción, ícono y color (por defecto Empatía, Ética, Excelencia).
- **Trayectoria académica y clínica:** línea de tiempo con cargo, período, institución, descripción y estilo (por defecto MS2 Ciclo Básico-Clínico y MS1 Ciencias Biomédicas).
- Modo **"Personalizar secciones"** para agregar, editar o eliminar valores y etapas.
- **Ajustes de IA** (`AiSettingsCard.tsx`):
  - Claves de Groq (recomendada), Gemini y OpenRouter, que se guardan solo en ese navegador.
  - "Guardar y probar" verifica cada clave e indica si el servidor del portal está conectado o si funciona en modo navegador.
- **Compartir mi actividad con Ale** (`PresenceCard.tsx`): interruptor (ver [[Panel de Ale y actividad compartida]]).

> [!note] Perfil por defecto
> Sophia Ruiz · "Semestre 4 / Pre-Clínico Pediátrico" · Facultad de Medicina, Universidad Nacional · Hospital Infantil Universitario.

---

## 5. Funciones globales

### Pomodoro Clínico
- Fases: **Foco 25 min**, **Descanso corto 5 min** y **Descanso largo 15 min**, este último **cada 4 focos**.
- Funciona con marcas de tiempo, así que no se desfasa en segundo plano y sobrevive a recargas (`sophia_pomodoro_v2`).
- Elegir la materia, ±1 minuto, reiniciar, saltar fase y contador de pomodoros completados.
- Suena una alarma al terminar.
- Disponible en el Hub, en el mini Pomodoro de la barra superior y en el modal grande "Pomodoro Clínico 🌸".

### Inspiración diaria (`InspirationModal.tsx`)
- Frases cariñosas aleatorias ("TE QUIEROOO", "ME ENCANTASS", "TE ADOROO", "TE AMOO"), con botones "¡A darlo todo! ✨" y "no te amo!" (es un chiste), y confeti.
- **Saludos dulces** al abrir el portal ("¡Buen día, Dra. Sophia!", "¡Mucho éxito en la unii!", etc.).

### Cartas sorpresa (`SurpriseLetterModal.tsx` + `lib/cartas.ts`)
- Ale programa cartas con fecha de inicio y de fin (pueden durar varios días), título, mensaje, firma (por defecto "Ale ❤️"), ícono y animación.
  - Íconos: carta de amor, flor, medicina / examen, cumpleaños, corazón brillante, motivación.
  - Animaciones: lluvia de corazones, flores pastel, estrellas doradas o confeti.
- El día que corresponde aparece el botón **"Carta Especial"** y se abre la carta: "📅 Mensaje Especial", "Con todo mi amor:".
- Se guarda como leída. Se sincroniza en Firestore (`mensajes_sorpresa`), en el espacio REST `sophia-cartas-space-2026` y en una copia local.

### Música (`SpotifyPlayer.tsx` + `lib/spotify.ts`)
- "Spotify Música de Estudio": se conecta con OAuth PKCE.
- Muestra la canción actual con su progreso, play/pausa, anterior y siguiente.
- Para reproducir, Spotify tiene que estar abierto en algún dispositivo.

### Inicio de sesión con Google (Firebase Auth)
- Ventana emergente de Google. Toma nombre, email y foto para el perfil.
- Respaldo del perfil, ramos, horario, apuntes, biblioteca y sesiones en `users/{uid}`, solo si la nube es más nueva que lo local.
- Si el dominio no está autorizado, avisa que hay que agregarlo en Firebase → Authentication → Authorized domains.

### Google Tasks (`lib/googleTasks.ts`)
- Conecta con OAuth y lista, crea, completa y elimina tareas.
- `syncExamToTasks`: convierte exámenes en tareas, validando la fecha.

### Actividad compartida
- **Activada por defecto**, pero siempre visible para Sophia:
  - Indicador verde "Actividad compartida" arriba (en pantallas pequeñas, solo el punto). Al tocarlo lleva a Mi Perfil.
  - Aviso la primera vez que entra (`sophia_presence_notice_v1`).
  - Interruptor en Mi Perfil para apagarla (`sophia_share_presence` = `"0"`).
- Qué registra: dispositivo (sistema operativo y navegador), tamaño de pantalla, zona horaria, pestaña actual, última conexión, primera visita y número de visitas.
- **No** incluye apuntes ni notas.
- Se actualiza al cambiar de pestaña y cada 45 s.

### Panel secreto de Ale (`SecretAdminPanel.tsx`)
- Se abre con `Ctrl+Shift+S`, `Ctrl+Alt+M` o `novio()` en la consola.
- Protegido con **PIN**. El código guarda solo su huella SHA-256, nunca el PIN; se puede cambiar con `VITE_ADMIN_PIN_HASH`.
- **Pestaña 📡 Actividad (la que abre por defecto):**
  - Estado: en línea ahora o sin conexión.
  - En qué sección está Sophia o cuándo fue la última actividad.
  - Número de dispositivos y una tarjeta por cada uno (sección, visitas, pantalla, zona). Los "hace X min" se actualizan solos.
- **Pestaña 💌 Cartas:** escribir, editar, previsualizar y eliminar cartas.
  - Estados de cada carta: Leído ✅, Activo hoy 📬, Programado ⏳ o Pasado 📁.
  - Se puede marcar como leída o no leída.

---

## 6. Páginas HTML independientes
Viven en `public/` y funcionan solas o **dentro del portal**. Dentro del portal ocultan la mascota grande y su propio botón de tema (clase `.embedded`).

### `horario.html` — "Horario Sophia ☁️"
- Rediseño propio: estado actual, clases de hoy, vistas Semana / Mes / Calendario y navegación por mes.
- Duración y "en curso" de cada clase. Muestra "Sin clases hoy 🌸 ¡Día libre!" cuando corresponde.
- Comparte el tema `sophia_theme`.

### `semestre.html` — "Notas Sophiaa"
- Página original de notas con perfiles, ramos y evaluaciones. Se pueden **arrastrar para reordenar** (SortableJS).
- Usa Firebase directo desde el CDN (proyecto `promedio-c6830`).
- **Plan de estudios base:** Bioquímica, Anatomía, Histoembriología y Lengua y cultura, cada una con sus evaluaciones y pesos.
  - Bioquímica: 4 parciales de 20 %, quizzes 1–4 de 3 %, quiz 5 de 6 % y seminario de 8 %.
- Rediseño v2: cielo y cristal, Baloo 2, campos más grandes para tablet, tarjetas de 1 a 3 columnas y modo oscuro sincronizado.
- Ícono de pestaña: `chococat.ico`.

---

## 7. Datos y sincronización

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

### Colecciones de `promedio-c6830`
`perfiles`, `evaluaciones`, `custom_evals`, `hidden_evals`, `custom_ramos`, `hidden_ramos`, `orden_evaluaciones`.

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

---

## 8. Inteligencia artificial

> [!tip] Idea central
> Todo usa **IAs gratuitas de bajo consumo**, y si una se queda sin cuota, salta sola a la siguiente. El mismo código corre en el **servidor** (local o Netlify) y en el **navegador** (con las claves de Mi Perfil o las incluidas al compilar).

### Proveedores y orden
1. **Groq** (recomendada: rápida, sin tarjeta, no entrena con tus datos).
2. **Google Gemini** (PDF, imágenes y documentos grandes).
3. **OpenRouter** (último recurso, modelos `:free`, unos 50 pedidos al día).

### Modelos (se cambian sin tocar código con las variables `*_MODEL_*`)
| Proveedor | Rápido | Inteligente | Visión |
|---|---|---|---|
| Groq | `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` → `openai/gpt-oss-120b` | `openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `qwen/qwen3.8-27b` | `meta-llama/llama-4-scout-17b-16e-instruct` |
| Gemini | `gemini-2.5-flash-lite` | `gemini-2.5-flash` | — |
| OpenRouter | `openrouter/free` | `openrouter/free` | — |

> [!info] Cuotas gratis de Groq (consultado en noviembre de 2026)
> Para gpt-oss-120b, gpt-oss-20b y qwen3.8-27b: **30 pedidos/min, 1 000/día, 8 000 tokens/min y 200 000 tokens/día, por modelo**. Por eso se usa primero el más liviano y el razonamiento en "bajo". Los modelos llama-3.3-70b y llama-3.1-8b fueron retirados en agosto de 2026.

### Reglas de funcionamiento
- **Enrutado por tamaño:** los PDF y los textos grandes (más de `GROQ_MAX_INPUT_TOKENS`, 5 000 por defecto) van directo a Gemini.
- **Enfriamiento automático:**
  - Modelo retirado (404): se salta por 6 h.
  - Cuota agotada (429): se salta ese modelo en esa clave.
  - Clave inválida (401/403): se salta la clave por 1 h.
  - Servicio caído (5xx): se salta por 20 s.
- **Razonamiento** (`reasoning_effort` en gpt-oss): bajo en el chat normal y alto en "pensamiento profundo".
- **Caché:** hasta 300 respuestas. Las traducciones de búsqueda se guardan 7 días y los resúmenes de artículos, 14 días.
- **Límite por IP** en el servidor: 80 pedidos cada 10 min (`AI_RATE_LIMIT`). Timeout de 45 s.
- **Prompt compacto** para Groq y prompt completo para Gemini.

### Tareas de IA (`src/shared/ai/tasks.ts`) y sus rutas
| Tarea | Ruta del servidor |
|---|---|
| Chat de Cinnabot | `POST /api/gemini/chat` |
| Flashcards | `POST /api/gemini/flashcards` |
| Quiz | `POST /api/gemini/quiz` |
| Examen completo (en lotes de 5) | `POST /api/gemini/comprehensive-test` |
| Transcribir fotos y documentos a apunte | `POST /api/gemini/transcribe-note-images` |
| Ilustración médica (Pollinations, gratis) | `POST /api/gemini/generate-image` |
| Apunte completo de 1 página | `POST /api/gemini/generate-full-note` |
| Mejorar apunte (resumen / mnemotecnia / tabla) | `POST /api/gemini/enhance-note` |
| Búsqueda en PubMed con traducción | `GET /api/medical/pubmed-search` |
| Biblioteca pública | `GET /api/library/search` |
| Resumir artículo en español | `POST /api/library/summarize` |
| Estado | `GET /api/health`, `GET /api/ai/status` |

### Personalidad de Cinnabot (`prompts.ts`)
- Tutor médico **dulce, empático y riguroso** para la "Dra. Sophia Ruiz" (pediatría, semiología, fisiología, farmacología).
- Siempre usa LaTeX en las fórmulas, tablas para comparar, subtítulos, negritas y "💡 Perla Clínica".
- Analiza imágenes por pasos: hallazgos → concepto → mecanismo → perlas.
- Inserta ilustraciones generadas y nunca usa arte ASCII.
- Al leer documentos, los revisa completos y los reescribe de forma concisa y fácil de memorizar.

### Claves de IA: dónde van
- **Servidor:** `.env` (`GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`…). Nunca se publican.
- **Navegador:** Mi Perfil → Ajustes de IA.
- **Incluida al compilar:** `VITE_GROQ_API_KEY` en `.env` o como secreto de GitHub para el APK. ⚠️ Queda visible dentro del JavaScript.

---

## 9. Biblioteca pública de medicina
Archivos: `src/shared/library.ts` (datos) y `src/components/BibliotecaPublica.tsx` (interfaz).

- **Fuentes gratuitas, sin clave:**
  - **Europe PMC:** artículos de PubMed/MEDLINE y PubMed Central.
  - **MedlinePlus (NIH):** temas de salud en español.
- **Estantes por especialidad** que se cargan al hacerse visibles: Pediatría, Cardiología, Farmacología, Infecciones y sepsis, Medicina interna y Temas de salud (MedlinePlus).
- **Filtros:** idioma (🇪🇸 Español por defecto, 🌍 Todos o 🇬🇧 Inglés), solo texto completo gratis y orden (relevancia, más recientes o más citados).
- **Búsquedas rápidas:** Soplos cardíacos, Sepsis, Farmacocinética, Diabetes tipo 2, Apendicitis, Anemia, Hipertensión arterial, Asma. Además, el botón **Sorpréndeme**.
- **Aviso de inglés:**
  - Se mira el idioma del **resumen**, porque muchas revistas hispanas lo publican en inglés.
  - Cada resultado en inglés lleva etiqueta 🇬🇧 y un aviso en la tarjeta, y al buscar aparecen un aviso general y una notificación.
- **"Resumir en español"** con la IA:
  - Entrega título en español, resumen, 3–5 puntos clave, por qué importa y nivel de evidencia.
  - Traduce lo que está en inglés y no inventa: usa solo el texto público.
  - Si el resultado no trae resumen, lo dice (error 422).
- Si escribes en inglés con el filtro en español, traduce tu búsqueda (una llamada corta, en caché).
- **Guardar** en Mis documentos, con el resumen incluido si ya lo pediste.
- Enlaces a "Leer completo", "PDF" y la ficha del artículo.
- Caché de 30 minutos por consulta.
- ⚠️ **MedlinePlus solo funciona con servidor** (`npm run dev`, Netlify o el APK con `API_BASE`), porque no admite consultas directas desde el navegador.
- Al pie de la página se citan las fuentes, como pide MedlinePlus.

---

## 10. Servidor, despliegue y pruebas

### Comandos (`package.json`)
| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local (Express + Vite), normalmente en el puerto 3000 |
| `npm run build:web` | Compila solo la web en `dist/` (**el que usa Netlify**) |
| `npm run build` | Web + servidor (`server-dist/server.cjs`) para correrlo en tu PC |
| `npm start` | Corre el servidor compilado |
| `npm run lint` | Revisión de tipos (`tsc --noEmit`) |
| `npm test` | Pruebas de IA (16) y de biblioteca (15) |

### Netlify (`netlify.toml`)
- Build: `npm run build:web`, publica `dist`, funciones en `netlify/functions` (`api.ts` con esbuild).
- Redirecciones: `/api/*` → `/.netlify/functions/api/api/:splat`, y todo lo demás → `index.html` (SPA).
- **Forma recomendada de publicar:** conectar el repositorio de GitHub en Netlify y poner `GROQ_API_KEY` en *Site settings → Environment variables*. Arrastrar solo `dist` funciona, pero **sin** la función de IA ni MedlinePlus.

### Variables de entorno (`.env.example`)
- **Claves:** `GROQ_API_KEY`, `GEMINI_API_KEY`, `GEMINI_API_KEY_SECONDARY`, `GEMINI_API_KEY_BACKUP`, `GEMINI_API_KEYS`, `OPENROUTER_API_KEY`.
- **Ajustes:** `AI_PROVIDER_ORDER`, `AI_RATE_LIMIT`, `AI_TIMEOUT_MS`, `GROQ_MAX_INPUT_TOKENS`, `GROQ_MODEL_SMART` / `FAST` / `VISION`, `GEMINI_MODEL_SMART` / `FAST`, `OPENROUTER_MODEL`.
- **Para compilar:** `VITE_GROQ_API_KEY` (incluida en la web), `VITE_API_BASE` (servidor para el APK) y `VITE_ADMIN_PIN_HASH`.
- **Servidor:** `CORS_ORIGINS` (por defecto `https://localhost`, `http://localhost` y `capacitor://localhost`), `PORT` y `BODY_LIMIT` (30 MB).

### Pruebas (`test/`)
- `ai.test.ts`: proveedores simulados, cambio de proveedor, modelos retirados, cuotas por modelo, caché y límite por IP.
- `library.test.ts`: Europe PMC, MedlinePlus, detección de idioma, traducción de la búsqueda, caché, resumen, rutas del servidor y CORS.
- `netlify-fn.test.ts`: la función de Netlify responde.
- Para capturas sin internet: `vite.mock.config.ts` + `test/mocks/firestoreShim.ts` (Firestore simulado).

---

## 11. App de Android (APK)
- **Capacitor 8** (`capacitor.config.json`): id `cl.sophia.portal`, nombre "Portal Sophia", esquema `https`, mínimo Android 7 (API 24).
- **Ícono** generado desde `chococat.ico` en `android-resources/res`: clásico, redondo y adaptable, con fondo `#EAF6FF`.
- **Firma fija** (`android-resources/debug.keystore`), para instalar versiones nuevas encima sin perder datos.
- **GitHub Actions** (`.github/workflows/android-apk.yml`):
  - Se ejecuta al subir a `main` o con "Run workflow".
  - Pasos: Node 22 + JDK 21 → SDK de Android del ejecutor → `npm ci` → Capacitor → `npm run build:web` → `cap add android` → copiar íconos y firma → `gradlew assembleDebug`.
  - Resultado: el artefacto **`portal-sophia-apk`** (`app-debug.apk`, unos 6 MB).
- **Secretos de GitHub:** `GROQ_API_KEY` (la IA dentro del APK) y la variable opcional `API_BASE` (dirección de Netlify, necesaria para MedlinePlus).
- **Primera compilación exitosa:** 3 de noviembre de 2026 (ejecución 41698921976). Salió sin clave de Groq porque el secreto aún no existía.
- **Limitaciones:**
  - Necesita internet.
  - El inicio de sesión de Google (Drive, Tasks, login) y el de Spotify pueden fallar dentro de la app.
  - La clave queda dentro del APK.
- **Alternativa sin APK:** Chrome → ⋮ → "Instalar app".
- Guía paso a paso: `APK.md`.

---

## 12. Seguridad y privacidad
- [ ] **Revocar las claves de Gemini** que estaban escritas en el código original.
- [ ] **Reglas de seguridad de Firestore** en los 3 proyectos. No las revisé: si están abiertas, cualquiera con la configuración pública podría leer o escribir.
- La clave de Groq se pegó en el chat: si se filtra, revocarla en console.groq.com/keys.
- Las claves web de Firebase (`AIza…`) son públicas por diseño. La protección real son las reglas de Firestore.
- El PIN del panel secreto no está en el código (solo su huella SHA-256). Aun así, la protección real de las cartas son las reglas de Firestore.
- `.env` nunca se sube a GitHub (`.gitignore`). El repositorio es **privado**.
- La actividad compartida es visible para Sophia y se puede apagar.
- En el plan gratis de **Gemini**, Google puede usar los datos para mejorar sus productos. **Groq** no entrena con los datos.

---

## 13. Historial de cambios

> [!example]- v2.0 — reconstrucción y mejoras (noviembre 2026)
> - **Reconstrucción** completa desde el sitio publicado: separación en componentes, nombres legibles y colores convertidos a un sistema de temas.
> - **15 errores corregidos:**
>   - La nube podía pisar cambios locales.
>   - Guardados con datos desactualizados.
>   - Confeti en cada edición.
>   - Fechas inválidas en Tasks.
>   - Escapes de LaTeX rotos en el prompt.
>   - Faltaban límites, timeouts y caché en el servidor.
>   - PubMed gastaba 2 llamadas de IA por búsqueda.
>   - Se intentaba usar Imagen 3, que es de pago.
>   - `.env.local` no se leía.
>   - El archivo `.ics` era inválido.
>   - 16 `alert()` bloqueaban la página.
>   - El PIN estaba en texto plano.
>   - Entre otros.
> - **IA gratuita** con cambio automático de proveedor (Groq → Gemini → OpenRouter) y arreglo del modelo retirado de Groq.
> - **Diseño v2:** Cinnamoroll, liquid glass, cielo animado, barra lateral, riel y dock adaptables, paleta de comandos, atajos y modo oscuro completo.
> - **Rendimiento:** la carga inicial bajó de 3.2 MB a unos 1.25 MB (326 KB comprimido).
> - **semestre.html y horario.html** rediseñados, con tema sincronizado.
> - **Biblioteca pública** (Europe PMC + MedlinePlus) con aviso de inglés y resumen en español.
> - **Panel secreto** que abre en Actividad, y actividad compartida activada por defecto pero visible.
> - **Arreglo de Drive** en tablet vertical.
> - **Ícono** `chococat.ico`, y `apple-touch-icon.png` para la pantalla de inicio.
> - **Clave de Groq** incluida al compilar (`VITE_GROQ_API_KEY`).
> - **APK** con Capacitor y GitHub Actions, y repositorio privado en GitHub.

---

## 14. Pendientes y problemas conocidos
- [ ] Probar todo con servicios reales: Firebase, Google Drive / Tasks, Spotify, Europe PMC, MedlinePlus, resumen con IA y generación de imágenes.
- [ ] Crear el secreto `GROQ_API_KEY` en GitHub y recompilar el APK. Después, probarlo en la tablet.
- [ ] Publicar en Netlify conectando el repositorio y poner `GROQ_API_KEY` en sus variables de entorno.
- [ ] Reemplazar el `android-apk.yml` local por el del repositorio, o trabajar siempre desde el repositorio.
- [ ] Borrar el archivo suelto `env-example.new` de la carpeta del proyecto.
- [ ] Textos antiguos que todavía mencionan a Gemini: "Razonamiento Clínico Avanzado Gemini 3.6 Flash" (chat), "Procesando con Gemini 3.6 Flash…" (lote de PDFs), "Generar con Gemini IA" (apuntes), "Verifica tu API Key de Gemini" (error del chat) y "Gemini generará casos clínicos…" (test).
- [ ] El lector de "Mis documentos" muestra capítulos de ejemplo fijos ("Capítulos y Perlas de Estudio"), no el contenido real del archivo.
- [ ] La lista de Groq "rápido" aún incluye `llama-3.1-8b-instant`, que está retirado. Se salta solo, pero conviene quitarlo.
- [ ] Los íconos y las fuentes dependen de Google Fonts. Para usarlo sin internet (sobre todo en el APK), habría que incluirlos en el proyecto.
- [ ] Las mascotas: `cinna.gif` / `chococat.ico` muestran un gatito blanco con moño (no son Cinnamoroll ni Chococat). Cambiarlas si se quiere.
- [ ] `chococat.ico` pesa 270 KB. Se puede achicar a 32/48 px.
- [ ] Datos de ejemplo en Drive y en la Biblioteca (Harrison, Nelson, Goodman…).
- [ ] El "Hub Sophh" externo sigue en construcción.

---

## 15. Ideas futuras

### Cinnabot conectado a todas las páginas de estudio
**Objetivo:** que Cinnabot pueda consultar información y archivos de todas las páginas de estudio y diga de dónde sacó cada cosa.

1. **Fuentes conectadas:**
   - Las secciones del portal (horario, notas, apuntes, biblioteca, Drive) se leen directo.
   - Las páginas externas, como el visor de PDF, publican sus datos en un formato común: una colección de Firebase compartida o un `sophia-connect.json` ("soy la página X, tengo estos archivos y datos").
2. **Buscador local:** se cortan los PDF y apuntes en trozos y se buscan sin IA. Solo los 4–5 trozos más relevantes van a Cinnabot, para cuidar la cuota de Groq (8 000 tokens/min).
3. **Herramientas** (function calling, que soportan los modelos gratis de Groq):
   - "¿Qué clase tengo mañana?"
   - "¿Cuánto necesito en el parcial 3?"
   - "Busca en mis PDFs de farmacología…"
4. **Interfaz nueva:**
   - Panel de fuentes con interruptores.
   - Menciones al escribir: `@apuntes`, `@horario`, `@pdf-farmaco`.
   - Citas que se pueden tocar ("📄 Farmacología.pdf, pág. 42"), que llevan al lugar exacto.
   - Estado "buscó en 3 fuentes y encontró 5 fragmentos".

**Falta definir:**
- [ ] Qué otras páginas existen.
- [ ] Dónde guardan sus datos.
- [ ] Si los PDF son escaneados o tienen texto.
- [ ] Si esas páginas están en GitHub.

### Otras ideas
- Incluir las fuentes y los íconos en el proyecto, para que funcione sin internet.
- Notificaciones del Pomodoro y de los recordatorios en el APK.
- Repaso espaciado de flashcards (tipo Anki) dentro del portal.

---

## 16. Mapa de archivos
```
portal-sophia-v2/
├─ index.html                 ← tema antes de pintar, íconos (chococat.ico, apple-touch-icon)
├─ server.ts                  ← servidor local (Express + Vite)
├─ server/app.ts              ← rutas /api, límite por IP, CORS
├─ netlify/functions/api.ts   ← la misma app como función de Netlify
├─ netlify.toml               ← build, funciones, redirecciones
├─ capacitor.config.json      ← app Android
├─ android-resources/         ← íconos Android + firma fija
├─ .github/workflows/android-apk.yml ← compila el APK en GitHub
├─ public/
│  ├─ horario.html  · semestre.html
│  ├─ cinna.gif · cinna2.gif · chococat.ico · apple-touch-icon.png
│  └─ _redirects
├─ src/
│  ├─ main.tsx · App.tsx · index.css · theme-tokens.css · types.ts
│  ├─ context/AppContext.tsx  ← estado global, sincronización, Pomodoro, tareas, cartas, actividad
│  ├─ components/
│  │  ├─ Sidebar · SkyDecor · CommandPalette · ThemeToggle · Toaster · ErrorBoundary
│  │  ├─ HubCentral · HorarioEscolar · HorarioHtmlView · CalculadoraNotas · EvaluacionRow · SemestreHtmlView
│  │  ├─ AsistenteCinnabot · ChatMessage
│  │  ├─ BibliotecaMaterial · BibliotecaPublica
│  │  ├─ ApuntesMedicos · MiPerfil · AiSettingsCard · PresenceCard
│  │  ├─ PomodoroMini · PomodoroModal · SpotifyPlayer · InspirationModal
│  │  └─ SurpriseLetterModal · SecretAdminPanel
│  ├─ lib/
│  │  ├─ firebase.ts (hubsoph) · firebaseSpaceSync.ts (horario-dc8c8, ICS, importar horario)
│  │  ├─ promedioFirebase.ts (promedio-c6830) · cartas.ts · devices.ts
│  │  ├─ geminiClient.ts (fachada de IA, claves, servidor o navegador)
│  │  ├─ googleDrive.ts · googleTasks.ts · spotify.ts
│  │  ├─ fileExtract.ts · effects.ts · audio.ts · theme.ts · toast.ts · defaultData.ts
│  └─ shared/
│     ├─ ai/ai.ts (proveedores) · ai/tasks.ts (tareas) · ai/prompts.ts
│     └─ library.ts (Europe PMC + MedlinePlus + resumen)
└─ test/ ai.test.ts · library.test.ts · netlify-fn.test.ts · mocks/
```
