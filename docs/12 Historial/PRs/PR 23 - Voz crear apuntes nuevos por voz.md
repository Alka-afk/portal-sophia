---
tags: [portal-sophia, historial, pr]
pr: 23
fecha: 2026-11-13
estado: publicado
rama: voz-apunte
---
↑ [[Historial completo]] · **Temas:** [[Voz en llamadas de Discord]] · [[Apuntes por Discord y voz]]
# PR #23: Voz: crear apuntes nuevos por voz

> [!info] 2026-11-13 · publicado · rama `voz-apunte` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/23)

Con esto se pueden crear apuntes nuevos en los Cuadernos hablándole a Cinnabot en la llamada.

**Qué se puede decir**
- «Crea un apunte nuevo en fisio llamado Potencial de acción: el potasio sale en la fase tres» crea el apunte con ese título y ese texto.
- «Crea un apunte en bioquímica con el resumen de este archivo» (o «… de lo que leíste»):
  - la IA arma un apunte de estudio con títulos y viñetas;
  - el título queda «Resumen: <archivo>»;
  - si es largo, se reparte en varias páginas.
- «Crea un apunte en fisio con eso» y «guarda eso en el cuaderno de fisio» guardan lo último que respondió Cinnabot.
- «Crea un apunte en fisio» sin contenido crea un apunte vacío con la fecha de hoy.
- Si no reconoce el cuaderno, pregunta cuál y nombra los que hay.

**Detalles**
- `crearApunte()`:
  - los títulos «## » quedan en negrita morada y los «- » como viñetas;
  - cada sección va en su propio cuadro, para moverlas fácil en el editor;
  - arriba lleva la etiqueta «Creado desde Discord · quién · hora».
- Solo cambia el portal: no hay que actualizar el programa del PC.

**Pruebas**
- test/cuadernos.test.ts: título y texto dictado, cuaderno que no existe, apunte vacío, «con eso» y «guarda eso», texto largo en varias páginas sin salirse de la hoja.
- Se revisó cómo se ve la página en el portal.
