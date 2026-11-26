---
tags: [portal-sophia, historial, pr]
pr: 31
fecha: 2026-11-21
estado: publicado
rama: clase-3d
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot 3D]] · [[Apuntes por Discord y voz]]
# PR #31: Cinnabot Clases 3D: programa de escritorio con Cinnabot en 3D

> [!info] 2026-11-21 · publicado · rama `clase-3d` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/31)

Programa de escritorio para las clases con Cinnabot en 3D, pensado para el PC de Sophia (HP Victus, RTX 3050 4 GB, 16 GB de RAM).

**Va encima del PR #30**: conviene hacer merge de #30 primero.

### Qué trae
- **Cinnabot en 3D**, modelado en Blender (`clase3d/modelo/cinnabot.blend` → `public/cinnabot.glb`).
- **Cara animada** en la pantalla del visor: expresiones (feliz, explica, piensa, confundido, sorprendido, celebra, preocupado), parpadeo, mirada y boca que se mueve con la voz.
- **Movimiento**: flota, se balancea al hablar y las orejas rebotan con resorte (se alzan cuando está feliz). Saluda, señala la pizarra, celebra y se encoge de hombros. La antena brilla al pensar y al escuchar.
- **Salón 3D con pizarra**: el esquema se dibuja al ritmo de la voz (cada parte aparece cuando la nombra y se resalta, y Cinnabot la señala). También muestra imágenes reales (Wikimedia) y un boceto mientras prepara el esquema.
- **Voz**: Edge (gratis y natural, generada en el programa) o la del portal. Habla mientras la IA escribe, frase por frase, con subtítulo de la frase actual.
- **Cerebro**: `/api/voice/clase` del portal, con modos, apuntes, biblioteca y horario. De respaldo, IA local con Ollama (`qwen3:4b`), en modo automático, solo portal o solo local.
- **Guardar la clase como apunte** en un cuaderno del portal.
- Las instrucciones del modo voz se movieron a `src/shared/vozPrompts.ts` (sin dependencias de servidor) para que el programa las use con la IA local. El portal no cambia de comportamiento.

### Pruebas
- `npm test` del portal pasa.
- Prueba de punta a punta en navegador, con el portal y la voz simulados: el esquema aparece pieza por pieza al ritmo de la voz y la imagen también se muestra.
- El programa se abrió en Electron real: sirve sus archivos, carga el modelo, lee la configuración, y cuando no hay Ollama, voz de Edge o conexión, muestra errores claros.
- `npm run dist` genera `Cinnabot-Clases-3D.exe` (portable, 111 MB).
