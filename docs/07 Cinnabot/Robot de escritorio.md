---
tags: [portal-sophia, cinnabot, proyecto]
estado: carcasa lista · firmware pendiente
---
↑ [[Cinnabot]]
# Robot de escritorio Cinnabot

Regalo para Sophia: un mini robot de escritorio para **hablarle a Cinnabot** (el mismo de Discord y del portal) con un ESP32-S3. Sophia lo arma en Colombia, guiada a distancia y sin soldar. Ale diseña e imprime la carcasa en su Ender 3 V3 KE.

## Componentes
- ESP32-S3 N16R8 (57 × 28 mm).
- Pantalla redonda de 2,1" a 360 × 360 (GC9B72, SPI): placa de 59,24 mm, vidrio de 57,6 mm.
- Micrófono I2S de 14 mm (etiquetado ICS-43434, parece INMP441).
- 2 amplificadores MAX98357A (17,7 × 19,1 mm) y 2 parlantes de 40 mm.
- Protoboard SYB-170.
- Alimentación por USB, **sin batería por ahora**. La base es una pieza aparte para agregarla en el futuro.

## Carcasa (hecha en Blender, 19-11-2026)
- Copia fiel de la imagen de referencia de Gemini: robot rosado con orejas.
- **Cuerpo** rosado de 95 × 86 mm y 117 mm de alto, con forma de huevo que se angosta hacia una base redondeada.
- **Cara** blanca redonda con un anillo en rampa y una ventana de pantalla de 52 × 28 mm (rectángulo redondeado).
- **Orejas** en forma de hoja, removibles a presión, con placas blancas delante y detrás.
- **Base** separada de 12 mm, con cuna para el ESP32 y ranura USB-C atrás.
- Archivos:
  - `Documents\Robot_Sophia\robot_sophia.blend`, con el script `robot_build.py` y sus parámetros en `P = dict(...)`.
  - STL en `Documents\Robot_Sophia\STL`: Cuerpo, Cara, Base, Oreja_derecha, Oreja_izquierda y cuatro Placa_*.

## Pendiente
1. Guía de cableado y pines.
2. Firmware del ESP32 (micrófono → portal → voz → parlantes, y la cara en la pantalla).
3. Puente con el portal: usaría `/api/voice/*`, como hace [[Cinnabot 3D]].
