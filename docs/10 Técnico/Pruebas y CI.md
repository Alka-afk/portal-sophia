---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Pruebas y CI

`npm test` corre todas las pruebas con `tsx`. Usan IAs simuladas, así que no gastan cuota. `npm run lint` revisa los tipos.

| Archivo | Qué prueba | Nota |
|---|---|---|
| `ai.test.ts` | Failover, modelos retirados, cuotas, caché, límite por IP, documentos grandes, Gemini elegido sin Deepgram | [[Cerebro de Cinnabot (IA)]] |
| `library.test.ts` | Europe PMC, MedlinePlus, idioma, traducción, resumen, CORS | [[Biblioteca médica pública]] |
| `fuentes.test.ts` | Buscador BM25 | [[Fuentes de Cinnabot]] |
| `apps.test.ts` | Panel para publicar apps | [[Publicar y conectar apps]] |
| `voice.test.ts` · `vozClase.test.ts` | Modo voz y modos de estudio | [[Modo voz en la página]] |
| `vozDocumento.test.ts` · `docsCerebro.test.ts` | Explicar y razonar documentos | [[Cinnabot con documentos]] |
| `clase.test.ts` · `claseApps.test.ts` | Clases y apps nombradas en una clase | [[Clases con Cinnabot]] |
| `backup.test.ts` | Respaldos y restauración | [[Respaldos]] |
| `discord.test.ts` | Comandos y firma | [[Cinnabot en Discord]] |
| `sophiaData.test.ts` | Horario y notas por Firestore REST | [[Calculadora y notas]] |
| `biblioteca.test.ts` | Biblioteca, Word → PDF, foto de esquemas | [[Biblioteca de documentos]] |
| `cuadernos.test.ts` | Cuadernos, `/apuntar` y apuntes por voz | [[Cuadernos (tablero)]] |
| `netlify-fn.test.ts` | La Function de Netlify | — |
| `bibliotecaFicha.test.ts` | Ficha de Cinnabot: armado con IA simulada, materia, banco, omitidos, error, búsqueda y borrado | [[Biblioteca de documentos]] |
| `preguntas.test.ts` | Sección Preguntas: limpiar lo de la IA, juntar lotes y clave, nube, resultados por tema y la tarea de IA | [[Sección Preguntas]] |
| `errores.test.ts` | Registro de errores: agrupar, avisos a Discord, PIN, resolver y ruido | [[Registro de errores]] |
| `memoriaSophia.test.ts` | Cinnabot aprende de Sophia: de quién aprende, registro, consolidar, contexto, olvidar, resumen de la noche, repaso inteligente y pedidos de Discord | [[Cinnabot aprende de Sophia]] |
| `semestre.test.ts` | Mi semestre: limpiar datos, notas, saltar semanas y choques, calendario, importar lo viejo, vista para Discord, preparar exámenes y oficial | [[Mi semestre]] |
| `agente.test.ts` | Chat de Cinnabot: filtro de acciones, apunte en cuaderno (y crear cuaderno o preguntar cuál), preguntas como banco, flashcards del adjunto, examen y recordatorio en Mi semestre, biblioteca y acciones del navegador, menú «/» y respuesta sin planificador | [[Chat de Cinnabot]] |
| `malla.test.ts` | Malla curricular: datos de la UPB, avance y promedio, lo que lee Cinnabot, llevar a Mi semestre y sincronizar con las notas | [[Malla curricular]] |
| `juego.test.ts` | Juego 3D: alturas de los saltos, el camino principal del capítulo 1 se hace saltando y planeando, los secretos piden su movimiento, las argollas de los Guantes Resorte, la corriente de aire, rodar, que todo esté sobre su isla los cañones de nube (cada uno deja en su isla y la Isla Arcoíris solo se alcanza con el cañón), que cada bandera haga reaparecer adentro de su isla, y los capítulos 2 y 3 completos (objetos sobre sus islas, camino principal con las plataformas que se mueven en su punta, enredaderas que se trepan y que saltando no se alcanzan, cañones y la corriente del lago), los géiseres y el ventarrón, que los enemigos nuevos y los jefes se derroten cada uno a su manera, los capítulos 4 a 8 completos, sus géiseres y corrientes, el hielo que resbala y las llamaradas que queman, y los 16 niveles de camino de los reinos (tierra firme): cada tramo del camino hecho a pie o saltando, de punta a punta, los recovecos de la cuesta del granizo y las rocas de oro; pared, salto de pared y cornisa; las chimeneas de las mesetas (se suben con saltos de pared); planchazo, salto de panza, salto rodante, tobogán, empujar y moverse colgado; Cinnaria por dentro (suelo, lugares libres de casas y de adornos, la escalera y los cañones); la Máquina de la Suerte (canje de cristales, física del pozo y un tiro de la garra) | [[Cinnabot y el Reino Nublar (juego 3D)]] |
| `respaldoExterno.test.ts` | Respaldo externo: retención, alertas, copia incremental, recuperar | [[Respaldos]] |
| `voz-pc/bot/prueba.test.mjs` | Nombre con errores de Whisper, órdenes, lector, audio | [[Voz en llamadas de Discord]] |

Todas las pruebas ponen `CINNABOT_MEMORIA=off` y `PORTAL_SEMESTRE=off` (salvo `memoriaSophia.test.ts`, que usa una nube simulada), así nunca escriben en la memoria real.

Hay un simulador de Firestore en `test/mocks/firestoreShim.ts` y una configuración para capturas sin internet en `vite.mock.config.ts`. Muchos PR también se revisaron de punta a punta con Playwright y capturas en varios tamaños de pantalla.

## CI (desde el PR #38)
`.github/workflows/pruebas.yml` corre `lint`, `test` y `build:web` en cada PR y en cada push a `main`. Si algo falla, el PR queda en rojo.

## Pendiente
La prueba de voz llama a Google Cloud TTS de verdad (sale un 403 en la consola). Debería simularse.

## Otros PR que la tocaron
- [[PR 38 - Documentación del proyecto (bóveda Obsidian), CLAUDE.md y CI de pruebas|#38 Documentación del proyecto (bóveda Obsidian), CLAUDE.md y CI de pruebas]]
- [[PR 43 - Cinnabot aprende de Sophia memoria, contexto en todos lados, repaso inteligente y resumen de la noche|#43 Cinnabot aprende de Sophia]]
- [[PR 44 - Mi semestre horario, notas y calendario juntos, con exámenes que Cinnabot prepara|#44 Mi semestre]]
- [[PR 56 - Cinnabot y el Reino Nublar el juego 3D aparte, con Cinnabot, historia y capítulo 1|#56 Cinnabot y el Reino Nublar: el juego 3D aparte, con Cinnabot, historia y capítulo 1]]
- [[PR 58 - Juego estilo Astro Bot gráficos de juguete, Guantes Resorte, viento, botón azul, pelotas y música con instrumentos reales|#58 Juego estilo Astro Bot: gráficos, Guantes Resorte y música con instrumentos reales]]
- [[PR 59 - Juego AAA Cinnabot flotante, fortaleza de verdad, sin neblina, cañones de nube e Isla Arcoíris|#59 Juego AAA: Cinnabot flotante, fortaleza de verdad, sin neblina, cañones de nube e Isla Arcoíris]]
- [[PR 63 - Juego 1.0.7 capítulos 2 y 3, trepar, minijuegos, jefe nuevo, estilo tierno y arreglo de la última bandera|#63 Juego 1.0.7: capítulos 2 y 3, trepar, minijuegos, jefe nuevo, estilo tierno y arreglo de la última bandera]]
- [[PR 64 - Juego 1.0.8 ambientaciones por capítulo, enemigos y jefes nuevos, combo y picada, ventarrones y géiseres|#64 Juego 1.0.8: ambientaciones por capítulo, enemigos y jefes nuevos, combo y picada, ventarrones y géiseres]]
- [[PR 65 - Juego 1.0.9 siete reinos árboles gigantes, castillo de ladrillos, nieve, arcoíris, volcán y estrellas|#65 Juego 1.0.9: siete reinos (árboles gigantes, castillo de ladrillos, nieve, arcoíris, volcán y estrellas)]]
- [[PR 66 - Juego 1.1.0 Reino de los Cerezos, ballena estelar, dragones y arcoíris en el cielo|#66 Juego 1.1.0: capítulo 8 (Reino de los Cerezos) en las pruebas]]
