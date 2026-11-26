---
tags: [portal-sophia, historial, pr]
pr: 35
fecha: 2026-11-21
estado: publicado
rama: sofia-acento
---
↑ [[Historial completo]] · **Temas:** [[Voces y gasto de créditos]] · [[Cinnabot 3D]] · [[Voz en llamadas de Discord]] · [[Quién es Cinnabot]]
# PR #35: Voz: Sophia se pronuncia «Sofía» + botón para cerrar el compañero

> [!info] 2026-11-21 · publicado · rama `sofia-acento` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/35)

Dos cambios chicos:

- **«Sophia» se pronuncia «Sofía»**, con el acento en la í. El texto en pantalla no cambia, solo cómo suena. Aplica en:
  - el programa 3D (voz de Edge, del portal y del sistema);
  - la voz de la página (`/api/voice/speak`);
  - el bot de Discord del PC (`servicio.py`).

  También corrige «Sofia» y «SOPHIA», y no toca palabras como «filosofía».
- **Botón ✕ en el compañero flotante** para cerrar Cinnabot del todo: se despide con la mano y cierra todas sus ventanas. Antes solo se podía cerrar desde el administrador de tareas.

Probado:
- `npm test` y `npm run build` pasan.
- En Electron, el ✕ cierra el programa.
