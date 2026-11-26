---
tags: [portal-sophia, portal]
---
↑ [[Portal]]
# Diseño, menú y atajos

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

### Menú lateral plegable (después de la v2.0)
- En computador se abre completo, y a los 10 s sin usarlo se encoge a íconos. Al pasar el cursor se abre encima del contenido.
- En tablet empieza en íconos y se abre con la pestaña de la flecha.
- El contenido queda centrado en la ventana.
- Pantalla completa de Apps a todo el ancho (sale con `Esc`). En Cinnabot, minimizar pliega las sesiones y el menú lateral con animación.

### Barra superior (en `App.tsx`)
- Título "Portal Médico **Sophia :)**" y subtítulo "Cinnamoroll Medical Scholar 🌸".
- Indicador verde **"Actividad compartida"** (ver [[Panel de Ale y actividad compartida]]).
- Botón **Buscar** (abre la paleta de comandos), botón **Carta Especial** (solo si hay carta hoy), **Pomodoro** rápido y cambio de tema.
- **Se esconde sola** (desde el PR #45, `EncabezadoAuto.tsx`): se ve al entrar, se desliza hacia arriba a los ~5 s y vuelve a bajar con una **pestañita transparente** arriba al centro (al tocarla o al pasar el mouse). Mientras el mouse o el foco están encima, no se esconde. En la pestañita se ve 💌 si hay carta y ⏱️ si corre el Pomodoro. Se apaga en el panel de admin → 🧭 Menú.

### Ancho de la página
El contenido llega hasta 105rem (1.680 px; antes 80rem). El ancho lo fijan las reglas de `[data-portal-main]` en `index.css` (desde el PR #47; en el PR #46 solo se había cambiado la clase de `App.tsx` y no bastaba). Con el menú encogido, el contenido empieza justo después de la barrita del menú y deja un margen chico a la derecha. Con el menú anclado, empieza después del menú completo.

### Al abrir el menú
Desde el PR #48, al abrir el menú (pasando el mouse o tocándolo) el contenido se corre a la derecha y se angosta para no quedar tapado. Al encogerse, vuelve a su ancho con la misma animación (`html.nav-expanded` en `index.css`).

### Botones del menú que se esconden
Desde el panel de admin → **🧭 Menú** se apaga cualquier botón (por ejemplo Horario Escolar y Calculadora, si se usa [[Mi semestre]]). Desaparece del menú lateral, de la barra del celular, de «Buscar» (Ctrl+K) y de su atajo Alt. Si estaba abierta esa pestaña, se va a la primera que se vea. No se borra nada.
- Se guarda en la nube (`spaces/sophia-portal-ajustes-v1`) y vale para todos los dispositivos. Se recuerda en el navegador para que el menú salga al tiro.
- Siempre queda al menos un botón.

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


### Aviso de versión nueva
`UpdateBanner.tsx` muestra «Hay una versión nueva del portal», con botón Actualizar, cuando se publica algo mientras la página está abierta. Compara el archivo principal (`/assets/index-XXXX.js`) de la página abierta con el publicado.

### Rendimiento
Ver [[Rendimiento]] (animaciones a saltos, reposo, pestañas a pedido y **modo liviano** para navegadores sin aceleración gráfica).

- La carga inicial bajó de 3,2 MB a 1,25 MB (326 KB comprimido).
- Cada pestaña se descarga cuando se usa; Mermaid (2,9 MB) solo si aparece un diagrama; KaTeX solo en las pantallas que lo usan.
- El color se maneja con 229 tokens claro/oscuro generados (`theme-tokens.css`, que no se edita a mano).

### Atajos Alt + número
Alt+1 a Alt+9: Hub, Horario, Calculadora, Cinnabot, Apps, Biblioteca, Apuntes, Cuadernos, Preguntas. Desde el PR #41, Mi Perfil ya no tiene atajo. [[Mi semestre]] (PR #44) está en el menú, en «Estudio», y en la paleta (Ctrl+K), pero no tiene atajo Alt, para no mover los de siempre.

## Cómo llegó a ser así
- **v2**: rediseño Cinnamoroll + liquid glass, cielo animado, modo oscuro completo, barra lateral / riel / dock adaptables, paleta y atajos. Ver [[Registro detallado v2 (CAMBIOS)]].
- Menú plegable, contenido centrado, panel de apps y aviso de versión nueva (sección 6g de CAMBIOS).
- [[PR 18 - Clases más estables + arreglos de interfaz para tablet y PC|PR #18]]:
  - Los íconos ya no aparecen como palabras gigantes si la fuente tarda, y la lupa de los buscadores ya no queda tapada.
  - Los encabezados de Horario, Apuntes y Cinnabot, y la tarjeta de Clases, ya no se aprietan en tablet vertical. En táctil se quitó «Ctrl K» de la barra.
  - En tablet se usa menos desenfoque de vidrio, para que el desplazamiento sea más fluido.
- [[PR 45 - Encabezado que se esconde, horario más lindo con hora de Colombia y botones del menú desde el panel|PR #45]]: encabezado que se esconde solo con pestañita para bajarlo, y botones del menú que se apagan desde el panel.
- [[PR 46 - Mi semestre estadísticas de notas con mascota, tarjeta en vivo al costado y página más ancha|PR #46]]: página más ancha.
- [[PR 47 - Notas con diseño nuevo, leyenda en el horario y página que usa todo el ancho|PR #47]]: el ancho de verdad (reglas de `index.css`).
- [[PR 48 - El menú ya no tapa el contenido y el portal gasta menos memoria y gráfica|PR #48]]: el menú abierto corre el contenido; menos gasto (ver [[Rendimiento]]).

## Código
`src/index.css`, `src/theme-tokens.css`, `Sidebar.tsx`, `SkyDecor.tsx`, `ThemeToggle.tsx`, `CommandPalette.tsx`, `Toaster.tsx`, `src/lib/toast.ts`, `ErrorBoundary.tsx`, `UpdateBanner.tsx`, `index.html` (tema antes de pintar).
