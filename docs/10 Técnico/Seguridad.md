---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Seguridad

## Seguridad y privacidad
- [ ] **Revocar las claves de Gemini** que estaban escritas en el código original.
- [ ] **Reglas de seguridad de Firestore** en los 3 proyectos. No las revisé: si están abiertas, cualquiera con la configuración pública podría leer o escribir.
- La clave de Groq se pegó en el chat: si se filtra, revocarla en console.groq.com/keys.
- Las claves web de Firebase (`AIza…`) son públicas por diseño. La protección real son las reglas de Firestore.
- El PIN del panel secreto no está en el código (solo su huella SHA-256). Aun así, la protección real de las cartas son las reglas de Firestore.
- `.env` nunca se sube a GitHub (`.gitignore`). El repositorio es **privado**.
- La actividad compartida es visible para Sophia y se puede apagar.
- En el plan gratis de **Gemini**, Google puede usar los datos para mejorar sus productos. **Groq** no entrena con los datos.

## Lo que se agregó después
- `/api/discord` comprueba la firma Ed25519 de Discord.
- `/api/voz` está protegido con `VOZ_CLAVE`, y `GET /api/voz` dice si hay clave sin revelarla.
- El token de GitHub del panel de apps queda solo en el navegador, con permiso únicamente sobre `portal-sophia`.
- Las animaciones de las clases y los esquemas corren en marcos aislados, sin acceso al portal.
- Los respaldos y las restauraciones se pueden deshacer.
- El `.env` de `voz-pc/` tiene el token del bot: no se comparte.
- **Todo `apps/` es público**, incluidos los PDF del lector.
- El APK ya no lleva claves (PR #15).

## Pendiente
- Revisar las **reglas de Firestore** de los 3 proyectos.
- Confirmar que se revocaron las claves de Gemini que estaban en el código original.
