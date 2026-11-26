/* Biblioteca médica pública: pruebas con Europe PMC / MedlinePlus / IA SIMULADOS (sin internet ni cuota real). */
import http from "node:http";
import assert from "node:assert/strict";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

const aiCalls: any[] = [];
const mock = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const json = body ? JSON.parse(body) : {};
    aiCalls.push(json);
    const prompt: string = json.messages?.[json.messages.length - 1]?.content || "";
    const txt = /Traduce este término/.test(prompt)
      ? "insuficiencia cardiaca pediátrica"
      : '{"titleEs":"Título ES","summary":"Resumen en español de prueba.","keyPoints":["a","b","c"],"clinicalRelevance":"Importa.","evidence":"Ensayo clínico"}';
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: txt } }] }));
  });
});
await new Promise<void>((r) => mock.listen(0, r));
const port = (mock.address() as any).port;
process.env.GROQ_BASE_URL = `http://localhost:${port}/groq`;
process.env.GROQ_API_KEY = "g-test";

const epmcUrls: string[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input);
  if (url.includes("ebi.ac.uk/europepmc")) {
    epmcUrls.push(decodeURIComponent(url));
    return new Response(
      JSON.stringify({
        hitCount: 2,
        resultList: {
          result: [
            { id: "111", source: "MED", pmid: "111", title: "Soplos cardíacos en <i>niños</i>", authorString: "Pérez A, Gómez B.", journalTitle: "Rev Chil Pediatr", pubYear: "2024", language: "spa", abstractText: "<h4>Objetivo</h4> Describir los soplos cardíacos en niños y su relación con el diagnóstico de cardiopatías en la consulta.", isOpenAccess: "Y", pmcid: "PMC9", fullTextUrlList: { fullTextUrl: [{ url: "https://europepmc.org/articles/PMC9", documentStyle: "html", availability: "Free" }, { url: "https://europepmc.org/articles/PMC9?pdf=render", documentStyle: "pdf", availability: "Free" }] }, pubTypeList: { pubType: ["Journal Article"] } },
            { id: "222", source: "MED", pmid: "222", title: "Aspirin in sepsis", authorString: "Smith J.", journalTitle: "Lancet", pubYear: "2023", language: "spa", abstractText: "Background: the aim of this study was to evaluate the effects of aspirin in patients with sepsis and the results were positive.", isOpenAccess: "N" },
          ],
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }
  if (url.includes("wsearch.nlm.nih.gov")) {
    const xml = `<?xml version="1.0"?><nlmSearchResult><term>asma</term><count>1</count><list num="1" start="0" per="10"><document url="https://medlineplus.gov/spanish/asthma.html" rank="0"><content name="title">&lt;span class="qt0"&gt;Asma&lt;/span&gt;</content><content name="organizationName">Instituto Nacional del Corazón, los Pulmones y la Sangre</content><content name="FullSummary">&lt;p&gt;El asma es una enfermedad crónica de los pulmones.&lt;/p&gt;</content></document></list></nlmSearchResult>`;
    return new Response(xml, { status: 200, headers: { "content-type": "text/xml" } });
  }
  return realFetch(input, init);
}) as any;

const { libraryTask, summarizeLibraryTask, guessLang, stripTags } = await import("../src/shared/library");

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);

// 1. Europe PMC en español, con filtros correctos
const r = await libraryTask({ source: "epmc", query: "soplos cardíacos niños", lang: "es", openAccess: "true", sort: "date" });
assert.match(epmcUrls[0], /LANG:spa/); assert.match(epmcUrls[0], /OPEN_ACCESS:y/); assert.match(epmcUrls[0], /P_PDATE_D desc/); assert.match(epmcUrls[0], /SRC:MED OR SRC:PMC/);
ok("Europe PMC: pide español (LANG:spa), acceso abierto y orden por fecha");
assert.equal(r.items[0].title, "Soplos cardíacos en niños");
assert.ok(!r.items[0].abstract.includes("<"));
ok("limpia etiquetas HTML de títulos y resúmenes");
assert.equal(r.items[0].language, "es"); assert.equal(r.items[0].isOpenAccess, true); assert.match(r.items[0].pdfUrl!, /pdf/);
ok("detecta español, acceso abierto y PDF gratuito");

// 2. Artículo marcado «spa» pero con resumen en inglés => se avisa como inglés
assert.equal(r.items[1].language, "en"); assert.equal(r.englishCount, 1);
ok("avisa cuando el resumen está en inglés aunque la revista sea hispana (englishCount=1)");

// 3. Consulta en inglés pidiendo español => traduce con IA gratis (1 llamada corta) y la usa
epmcUrls.length = 0;
const r2 = await libraryTask({ source: "epmc", query: "pediatric heart failure", lang: "es" });
assert.equal(r2.translatedQuery, "insuficiencia cardiaca pediátrica"); assert.match(epmcUrls[0], /insuficiencia cardiaca pedi/);
ok("traduce la consulta del inglés al español antes de buscar");

// 4. Caché
const before = epmcUrls.length;
const r3 = await libraryTask({ source: "epmc", query: "pediatric heart failure", lang: "es" });
assert.equal(epmcUrls.length, before); assert.equal(r3.fromCache, true);
ok("repetir la búsqueda sale de la caché (no vuelve a consultar)");

// 5. MedlinePlus en español
const m = await libraryTask({ source: "medlineplus", query: "asma", lang: "es" });
assert.equal(m.items[0].title, "Asma"); assert.equal(m.items[0].language, "es"); assert.match(m.items[0].abstract, /enfermedad crónica/); assert.match(m.items[0].authors, /Instituto Nacional/);
ok("MedlinePlus (español): lee título, organismo y resumen");

// 6. Validaciones
await assert.rejects(() => libraryTask({ query: "  " }), /Escribe qué quieres buscar/);
ok("rechaza búsquedas vacías");

// 7. Resumen en español: traduce si estaba en inglés
const s = await summarizeLibraryTask({ title: "Aspirin in sepsis", abstract: r.items[1].abstract, language: "en" });
assert.equal(s.translated, true); assert.equal(s.summary.keyPoints.length, 3); assert.equal(s.summary.titleEs, "Título ES");
const lastPrompt = aiCalls.at(-1).messages.at(-1).content;
assert.match(lastPrompt, /está en inglés/); assert.match(lastPrompt, /no inventes/);
ok("resumir: devuelve JSON válido, traduce del inglés y prohíbe inventar datos");
await assert.rejects(() => summarizeLibraryTask({ title: "x", abstract: "" }), (e: any) => e.status === 422);
ok("resumir sin texto => error claro 422 (no inventa)");

assert.equal(guessLang("The aim of this study was to evaluate the patients"), "en");
assert.equal(guessLang("El objetivo de este estudio fue evaluar a los pacientes"), "es");
assert.equal(stripTags("<p>a&nbsp;&amp;&nbsp;b</p>"), "a & b");
ok("detector de idioma y limpieza de texto");

// 8. Rutas del servidor (Express = misma app que usa la función de Netlify)
const { createApp } = await import("../server/app");
const srv = createApp().listen(0);
await new Promise((r) => srv.once("listening", r));
const base = `http://localhost:${(srv.address() as any).port}`;
const sr = await (await fetch(`${base}/api/library/search?query=sepsis&lang=all&limit=5`)).json();
assert.equal(sr.items.length, 2); assert.equal(sr.source, "epmc");
ok("servidor: GET /api/library/search responde con los resultados");
const bad = await fetch(`${base}/api/library/search?query=`);
assert.equal(bad.status, 400);
ok("servidor: búsqueda vacía => 400 con mensaje claro");
const sm = await (await fetch(`${base}/api/library/summarize`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "t", abstract: r.items[0].abstract, language: "es" }) })).json();
assert.equal(sm.summary.keyPoints.length, 3);
const sm2 = await fetch(`${base}/api/library/summarize`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "t" }) });
assert.equal(sm2.status, 422);
ok("servidor: POST /api/library/summarize resume y devuelve 422 si no hay texto");
const pre = await fetch(`${base}/api/library/summarize`, { method: "OPTIONS", headers: { Origin: "https://localhost", "Access-Control-Request-Method": "POST" } });
assert.equal(pre.status, 204); assert.equal(pre.headers.get("access-control-allow-origin"), "https://localhost");
const evil = await fetch(`${base}/api/health`, { headers: { Origin: "https://evil.example" } });
assert.equal(evil.headers.get("access-control-allow-origin"), null);
ok("servidor: acepta la app empaquetada (CORS) y rechaza otros orígenes");
srv.close();
mock.close();
console.log(`\n✔ ${n} pruebas de biblioteca OK`);
