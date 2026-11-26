/* Registro de errores: agrupar, avisar en #log-cinnabot (sin repetir), PIN del panel, resolver, ruido y la ruta */
import assert from "node:assert/strict";
import http from "node:http";
import { memoryStore } from "../src/shared/biblioteca.ts";
import { AVISO_CADA, CANAL_LOG_DEFECTO, erroresRoute, errorDelServidor, huella, listarErrores, registrarError, setErroresStore, textoAviso } from "../src/shared/errores.ts";
process.env.CINNABOT_MEMORIA ??= "off"; // las pruebas nunca escriben en la memoria real de Cinnabot
process.env.PORTAL_SEMESTRE ??= "off"; // ni leen «Mi semestre» real

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);
const enviados: { canal: string; auth: string; content: string }[] = [];
const srv = http.createServer((req, res) => {
  let b = "";
  req.on("data", (c) => (b += c));
  req.on("end", () => {
    const m = req.url!.match(/\/channels\/(\d+)\/messages/);
    if (m) enviados.push({ canal: m[1], auth: String(req.headers.authorization), content: JSON.parse(b).content });
    res.writeHead(200, { "content-type": "application/json" });
    res.end("{}");
  });
});
await new Promise<void>((r) => srv.listen(0, r));
process.env.DISCORD_API_BASE = `http://localhost:${(srv.address() as any).port}`;
process.env.DISCORD_BOT_TOKEN = "bot-test";
const almacen = memoryStore();
setErroresStore(almacen);

// 1. agrupa el mismo error aunque cambien números e ids
assert.equal(huella({ origen: "portal", mensaje: "No se pudo cargar el apunte 12345abcdef" }), huella({ origen: "portal", mensaje: "No se pudo cargar el apunte 98765fedcba" }));
assert.notEqual(huella({ origen: "portal", mensaje: "A" }), huella({ origen: "discord", mensaje: "A" }));
ok("la huella junta errores iguales y separa por origen");

// 2. primer error → aviso en #log-cinnabot; repetido → solo suma
const a = await registrarError({ origen: "portal", mensaje: "TypeError: x is undefined", donde: "/ · horario", detalle: "TypeError\n    at HorarioEscolar (index-abc.js:1:2)" });
assert.ok(a?.nuevo && a.avisado);
assert.equal(enviados.length, 1);
assert.equal(enviados[0].canal, CANAL_LOG_DEFECTO);
assert.equal(enviados[0].auth, "Bot bot-test");
assert.match(enviados[0].content, /Error nuevo/);
assert.match(enviados[0].content, /x is undefined/);
const b = await registrarError({ origen: "portal", mensaje: "TypeError: x is undefined", donde: "/ · horario", detalle: "TypeError\n    at HorarioEscolar (index-abc.js:1:2)" });
assert.equal(b?.item.veces, 2);
assert.equal(enviados.length, 1);
ok("avisa en Discord la primera vez y después solo cuenta");

// 3. si sigue pasando después de AVISO_CADA horas, vuelve a avisar
const l = await listarErrores();
l[0].avisado = new Date(Date.now() - (AVISO_CADA + 1) * 3600_000).toISOString();
await almacen.setJSON("lista.json", l);
await registrarError({ origen: "portal", mensaje: "TypeError: x is undefined", donde: "/ · horario", detalle: "TypeError\n    at HorarioEscolar (index-abc.js:1:2)" });
assert.equal(enviados.length, 2);
assert.match(enviados[1].content, /Sigue pasando \(3 veces\)/);
ok(`si sigue pasando, avisa de nuevo cada ${AVISO_CADA} h`);

// 4. ruido del navegador no se guarda
assert.equal(await registrarError({ origen: "portal", mensaje: "Script error." }), null);
assert.equal(await registrarError({ origen: "portal", mensaje: "ResizeObserver loop completed with undelivered notifications." }), null);
assert.equal(await registrarError({ origen: "portal", mensaje: "boom", detalle: "at chrome-extension://abc/x.js" }), null);
ok("ignora ruido (Script error, ResizeObserver, extensiones)");

// 5. ruta: POST sin PIN; GET/PATCH/DELETE con PIN
const pinMalo = await erroresRoute(new Request("http://x/api/errores"));
assert.equal(pinMalo.status, 401);
process.env.ADMIN_PIN_HASH = "03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4"; // sha256("1234")
const post = await erroresRoute(new Request("http://x/api/errores", { method: "POST", body: JSON.stringify({ origen: "servidor", mensaje: "Error al abrir la biblioteca", donde: "Apps" }) }), (p) => void p);
assert.equal(post.status, 204);
await new Promise((r) => setTimeout(r, 50));
const get = await erroresRoute(new Request("http://x/api/errores", { headers: { "x-admin-pin": "1234" } }));
const j: any = await get.json();
const bib = j.errores.find((e: any) => /biblioteca/.test(e.mensaje));
assert.equal(bib.origen, "portal"); // desde fuera no se puede hacer pasar por el servidor
assert.equal(j.discord, CANAL_LOG_DEFECTO);
const prueba = await erroresRoute(new Request("http://x/api/errores", { method: "POST", body: JSON.stringify({ origen: "prueba", mensaje: "hola" }) }));
assert.equal(prueba.status, 401);
ok("ruta: reportar sin PIN, ver solo con PIN, y la prueba exige PIN");

// 6. resolver → si vuelve, se reabre y avisa «volvió»
await erroresRoute(new Request("http://x/api/errores", { method: "PATCH", headers: { "x-admin-pin": "1234" }, body: JSON.stringify({ id: bib.id, resuelto: true }) }));
assert.ok((await listarErrores()).find((e) => e.id === bib.id)?.resuelto);
const antes = enviados.length;
await registrarError({ origen: "portal", mensaje: "Error al abrir la biblioteca", donde: "Apps" });
assert.ok(!(await listarErrores()).find((e) => e.id === bib.id)?.resuelto);
assert.equal(enviados.length, antes + 1);
assert.match(enviados.at(-1)!.content, /Volvió/);
ok("un error resuelto que vuelve se reabre y avisa");

// 7. borrar uno, los resueltos y todos
await erroresRoute(new Request("http://x/api/errores", { method: "DELETE", headers: { "x-admin-pin": "1234" }, body: JSON.stringify({ id: bib.id }) }));
assert.ok(!(await listarErrores()).some((e) => e.id === bib.id));
const del: any = await (await erroresRoute(new Request("http://x/api/errores", { method: "DELETE", headers: { "x-admin-pin": "1234" }, body: JSON.stringify({ todos: true }) }))).json();
assert.ok(del.borrados >= 1);
assert.equal((await listarErrores()).length, 0);
ok("borrar uno o todos");

// 8. errores del servidor y de Discord; sin token no avisa pero sí guarda
await errorDelServidor("/cinnabot", new Error("Discord: algo falló"), undefined, "error", "discord");
assert.equal((await listarErrores())[0].origen, "discord");
delete process.env.DISCORD_BOT_TOKEN;
const c = await registrarError({ origen: "voz-pc", mensaje: "Whisper no responde" });
assert.ok(c && !c.avisado);
ok("errores de Discord y de la voz del PC; sin token se guarda igual");

// 9. el aviso no se rompe con textos raros
const t = textoAviso({ id: "x", origen: "portal", nivel: "aviso", mensaje: "a".repeat(800), detalle: "```\n".repeat(400), veces: 1, primera: "", ultima: "" }, "nuevo");
assert.ok(t.length <= 1950 && !t.includes("````"));
ok("el mensaje de Discord queda bajo 2.000 caracteres");

srv.close();
console.log("✔ registro de errores: todo OK");
