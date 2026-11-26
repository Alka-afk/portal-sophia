---
tags: [portal-sophia, seccion]
---
# Hub y navegación

- **`src/App.tsx`**: estructura principal. Carga cada sección solo cuando se abre: `hub`, `horario`, `calculadora`, `cinnabot`, `biblioteca`, `apuntes`, `cuadernos`, `perfil` y `apps`.
- **`HubCentral.tsx`**: la página de inicio, con resumen del día, accesos y Pomodoro.
- **`Sidebar.tsx`**: el menú lateral plegable.
- **`CommandPalette.tsx`** (Ctrl/⌘ + K): navegar, buscar apuntes, tareas, clases y materias, y ejecutar acciones.
- **`ErrorBoundary.tsx`**: si una sección falla, el resto sigue funcionando.
- **`UpdateBanner.tsx`**: avisa cuando se publicó una versión nueva mientras la página está abierta.
- **Diseño**: estilo *liquid glass* y Cinnamoroll, con modo claro y oscuro (`index.css`, `theme-tokens.css` generado, `SkyDecor.tsx`, `ThemeToggle.tsx`).
- **Estado global**: `src/context/AppContext.tsx`. Ver [[Datos]].

Relacionado: [[Perfil, panel secreto y extras]], [[Chat y fuentes]].
