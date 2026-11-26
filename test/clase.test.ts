/* Clases con Cinnabot: entender lo que dice Sophia (seguir, preguntas, repetir…) y qué alternativa elige */
import assert from "node:assert/strict";
import { classIntent, matchOption } from "../src/lib/speaker.ts";

const k = (t: string) => classIntent(t).kind;
assert.equal(k("sí, sigamos"), "next");
assert.equal(k("dale"), "next");
assert.equal(k("siguiente"), "next");
assert.deepEqual(classIntent("hazme 5 preguntas de esto"), { kind: "quiz", n: 5 });
assert.deepEqual(classIntent("pregúntame tres cosas"), { kind: "quiz", n: 3 });
assert.equal(k("repite por favor"), "repeat");
assert.equal(k("para"), "stop");
assert.equal(k("¿por qué baja la albúmina?"), "ask");
assert.equal(k("sí pero ¿qué es la proteinuria?"), "ask");
assert.equal(k("muéstrame un video de eso"), "ask");

const ops = ["Hipoalbuminemia", "Hematuria macroscópica", "Hipertensión severa", "Oliguria"];
assert.equal(matchOption("la B", ops), 1);
assert.equal(matchOption("be", ops), 1);
assert.equal(matchOption("la tercera", ops), 2);
assert.equal(matchOption("opción d", ops), 3);
assert.equal(matchOption("creo que es la hematuria macroscópica", ops), 1);
assert.equal(matchOption("no sé", ops), -1);
assert.equal(matchOption("de qué se trata", ops), -1); // "de" suelto no es la D
console.log("✔ clases: 17 frases bien entendidas (seguir, preguntas, repetir y alternativas)");

/* ---------------- pizarra: esquema en vez de Mermaid, y al ritmo de la voz ---------------- */
import { esquemaDeMermaid, limpiarEsquema, piezasEsquema, sincronizarEsquema } from "../src/shared/esquema.ts";
import { chunkForSpeech } from "../src/lib/voice.ts";

// el Mermaid que salió como código crudo en la pizarra (todo en una línea)
const m = esquemaDeMermaid('flowchart TD A["Granuloma"] --> B["Centro caseoso"] B --> C["Células epitelioides"] C --> D["Células gigantes"] D --> E["Fibrosis periférica"]', "Granuloma");
assert.deepEqual(m?.flujo, ["Granuloma", "Centro caseoso", "Células epitelioides", "Células gigantes", "Fibrosis periférica"]);
assert.deepEqual(esquemaDeMermaid("flowchart LR\n  A[Daño glomerular] -->|provoca| B(Proteinuria)\n  B --> C{¿Edema?}")?.flujo, ["Daño glomerular", "Proteinuria", "¿Edema?"]);
assert.equal(esquemaDeMermaid("nada útil"), null);
assert.equal(limpiarEsquema({ titulo: "x" }), null);
assert.equal(limpiarEsquema({ flujo: ["a", 3, "", "b"] })?.flujo?.length, 2);

const e = { titulo: "Granuloma", flujo: ["Núcleo caseoso", "Células epitelioides", "Células gigantes de Langhans"], bloques: [{ titulo: "Medición", puntos: ["Diámetro del núcleo", "Grosor de la corona"] }], nota: "Necrosis caseosa = tuberculosis hasta demostrar lo contrario" };
const pz = piezasEsquema(e);
assert.equal(pz.length, 5);
// al empezar a hablar del núcleo caseoso aparece esa pieza (y no las demás todavía)
let r = sincronizarEsquema(pz, "Fíjate primero en el núcleo caseoso, que es necrosis.", 0, 4, "Fíjate primero en el núcleo caseoso, que es necrosis.");
assert.equal(r.ver, 1);
assert.equal(r.foco, 0);
// cuando nombra las células gigantes, se ven todas las anteriores también
r = sincronizarEsquema(pz, "Fíjate primero en el núcleo caseoso. Alrededor hay células gigantes de Langhans.", 1, 4, "Alrededor hay células gigantes de Langhans.");
assert.equal(r.ver, 3);
assert.equal(r.foco, 2);
// la nota final (que repite «necrosis» y «caseosa») no aparece al principio por coincidencia
r = sincronizarEsquema(pz, "El núcleo caseoso es necrosis caseosa.", 0, 4, "", { nota: true });
assert.equal(r.ver, 1);
// y una pieza lejana nombrada de pasada no adelanta todo de golpe
assert.ok(sincronizarEsquema(pz, "la corona y el diámetro del núcleo se miden", 0, 4, "", { nota: true }).ver <= 2);
// aunque no nombre nada, avanza con la explicación
assert.ok(sincronizarEsquema(pz, "bla bla", 3, 4).ver >= 3);

// la voz va de a 1-2 frases (sin silencios largos esperando un trozo enorme)
const largo = Array.from({ length: 12 }, (_, i) => `Esta es la frase número ${i + 1} de la explicación del granuloma.`).join(" ");
const trozos = chunkForSpeech(largo);
assert.ok(trozos.length >= 4, `trozos: ${trozos.length}`);
assert.ok(trozos.slice(1).every((t) => t.length <= 260));
console.log("✔ pizarra: Mermaid → esquema animado, piezas al ritmo de la voz, voz en trozos cortos");

/* Whisper repitiendo su pista o inventando subtítulos con solo ruido → se ignora */
import { esRuidoDeWhisper } from "../src/shared/ai/tasks.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real
const pista = "Clase de Anatomía: Plexo braquial";
assert.equal(esRuidoDeWhisper("Clase de A", pista), true);
assert.equal(esRuidoDeWhisper("Clase de Anatomía.", pista), true);
assert.equal(esRuidoDeWhisper("Clase de anatomía, plexo braquial", pista), true);
assert.equal(esRuidoDeWhisper("Subtítulos realizados por la comunidad de Amara.org", pista), true);
assert.equal(esRuidoDeWhisper("Gracias por ver el video.", pista), true);
assert.equal(esRuidoDeWhisper("¿Qué raíces forman el plexo braquial?", pista), false);
assert.equal(esRuidoDeWhisper("sigamos", pista), false);
assert.equal(esRuidoDeWhisper("explícame la clase de hoy otra vez con un ejemplo", pista), false);
console.log("✔ Whisper: se ignora cuando repite la pista («Clase de A…») o inventa subtítulos");
