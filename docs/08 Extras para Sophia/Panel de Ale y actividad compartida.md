---
tags: [portal-sophia, extras]
---
↑ [[Extras para Sophia]]
# Panel de Ale y actividad compartida

### Panel secreto de Ale (`SecretAdminPanel.tsx`)
- Se abre con `Ctrl+Shift+S`, `Ctrl+Alt+M` o `novio()` en la consola.
- Protegido con **PIN**. El código guarda solo su huella SHA-256, nunca el PIN; se puede cambiar con `VITE_ADMIN_PIN_HASH`.
- **Pestaña 📡 Actividad (la que abre por defecto):**
  - Estado: en línea ahora o sin conexión.
  - En qué sección está Sophia o cuándo fue la última actividad.
  - Número de dispositivos y una tarjeta por cada uno (sección, visitas, pantalla, zona). Los "hace X min" se actualizan solos.
- **Pestaña 💌 Cartas:** escribir, editar, previsualizar y eliminar cartas.
  - Estados de cada carta: Leído ✅, Activo hoy 📬, Programado ⏳ o Pasado 📁.
  - Se puede marcar como leída o no leída.


### Las seis pestañas de hoy
- 📡 **Actividad** (abre por defecto).
- 💌 **Cartas**: [[Cartas de Ale]].
- 🧩 **Apps**: publicar, editar, ocultar y eliminar apps ([[Publicar y conectar apps]]).
- 🛟 **Respaldos**: ver, crear y restaurar ([[Respaldos]]).
- 🐞 **Errores**: lo que falló en la página, el servidor, Discord, la voz del PC, Cinnabot 3D y los respaldos ([[Registro de errores]]).
- 🧭 **Menú**: qué botones del menú se ven y si el encabezado se esconde solo ([[Diseño, menú y atajos]]), para todos los dispositivos. También el **modo liviano** de ese dispositivo ([[Rendimiento]]).

El PIN se cambió después de la v2.0. Atajos: Ctrl+Shift+S, Ctrl+Alt+M o doble clic en la nube ☁️.

### Actividad compartida
- **Activada por defecto**, pero siempre visible para Sophia:
  - Indicador verde "Actividad compartida" arriba (en pantallas pequeñas, solo el punto). Al tocarlo lleva a Mi Perfil.
  - Aviso la primera vez que entra (`sophia_presence_notice_v1`).
  - Interruptor en Mi Perfil para apagarla (`sophia_share_presence` = `"0"`).
- Qué registra: dispositivo (sistema operativo y navegador), tamaño de pantalla, zona horaria, pestaña actual, última conexión, primera visita y número de visitas.
- **No** incluye apuntes ni notas.
- Se actualiza al cambiar de pestaña y cada 45 s.

> [!note] Historia de la actividad compartida
> En la reconstrucción se encontró que el panel registraba la actividad de Sophia sin que ella lo supiera. Primero se dejó apagada por defecto y en manos de ella. Después quedó **activada por defecto pero siempre a la vista**: indicador verde, aviso la primera vez e interruptor en Mi Perfil (`PresenceCard.tsx`). Ver [[Registro detallado v2 (CAMBIOS)]].

## Código
`SecretAdminPanel.tsx` (`@ts-nocheck`), `PresenceCard.tsx`, `src/lib/devices.ts`, `BackupPanel.tsx`, `ErroresPanel.tsx`, `AppPublisher.tsx`, `src/lib/cartas.ts`.

## Otros PR que la tocaron
- [[PR 05 - Respaldos de la nube 🛟 (cada 3 días + restaurar desde el panel de admin)|#5 Respaldos de la nube 🛟 (cada 3 días + restaurar desde el panel de admin)]]
- [[PR 45 - Encabezado que se esconde, horario más lindo con hora de Colombia y botones del menú desde el panel|#45 Encabezado que se esconde, horario más lindo y botones del menú]]
