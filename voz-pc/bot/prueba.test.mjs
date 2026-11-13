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
