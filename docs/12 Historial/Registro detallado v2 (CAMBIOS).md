---
tags: [portal-sophia, historial]
---
↑ [[Historial completo]]
> [!note] Copia de `CAMBIOS.md` del repo: la reconstrucción v2 (hasta el 7 de noviembre de 2026), antes de los PR. Cada parte ya está repartida en su nota del árbol.

## Registro detallado de cambios (versión 2)

## 0. De dónde sale este código (léelo)
Perdiste el código de la versión que tenías en Netlify, así que esta versión se **reconstruyó desde el sitio publicado**:
- `server.ts` (servidor): se recuperó **completo y original** desde el mapa de código (`server.cjs.map`).
- La interfaz: solo existía compilada (un archivo de 3 MB). Se extrajeron los 20 componentes, los módulos de apoyo (Firebase, Spotify, Drive,
  Google Tasks, cartas, dispositivos, cliente de IA, archivos, datos iniciales) y el CSS propio, y se volvieron a convertir en un proyecto limpio de
  React + Vite + Tailwind que **compila y se prueba**.
- Se le dieron **nombres reales** a los módulos, funciones y a las propiedades que reciben los componentes (p. ej. `activeTab` en vez de `t14`).
- Limitación honesta: dentro de muchos componentes los nombres de variables locales siguen siendo cortos (`e`, `n`, `r`) porque no se pueden recuperar.
  Funcionan igual, pero conviene ir renombrándolos poco a poco cuando edites cada pantalla. Los componentes reconstruidos tienen `// @ts-nocheck`.
- El código que yo escribí desde cero (contexto global, IA, tema, paleta de comandos, avisos, tarjetas de Mi Perfil) sí tiene tipos y comentarios.
- La carpeta `untitled` (versión antigua) se usó solo de referencia; está intacta junto a una copia `_respaldo_original`.

## 1. SEGURIDAD (lo más urgente)
1. **Había 2 API keys de Gemini escritas dentro del código publicado** (se repetían en 4 lugares). Cualquiera podía verlas abriendo las herramientas del navegador.
   Se eliminaron del proyecto nuevo. **Revócalas ya** en https://aistudio.google.com/app/apikey y crea otras. Mientras tanto siguen siendo válidas para quien las haya copiado.
2. El **PIN del panel secreto estaba en texto plano** en el código (`222005`). Ahora solo se guarda su huella SHA-256 (`VITE_ADMIN_PIN_HASH` para cambiarlo).
   Importante: un PIN en el navegador nunca es seguridad real. Para proteger las cartas de verdad hay que poner **reglas de seguridad en Firestore**
   (permitir escribir en `mensajes_sorpresa` solo a tu usuario autenticado).
3. **Seguimiento de actividad de Sophia**: el panel secreto registraba su dispositivo, navegador, pantalla, zona horaria y la pestaña que estaba usando, sin que ella lo supiera.
   Ahora está **apagado por defecto y es decisión de ella**: en *Mi Perfil → Compartir mi actividad con Ale* hay un interruptor que explica qué se comparte, y mientras esté activo
   se ve el aviso «Actividad compartida» arriba. Las cartas sorpresa siguen funcionando igual.
4. Las API keys de Firebase que aparecen en el código son públicas por diseño (identifican el proyecto); lo que las protege son las reglas de Firestore.
5. Las keys de IA nunca van en el sitio: están en `.env`/variables de Netlify, o en el navegador de cada persona.

## 2. Diseño (liquid glass + modo oscuro)
- **Sistema de colores**: más de 2.300 usos de colores sueltos (hex y paleta de Tailwind) se convirtieron en **229 tokens** con versión clara y oscura generada automáticamente
  (`theme-tokens.css`). Así el modo oscuro cubre todas las pantallas sin tocar cada una.
- **Modo oscuro**: botón ☀️/🌙 arriba, sigue al sistema si no eliges, se recuerda, sin parpadeo blanco al cargar (script en `index.html`), también para `color-scheme` y `theme-color`.
- **Liquid glass mejorado** (`index.css`): vidrio con desenfoque y saturación, **reflejo especular en el borde** (gradiente enmascarado), brillo interior, sombras en 3 niveles
  (sm/md/lg), hover con elevación y rebote, estados de foco visibles. Se mantienen las clases existentes (`liquid-glass`, `liquid-glass-interactive`, `materia-card`, `glass-pill-btn`, `input-soft`).
- **Fondo ambiental animado**: antes usaba `background-attachment: fixed` (obliga a repintar todo al hacer scroll). Ahora es **una sola capa fija que solo anima `transform`** (muy ligera).
- **Animaciones nuevas**: entrada escalonada (`.stagger`), esqueletos de carga con brillo, giro del icono de tema, avisos con resorte, paleta de comandos con resorte.
- **Accesibilidad/rendimiento visual**: respeta *reducir movimiento* y *reducir transparencia*, menos desenfoque en móvil, alternativa si el navegador no soporta `backdrop-filter`,
  enlace «Saltar al contenido», anillos del Pomodoro con color adaptado al tema.
- **Impresión**: se corrigió un selector CSS mal escrito (`.print\\:hidden`) que Vite reportaba como advertencia y se desactivó el desenfoque al imprimir.

## 3. Rendimiento
- Carga inicial: **de 3,2 MB (836 KB comprimido) a 1,25 MB (326 KB comprimido)**, ‑61 % (medido con el mismo método sobre el sitio publicado y el nuevo).
- Cada pestaña se descarga solo cuando se usa (`React.lazy`) y el resto se precarga cuando el navegador está libre.
- **Mermaid** (diagramas, 2,9 MB) ahora se carga solo si Cinnabot dibuja un diagrama; el CSS de fórmulas (KaTeX) solo con las pantallas que lo usan.
- Librerías grandes separadas en archivos propios (React, Firebase, Motion) para que queden en caché.
- Panel secreto y paleta de comandos también se cargan bajo demanda.
- El contexto global memoriza su valor y las funciones son estables (menos re-renderizados); las animaciones solo usan `transform`/`opacity`.

## 4. Funcionalidades nuevas o mejoradas
- **Paleta de comandos (`Ctrl/⌘+K`)**: navega, busca apuntes, tareas pendientes, clases, materias y sesiones de Cinnabot, y ejecuta acciones (Pomodoro, tema, inspiración, Google Tasks, iniciar/cerrar sesión). Teclado completo (↑ ↓ ↵ Esc), sin acentos ni mayúsculas.
- **Avisos flotantes** (toasts) en lugar de 16 `alert()` del navegador; el mensaje de «falta la key de IA» ahora te lleva a Mi Perfil en vez de pedir la key en una ventana emergente.
- **Barrera de errores** por pestaña: si una sección falla ya no se queda la pantalla en blanco; muestra «Reintentar / Recargar» y tus datos siguen guardados.
- **Se recuerda la última pestaña** abierta.
- **Mi Perfil → IAs gratuitas**: pega tus keys de Groq / Gemini / OpenRouter, se verifican una por una («Funciona ✓»), indica si hay servidor del portal conectado.
- **Mi Perfil → Compartir mi actividad** (ver seguridad).
- **Horario rediseñado** (`public/horario.html`): vista semanal con línea de «ahora», clase en curso con progreso y cuenta regresiva, calendario mensual, modo oscuro compartido con el portal, y sin botones duplicados cuando va dentro de la app.
- **Exportar .ics**: ahora usa tu hora local (antes estaba fija en UTC‑5 y las clases salían corridas 1–2 horas en Chile), escapa caracteres especiales y respeta el límite de 75 caracteres por línea.

## 5. Errores corregidos (reescritura de `AppContext`)
| # | Error | Cómo quedó |
|---|---|---|
| 1 | Un dato corrupto en `localStorage` dejaba la app en blanco (`JSON.parse` sin protección) | Lectura segura con valores por defecto |
| 2 | Pomodoro: contaba por segundos sueltos, se atrasaba con la pestaña en segundo plano, se perdía al recargar y empezaba con «3 completados» inventados | Basado en marcas de tiempo, se guarda, notificación y alarma al terminar, descanso largo cada 4 bloques, contador real por día |
| 3 | Si fallaba el inicio de sesión con Google, la app **fingía** una sesión con un correo fijo | Se muestra el motivo real (dominio no autorizado, ventana bloqueada…) |
| 4 | Al sincronizar con la nube se **borraban tus tareas manuales** | Se conservan; solo se agregan las que faltan |
| 5 | La nube podía pisar cambios locales más nuevos (p. ej. hechos sin internet) | Marca de «cambios sin subir»: tus datos ganan y se suben después |
| 6 | Guardado en Firebase con datos «de un cambio atrás» (valores desactualizados) | Guardado agrupado y con el estado más reciente |
| 7 | Efectos secundarios dentro de funciones de estado (doble ejecución en desarrollo) | Corregido |
| 8 | Confeti en cada edición (molesto y costoso) | Limitado y desactivado con «reducir movimiento» |
| 9 | `syncExamToTasks` fallaba con fechas inválidas | Validado |
| 10 | La sesión de Cinnabot activa podía no existir tras cargar datos de otra fuente | Se elige automáticamente una válida |
| 11 | Servidor: fórmulas del prompt (`\text`, `\frac`…) llegaban corruptas por falta de escape | Corregido |
| 12 | Servidor: sin tope de preguntas/resultados, sin límite por IP, cuerpo de 100 MB, sin timeout hacia PubMed, `limit` inválido rompía la búsqueda | Topes, límite por IP, 30 MB, timeouts |
| 13 | Servidor: cada búsqueda en PubMed gastaba 2 llamadas de IA aunque ya estuviera en inglés | Solo traduce si hace falta + caché |
| 14 | Servidor: intentaba Imagen 3 (de pago) antes del generador gratis | Solo generador gratis |
| 15 | `.env.local` (lo que dice el README) no se leía | Se leen `.env.local` y `.env` |

## 6. IA gratuita y de bajo consumo
Detalle completo en `README.md`. Resumen técnico: `src/shared/ai/ai.ts` (proveedores, failover, enfriamiento por 429/5xx/401/404, enrutado por tamaño, caché),
`src/shared/ai/tasks.ts` (las 9 tareas) y `prompts.ts`. El mismo código corre en el servidor y en el navegador.
Pruebas: 16 de la capa de IA + 1 de la función de Netlify + pruebas de punta a punta del chat real (con servidor y sin servidor) contra proveedores simulados.

## 6b. Diseño v2 (laptop + tablet, estilo Cinnamoroll, liquid glass)
- **Navegación adaptable**: barra lateral completa en pantallas ≥1280 px; *riel* de iconos (5.5 rem) en tablet horizontal/laptop pequeña; *dock* inferior en tablet vertical y móvil. Atajos: `Ctrl+K` paleta de comandos, `Alt+1…7` para ir a cada pestaña.
- **Cielo Cinnamoroll**: degradado celeste/rosa con nubes que flotan (solo animan `transform`/`opacity`, sin repintar) y estrellas en modo oscuro. Respeta «reducir movimiento» y «reducir transparencia».
- **Liquid glass**: cristal con desenfoque + saturación, borde de luz degradado, brillo interior y un reflejo que sigue al puntero (solo en dispositivos con ratón).
- **Táctil**: objetivos de ≥42–44 px, hover solo cuando existe hover, cuadrículas con `min-width:0` para que nada se salga a 1024 px.
- **`public/semestre.html` rediseñada** (lógica y Firebase intactos): mismo cielo/cristal, tipografía Baloo 2, entradas de nota más grandes, tarjetas que se adaptan (1–3 columnas), ventanas emergentes de cristal. Sigue el tema del portal (`sophia_theme`, incluido modo oscuro sincronizado con el resto) y, cuando va dentro del portal, oculta la mascota grande y su botón de tema propio.
- **Calculadora (promedio)** y **Horario** con el mismo lenguaje visual.
- Corregidos GIFs de la mascota (`cinna.gif`, `cinna2.gif`: eran versiones erróneas que se veían en blanco).

## 6c. Biblioteca pública de medicina + panel de actividad
- **Nueva pestaña «Biblioteca pública»** (`src/components/BibliotecaPublica.tsx`, datos en `src/shared/library.ts`). Fuentes gratuitas y sin clave:
  - **Europe PMC** (artículos de PubMed/MEDLINE y PubMed Central): filtro de idioma (🇪🇸 Español por defecto / 🌍 Todos / 🇬🇧 Inglés), «solo texto completo gratis», orden por relevancia, fecha o citas, PDF cuando existe.
  - **MedlinePlus (NIH)**: temas de salud en español.
  - **Estantes por especialidad** (Pediatría, Cardiología, Farmacología, Infecciones, Medicina interna, MedlinePlus) que se cargan solos al hacerse visibles, y un botón «Sorpréndeme».
  - **Aviso de inglés**: cada resultado trae su idioma (se mira el idioma del *resumen*, porque muchas revistas hispanas traen el abstract en inglés). Los que están en inglés llevan etiqueta 🇬🇧, un aviso en la tarjeta, un aviso general y una notificación al buscar.
  - **«Resumir en español»**: IA gratuita del portal (Groq → Gemini → OpenRouter, modelo rápido y razonamiento bajo). Devuelve título en español, resumen, puntos clave, por qué importa y nivel de evidencia; traduce si estaba en inglés; solo usa el texto público (no inventa) y avisa si no hay resumen.
  - Si escribes en inglés con el filtro en español, traduce tu búsqueda (1 llamada corta y cacheada). Caché de 30 min por consulta.
  - **Guardar** en Mis documentos (con el resumen incluido si ya lo pediste).
  - Rutas nuevas del servidor: `GET /api/library/search`, `POST /api/library/summarize` (sirven también en Netlify). Sin servidor, Europe PMC se consulta directo desde el navegador; MedlinePlus necesita el servidor (no admite llamadas directas).
- **Diseño**: encabezado de cristal con aurora animada, pestañas con píldora que se desliza, tarjetas que entran escalonadas, resumen que se despliega con animación, esqueletos de carga, textos con mayor contraste. Respeta «reducir movimiento».
- **Arreglo en Google Drive**: en tablet vertical las tarjetas de archivo se desarmaban; ahora son tarjetas de columna con botones táctiles.
- **Panel secreto**: ahora **abre directo en «Actividad»** (estado en línea, en qué sección está, dispositivos, «hace X min» en vivo). Las cartas siguen en su pestaña.
- **Actividad compartida: activada por defecto**, pero a la vista: indicador verde «Actividad compartida» siempre visible arriba (también en pantallas pequeñas, tocándolo lleva a Mi Perfil), aviso la primera vez que se abre el portal y interruptor para apagarla en Mi Perfil. Si Sophia la apaga, el panel muestra que no hay actividad.
- Pruebas nuevas: `test/library.test.ts` (14).

## 6d. App de Android (APK)
- Empaquetado con **Capacitor 8** (`capacitor.config.json`, id `cl.sophia.portal`, nombre «Portal Sophia») y compilación en **GitHub Actions** (`.github/workflows/android-apk.yml`: Node 22, JDK 21, `npm run build:web` → `cap add android` → `gradlew assembleDebug` → artefacto `app-debug.apk`). Guía paso a paso en `APK.md`.
- Icono de la app generado desde `chococat.ico` (`android-resources/`, clásico, redondo y adaptable).
- Dentro del APK no hay servidor: usa tus claves directo desde la app. `VITE_GROQ_API_KEY` viene del secreto `GROQ_API_KEY` de GitHub (no se guarda en el código) y `VITE_API_BASE` (variable `API_BASE`, opcional) apunta a tu sitio de Netlify para usar la función (necesaria para MedlinePlus).
- El servidor acepta CORS solo de la app empaquetada (`https://localhost`, `capacitor://localhost`; ampliable con `CORS_ORIGINS`).
- **No probado aquí**: la compilación real del APK (la sala de pruebas no tiene Android SDK ni acceso a los repositorios de Google). Sí se verificó que Capacitor crea el proyecto, que los iconos caen en sus rutas y que la dirección del servidor entra al build.

## 6e. Cinnabot conectado a todas las páginas de estudio
- **Fuentes de Cinnabot** (`src/lib/fuentes.ts`, `src/components/FuentesPanel.tsx`). Antes de responder, Cinnabot busca en:
  - **Portal:** apuntes, horario (con un fragmento «hoy y mañana» con fecha y hora), notas y promedios de la calculadora (Firebase `promedio-c6830`, perfil activo, incluye cuánto falta para aprobar con 3.0), calendario y tareas, biblioteca.
  - **Páginas de estudio importadas** (`public/fuentes/*.json`, 392 fragmentos): Clase de Inmunología desde cero (26 lecciones), Preguntas de Inmunología (144), Atlas 3D del Sistema Inmune (9 escenas), Parcial Cardiopulmonar (10 temas, fórmulas y 65 preguntas) y los resúmenes ampliados del Lector comparado.
  - **Lector comparado:** tus subrayados con nota y el tablero de ideas. La **app (APK)** los publica sola en Firebase (`horario-dc8c8`, `spaces/sophia-fuentes-v1`, campo `lector-v1`); la **versión web en Claude** no puede conectarse (Claude bloquea conexiones externas), así que tiene el botón 🌸 → «Copiar para Cinnabot» y el portal tiene «Pegar datos del visor». No se suben los PDF.
- **Buscador local** (BM25, sin gastar IA), con sinónimos médicos (TLR↔Toll, MHC↔HLA…), prioridad para lo propio de Sophia y siempre al menos una nota propia si tiene relación. Solo los 6 mejores fragmentos (≤ 6 500 caracteres) viajan a la IA, para cuidar la cuota gratis de Groq.
- **Interfaz:** botón «📚 Fuentes · N activas» con interruptores por fuente, estado y conteo; **@menciones** con sugerencias al escribir (`@apuntes`, `@horario`, `@notas`, `@calendario`, `@biblioteca`, `@clase`, `@preguntas`, `@atlas`, `@parcial`, `@resumenes`, `@lector`); cada respuesta muestra **«Fuentes usadas»** con chips [n] que despliegan el fragmento y abren la pestaña o la página.
- Textos antiguos que mencionaban «Gemini 3.6 Flash» corregidos.
- Pruebas nuevas: `test/fuentes.test.ts` (13).

## 6f. Sección Apps, Cinnabot en cada app, rediseño de Cinnabot y logo nuevo
- **Apps de estudio** (`src/components/AppsSection.tsx`, `src/lib/apps.ts`): nueva sección (barra lateral, tarjeta en el Hub, paleta de comandos, `Alt+5`). Catálogo con búsqueda; cada app se abre **dentro del portal en `/apps/<app>`** (dirección propia, funciona el botón Atrás y los enlaces directos), con pantalla completa y «abrir en pestaña nueva».
- **Alojamiento:** las apps viven en `apps/` y se publican en **Cloudflare Pages** (500 publicaciones/mes gratis, sin costo por tráfico); Netlify ignora los cambios que solo tocan `apps/`. Guía: `APPS.md`. En tu PC se sirven en `/a/`.
- **5 apps incluidas:** Clase de Inmunología, Preguntas de Inmunología, Atlas 3D, Parcial Cardiopulmonar y el Lector comparado completo (con sus PDF y la conexión con Cinnabot).
- **Cinnabot en cada app:** botón «Preguntar a Cinnabot» → cajón lateral que responde **solo con el contenido de esa app**, con citas; la conversación se guarda por app y «Continuar» la pasa a la página de Cinnabot.
- **Las fuentes de Cinnabot** ahora se leen desde las apps (`apps/fuentes/`): una app nueva queda disponible para `@` sin publicar el portal. `@` usa nombres cortos (`@clase`, `@preguntas`, `@atlas`, `@parcial`, `@lector`).
- **Rediseño de Cinnabot:** barra superior compacta con el logo animado; **Historial** se muestra u oculta (recuerda tu preferencia; oculto por defecto en tablet); **modo Enfoque** que oculta la barra lateral y la barra del portal (`Esc` para salir); sugerencias para empezar; avatares nuevos.
- **Logo nuevo** (`src/components/CinnabotLogo.tsx`): SVG fiel al diseño (orejas, visor, ojos cian, antena) con variantes **cielo, rosa, menta y noche** (automática en modo oscuro), versión «cara» para avatares y animaciones (parpadeo, antena que brilla, orejas que se mueven al pensar). Respeta «reducir movimiento».


## 6g. Menú lateral plegable, centrado y panel para publicar apps
- **Menú lateral** (`Sidebar.tsx`): en computador se abre completo y a los 10 s sin usarlo se encoge a íconos; al pasar el cursor se abre encima del contenido. En tablet empieza en íconos y se abre con la pestaña de la flecha. El contenido queda centrado en la ventana.
- **Pantalla completa de Apps** a todo el ancho (sale con `Esc`) y **Cinnabot**: el botón de minimizar pliega sesiones + menú lateral con animación; se reabren con el botón junto a la imagen de Cinnabot.
- **Panel de apps** (`AppPublisher.tsx`, `src/lib/appPublisher.ts`, `src/lib/appExtract.ts`): pestaña 🧩 Apps del Panel Secreto. Sube un `.html`, extrae su texto en un iframe aislado (con JavaScript, pestañas ocultas y texto guardado en el código), lo corta en pedacitos para Cinnabot y publica todo en **un commit** a GitHub; Cloudflare lo publica y el panel avisa cuando está en línea. También edita, oculta (`oculto: true`) y elimina. Los `@` extra se guardan como `alias` en `fuentes/index.json`.
- **Cartas:** ahora se pueden borrar de verdad. Antes, al juntar las cartas del navegador, la nube y Firestore se sumaba todo y la carta borrada volvía. Ahora se guarda también la lista de cartas borradas (navegador + nube, campo `cartas-borradas-v1`) y cada cambio lleva `updatedAt` (gana el más reciente, así «marcar como no leída» también se respeta). El panel se actualiza al instante.
- **PIN del Panel Secreto** cambiado.
- **Para las 2 personas:** la carta nueva aparece aunque la otra persona ya tenga el portal abierto (antes solo al recargar); si la nube no responde, el portal no sube su copia (no puede borrar cartas ajenas). Las apps y las fuentes de Cinnabot se vuelven a pedir cada 30–60 s (`_headers` sin caché larga). Aviso **«Hay una versión nueva del portal»** con botón Actualizar (`UpdateBanner.tsx`).
- **Lector compartido:** subrayados, notas y tablero de ideas se guardan en una nube común (Firestore `spaces/sophia-lector-anotaciones-v1` y `sophia-lector-tablero-v1`, un campo por elemento). Se sincroniza cada 5 s en ambos sentidos, incluidas ediciones y borrados. Dentro de Claude sigue usando su propia base.
## 7. Lo que NO se pudo probar / queda pendiente (sin rodeos)
- **No se probó con servicios reales**: esta sala de pruebas no tiene internet. Verificado con proveedores simulados: IA, failover, función de Netlify, las 7 pestañas, modo claro/oscuro, paleta, atajos.
  **Sin probar con tus cuentas reales**: Firebase (login, cartas, nube), Google Tasks/Drive, Spotify, PubMed, generación de imágenes. Pruébalo todo una vez en tu PC antes de publicar.
- Los nombres de modelos gratuitos (Groq/Gemini/OpenRouter) vienen de la documentación de octubre de 2026 y pueden cambiar; se ajustan con variables de entorno.
- Las fuentes de iconos (Material Symbols) y tipografías se descargan de Google: sin internet se ven como texto.
- Faltan las **reglas de seguridad de Firestore** (ver sección 1).
- Si publicas la versión nueva, la de Netlify actual se reemplaza: guarda antes una copia del sitio publicado.
