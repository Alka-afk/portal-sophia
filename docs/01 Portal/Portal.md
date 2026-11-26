---
tags: [portal-sophia, rama]
---
↑ [[00 Inicio|Inicio]]
# 🌐 Portal

La página web de estudio. Funciona en laptop, tablet y teléfono, se publica en Netlify (`sophii.netlify.app`) y también se usa como app en la tablet ([[App Android (tablet)]]).

## Partes
- [[Diseño, menú y atajos]]: el estilo Cinnamoroll con *liquid glass*, el modo oscuro, el menú lateral, la paleta de comandos y los atajos.
- [[Página de inicio (Hub)]]: lo primero que ve Sophia.
- [[Perfil de Sophia y ajustes de IA]]

## Secciones del menú
En orden: Hub Central · Horario · Calculadora · Cinnabot · Apps · Biblioteca · Apuntes médicos · Cuadernos · Preguntas · Mi Perfil. Cada una se carga solo cuando se abre (`src/App.tsx`), y si una falla, el resto sigue funcionando (`ErrorBoundary`).

| Sección | Nota |
|---|---|
| Hub Central | [[Página de inicio (Hub)]] |
| Horario | [[Horario, calendario y recordatorios]] |
| Calculadora | [[Calculadora y notas]] |
| Cinnabot | [[Chat de Cinnabot]] |
| Biblioteca | [[Mis documentos y Google Drive]] · [[Biblioteca médica pública]] |
| Apuntes médicos | [[Cuaderno clínico (apuntes con IA)]] |
| Cuadernos | [[Cuadernos (tablero)]] |
| Preguntas | [[Sección Preguntas]] |
| Apps | [[Apps]] (dentro está la [[Biblioteca de documentos]]) |
| Mi Perfil | [[Perfil de Sophia y ajustes de IA]] |

## De dónde viene
La versión 2 se **reconstruyó desde el sitio publicado**, porque el código original se había perdido. Detalle en [[Registro detallado v2 (CAMBIOS)]].
