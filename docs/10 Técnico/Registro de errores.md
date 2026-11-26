---
tags: [portal-sophia, tecnico]
---
↑ [[Técnico]]
# Registro de errores

Ale se entera de lo que falla antes que Sophia. Se revisa en **dos lugares**:
- **Panel de admin → 🐞 Errores** ([[Panel de Ale y actividad compartida]]).
- **Discord, en el canal `#log-cinnabot`**, que avisa solo.

## De dónde llegan
| Origen | Qué se registra |
|---|---|
| 🌐 Página | Errores sin atrapar, promesas rechazadas y secciones que se caen (`ErrorBoundary`), con la sección, el dispositivo (sistema · navegador · APK · pantalla) y la versión publicada |
| 🖥️ Servidor | Fallas de la Edge Function: rutas de IA, voz, clases y documentos. Si todas las IAs están sin cuota, se registra como ⚠️ aviso |
| 💬 Discord | Fallas al responder `/cinnabot`, `/horario`, `/notas` y los comandos de la biblioteca |
| 📞 Voz del PC | Errores del bot de llamadas (`voz-pc/`), como mucho uno igual cada 10 min |
| 🧸 Cinnabot 3D | Errores del programa y de `/cinnabot3d/` |
| 🛟 Respaldo | Cuando el [[Respaldos|respaldo externo]] falla o encuentra algo raro |

**No se guardan datos de Sophia**: ni preguntas, ni apuntes, ni archivos. Solo el mensaje del error, dónde pasó y la pila, recortados. Se ignora el ruido del navegador: «Script error», ResizeObserver y extensiones.

## Cómo se agrupan y cuándo avisa
- Los errores iguales se juntan en uno, aunque cambien números o ids, y cuentan las veces (×N).
- **Avisa en Discord** cuando:
  - el error es **nuevo**;
  - **vuelve** después de marcarlo resuelto (se reabre solo);
  - **sigue pasando**, como mucho una vez cada 6 horas.
- Se guardan los últimos 300. Cuando sobran, se van primero los resueltos.

## En el panel
- Filtros: sin resolver, resueltos, todos, y por origen.
- Al abrir uno se ve: primera y última vez, dispositivo, versión, cuándo se avisó y la pila.
- Acciones: ✅ marcar resuelto o reabrir, 🗑️ borrar, 📋 copiar (para pegárselo a Claude), 🧹 borrar los resueltos.
- **🧪 Probar aviso** manda un error de prueba para revisar que llegue a `#log-cinnabot`.
- Se actualiza solo cada minuto.

## Configuración
- `DISCORD_BOT_TOKEN` (el mismo del bot) y `DISCORD_CANAL_LOG` (por defecto `1575557397135622235`, `#log-cinnabot`).
- **El bot necesita permiso** para *Ver canal* y *Enviar mensajes* en `#log-cinnabot`. Si el canal es privado, hay que agregar el rol del bot en los permisos del canal.
- **PIN**: ver la lista exige el PIN del panel. El servidor lo compara con `ADMIN_PIN_HASH` (o `VITE_ADMIN_PIN_HASH`). Reportar un error no pide PIN, pero tiene límite por IP; los de origen «prueba» sí piden PIN.

## Cómo funciona
- `src/shared/errores.ts`: guarda en Netlify Blobs (almacén «errores»), agrupa por huella, avisa a Discord y atiende la ruta `/api/errores` (POST reportar; GET, PATCH y DELETE con el PIN en `x-admin-pin`).
- `src/lib/errores.ts`: escucha los errores de la página. El mismo error no se manda más de una vez por minuto, y como mucho 15 por visita.
- Edge Function: `anotar()` en cada `catch`. Discord: `errorDelServidor(…, "discord")`.
- Panel: `ErroresPanel.tsx`.
- Pruebas: `test/errores.test.ts`.

## Cómo llegó a ser así
[[PR 40 - Registro de errores panel 🐞 Errores y avisos en #log-cinnabot|PR #40]]
