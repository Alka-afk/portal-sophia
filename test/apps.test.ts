/* Panel de apps: cortar el texto de una página en pedacitos para Cinnabot. */
import assert from "node:assert/strict";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real
const { chunkBlocks, slugify } = await import("../src/lib/appExtract");
let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

assert.equal(slugify("Farmacología Pediátrica 2"), "farmacologia-pediatrica-2");
assert.equal(slugify("  ¡Hola!  "), "hola");
ok("slugify quita tildes y símbolos");

const blocks = [
  { h: 1, t: "Farmacología" },
  { h: 0, t: "Introducción general a la farmacocinética y farmacodinamia en niños." },
  { h: 2, t: "Absorción" },
  { h: 0, t: "La absorción oral en neonatos es más lenta por el vaciamiento gástrico." },
  { h: 0, t: "x".repeat(10) },
  { h: 2, t: "Distribución" },
  ...Array.from({ length: 30 }, (_, i) => ({ h: 0, t: `Dato ${i}: el agua corporal total es mayor en lactantes, lo que aumenta el volumen.` })),
];
const fr = chunkBlocks(blocks, "farmaco", "Página");
assert.equal(fr[0].titulo, "Farmacología");
assert.equal(fr[1].titulo, "Absorción");
assert.equal(fr[1].seccion, "Farmacología · Absorción");
assert.ok(fr[1].texto.includes("neonatos") && fr[1].texto.includes("xxxx"));
ok("corta por títulos y arma la sección");
const dist = fr.filter((x) => x.seccion.endsWith("Distribución"));
assert.ok(dist.length >= 3 && dist.every((x) => x.texto.length <= 900));
assert.equal(dist[1].titulo, "Distribución (parte 2)");
ok(`textos largos se dividen en partes de ≤900 (${dist.length} partes)`);
assert.deepEqual(fr.map((x) => x.id), fr.map((_, i) => `farmaco-${i}`));
ok("ids correlativos");
const big = chunkBlocks([{ h: 0, t: Array.from({ length: 500 }, (_, i) => `palabra${i}`).join(" ") }], "p", "Solo texto");
assert.ok(big.length >= 4 && big[0].titulo === "Solo texto");
ok("sin títulos usa el título de la página y corta bloques gigantes");
assert.equal(chunkBlocks([{ h: 0, t: "a" }, { h: 0, t: "a" }], "p", "t").length, 0);
ok("descarta textos vacíos o mínimos");
console.log(`✔ ${n} pruebas del panel de apps OK`);
