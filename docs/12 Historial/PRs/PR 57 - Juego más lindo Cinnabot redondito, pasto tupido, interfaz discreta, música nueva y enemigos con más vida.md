---
tags: [portal-sophia, historial, pr]
pr: 57
fecha: 2026-11-27
estado: publicado
rama: juego-pulido
---
↑ [[Historial completo]] · **Temas:** [[Cinnabot y el Reino Nublar (juego 3D)]]
# PR #57: Juego más lindo: Cinnabot redondito, pasto tupido, interfaz discreta, música nueva y enemigos con más vida

> [!info] 2026-11-27 · publicado · rama `juego-pulido` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/57)

Pedido de Ale para el juego 3D (sigue aparte del portal, en `juego3d/`):
- **Cinnabot más redondo**: la cabeza se acerca a una esfera, la panza engorda y las patitas son cortas y gorditas.
- **Más animaciones**:
  - rutina de espera: mirar, estirarse y bostezar, saludar con guiño y dormirse;
  - tambaleo en la orilla, derrape (y salto lateral), caída larga pataleando y golpes alternados;
  - estirarse al despegar, inclinarse en las curvas y orejas con resorte.
  - La cara tiene dos expresiones nuevas: dormido y guiño.
- **Pasto y detalles** (`pradera.ts`):
  - pasto tupido de hojas curvas con degradado y manchas de otros verdes;
  - margaritas, tulipanes, arbustos, piedritas, hongos y mariposas;
  - polen flotando y una viñeta suave.
- **Interfaz** chica: solo los corazones y una pausa pequeña. Las monedas, los cristales y los Nubotines aparecen un momento al cambiar o en la pausa. Los letreros, avisos y botones táctiles son más chicos y transparentes.
- **Golpe con E** (antes J/X).
- **Música nueva**: vals de cajita de música para la pradera y un tema propio para el Capitán Trueno.
- **Cámara**: giros mínimos (±5°) según hacia dónde mira Cinnabot; los controles giran con ella.
- **Enemigos**:
  - todos parpadean;
  - el Nubarrón tiene bracitos y rayito, embiste con aviso y queda mareado;
  - el Chispín suelta descargas en anillo;
  - el Granicero tiene retroceso y su marca se cierra al caer el granizo;
  - el jefe hace ondas dobles y triples, rayos en las ondas y brilla cuando está mareado.
- Sonidos nuevos: pasos, aterrizaje, derrape, bostezo y descarga.
- **Pruebas**:
  - `npm test` (con la física del juego), `lint` y `build:web` pasan;
  - en el navegador se revisaron golpe con E, pisotón, giro, cajas, jaulas, marca X, jefe y final, la rutina de espera y la vista de celular.
