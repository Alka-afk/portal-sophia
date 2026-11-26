/* Datos de Sophia para Discord: horario (ahora / hoy / mañana), notas (qué necesita para 3,0) y buscador de apps. */
import http from "node:http";
import assert from "node:assert/strict";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const fs = (v: any): any =>
  typeof v === "string" ? { stringValue: v } : typeof v === "number" ? { doubleValue: v } : v === null ? { nullValue: null } : { stringValue: String(v) };
const doc = (name: string, o: Record<string, any>) => ({ name: `x/${name}`, fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fs(v)])) });

const schedule = [
  { subject: "Bioquímica", start: "08:00", end: "10:00", day: 1, location: "Aula 1" },
  { subject: "Anatomía", start: "11:00", end: "13:00", day: 1, location: "Anfiteatro" },
  { subject: "Histoembriología", start: "09:00", end: "11:00", day: 2 },
];
const notesMap = { "2026-11-10": [{ text: "Entregar informe de lab", time: "18:00" }], "2026-10-01": [{ text: "viejo" }] };
const medNotes = [{ title: "Asa de Henle", subject: "Fisiología", content: "El asa de Henle crea el gradiente medular por contracorriente." }];

const COLLS: Record<string, any[]> = {
  perfiles: [doc("p-ale", { nombre: "Ale", createdAt: 1 }), doc("p-soph", { nombre: "Sophia 🌸", createdAt: 2 })],
  evaluaciones: [
    doc("e1", { profileId: "p-soph", materia: "Bioquímica", titulo: "parcial 1", calificacion: 2.5, peso: 20 }),
    doc("e2", { profileId: "p-soph", materia: "Bioquímica", titulo: "parcial 2", calificacion: 3.0, peso: 20 }),
    doc("e3", { profileId: "p-ale", materia: "Bioquímica", titulo: "parcial 1", calificacion: 5, peso: 20 }),
  ],
  custom_evals: [], hidden_evals: [], custom_ramos: [], hidden_ramos: [],
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url || "");
  const reply = (code: number, data: any) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(data)); };
  if (url.includes("/documents/spaces/soph-horario-2026-02"))
    return reply(200, doc("soph", { "schedule-v1": JSON.stringify(schedule), "notes-v1": JSON.stringify(notesMap), "medical-notes-v1": JSON.stringify(medNotes) }));
  const m = /promedio-c6830\/databases\/\(default\)\/documents\/(\w+)\?/.exec(url);
  if (m) return reply(200, { documents: COLLS[m[1]] || [] });
  if (url.startsWith("/apps/apps.json")) return reply(200, { apps: [{ slug: "clase-inmuno", nombre: "Clase de Inmunología", fuente: "clase-inmuno" }, { slug: "atlas-3d", nombre: "Atlas 3D del sistema inmune", fuente: "atlas" }] });
  if (url.startsWith("/apps/fuentes/index.json")) return reply(200, { fuentes: [{ id: "clase-inmuno", nombre: "Clase", archivo: "fuentes/clase.json", app: "clase-inmuno" }, { id: "atlas", nombre: "Atlas", archivo: "fuentes/atlas.json", app: "atlas-3d" }] });
  if (url.startsWith("/apps/fuentes/clase.json"))
    return reply(200, { fragmentos: [
      { id: "c1", seccion: "Documento 1", titulo: "Capítulo 2 → Inmunidad innata: los macrófagos", texto: "Los macrófagos fagocitan microbios y presentan antígenos. Reconocen patrones con receptores Toll." },
      { id: "c2", seccion: "Documento 1", titulo: "Capítulo 3 → Anticuerpos", texto: "Las inmunoglobulinas IgG, IgM, IgA, IgE e IgD." },
    ] });
  if (url.startsWith("/apps/fuentes/atlas.json")) return reply(200, { fragmentos: [{ id: "a1", seccion: "Atlas", titulo: "Timo", texto: "El timo madura linfocitos T." }] });
  reply(404, {});
});
await new Promise<void>((r) => server.listen(0, r));
const port = (server.address() as any).port;
process.env.APPS_ORIGIN = `http://localhost:${port}/apps`;
process.env.PORTAL_URL = "https://sophii.netlify.app";
process.env.PORTAL_TZ = "America/Santiago";

const backup = await import("../src/shared/backup");
backup._setFirestoreBase(`http://localhost:${port}/v1`);
const S = await import("../src/shared/sophiaData");
const D = await import("../src/shared/discord");
const ok = (m: string) => console.log("  ✔", m);

/* ---------- hora local ---------- */
// lunes 9 de noviembre de 2026, 12:15 en Santiago (UTC-3) = 15:15 UTC
const lunes = S.localNow(new Date("2026-11-09T15:15:00Z"));
assert.equal(lunes.day, 1); assert.equal(lunes.minutes, 12 * 60 + 15); assert.equal(lunes.date, "2026-11-09");
assert.match(lunes.label, /^lunes 9 de noviembre, 12:15$/);
ok("la hora se calcula en la zona de Sophia (America/Santiago)");

/* ---------- horario ---------- */
const space = await S.loadSpace(true);
assert.equal(space.schedule.length, 3);
let s = S.scheduleSummary(space, lunes);
assert.match(s.ahora, /En curso: 11:00–13:00 Anatomía \(Anfiteatro\) \(termina en 45 min\)/);
assert.match(s.hoy, /08:00–10:00 Bioquímica[\s\S]*11:00–13:00 Anatomía/);
assert.match(s.manana, /09:00–11:00 Histoembriología/);
assert.match(s.recordatorios, /2026-11-10 18:00: Entregar informe de lab/);
assert.ok(!s.recordatorios.includes("viejo"));
s = S.scheduleSummary(space, S.localNow(new Date("2026-11-09T19:00:00Z")));
assert.match(s.ahora, /Hoy ya no quedan clases; la próxima es mañana: 09:00–11:00 Histoembriología/);
s = S.scheduleSummary(space, S.localNow(new Date("2026-11-09T10:30:00Z")));
assert.match(s.ahora, /Ahora no hay clase\. Siguiente hoy: 08:00–10:00 Bioquímica \(Aula 1\) \(en 30 min\)/);
ok("horario: clase en curso, la siguiente, hoy, mañana y recordatorios (sin los ya pasados)");

/* ---------- notas ---------- */
const { perfil, materias } = await S.loadGrades(true);
assert.equal(perfil.nombre, "Sophia 🌸");
const bq = S.findSubject("cómo voy en bioquimica?", materias)!;
assert.equal(bq.materia, "Bioquímica");
assert.equal(bq.pesoEvaluado, 40);
assert.ok(Math.abs(bq.acumulado - 1.1) < 1e-9);
assert.ok(Math.abs(bq.promedio! - 2.75) < 1e-9);
assert.ok(Math.abs(bq.necesita! - (3 - 1.1) / 0.6) < 1e-9);
const line = S.subjectLine(bq);
assert.match(line, /promedio de lo evaluado \*\*2,75\*\*/);
assert.match(line, /necesita promediar \*\*3,17\*\*/);
assert.match(line, /parcial 3 \(20%\)/);
assert.equal(S.findSubject("anato", materias)?.materia, "Anatomía");
// casos borde
const mk = (rows: [string, number, number | null][]) =>
  S.computeGrades({ perfiles: [], evaluaciones: rows.map(([titulo, peso, calificacion]) => ({ profileId: "p", materia: "X", titulo, peso, calificacion })), customEvals: rows.map(([titulo, peso]) => ({ profileId: "p", materia: "X", titulo, pesoPorDefecto: peso })), hiddenEvals: [], customRamos: [{ profileId: "p", nombre: "X" }], hiddenRamos: [] }, "p").find((m) => m.materia === "X")!;
assert.equal(mk([["a", 50, 5], ["b", 50, 5]]).estado, "aprobada");
assert.equal(mk([["a", 70, 5], ["b", 30, null]]).estado, "aprobada");
assert.equal(mk([["a", 70, 1], ["b", 30, null]]).estado, "imposible");
assert.equal(mk([["a", 50, 2.2], ["b", 50, null]]).estado, "posible");
assert.equal(mk([["a", 50, 1.5], ["b", 50, null]]).estado, "dificil");
assert.equal(mk([["a", 100, 2]]).estado, "reprobada");
assert.match(S.subjectLine(mk([["a", 70, 1], ["b", 30, null]])), /no alcanza el 3,0/);
ok("notas: elige el perfil de Sophia, calcula promedio y lo que necesita para 3,0 (con casos borde)");

/* ---------- buscador de apps ---------- */
const hits = await S.searchStudy("qué hacen los macrófagos");
assert.equal(hits[0].app, "Clase de Inmunología");
assert.equal(hits[0].url, "https://sophii.netlify.app/apps/clase-inmuno?ir=" + encodeURIComponent("Inmunidad innata: los macrófagos|Capítulo 2"));
const henle = await S.searchStudy("asa de henle");
assert.equal(henle[0].sourceId, "apuntes");
assert.equal((await S.findAppByName("muéstrame el atlas 3d"))?.url, "https://sophii.netlify.app/apps/atlas-3d");
ok("busca el tema en las apps y apuntes y arma el enlace que abre la sección");

/* ---------- contexto para Discord ---------- */
let ctx = await D.portalContext("¿qué nota necesito en bioquímica para pasar?");
assert.match(ctx.text, /NOTAS DE SOPHIA/); assert.match(ctx.text, /3,17/); assert.ok(!/HORARIO/.test(ctx.text));
ctx = await D.portalContext("qué clase tengo mañana?");
assert.match(ctx.text, /HORARIO Y RECORDATORIOS/); assert.ok(!/NOTAS DE/.test(ctx.text));
ctx = await D.portalContext("explícame los macrófagos");
assert.match(ctx.text, /MATERIAL DE LAS APPS/); assert.equal(ctx.links[0].url, hits[0].url);
assert.match(D.linksBlock(ctx.links), /\[Clase de Inmunología › Capítulo 2 › Inmunidad innata: los macrófagos\]\(<https:\/\/sophii\.netlify\.app\/apps\/clase-inmuno\?ir=/);
ctx = await D.portalContext("muéstrame el atlas 3d");
assert.equal(ctx.links[0].label, "Atlas 3D del sistema inmune");
ok("Discord: junta solo lo que la pregunta necesita (notas, horario o material) y los enlaces");

/* ---------- /horario y /notas ---------- */
const notas = await D.quickAnswer({ data: { name: "notas", options: [{ name: "materia", value: "bioquimica" }] } });
assert.match(notas, /### 📊 Notas de Sophia 🌸 · Bioquímica/); assert.match(notas, /3,17/);
const sem = await D.quickAnswer({ data: { name: "horario", options: [{ name: "cuando", value: "semana" }] } });
assert.match(sem, /lunes: 08:00–10:00 Bioquímica/); assert.match(sem, /martes: 09:00–11:00 Histoembriología/);
assert.match(await D.quickAnswer({ data: { name: "notas", options: [{ name: "materia", value: "astrofísica" }] } }), /No encontré «astrofísica»/);
ok("/horario y /notas responden directo, sin IA");

server.close();
console.log("✔ datos de Sophia: todo OK");
