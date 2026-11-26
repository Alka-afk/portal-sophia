---
tags: [portal-sophia, historial, pr]
pr: 26
fecha: 2026-11-13
estado: publicado
rama: voz-intencion
---
↑ [[Historial completo]] · **Temas:** [[Apuntes por Discord y voz]] · [[Voz en llamadas de Discord]]
# PR #26: Voz: entiende «agrega este apunte» dicho de cualquier forma

> [!info] 2026-11-13 · publicado · rama `voz-intencion` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/26)

Con «en el cuaderno pruebaa1 agrega este apunte: …», Cinnabot respondía como a una pregunta normal y leía el apunte entero en voz alta. Solo reconocía la orden cuando la frase empezaba con «crea / anota…».

**Arreglo**
- Si la frase tiene un verbo de escribir (crea, agrega, sube, pon, guarda, anota…) y habla de un cuaderno, apunte o nota, en cualquier orden, una IA rápida la interpreta. Recibe la lista de cuadernos y devuelve:
  - si hay que crear un apunte nuevo o agregar a uno existente;
  - el cuaderno exacto, aunque la transcripción lo escriba distinto («prueba a 1» = «pruebaa1»);
  - el título;
  - el texto dictado;
  - si hay que usar «eso» (la última respuesta) o el archivo.
- Después crea o anota y responde corto («Listo, creé el apunte…»), sin leer el contenido.
- Si la IA no responde, siguen funcionando las reglas de antes.
- Solo cambia el portal: no hay que actualizar el programa del PC.

**Prueba**: test/cuadernos.test.ts usa una IA simulada. «En el cuaderno de fisio … agrega este apunte: el sodio entra en la fase cero» crea el apunte con ese texto y responde corto.
