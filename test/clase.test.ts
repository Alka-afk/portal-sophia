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
