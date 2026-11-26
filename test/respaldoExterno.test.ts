/* Respaldo externo: Firestore y biblioteca a un R2 de mentira, retención, alertas y recuperar */
import assert from "node:assert/strict";
import type { Snapshot } from "../src/shared/backup.ts";
import { leerFirestore, leerManifiesto, respaldarBiblioteca, respaldarFirestore, restaurarBiblioteca, sobrantes, textoResumen, type Biblioteca, type Bucket, type Resumen } from "../scripts/respaldo/externo.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);
const te = (s: string) => new TextEncoder().encode(s);

function fakeR2(): Bucket & { m: Map<string, Uint8Array> } {
  const m = new Map<string, Uint8Array>();
  return { m, async put(k, d) { m.set(k, d); }, async get(k) { return m.get(k) ?? null; }, async list(p) { return [...m.keys()].filter((k) => k.startsWith(p)); }, async delete(k) { m.delete(k); } };
}
function fakeBib(): Biblioteca & { m: Map<string, { d: Uint8Array; etag: string }> } {
  const m = new Map<string, { d: Uint8Array; etag: string }>();
  let v = 0;
  return { m, async list() { return [...m.entries()].map(([key, x]) => ({ key, etag: x.etag })); }, async get(k) { return m.get(k)?.d ?? null; }, async set(k, d) { m.set(k, { d, etag: `e${++v}` }); } };
}
const snap = (docs: number): Snapshot => ({ createdAt: new Date().toISOString(), listed: ["horario/spaces"], docs: Object.fromEntries(Array.from({ length: docs }, (_, i) => [`horario/spaces/d${i}`, { data: { stringValue: `"x${i}"` } }])) });
const res = (fecha: string): Resumen => ({ fecha, alertas: [] });

// 1. retención
{
  const arch = Array.from({ length: 70 }, (_, i) => { const d = new Date(Date.UTC(2026, 8, 1) + i * 86400000); return `firestore/${d.toISOString().slice(0, 10)}T07-17-00Z.json.gz`; });
  const borrar = sobrantes(arch, 30);
  // 1-sep … 9-nov: quedan los 30 últimos (11-oct … 9-nov, que ya incluyen octubre y noviembre) + el 30 de septiembre
  assert.equal(arch.length - borrar.length, 31);
  assert.ok(!borrar.includes("firestore/2026-09-30T07-17-00Z.json.gz"));
  assert.ok(!borrar.includes(arch.at(-1)!));
  ok("retención: 30 últimos + uno por mes");
}
const r2 = fakeR2();
// 2. Firestore
{
  const r = res("2026-11-26T07-17-00Z");
  await respaldarFirestore(r2, async () => snap(100), r);
  assert.equal(r.firestore!.documentos, 100);
  const back = await leerFirestore(r2, "ultimo");
  assert.equal(Object.keys(back.docs).length, 100);
  assert.deepEqual(await leerFirestore(r2, "2026-11-26T07-17-00Z"), back);
  ok("Firestore: se guarda comprimido y se vuelve a leer igual");
}
// 3. alerta si se perdieron muchos documentos
{
  const r = res("2026-11-27T07-17-00Z");
  await respaldarFirestore(r2, async () => snap(40), r);
  assert.equal(r.alertas.length, 1);
  assert.match(r.alertas[0], /100/);
  ok("alerta cuando Firestore tiene muchos menos documentos que ayer");
}
// 4. foto vacía = error (no se guarda un respaldo vacío)
{
  await assert.rejects(respaldarFirestore(r2, async () => snap(0), res("x")), /vacía/);
  ok("una foto vacía no se guarda");
}
// 5. biblioteca: copia, incremental, borrados conservados
{
  const bib = fakeBib();
  await bib.set("index.json", te('[{"id":"a"}]'));
  await bib.set("f/a/0", te("PDF-A"));
  await bib.set("img/i1", te("IMG"));
  const r1 = res("2026-11-26T07-17-00Z");
  await respaldarBiblioteca(r2, bib, r1, { guardarCada: 1 });
  assert.equal(r1.biblioteca!.copiados, 3);
  assert.equal(new TextDecoder().decode(r2.m.get("biblioteca/objetos/f/a/0")!), "PDF-A");
  assert.ok(r2.m.has("biblioteca/indices/2026-11-26T07-17-00Z.json"));
  const r2b = res("2026-11-27T07-17-00Z");
  await respaldarBiblioteca(r2, bib, r2b);
  assert.equal(r2b.biblioteca!.copiados, 0);
  ok("biblioteca: copia todo la primera vez y nada si no cambió");
  await bib.set("f/b/0", te("PDF-B"));
  bib.m.delete("f/a/0");
  await bib.set("index.json", te('[{"id":"b"}]'));
  const r3 = res("2026-11-28T07-17-00Z");
  await respaldarBiblioteca(r2, bib, r3);
  assert.equal(r3.biblioteca!.copiados, 2); // f/b/0 + index.json nuevo
  assert.equal(r3.biblioteca!.marcadosBorrados, 1);
  assert.ok(r2.m.has("biblioteca/objetos/f/a/0"));
  assert.ok((await leerManifiesto(r2))["f/a/0"].borrado);
  ok("biblioteca: copia lo nuevo y lo borrado en Netlify queda guardado");
  // 6. recuperar: devuelve lo que falta y el índice de una fecha
  const out = await restaurarBiblioteca(r2, bib, { indice: "2026-11-26" });
  assert.equal(out.devueltos, 1);
  assert.equal(new TextDecoder().decode(bib.m.get("f/a/0")!.d), "PDF-A");
  assert.equal(new TextDecoder().decode(bib.m.get("index.json")!.d), '[{"id":"a"}]');
  ok("recuperar: devuelve el archivo borrado y el índice de esa fecha");
  // 7. biblioteca vaciada → alerta
  bib.m.clear();
  const r4 = res("2026-11-29T07-17-00Z");
  await respaldarBiblioteca(r2, bib, r4);
  assert.ok(r4.alertas.some((a) => /vacía/.test(a)));
  assert.match(textoResumen(r4), /⚠️/);
  ok("alerta si la biblioteca aparece vacía");
}
console.log("✔ respaldo externo: todo OK");
