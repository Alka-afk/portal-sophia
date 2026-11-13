import { test } from "node:test";
import assert from "node:assert/strict";
import prism from "prism-media";
import { frases, hablaDelAdjunto, leerAdjunto, llamado, orden, sinNombre, trozosLectura, paraVoz } from "./frases.mjs";
import { a16kMono, plin, rms, segundos16k } from "./audio.mjs";

test("reconoce el nombre aunque Whisper lo escriba distinto", () => {
  for (const t of ["Cinnabot, ¿qué clase tengo hoy?", "Sinabot qué hora es", "oye cina bot", "Cinnamon bot léeme esto", "Hola Sinnabot"]) assert.ok(llamado(t), t);
  for (const t of ["el cine estaba bueno", "mañana tengo fisio", "sí, bot de discord"]) assert.ok(!llamado(t), t);
  assert.equal(sinNombre("Oye Cinnabot, ¿qué clase tengo hoy?"), "¿qué clase tengo hoy?");
  assert.equal(sinNombre("¿qué clase tengo hoy, Cinnabot?"), "¿qué clase tengo hoy");
  assert.equal(sinNombre("Sinabot"), "");
});

test("órdenes cortas", () => {
  assert.equal(orden("Para."), "parar");
  assert.equal(orden("Cinnabot, para por favor"), "parar");
  assert.equal(orden("Sigue."), "seguir");
  assert.equal(orden("¿Qué dijiste?"), "repetir");
  assert.equal(orden("más lento"), "lento");
  assert.equal(orden("Sáltate esta parte"), "saltar");
  assert.equal(orden("desde el principio"), "inicio");
  assert.equal(orden("Chao Cinnabot"), "salir");
  assert.equal(orden("para qué sirve el potasio en la repolarización"), null);
  assert.equal(orden("sigue explicándome la glucólisis paso a paso por favor con calma"), null);
});

test("archivo del chat", () => {
  assert.ok(leerAdjunto("Léelo"));
  assert.ok(leerAdjunto("Cinnabot, léeme el PDF que te mandé"));
  assert.ok(!leerAdjunto("léeme el documento 2 del lector comparado"));
  assert.ok(!leerAdjunto("léeme mi apunte de ayer"));
  assert.ok(hablaDelAdjunto("resúmelo"));
  assert.ok(hablaDelAdjunto("¿de qué trata?"));
});

test("corta el texto en frases que se pueden decir", () => {
  const f = frases("Hola Sophia. ¿Cómo estás? " + "La glucólisis tiene diez pasos, ".repeat(20));
  assert.equal(f[0], "Hola Sophia. ¿Cómo estás?");
  assert.ok(f.every((x) => x.length <= 260), "ninguna frase muy larga");
  assert.equal(f.join(" ").replace(/\s+/g, " ").length, ("Hola Sophia. ¿Cómo estás? " + "La glucólisis tiene diez pasos, ".repeat(20)).trim().replace(/\s+/g, " ").length);
  assert.ok(trozosLectura("Uno. Dos. Tres.\nCuatro.").length === 2);
  assert.equal(paraVoz("Mira 🌸 **esto** → aquello https://x.y"), "Mira esto, lleva a, aquello");
});

test("audio: de Discord (48 kHz estéreo, Opus) a Whisper (16 kHz mono)", async () => {
  // 1 s de un tono, ida y vuelta por Opus como en una llamada real
  const n = 48000, pcm = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) { const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / 48000) * 8000); pcm.writeInt16LE(v, i * 4); pcm.writeInt16LE(v, i * 4 + 2); }
  const enc = new prism.opus.Encoder({ rate: 48000, channels: 2, frameSize: 960 });
  const dec = new prism.opus.Decoder({ rate: 48000, channels: 2, frameSize: 960 });
  const out = [];
  dec.on("data", (b) => out.push(b));
  enc.pipe(dec);
  enc.end(pcm);
  await new Promise((r) => dec.on("end", r));
  const m = a16kMono(Buffer.concat(out));
  assert.ok(Math.abs(segundos16k(m) - 1) < 0.05, `dura ~1 s (${segundos16k(m)})`);
  assert.ok(rms(m) > 0.1, "se oye");
  assert.ok(rms(Buffer.alloc(32000)) === 0, "silencio = 0");
  assert.equal(plin().length % 4, 0);
});

test("habla mientras la IA escribe: saca frases terminadas, la primera rápido", async () => {
  const { cortarListas } = await import("./frases.mjs");
  let r = cortarListas("Claro, la repolarización", true);
  assert.deepEqual(r.listas, []);
  r = cortarListas("Claro, la repolarización es cuando sale potasio. Y luego", true);
  assert.deepEqual(r.listas, ["Claro, la repolarización es cuando sale potasio."]);
  assert.equal(r.resto, "Y luego");
  r = cortarListas("Sí. Eso es.", false);
  assert.deepEqual(r.listas, []); // muy cortas: espera más texto (o el final)
  r = cortarListas("En la fase tres del potencial de acción cardíaco, los canales de potasio se abren y la célula vuelve a su potencial de reposo", true);
  assert.equal(r.listas.length, 1);
  assert.match(r.listas[0], /cardíaco,$/);
  // simular la IA escribiendo de a pedacitos
  const texto = "La glucólisis ocurre en el citoplasma. Produce dos ATP netos y dos piruvatos. ¿Quieres que sigamos con el ciclo de Krebs?";
  let resto = "", primera = true; const dichas = [];
  for (let i = 0; i < texto.length; i += 7) { const x = cortarListas(resto + texto.slice(i, i + 7), primera); resto = x.resto; if (x.listas.length) primera = false; dichas.push(...x.listas); }
  if (resto.trim()) dichas.push(resto.trim());
  assert.deepEqual(dichas, ["La glucólisis ocurre en el citoplasma.", "Produce dos ATP netos y dos piruvatos.", "¿Quieres que sigamos con el ciclo de Krebs?"]);
});

test("lectura de PDFs: une líneas cortadas, páginas y órdenes de página", async () => {
  const { juntarLineas, partirTexto, quiereLiteral } = await import("./frases.mjs");
  assert.equal(juntarLineas("Nombre:\nJuan Pérez\nEdad:\n45 años\nAntecedentes\nHTA en tratamiento\ncon losartán"), "Nombre: Juan Pérez. Edad: 45 años. Antecedentes. HTA en tratamiento con losartán");
  assert.equal(juntarLineas("Motivo de consulta.\n\nDolor torácico\nopresivo"), "Motivo de consulta.\n\nDolor torácico opresivo");
  const f = frases(juntarLineas("Nombre:\nJuan\nEdad:\n45"), 300);
  assert.equal(f.length, 1, "una sola frase: sin pausas entre cada campo");
  assert.equal(partirTexto("a".repeat(2000) + "\n\n" + "b".repeat(2000) + "\n\n" + "c".repeat(500)).length, 2);
  assert.equal(orden("siguiente página"), "pagina+1");
  assert.equal(orden("Cinnabot, página anterior"), "pagina-1");
  assert.equal(orden("ve a la página 3"), "pagina:3");
  assert.equal(orden("página dos"), "pagina:2");
  assert.ok(quiereLiteral("léelo tal cual"));
  assert.ok(leerAdjunto("léelo tal cual"));
  assert.ok(leerAdjunto("léelo completo"));
});

test("lector: prepara la página siguiente mientras lee, y sin silencios entre frases", async () => {
  const { crearLector } = await import("./lector.mjs");
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const t0 = Date.now(), ev = [];
  const s = { turno: 0, hablando: false, velocidad: 1 };
  const deps = {
    log: () => {},
    enviarChat: () => {},
    sintetizar: async (t) => (await espera(40), Buffer.from(t)),
    reproducir: async (s2, pcm, turno) => { if (!pcm || s2.turno !== turno) return; ev.push({ ini: Date.now() - t0, t: pcm.toString() }); await espera(120); ev[ev.length - 1].fin = Date.now() - t0; },
    portal: async (b) => { ev.push({ prep: b.pagina, en: Date.now() - t0 }); await espera(200); return { texto: b.texto.replace(/UNIVERSIDAD X\n/g, "").replace(/HTA/g, "hipertensión arterial") }; },
    decir: async (s2, texto, { turno } = {}) => { await deps.reproducir(s2, Buffer.from(texto), turno ?? ++s2.turno); },
  };
  const { empezarLectura } = crearLector(deps);
  await empezarLectura(s, "Caso clínico", "", undefined, [
    "UNIVERSIDAD X\nNombre:\nJuan Pérez\nAntecedentes:\nHTA desde hace 10 años y diabetes tipo 2 en tratamiento",
    "UNIVERSIDAD X\nExamen físico:\nPA 150/90, FC 88 lpm, afebril y sin signos de dificultad respiratoria",
  ], false);
  const dichas = ev.filter((e) => e.t).map((e) => e.t);
  assert.deepEqual(dichas, [
    "Te leo Caso clínico.",
    "Nombre: Juan Pérez. Antecedentes: hipertensión arterial desde hace 10 años y diabetes tipo 2 en tratamiento",
    "Examen físico: PA 150/90, FC 88 lpm, afebril y sin signos de dificultad respiratoria",
    "Eso es todo.",
  ]);
  const prep2 = ev.find((e) => e.prep === 2).en, lee1 = ev.find((e) => e.t?.startsWith("Nombre")).ini;
  assert.ok(prep2 <= lee1 + 5, "la página 2 se prepara mientras se lee la 1");
  const frasesDoc = ev.filter((e) => e.t && !/^(Te leo|Eso es)/.test(e.t));
  assert.ok(frasesDoc[1].ini - frasesDoc[0].fin < 15, `sin silencio al cambiar de página (${frasesDoc[1].ini - frasesDoc[0].fin} ms)`);
});

test("lector: «para» y «sigue» retoma en la misma frase", async () => {
  const { crearLector } = await import("./lector.mjs");
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const dichas = [];
  const s = { turno: 0, hablando: false, velocidad: 1 };
  const deps = {
    log: () => {}, enviarChat: () => {}, portal: async (b) => ({ texto: b.texto }),
    sintetizar: async (t) => Buffer.from(t),
    reproducir: async (s2, pcm, turno) => { if (!pcm || s2.turno !== turno) return; dichas.push(pcm.toString()); await espera(60); },
    decir: async (s2, texto, { turno } = {}) => deps.reproducir(s2, Buffer.from(texto), turno ?? ++s2.turno),
  };
  const { empezarLectura, leerDesde } = crearLector(deps);
  const frs = Array.from({ length: 6 }, (_, i) => `Esta es la frase número ${i + 1} del caso clínico de prueba.`);
  const p = empezarLectura(s, "Caso", "", undefined, [frs.join(" ".repeat(1) + "\n\n")], true);
  await espera(150); // «Te leo», frase 1, empezando la 2
  s.turno++; // «para»
  await p;
  const corte = dichas.length;
  await leerDesde(s); // «sigue»
  assert.equal(dichas[corte], dichas[corte - 1], "repite la frase que quedó cortada");
  assert.equal(dichas.at(-1), "Eso es todo.");
  assert.equal(new Set(dichas.filter((d) => d.startsWith("Esta"))).size, 6, "no se salta ninguna");
});

test("lector: sabe qué leyó y dónde va (para «explica eso» o «repite la pregunta»)", async () => {
  const { crearLector } = await import("./lector.mjs");
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const s = { turno: 0, hablando: false, velocidad: 1 };
  const deps = {
    log: () => {}, enviarChat: () => {},
    portal: async (b) => ({ texto: b.texto.replace("UNIVERSIDAD X\n", "") }),
    sintetizar: async (t) => Buffer.from(t),
    reproducir: async (s2, pcm, turno) => { if (pcm && s2.turno === turno) await espera(60); },
    decir: async (s2, texto, { turno } = {}) => deps.reproducir(s2, Buffer.from(texto), turno ?? ++s2.turno),
  };
  const { empezarLectura, contextoLectura } = crearLector(deps);
  const p = empezarLectura(s, "Caso clínico", "", undefined, ["UNIVERSIDAD X\nPaciente de 45 años con dolor torácico opresivo de 2 horas de evolución.", "UNIVERSIDAD X\nPregunta 1: ¿Cuál es el diagnóstico más probable? Pregunta 2: ¿Qué examen pide primero?"], false);
  await espera(100);
  s.turno++; // la interrumpen con una pregunta
  await p;
  const c = contextoLectura(s.lector);
  assert.match(c.texto, /Página 2\.\nPregunta 1/);
  assert.doesNotMatch(c.texto, /UNIVERSIDAD/, "manda el texto ya limpio");
  assert.match(c.posicion, /página \d de 2/);
  assert.match(c.posicion, /Lo último que leíste fue: «/);
});

test("archivos del chat: guardar en la biblioteca o adjuntar al apunte", async () => {
  const { quiereAdjuntar, quiereGuardarArchivo } = await import("./frases.mjs");
  assert.ok(quiereAdjuntar("Cinnabot, adjunta este archivo al apunte de fisio de hoy"));
  assert.ok(quiereAdjuntar("pon el PDF en el apunte de bioquímica"));
  assert.ok(!quiereAdjuntar("guarda eso en el cuaderno de fisio"));
  assert.ok(quiereGuardarArchivo("guarda el archivo en la biblioteca de fisiología"));
  assert.ok(quiereGuardarArchivo("Cinnabot, súbelo a la biblioteca"));
  assert.ok(quiereGuardarArchivo("guarda este PDF"));
  assert.ok(!quiereGuardarArchivo("adjunta el pdf al apunte"));
  assert.ok(!quiereGuardarArchivo("guarda eso en el cuaderno de fisio"));
});
