---
tags: [portal-sophia, tecnico, rendimiento]
---
↑ [[Técnico]]
# ⚡ Rendimiento (memoria y gráfica)

El portal es «de vidrio»: unos 30 paneles con `backdrop-filter` (difuminan lo que tienen detrás) sobre un cielo que se mueve (degradado, nubes, estrellas, aurora). Eso es lo que más gasta la tarjeta gráfica: cada vez que el fondo se mueve, hay que volver a difuminar los paneles. El diseño se mantiene igual; lo que cambió es **cuánto trabajo** cuesta.

## Lo que se hace
- **Animaciones del fondo a saltos chicos** (`index.css`, sección 9): el cielo, las nubes, las estrellas, la aurora y el texto con degradado usan `steps()`, así se actualizan de 4 a 12 veces por segundo en vez de 60. Como se mueven muy lento (las nubes cruzan la pantalla en 2 a 3 minutos), se ven igual, pero los paneles de vidrio se vuelven a dibujar mucho menos.
- **Reposo** (`src/lib/reposo.ts`): sin mover el mouse, tocar, escribir ni desplazarse durante 45 s, o con otra ventana encima, o con la pestaña escondida, se agrega la clase `reposo` a `<html>`. Con ella se congela todo lo decorativo justo donde estaba; al volver, sigue.
- **Pestañas a pedido** (`App.tsx`): antes, al entrar se bajaban **todas** las pestañas (33 archivos de JavaScript, con lectores de Word, PDF y gráficos). Ahora cada pestaña se baja cuando el mouse, el foco o el dedo pasa por su botón (`data-tab` en el menú, la barra del celular y el Hub). Se bajan entre 9 y 13 archivos.
- **Pomodoro**: antes todo el portal se volvía a dibujar cuatro veces por segundo mientras corría. Ahora solo cuentan los relojes que lo muestran (`usePomodoroTiempo()`), una vez por segundo. Sus barras ya no tienen una transición de 1 s que se repetía sin parar.
- **Mi semestre**: solo el reloj cuenta cada segundo; el resto de la tarjeta en vivo se actualiza cada 15 s.
- **Cartas**: la nube avisa sola; la revisión de respaldo pasó de cada 6 s a cada 60 s, solo con la pestaña a la vista, y al volver a ella.
- **Spotify**: no pregunta qué suena mientras la pestaña está escondida.

## Medición (26-11-2026, versión publicada simulada, 10 s con el mouse moviéndose)
| | Antes | Ahora |
|---|---|---|
| Archivos JS al entrar | 33 | 9–13 |
| Memoria JS (Mi semestre) | 10,5 MB | 7,8 MB |
| Recálculos de diseño en Mi semestre | 164 | 32 |
| Hub con Pomodoro: trabajo del procesador | 0,67 s | 0,19 s |
| Hub con Pomodoro: recálculos de diseño | 239 | 101 |
| Animaciones corriendo en reposo | 12–17 | 0 |

La tarjeta gráfica no se puede medir sin pantalla. La mejora viene de que el fondo cambia de 4 a 12 veces por segundo en vez de 60, y de que en reposo no cambia nada.

## Modo liviano (sin aceleración gráfica), desde el PR #49
Con la aceleración gráfica desactivada en el navegador, **todo** lo dibuja el procesador, y el PR #48 casi no se notaba. Medido con la aceleración apagada, el portal gastaba **un núcleo entero aun quieto**. Por qué:
- el **desenfoque en vivo** de los paneles de vidrio se recalcula cada vez que cambia algo detrás o dentro de ellos;
- basta **una** animación suave para que el navegador arme 60 pantallas por segundo, y sin tarjeta gráfica cada pantalla se compone a mano (en las trazas, `SoftwareRenderer::DoDrawQuad` era más de la mitad del tiempo).

`src/lib/rendimiento.ts` detecta el navegador sin aceleración (WebGL apagado o por software: SwiftShader, llvmpipe…) y pone la clase `liviano` en `<html>`. Con aceleración no cambia **nada**. Se puede forzar por dispositivo en el panel de admin → 🧭 Menú → Modo liviano (Automático, Siempre o Nunca).

Qué cambia en modo liviano (comparado píxel a píxel, 1 a 2 tonos de 255 de diferencia):
- **Paneles de vidrio sin desenfoque en vivo**: mismo color, borde y sombra. Detrás hay un degradado suave, así que se ven igual. Las capas fijas que tapan la página (ventanas, avisos) lo conservan. Lo único que se nota es que en modo oscuro alguna estrellita del fondo se ve tenue a través de un panel.
- **Aurora del encabezado sin filtro de desenfoque**: sus degradados ya son suaves.
- **Reloj de 15 cuadros por segundo** para las animaciones que se repiten siempre (nubes, flotar, latidos, Cinnabot…): mismo recorrido y velocidad, pero el navegador arma 15 pantallas por segundo en vez de 60. Los íconos de «cargando» giran suaves igual.
- **GIF al mismo ritmo** (`ImagenAnimada.tsx`): el GIF de la mascota y del avatar se separa en sus cuadros (`ImageDecoder`) y avanza con el mismo reloj, respetando el tiempo de cada cuadro. Así no fuerza pantallas extra.
- **Reflejo que sigue al mouse**: es un círculo de 440 px que se desplaza, recortado con la forma de la tarjeta, en vez de repintar la tarjeta entera (en la grilla del horario la tarjeta es enorme). Se actualiza 20 veces por segundo.
- **Al pasar el mouse**, la tarjeta se levanta con su animación, pero la sombra cambia de una vez (animar una sombra grande era lo más caro al desplazar).

| Con la aceleración apagada (% de un núcleo) | Antes de optimizar | Con modo liviano |
|---|---|---|
| Mi semestre (notas), quieto | 105 | 23 |
| Mi semestre (horario), quieto | 105 | 34 |
| Hub, quieto | 102 | 25 |
| Mi semestre (notas), moviendo el mouse | 124 | 58–67 |
| Mi semestre (horario), moviendo el mouse | 138 | 84 |
| Mi semestre (notas), desplazando | 128 | 78 |
| Mi semestre (horario), desplazando | 109 | 39–51 |
| Hub, moviendo el mouse / desplazando | 107 / 108 | 29 / 30 |

Se probó y se descartó: desactivar el mouse mientras se desplaza (lo empeoraba, 142 %).

## Si algo se ve raro
El respaldo del código de antes de optimizar está en la rama `respaldo-antes-de-optimizar` de GitHub. Para volver, se revierte el PR #48 en GitHub (botón «Revert»).

## Cómo llegó a ser así
- [[PR 48 - El menú ya no tapa el contenido y el portal gasta menos memoria y gráfica|PR #48]]
- [[PR 49 - Modo liviano para navegadores sin aceleración gráfica|PR #49]]: modo liviano.
