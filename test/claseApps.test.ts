/* Clases: abrir una app en la sección pedida, con los datos reales de las fuentes */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findApp, resolveSection, type Frag } from "../src/lib/claseApps.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const cat = JSON.parse(readFileSync("apps/apps.json", "utf8")).apps;
const frags: Frag[] = [];
for (const a of cat)
  for (const id of [a.fuente, ...(a.fuentesExtra || [])].filter(Boolean)) {
    try {
      const d = JSON.parse(readFileSync(`apps/fuentes/${id}.json`, "utf8"));
      for (const f of d.fragmentos) frags.push({ sourceId: id, title: f.titulo, section: f.seccion || "", text: f.texto });
    } catch {}
  }
const noRetrieve = () => ({ citations: [], context: "" });

const lector = findApp("revisa lector comparado, el resumen del capítulo 1", cat);
assert.equal(lector?.nombre, "Lector comparado");
const sec = resolveSection("revisa lector comparado, el resumen del capítulo 1", lector!, frags, noRetrieve);
assert.match(sec.partes[0], /^Capítulo 1 · /);
assert.equal(sec.resumen, true);
assert.ok(sec.context.includes("Para qué sirve el sistema inmunitario") && sec.context.length > 2000, "trae el capítulo completo");
assert.ok(!/Capítulo 2/.test(sec.context.split("\n").filter((l) => l.startsWith("### ")).join("\n")), "solo el capítulo 1");
console.log("  ✅ «revisa lector comparado, el resumen del capítulo 1» → abre el resumen del Capítulo 1 con su texto completo");

assert.equal(findApp("abre el atlas 3d", cat)?.nombre, "Atlas 3D del Sistema Inmune");
assert.equal(findApp("muéstrame enfermedades renales", cat)?.nombre, "Enfermedades renales");
assert.equal(findApp("¿qué es la inmunidad innata?", cat), null);
assert.equal(findApp("explícame el síndrome nefrótico", cat), null);
console.log("  ✅ reconoce apps nombradas (atlas, renales) y no abre nada en preguntas normales");

// las apps traen la guía de Cinnabot
for (const a of cat) {
  const html = readFileSync(`apps/${a.slug}/index.html`, "utf8");
  assert.ok(html.includes("../_cinnabot.js"), `falta la guía en ${a.slug}`);
}
console.log(`  ✅ las ${cat.length} apps traen la guía para ir a una sección`);
console.log("\n✔ clases + apps: 3 pruebas OK");
