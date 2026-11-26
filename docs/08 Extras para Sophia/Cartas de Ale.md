---
tags: [portal-sophia, extras]
---
↑ [[Extras para Sophia]]
# Cartas de Ale (cartas sorpresa)

### Cartas sorpresa (`SurpriseLetterModal.tsx` + `lib/cartas.ts`)
- Ale programa cartas con fecha de inicio y de fin (pueden durar varios días), título, mensaje, firma (por defecto "Ale ❤️"), ícono y animación.
  - Íconos: carta de amor, flor, medicina / examen, cumpleaños, corazón brillante, motivación.
  - Animaciones: lluvia de corazones, flores pastel, estrellas doradas o confeti.
- El día que corresponde aparece el botón **"Carta Especial"** y se abre la carta: "📅 Mensaje Especial", "Con todo mi amor:".
- Se guarda como leída. Se sincroniza en Firestore (`mensajes_sorpresa`), en el espacio REST `sophia-cartas-space-2026` y en una copia local.

## Arreglos posteriores (sección 6g de CAMBIOS)
- **Ahora se pueden borrar de verdad.** Antes, al juntar las cartas del navegador, la nube y Firestore se sumaba todo y la carta borrada volvía. Ahora también se guarda la lista de cartas borradas (`cartas-borradas-v1`), y cada cambio lleva `updatedAt`: gana el más reciente, así que «marcar como no leída» también se respeta.
- La carta nueva aparece aunque la otra persona ya tenga el portal abierto (antes, solo al recargar).
- Si la nube no responde, el portal no sube su copia, para no borrar cartas ajenas.
- Los respaldos respetan la restauración (`restauradoEn`).

Se escriben desde el [[Panel de Ale y actividad compartida|panel secreto]], pestaña 💌 Cartas.
