---
tags: [portal-sophia, historial, pr]
pr: 18
fecha: 2026-11-11
estado: publicado
rama: voz-rapida
---
↑ [[Historial completo]] · **Temas:** [[Clases con Cinnabot]] · [[Cerebro de Cinnabot (IA)]] · [[Diseño, menú y atajos]] · [[Horario, calendario y recordatorios]] · [[Cinnabot en Discord]]
# PR #18: Clases más estables + arreglos de interfaz para tablet y PC

> [!info] 2026-11-11 · publicado · rama `voz-rapida` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/18)

**1. Clases con Cinnabot: menos «se me enredó la conexión»**
- El servidor reparte el tiempo (Haiku hasta 17 s, luego las otras IAs hasta 14 s) para responder antes del corte de 40 s de Netlify.
- Si Haiku entrega una respuesta incompleta, responde otra IA.
- La clase reintenta sola una vez y el aviso en pantalla muestra el motivo real.
- Límite de pedidos: 240 cada 10 min (antes 80); cada trozo de voz cuenta 0,25.

**2. Interfaz (tablet y PC)**
- Iconos: si la fuente tarda o falla, ya no aparece el nombre del icono en letras gigantes.
- La lupa de los buscadores quedaba tapada por el campo; ahora se ve.
- Tablet vertical: encabezados de Horario, Apuntes y Cinnabot, y la tarjeta de Clases, sin apretarse. Barra superior sin «Ctrl K» en táctil.
- Horario: reloj, «Mi Calendario», chip del semestre y «Restablecer» sin saltos de línea.
- Biblioteca médica: botón de subir y acciones de las tarjetas ordenados.
- Tablet: menos desenfoque de vidrio, para un desplazamiento más fluido.

**3. Discord**
- La hora de `/horario` usa por defecto la zona de Colombia, igual que el portal (antes Chile).

Revisado con capturas en 1440×810, 1280×800 y 800×1280. Pruebas automáticas OK.
