---
tags: [portal-sophia, historial, pr]
pr: 13
fecha: 2026-11-09
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot en Discord]] · [[Horario, calendario y recordatorios]] · [[Calculadora y notas]] · [[Publicar y conectar apps]] · [[Fuentes de Cinnabot]]
# PR #13: Cinnabot en Discord: horario, notas y búsqueda en las apps

> [!info] 2026-11-09 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/13)

**Parte 1 de las mejoras de Discord**

- **`/horario`** (ahora, hoy, mañana, semana, recordatorios) y **`/notas [materia]`**: responden al tiro con los datos de Sophia, sin usar IA.
- **`/cinnabot`** entiende preguntas como «¿qué clase tengo mañana?», «¿cómo voy en Bioquímica?» o «¿qué nota necesito para pasar?». Para eso:
  - Las cuentas de notas las hace el código (aprueba con 3,0, escala hasta 5,0).
  - Si la pregunta es sobre un tema de estudio, busca en las apps y en los apuntes, responde con ese material y agrega enlaces que abren la app justo en esa sección.
- El portal entiende los enlaces `/apps/<app>?ir=…` y lleva la app a esa parte.
- Variables opcionales en Netlify:
  - `PORTAL_TZ` (por defecto `America/Santiago`).
  - `SOPHIA_PERFIL` (nombre del perfil de la calculadora; por defecto, el que se llame «Soph…»).
  - `SOPHIA_HORARIO_SPACE` (por defecto `soph-horario-2026-02`).
- Pruebas: test/sophiaData.test.ts (7 grupos) + e2e del enlace que abre el lector en «Macrófagos y reparación del tejido».
