---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Mapa de archivos

```
portal-sophia/
├─ CLAUDE.md · README.md · CAMBIOS.md · APPS.md · APK.md
├─ docs/                          ← esta documentación (bóveda de Obsidian)
├─ index.html                     ← tema antes de pintar, íconos
├─ server.ts · server/app.ts      ← servidor del PC (Express): /api, límite por IP, CORS
├─ netlify.toml                   ← build, funciones, redirecciones (/api, /cinnabot3d, SPA), salto de publicaciones
├─ netlify/
│  ├─ edge-src/ai.ts              ← fuente de la Edge Function (IA, biblioteca, voz, discord…)
│  ├─ edge-functions/ai.js        ← generado (no editar)
│  └─ functions/api.ts · respaldo-auto.mts · cinnabot-nocturno.mts
├─ .github/workflows/ pruebas.yml · android-apk.yml
├─ capacitor.config.json · android-resources/      ← APK
├─ public/ horario.html · semestre.html · visor/ (generado) · preguntas/ (jugar.html generado + importar/) · offline.html · imágenes
├─ scripts/ visor-desde-lector.mjs · plantilla-preguntas.mjs · exportar-bancos-apps.mjs · respaldo/
├─ apps/                          ← Cloudflare Pages (público)
│  ├─ apps.json · _cinnabot.js · _headers · index.html
│  ├─ fuentes/ (pedacitos para Cinnabot) · <slug>/index.html (15 apps)
│  └─ lector/pdfs/
├─ src/
│  ├─ App.tsx · main.tsx · index.css · theme-tokens.css (generado) · types.ts
│  ├─ context/AppContext.tsx      ← estado global, sincronización, Pomodoro, tareas, cartas, actividad
│  ├─ components/                 ← una pantalla por sección + cuaderno/
│  ├─ lib/                        ← navegador: firebase*, promedioFirebase, cartas, devices, geminiClient,
│  │                                googleDrive/Tasks, spotify, voice, speaker, fuentes, apps, appExtract,
│  │                                appPublisher, claseApps, cuadernoDraw, docxPdf, imageSearch, fileExtract…
│  └─ shared/                     ← navegador + servidor:
│     ├─ ai/ ai.ts · tasks.ts · prompts.ts · clase.ts · cuaderno.ts
│     ├─ biblioteca.ts · bibliotecaHttp.ts · library.ts · search.ts · backup.ts · cfBrowser.ts
│     ├─ discord.ts · discordApi.ts · discordLibrary.ts · sophiaData.ts · memoriaSophia.ts
│     ├─ semestre.ts · semestreEstudio.ts   ← Mi semestre
│     (src/lib/portalAjustes.ts: botones ocultos y encabezado automático)
│     ├─ cuadernos.ts · cuadernosBuscar.ts · esquema.ts · defaultEvals.ts
│     └─ voz.ts · vozClase.ts · vozPrompts.ts · vozDocumento.ts · docPrompt.ts · docsCerebro.ts · docsPrompts.ts
├─ clase3d/                       ← Cinnabot 3D (Vite + Three.js + Electron)
│  ├─ electron/ main.cjs · preload.cjs
│  ├─ modelo/cinnabot.blend · public/cinnabot.glb
│  └─ src/ main · escena · cara · clase · companero · lector · documentos · pizarra · voz · escucha · cerebro · ajustes · archivos
├─ juego3d/                       ← juego «Cinnabot y el Reino Nublar» (Vite + Three.js, aparte, no se publica)
│  ├─ index.html · vite.config.ts · README.md · publico/musica/ (muestras de instrumentos)
│  └─ src/ main · juego · cinematica · jugador · cinnabot · cara · enemigos · bichos · jefes · mecanicas · tema · reinos · estilosIsla · generador · terreno · tierraMalla · destruibles · mapa · mapaIsla · mapaDecor · mapaCielo · mapaCinnaria · sueloCinnaria · nivelCinnaria · visitaCinnaria · adornosCinnaria · camaraLibre · canje · maquina · pantallaGarra · panelMaquina · mapaGuarida · nubesBonitas · objetos · guantes · mundo · nubes · pradera · post · musica · efectos · audio · entrada · geometrias · texturas · nivel1 … nivel8 · niveles · ayudasNivel · tipos · version
├─ voz-pc/                        ← Cinnabot en las llamadas (PC de Ale)
│  ├─ bot/ cinnabot-voz.mjs · audio · frases · lector · prueba.test.mjs
│  ├─ servicio/ servicio.py · chatterbox_srv.py · requirements*.txt
│  ├─ panel/ Cinnabot.ps1 · Cinnabot.vbs
│  └─ instalar · iniciar · detener · inicio-con-windows · quitar-del-inicio · crear-acceso-directo · instalar-voz-natural (.bat)
└─ test/                          ← pruebas + mocks/firestoreShim.ts
```
- [[PR 60 - Juego 1.0.4 intro cinemática, cámara más baja, nubes y neblina nuevas y animaciones en todo|#60 Juego 1.0.4: intro cinemática, nubes y neblina nuevas]]
- [[PR 61 - Juego 1.0.5 gráficos como la ilustración islas de roca, pasto con textura, árboles y cascadas|#61 Juego 1.0.5: islas de roca, pasto con textura y texturas pintadas por código]]
- [[PR 63 - Juego 1.0.7 capítulos 2 y 3, trepar, minijuegos, jefe nuevo, estilo tierno y arreglo de la última bandera|#63 Juego 1.0.7: capítulos 2 y 3 (nivel2, nivel3, niveles, ayudasNivel)]]
- [[PR 64 - Juego 1.0.8 ambientaciones por capítulo, enemigos y jefes nuevos, combo y picada, ventarrones y géiseres|#64 Juego 1.0.8: enemigos, jefes, mecánicas y ambientaciones (bichos, jefes, mecanicas, tema)]]
- [[PR 65 - Juego 1.0.9 siete reinos árboles gigantes, castillo de ladrillos, nieve, arcoíris, volcán y estrellas|#65 Juego 1.0.9: siete reinos (reinos, estilosIsla, generador, mapa, mapaIsla, mapaDecor, nivel4 … nivel7)]]
- [[PR 66 - Juego 1.1.0 Reino de los Cerezos, ballena estelar, dragones y arcoíris en el cielo|#66 Juego 1.1.0: Reino de los Cerezos, Cinnaria y niveles de tierra firme (nivel8, mapaCielo, mapaCinnaria, mapaGuarida, nubesBonitas, terreno, tierraMalla, destruibles)]]
