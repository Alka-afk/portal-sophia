---
tags: [portal-sophia, historial, pr]
pr: 24
fecha: 2026-11-13
estado: publicado
rama: voz-diag
---
↑ [[Historial completo]] · **Temas:** [[Voz en llamadas de Discord]] · [[Apuntes por Discord y voz]]
# PR #24: Voz: solo responde cuando lo nombran

> [!info] 2026-11-13 · publicado · rama `voz-diag` · [ver en GitHub](https://github.com/Alka-afk/portal-sophia/pull/24)

Cinnabot solo habla cuando lo nombran, y en la ventana se ve qué oyó aunque no responda.

**Solo con el nombre** (`SOLO_CON_NOMBRE=si`, ahora por defecto)
- Responde solo si dicen «Cinnabot», aunque haya una sola persona en la llamada.
- Sin nombrarlo, solo acepta órdenes («para», «sigue»…) mientras está hablando, y «sí» justo después de «¿sigo leyendo?».
- Ya no hay ventana de 25 s para seguir hablándole sin nombrarlo. Con `SOLO_CON_NOMBRE=no` vuelve el comportamiento de antes.

**Whisper ya no inventa frases con el nombre**
- Con ruido, a veces repetía la pista que le damos para escribir bien las palabras, y esa pista dice «Cinnabot».
- Eso hacía que el bot hablara solo. Ahora esas frases se descartan.

**Qué escribe en la ventana**
- 👂 cuando empieza a escuchar a alguien.
- 💤 lo que oyó pero ignoró porque no lo nombraron.
- 🔇 cuando el audio llega muy bajito.
- 🤷 cuando no entendió.

**Apunte nuevo**: también entiende «sube el apunte…», «súbelo como apunte» y «guárdalo como apunte».

Hay que actualizar el programa del PC (zip nuevo).
