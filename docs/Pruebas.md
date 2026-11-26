---
tags: [portal-sophia, pruebas]
---
# Pruebas

`npm test` corre todas las pruebas con `tsx`. Usan proveedores de IA simulados, así que no gastan cuota. `npm run lint` revisa los tipos.

| Archivo | Qué prueba |
|---|---|
| `ai.test.ts` | Failover entre IAs, documentos grandes y recorte de pedidos |
| `library.test.ts` | Biblioteca pública (Europe PMC, MedlinePlus) |
| `fuentes.test.ts` | Buscador BM25 de fuentes |
| `apps.test.ts` | Panel para publicar apps |
| `voice.test.ts`, `vozClase.test.ts`, `vozDocumento.test.ts` | Modo voz, clases y explicación de documentos |
| `clase.test.ts`, `claseApps.test.ts` | Clases con pizarra y apps nombradas en una clase |
| `backup.test.ts` | Respaldos y restauración |
| `discord.test.ts` | Comandos de Discord y firma |
| `sophiaData.test.ts` | Datos de Sophia por Firestore REST (horario, notas) |
| `biblioteca.test.ts` | Biblioteca de documentos y Discord |
| `cuadernos.test.ts` | Cuadernos |
| `docsCerebro.test.ts` | Razonamiento sobre documentos |
| `netlify-fn.test.ts` | La Function de Netlify (salud y respuesta sin claves) |

Hay un simulador de Firestore en `test/mocks/firestoreShim.ts`.

## CI
`.github/workflows/pruebas.yml` corre `lint`, `test` y `build:web` en cada PR y en cada push a `main`. Si algo falla, el PR queda en rojo.

## Pendiente
- La prueba de voz intenta llamar a Google Cloud TTS de verdad (sale un 403 en la consola). Debería simularse.
