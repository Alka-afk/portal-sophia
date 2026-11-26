---
tags: [portal-sophia, idea]
---
↑ [[Hoja de ruta]]
# Ideas sueltas y pendientes antiguos

## Ideas
- **Modo sin internet**: incluir en el proyecto las tipografías (Baloo 2, Nunito) y los íconos Material Symbols, que hoy vienen de Google Fonts y sin internet aparecen como texto, y guardar la página en caché. La IA, la biblioteca y Firebase seguirán necesitando internet.
- **Notificaciones en el APK** (con el plugin de notificaciones locales de Capacitor):
  - aviso al terminar cada fase del Pomodoro;
  - recordatorios del calendario a su hora;
  - aviso de la próxima clase y del día de una carta sorpresa.
- **Flashcards con repaso espaciado** (tipo Anki): guardar las flashcards que genera Cinnabot y programarlas según cómo le fue. Es parte de [[Cinnabot aprende de Sophia]].
- **Biblioteca en un servidor de la casa**, para no depender de los 3 GB de Netlify.
- **Traer el [[Cinnabot Convertidor]] al repo.**
- **Terminar el [[Robot de escritorio]]**: cableado, firmware y puente con el portal.
- **Herramientas (function calling)** para que Cinnabot consulte datos por su cuenta. En parte ya está hecho con `/horario`, `/notas` y la búsqueda en las apps.

## Pendientes que venían de la v2.0
- [ ] Revisar las reglas de Firestore de los 3 proyectos y confirmar que se revocaron las claves antiguas de Gemini ([[Seguridad]]).
- [ ] El lector de «Mis documentos» muestra capítulos de ejemplo fijos, no el contenido real ([[Mis documentos y Google Drive]]).
- [ ] Hay datos de ejemplo en Drive y en la Biblioteca (Harrison, Nelson, Goodman…).
- [ ] La lista de Groq «rápido» puede incluir modelos retirados (se saltan solos).
- [ ] Las mascotas `cinna.gif` y `chococat.ico` no son Cinnamoroll ni Chococat. `chococat.ico` pesa 270 KB y se puede achicar.
- [ ] El «Hub Sophh» externo sigue en construcción.
- [ ] Probar con servicios reales lo que nunca se probó (Spotify, Google Tasks y Drive).
