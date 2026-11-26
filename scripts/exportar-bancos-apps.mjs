/**
 * Pasa los bancos de preguntas que hoy son apps (misma plantilla) a JSON, para importarlos en la sección Preguntas:
 *   public/preguntas/importar/<slug>.json + index.json
 *   node scripts/exportar-bancos-apps.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const BANCOS = [
  { slug: "fisiopatologia-preg", titulo: "Banco de Fisiopatología · 40 preguntas", materia: "Fisiopatología", icono: "🩺" },
  { slug: "banco-de-fisiopatologia-75-pregu", titulo: "Banco de Fisiopatología · 75 preguntas", materia: "Fisiopatología", icono: "🧠" },
];
mkdirSync("public/preguntas/importar", { recursive: true });
const index = [];
for (const b of BANCOS) {
  const html = readFileSync(`apps/${b.slug}/index.html`, "utf8");
  const src = /const PREGUNTAS = (\[[\s\S]*?\n\]);/.exec(html)?.[1];
  if (!src) throw new Error("Sin PREGUNTAS en " + b.slug);
  const preguntas = vm.runInNewContext(`(${src})`, {}, { timeout: 2000 });
  const emo = vm.runInNewContext(`(${/var EMO=(\{[^}]*\});/.exec(html)?.[1] || "{}"})`);
  writeFileSync(`public/preguntas/importar/${b.slug}.json`, JSON.stringify({ ...b, preguntas, emojis: emo }));
  index.push({ ...b, n: preguntas.length });
  console.log(b.slug, preguntas.length, "preguntas");
}
writeFileSync("public/preguntas/importar/index.json", JSON.stringify(index, null, 1));
