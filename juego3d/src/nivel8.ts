/**
 * Capítulo 8 · Reino de los Cerezos (rescatar a Kumo). Templos antiguos entre montañas de niebla, bosques de
 * bambú, cerezos en flor, puertas rojas y faroles de papel. Las islas son de roca clara con musgo.
 *
 * El recorrido es el del Reino Estelar (nivel7.ts) visto en espejo (izquierda ↔ derecha), así que ya está
 * probado que se puede hacer; cambian los nombres, los enemigos, el géiser (de agua) y el guardián:
 *   A. El Patio de la Entrada → islitas (una se cae) → el Estanque de las Carpas (bandera 1), con un GÉISER
 *      de agua que lanza a la Pagoda Alta.
 *   B. Pagoda Alta → nube que se cae → plataforma viajera → islita → el Jardín de Piedras (bandera 2), con
 *      una CORRIENTE a la islita secreta.
 *   C. ASCENSOR que baja → islita → puente con VIENTO DE MONTAÑA → islitas → el mirador (bandera 3) →
 *      puente → la arena del Búho del Templo.
 */
import type { NivelDef } from "./tipos";
import { NIVEL_7 } from "./nivel7";

/** Copia un nivel dado vuelta de izquierda a derecha (x → −x). */
function espejo(n: NivelDef): NivelDef {
  const c = structuredClone(n);
  const voltear = (o: { x: number } | undefined) => o && (o.x = -o.x);
  c.inicio.x = -c.inicio.x;
  c.plataformas.forEach((p) => {
    p.x = -p.x;
    if (p.mueve?.dx) p.mueve.dx = -p.mueve.dx;
  });
  for (const lista of [c.monedas, c.cristales, c.nubotines, c.corazones, c.cajas, c.marcas, c.banderas, c.letreros, c.arboles, c.casas, c.corrientes, c.geiseres, c.ventarrones, c.arcoiris] as ({ x: number }[] | undefined)[]) lista?.forEach(voltear);
  c.enemigos.forEach((e) => {
    e.x = -e.x;
    if ("hasta" in e) e.hasta.x = -e.hasta.x;
  });
  c.ventarrones?.forEach((v) => (v.dir = -v.dir));
  voltear(c.arena);
  voltear(c.amigo);
  return c;
}

const base = espejo(NIVEL_7);
const NOMBRES_NUBOTINES = ["Bambusito", "Carpita", "Pétalo", "Farolito", "Grullita"];
const NOMBRES_CRISTALES = ["Cristal de la Pagoda Alta", "Cristal de la corriente", "Cristal de la viajera", "Cristal del viento de montaña", "Cristal del Búho del Templo"];
const COLORES = [0xffb8d0, 0x9ad08a, undefined, undefined, undefined, 0xffd04a, undefined, undefined, undefined, 0xffb8d0, undefined];

export const NIVEL_8: NivelDef = {
  ...base,
  numero: 8,
  nombre: "Reino de los Cerezos",
  meta: "Rescata a Kumo",
  tema: "oriente",
  nubotines: base.nubotines.map((n, i) => ({ ...n, nombre: NOMBRES_NUBOTINES[i] ?? n.nombre })),
  cristales: base.cristales.map((c, i) => ({ ...c, nombre: NOMBRES_CRISTALES[i] ?? c.nombre })),
  enemigos: base.enemigos.map((e, i) => ("color" in e && COLORES[i] ? { ...e, color: COLORES[i] } : e)),
  letreros: [
    { ...base.letreros[0], titulo: "Reino de los Cerezos", texto: "Kumo, el último amigo, está en el templo de lo alto. ¡Sube entre los cerezos!" },
    { ...base.letreros[1], titulo: "Géiser del estanque", texto: "Cuando burbujea, párate encima: el agua te lanza a la Pagoda Alta." },
    { ...base.letreros[2], titulo: "Corriente", texto: "Planea dentro de la corriente para subir a la islita secreta." },
    { ...base.letreros[3], titulo: "Viento de montaña", texto: "En el puente sopla viento de lado a ratos. ¡Cruza en la calma!" },
    { ...base.letreros[4], titulo: "¡Cuidado!", texto: "El Búho del Templo vuela entre los cerezos y tira plumas afiladas. ¡Esquívalas y golpéalo cuando baje!", teclas: ["Saltar", "Golpe / bomba"] },
  ],
  geiseres: base.geiseres!.map((g) => ({ ...g, estrellas: false })),
  arena: { ...base.arena!, jefe: "Búho del Templo", tipo: "ventisca", piel: "templo" },
  amigo: { ...base.amigo!, nombre: "Kumo" },
  final: ["¡Cinnabot! ¡Cruzaste todos los reinos para encontrarme!", "Ya estamos todos… solo falta la Fortaleza Tormenta del Barón Granizo.", "¡Juntos lo lograremos!"],
};
