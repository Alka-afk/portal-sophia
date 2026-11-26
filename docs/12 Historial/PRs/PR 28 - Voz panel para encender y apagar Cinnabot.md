---
tags: [portal-sophia, historial, pr]
pr: 28
fecha: 2026-11-13
estado: publicado
rama: voz-panel
---
↑ [[Historial completo]] · **Temas:** [[Voz en llamadas de Discord]]
# PR #28: Voz: panel para encender y apagar Cinnabot

> [!info] 2026-11-13 · publicado · rama `voz-panel` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/28)

Un panel para encender y apagar a Cinnabot sin abrir archivos `.bat`. Solo cambia la carpeta `voz-pc` (el programa del PC); el portal queda igual.

**Panel** (`voz-pc/panel/Cinnabot.ps1`, se abre con `Cinnabot.vbs`, sin ventana negra; usa lo que trae Windows, no instala nada)
- Estado: encendido, encendiendo o apagado, según los procesos y el puerto del servicio de voz.
- Botones Encender, Apagar, Reiniciar y Carpeta.
- Muestra en vivo lo que oye y responde (`logs/bot.log`).
- Casilla «Encender solo al prender el PC»: arranca escondido junto al reloj y lo enciende.
- Ícono junto al reloj, que cambia de color si está apagado:
  - doble clic abre el panel;
  - con clic derecho: Encender, Apagar o cerrar el panel.
- Cerrar la ventana no apaga a Cinnabot.
- Solo se puede abrir un panel a la vez.

**Otros cambios**
- `crear-acceso-directo.bat`: pone el ícono «Cinnabot» en el escritorio. `instalar.bat` lo crea al final.
- `inicio-con-windows.bat` ahora abre el panel en modo `auto`.
- Íconos `cinnabot.ico` y `cinnabot-apagado.ico`.

No se pudo probar en Windows desde aquí.
