/* Fuentes de Cinnabot: buscador local, menciones, contexto y datos del lector (sin internet). */
import assert from "node:assert/strict";
import fs from "node:fs";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real
(globalThis as any).localStorage = { _s: new Map(), getItem(k: string) { return this._s.get(k) ?? null; }, setItem(k: string, v: string) { this._s.set(k, String(v)); } };
const F = await import("../src/lib/fuentes");
const { buildChatMessages } = await import("../src/shared/ai/tasks");

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

// páginas importadas
const idx = JSON.parse(fs.readFileSync("public/fuentes/index.json", "utf8"));
const frags: any[] = [];
const infos: any[] = [];
for (const f of idx.fuentes) {
  const d = JSON.parse(fs.readFileSync("public/" + f.archivo, "utf8"));
  infos.push({ id: f.id, name: f.nombre, icon: f.icono, group: "paginas", aliases: [f.id, ...(f.id === "parcial-cardiopulmonar" ? ["parcial"] : [])], description: "", link: { kind: "url", url: f.url } });
  d.fragmentos.forEach((x: any) => frags.push({ id: x.id, sourceId: f.id, section: x.seccion, title: x.titulo, text: x.texto, link: { kind: "url", url: f.url } }));
}
assert.equal(idx.fuentes.length, 5);
ok(`5 páginas importadas con ${frags.length} fragmentos`);

// portal
const portal = F.portalFragments(
  {
    notes: [{ id: "n1", title: "Diuréticos de asa", subject: "Farmacología", content: "La **furosemida** inhibe el cotransportador NKCC2 en el asa de Henle. Efectos adversos: hipopotasemia, ototoxicidad." }],
    schedule: [
      { title: "Fisiología Teoría", startTime: "14:00", endTime: "18:00", dayOfWeek: 4, location: "Aula 104" },
      { title: "Semiología Práctica", startTime: "06:00", endTime: "08:00", dayOfWeek: 5 },
    ],
    calendarNotes: { "2026-11-10": [{ text: "Parcial de Inmunología", time: "08:00" }] },
    googleTasks: [{ title: "Repasar MHC" }],
    library: [{ id: "b1", title: "Guía de sepsis pediátrica", category: "Pediatría", description: "Criterios y manejo inicial" }],
  },
  new Date("2026-11-05T10:00:00"),
);
const today = portal.find((f) => f.id === "horario-hoy")!;
assert.match(today.text, /Hoy es jueves/); assert.match(today.text, /Fisiología Teoría/); assert.match(today.text, /mañana \(viernes\): 06:00–08:00 Semiología/);
ok("horario: arma «hoy y mañana» con las clases correctas");
assert.ok(!portal.find((f) => f.sourceId === "apuntes")!.text.includes("**"));
ok("apuntes: limpia el Markdown");

// lector
const lector = F.lectorFragments({ actualizado: 1, anotaciones: [{ id: "a1", documento: "Documento 2 · Cap. 4–5", pagina: 12, version: "traducido", texto: "Los TLR endosomales reconocen ácidos nucleicos", nota: "TLR3, 7, 8 y 9" }], tablero: [{ id: "t1", tipo: "tarjeta", texto: "MHC-I presenta péptidos citosólicos a CD8", nota: "", meta: "Doc 3" }] });
assert.equal(lector.length, 2); assert.match(lector[0].section, /pág\. 12/);
ok("lector: subrayados con página y tablero de ideas");

const index = new F.SourceIndex([...portal, ...frags, ...lector]);
const all = [...F.PORTAL_SOURCES, ...infos, F.LECTOR_SOURCE];

// búsquedas
let hits = index.search("¿Qué son los receptores tipo Toll y dónde están?");
assert.ok(hits.length >= 3); assert.ok(hits.some((h) => /toll|tlr/i.test(h.title + h.text)));
assert.ok(new Set(hits.map((h) => h.sourceId)).size >= 2);
ok(`receptores tipo Toll → ${hits.length} fragmentos de ${new Set(hits.map((h) => h.sourceId)).size} fuentes (${[...new Set(hits.map((h) => h.sourceId))].join(", ")})`);

assert.ok(hits.some((h) => h.sourceId === "lector-notas"), "debe incluir el subrayado propio sobre TLR");
ok("tu subrayado sobre TLR entra aunque la pregunta diga «Toll»");

hits = index.search("furosemida efectos adversos");
assert.equal(hits[0].sourceId, "apuntes");
ok("furosemida → primero el apunte de Sophia");

hits = index.search("vasoconstricción pulmonar hipóxica");
assert.equal(hits[0].sourceId, "parcial-cardiopulmonar");
ok("vasoconstricción pulmonar hipóxica → Parcial Cardiopulmonar");

// menciones
const m = F.parseMentions("@parcial explícame la curva de la hemoglobina", all as any);
assert.deepEqual(m.ids, ["parcial-cardiopulmonar"]); assert.equal(m.clean, "explícame la curva de la hemoglobina");
hits = index.search(m.clean, { sources: new Set(m.ids), perSource: 6 });
assert.ok(hits.length > 0 && hits.every((h) => h.sourceId === "parcial-cardiopulmonar"));
ok("@parcial → busca solo en esa página");
assert.deepEqual(F.parseMentions("@lector TLR", all as any).ids, ["lector-notas"]);
assert.deepEqual(F.parseMentions("correo@algo.com hola", all as any).ids, []);
ok("@lector funciona y los correos no se confunden con menciones");

// contexto
hits = index.search("complemento vía clásica alternativa lectinas MAC");
const { context, citations } = F.buildContext(hits, all as any);
assert.ok(context.length <= 7200); assert.match(context, /\[1\]/); assert.equal(citations.length, hits.length > 0 ? citations.length : 0);
assert.ok(citations.every((c) => c.snippet.length <= 220));
ok(`contexto: ${citations.length} citas, ${context.length} caracteres (cabe en la cuota de Groq)`);

// viaja a la IA solo en el último mensaje
const msgs = buildChatMessages([
  { role: "user", content: "hola", sourcesContext: "NO DEBE IR" },
  { role: "assistant", content: "¡hola!" },
  { role: "user", content: "¿qué es el complemento?", sourcesContext: context },
]);
const lastText = (msgs.at(-1)!.parts[0] as any).text;
assert.match(lastText, /FUENTES DE ESTUDIO DE SOPHIA/); assert.match(lastText, /Pregunta de Sophia:\n¿qué es el complemento\?/);
assert.ok(!JSON.stringify(msgs[0]).includes("NO DEBE IR"));
ok("el contexto viaja solo con la última pregunta");

// importar desde la versión web del lector
const data = await F.importLectorText('SOPHIA-LECTOR v1\n{"fuente":"lector","actualizado":5,"anotaciones":[{"id":"x","texto":"IgA secretora","pagina":3}],"tablero":[]}').catch((e) => { throw e; });
assert.equal(data.anotaciones.length, 1); assert.equal(F.getLectorLocal()!.anotaciones[0].texto, "IgA secretora");
await assert.rejects(() => F.importLectorText("hola"), /No reconozco/);
ok("pegar datos del lector: se guarda y rechaza texto inválido");

console.log(`\n✔ ${n} pruebas de fuentes OK`);
