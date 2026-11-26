// Cinnabot en las llamadas de Discord. Corre en el PC: escucha, piensa (con el portal) y habla.
import { Client, Events, GatewayIntentBits, ChannelType } from "discord.js";
import {
  AudioPlayerStatus,
  EndBehaviorType,
  NoSubscriberBehavior,
  StreamType,
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
} from "@discordjs/voice";
import prism from "prism-media";
import { Readable } from "node:stream";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crearLector } from "./lector.mjs";
import { a16kMono, plin, rms, segundos16k } from "./audio.mjs";
import { cortarListas, frases, hablaDelAdjunto, quiereAdjuntar, quiereGuardarArchivo, quiereLiteral, leerAdjunto, llamado, norm, orden, paraVoz, sinNombre } from "./frases.mjs";

/* ------------------------------------------------------------------ configuración */
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const envFile = join(RAIZ, ".env");
if (existsSync(envFile))
  for (const l of readFileSync(envFile, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(l);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
const C = {
  token: process.env.DISCORD_BOT_TOKEN || "",
  portal: (process.env.PORTAL_URL || "https://sophii.netlify.app").replace(/\/+$/, ""),
  clave: process.env.VOZ_CLAVE || "",
  servicio: `http://127.0.0.1:${process.env.SERVICIO_PUERTO || 5310}`,
  canal: (process.env.CANAL_VOZ || "").trim(), // vacío = cualquier canal de voz
  entrar: (process.env.ENTRAR || "auto").toLowerCase(), // auto | llamado
  chat: !/^(no|0|false)$/i.test(process.env.ESCRIBIR_EN_CHAT || "si"),
  nombre: process.env.NOMBRE_EXTRA || "", // otra palabra para llamarlo, además de «Cinnabot»
  siempre: /^(si|1|true)$/i.test(process.env.RESPONDER_SIEMPRE || "no"), // responder sin que lo nombren aunque haya varias personas
  // solo responde si dicen «Cinnabot» (aunque esté una sola persona). Sin nombre solo acepta «para», «sigue»… mientras habla.
  soloNombre: !/^(no|0|false)$/i.test(process.env.SOLO_CON_NOMBRE || "si"),
};
const log = (...a) => console.log(new Date().toLocaleTimeString("es-CL"), ...a);
if (!C.token) {
  log("❌ Falta DISCORD_BOT_TOKEN en el archivo .env");
  process.exit(1);
}
if (!C.clave) log("⚠️  Falta VOZ_CLAVE en el .env: no podré preguntarle al portal.");

/* ------------------------------------------------------------------ servicio local (GPU) */
async function servicio(path, body, type = "application/octet-stream", extra = {}) {
  const r = await fetch(C.servicio + path, { method: "POST", headers: { "content-type": type, ...extra }, body });
  if (!r.ok) throw new Error(`servicio ${path}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r;
}
const escuchar = async (pcm16) => (await (await servicio("/escuchar", pcm16)).json()).texto || "";
const sintetizar = async (texto, velocidad) => Buffer.from(await (await servicio("/hablar", JSON.stringify({ texto, velocidad }), "application/json")).arrayBuffer());
const leerArchivo = async (nombre, bytes) => (await servicio("/leer-archivo", bytes, "application/octet-stream", { "x-nombre": encodeURIComponent(nombre) })).json();

/* ------------------------------------------------------------------ portal */
async function portal(body) {
  const r = await fetch(C.portal + "/api/voz", { method: "POST", headers: { "content-type": "application/json", "x-voz-clave": C.clave }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `portal ${r.status}`);
  return d;
}

/** Pregunta en vivo: onDelta recibe el texto a medida que la IA lo escribe. Devuelve el resultado final. */
async function portalEnVivo(body, onDelta, signal) {
  const r = await fetch(C.portal + "/api/voz", { method: "POST", headers: { "content-type": "application/json", "x-voz-clave": C.clave }, body: JSON.stringify({ ...body, stream: true }), signal });
  if (!r.ok || !/ndjson/.test(r.headers.get("content-type") || "")) {
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `portal ${r.status}`);
    return d;
  }
  const dec = new TextDecoder();
  let buf = "";
  let fin = null;
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      const o = JSON.parse(line);
      if (o.error) throw new Error(o.error);
      if (o.d) onDelta(o.d); // (o.k: señal de vida mientras arma algo largo)
      if (o.done) fin = o;
    }
  }
  if (!fin) throw new Error("el portal cortó la respuesta");
  return fin;
}

/* ------------------------------------------------------------------ biblioteca del portal */
const PARTE = 3_500_000;
const idSubida = () => Array.from({ length: 14 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");

/** Sube el archivo del chat a la biblioteca (una sola vez). Un Word se pasa también a PDF. */
async function subirBiblioteca(s) {
  const a = s.adjunto;
  if (a.guardado) return a.guardado;
  const id = idSubida();
  const total = Math.max(1, Math.ceil(a.bytes.length / PARTE));
  let doc = null;
  for (let i = 0; i < total; i++) {
    const r = await fetch(C.portal + "/api/biblioteca/subir", {
      method: "POST",
      headers: { "content-type": "application/octet-stream", "x-id": id, "x-parte": String(i), "x-total": String(total), "x-size": String(a.bytes.length), "x-nombre": encodeURIComponent(a.archivo), "x-tipo": a.mime || "", "x-materia": "" },
      body: a.bytes.subarray(i * PARTE, (i + 1) * PARTE),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `biblioteca ${r.status}`);
    if (j.doc) doc = j.doc;
  }
  if (!doc) throw new Error("la biblioteca no confirmó el archivo");
  if (/\.docx$/i.test(a.archivo)) {
    try {
      const mammoth = (await import("mammoth")).default;
      const { value: html } = await mammoth.convertToHtml({ buffer: a.bytes });
      const r = await fetch(C.portal + `/api/biblioteca/convertir/${doc.id}`, { method: "POST", headers: { "content-type": "text/html; charset=utf-8" }, body: html });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.doc) doc.pdf = j.doc.id;
      else log("⚠️  Word → PDF:", j.error || r.status);
    } catch (e) {
      log("⚠️  Word → PDF:", e.message);
    }
  }
  a.guardado = doc;
  log(`📚 Guardado en la biblioteca: ${a.archivo}`);
  return doc;
}

/* ------------------------------------------------------------------ sesiones (una por servidor) */
/** @type {Map<string, any>} */
const sesiones = new Map();
const PLIN = plin();

function humanosEn(canal) {
  return canal ? canal.members.filter((m) => !m.user.bot).size : 0;
}

function canalOk(canal) {
  if (!canal || (canal.type !== ChannelType.GuildVoice && canal.type !== ChannelType.GuildStageVoice)) return false;
  if (!C.canal) return true;
  return canal.id === C.canal || norm(canal.name).includes(norm(C.canal));
}

async function entrar(canal, saludo = true) {
  const g = canal.guild;
  const ya = sesiones.get(g.id);
  if (ya && ya.canalId === canal.id) return ya;
  if (ya) salir(g.id, false);
  log(`🎧 Entrando a «${canal.name}» (${g.name})`);
  const conn = joinVoiceChannel({ channelId: canal.id, guildId: g.id, adapterCreator: g.voiceAdapterCreator, selfDeaf: false, selfMute: false });
  const player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Play } });
  conn.subscribe(player);
  const s = {
    guildId: g.id,
    canalId: canal.id,
    canal,
    conn,
    player,
    turno: 0, // sube cada vez que hay que callar lo que se está diciendo
    hablando: false,
    velocidad: Number(process.env.VELOCIDAD || 1.0),
    historial: [],
    ultimaRespuesta: "",
    ultimaVez: 0,
    ultimoHablante: "",
    escuchando: new Set(),
    lector: null, // { titulo, trozos, i }
    adjunto: null, // { nombre, texto, imagen, cuando }
    ocupado: false,
  };
  sesiones.set(g.id, s);
  conn.on("stateChange", async (_o, n) => {
    if (n.status === VoiceConnectionStatus.Disconnected) {
      try {
        await Promise.race([entersState(conn, VoiceConnectionStatus.Signalling, 5000), entersState(conn, VoiceConnectionStatus.Connecting, 5000)]);
      } catch {
        salir(g.id, false);
      }
    }
  });
  conn.on("error", (e) => log("Error de voz:", e.message));
  try {
    await entersState(conn, VoiceConnectionStatus.Ready, 25_000);
  } catch (e) {
    log("❌ No pude conectarme a la llamada:", e.message);
    salir(g.id, false);
    return null;
  }
  conn.receiver.speaking.on("start", (userId) => capturar(s, userId));
  if (saludo) decir(s, C.soloNombre || humanosEn(canal) > 1 ? "Hola, soy Cinnabot. Llámenme por mi nombre cuando me necesiten." : "Hola, soy Cinnabot. Te escucho.");
  return s;
}

function salir(guildId, despedida = true) {
  const s = sesiones.get(guildId);
  sesiones.delete(guildId);
  const conn = s?.conn || getVoiceConnection(guildId);
  if (!conn) return;
  const fin = () => {
    try {
      conn.destroy();
    } catch {}
  };
  if (despedida && s) decir(s, "Nos vemos.").finally(fin);
  else fin();
  log("👋 Salí de la llamada");
}

/* ------------------------------------------------------------------ escuchar */
function capturar(s, userId) {
  if (s.escuchando.has(userId)) return;
  const miembro = s.canal.guild.members.cache.get(userId);
  if (!miembro || miembro.user.bot) return;
  s.escuchando.add(userId);
  if (!s.oidos) s.oidos = new Set();
  if (!s.oidos.has(userId)) s.oidos.add(userId), log(`👂 Escuchando a ${miembro.displayName}`);
  const opus = s.conn.receiver.subscribe(userId, { end: { behavior: EndBehaviorType.AfterSilence, duration: Number(process.env.SILENCIO_MS || 900) } });
  const dec = new prism.opus.Decoder({ rate: 48000, channels: 2, frameSize: 960 });
  const trozos = [];
  let bytes = 0;
  const LIMITE = 48000 * 4 * 40; // 40 s
  dec.on("data", (b) => {
    if (bytes < LIMITE) trozos.push(b), (bytes += b.length);
  });
  dec.on("error", () => {});
  opus.on("error", () => {});
  opus.pipe(dec);
  opus.once("end", async () => {
    s.escuchando.delete(userId);
    try {
      dec.end();
    } catch {}
    const pcm16 = a16kMono(Buffer.concat(trozos));
    const dur = segundos16k(pcm16), vol = rms(pcm16);
    if (dur < 0.4) return;
    if (vol < 0.004) return log(`🔇 ${miembro.displayName}: muy bajito (${dur.toFixed(1)} s) — ¿micrófono silenciado o muy lejos?`);
    try {
      const texto = (await escuchar(pcm16)).trim();
      if (texto) await atender(s, miembro, texto);
      else if (dur > 1.2) log(`🤷 ${miembro.displayName}: no entendí lo que dijo (${dur.toFixed(1)} s)`);
    } catch (e) {
      log("⚠️ ", e.message);
    }
  });
}

/* ------------------------------------------------------------------ hablar */
async function reproducir(s, pcm, turno) {
  if (!pcm?.length || s.turno !== turno) return;
  s.player.play(createAudioResource(Readable.from([pcm]), { inputType: StreamType.Raw }));
  await entersState(s.player, AudioPlayerStatus.Playing, 5000).catch(() => {});
  await new Promise((res) => {
    const fin = () => (s.player.off(AudioPlayerStatus.Idle, fin), clearInterval(t), res());
    const t = setInterval(() => s.turno !== turno && fin(), 150);
    s.player.on(AudioPlayerStatus.Idle, fin);
  });
}

function callar(s) {
  s.turno++;
  s.player.stop(true);
  s.hablando = false;
}

/** Dice un texto frase por frase (la siguiente se prepara mientras suena la anterior). */
async function decir(s, texto, { turno = ++s.turno } = {}) {
  const lista = frases(paraVoz(texto));
  if (!lista.length) return;
  s.hablando = true;
  let sig = sintetizar(lista[0], s.velocidad).catch((e) => (log("⚠️ voz:", e.message), null));
  for (let i = 0; i < lista.length; i++) {
    const pcm = await sig;
    if (s.turno !== turno) return;
    if (i + 1 < lista.length) sig = sintetizar(lista[i + 1], s.velocidad).catch(() => null);
    await reproducir(s, pcm, turno);
  }
  if (s.turno === turno) s.hablando = false;
}

/**
 * Habla mientras la IA escribe: cada frase completa se manda a la voz al tiro (en paralelo)
 * y se reproducen en orden.
 */
function vozEnVivo(s, turno) {
  const cola = [];
  let resto = "";
  let primera = true;
  let cerrado = false;
  let despertar = null;
  let recibio = false;
  let dicho = "";
  const avisar = () => (despertar?.(), (despertar = null));
  const meter = (txt) => {
    for (const f of frases(paraVoz(txt))) cola.push(sintetizar(f, s.velocidad).catch((e) => (log("⚠️ voz:", e.message), null)));
    avisar();
  };
  const fin = (async () => {
    s.hablando = true;
    for (;;) {
      if (s.turno !== turno) return;
      if (!cola.length) {
        if (cerrado) break;
        await new Promise((r) => (despertar = r));
        continue;
      }
      await reproducir(s, await cola.shift(), turno);
    }
    if (s.turno === turno) s.hablando = false;
  })();
  return {
    texto(d) {
      if (s.turno !== turno) return;
      recibio = true;
      dicho += d;
      resto += d;
      const r = cortarListas(resto, primera);
      resto = r.resto;
      if (r.listas.length) primera = false;
      for (const f of r.listas) meter(f);
    },
    cerrar() {
      if (resto.trim()) meter(resto);
      resto = "";
      cerrado = true;
      avisar();
      return fin;
    },
    get recibio() {
      return recibio;
    },
    get dicho() {
      return dicho;
    },
  };
}

/* ------------------------------------------------------------------ leer documentos (lector.mjs) */
const { leerDesde, empezarLectura, contextoLectura, LECTURA_LITERAL } = crearLector({ decir, sintetizar, reproducir, portal, enviarChat: (...a) => enviarChat(...a), log });

/* ------------------------------------------------------------------ atender lo que dijeron */
async function enviarChat(s, texto) {
  if (!C.chat) return;
  try {
    await s.canal.send({ content: texto.slice(0, 1900), allowedMentions: { parse: [] } });
  } catch {}
}

async function atender(s, miembro, texto) {
  const quien = miembro.displayName || miembro.user.globalName || miembro.user.username;
  const humanos = humanosEn(s.canal);
  const nombrado = llamado(texto, C.nombre);
  const conversando = !C.soloNombre && Date.now() - s.ultimaVez < 25_000 && s.ultimoHablante === miembro.id;
  const ord = orden(texto);
  const atento = nombrado || (!C.soloNombre && (humanos <= 1 || C.siempre));

  // órdenes cortas: al tiro
  if (ord && (atento || conversando || s.hablando || (!C.soloNombre && s.lector))) {
    log(`🎙️ ${quien}: ${texto}  → ${ord}`);
    return ejecutarOrden(s, ord);
  }
  // «sí, bórralo» / «no» después de «¿Seguro que borro…?»
  if (s.pendiente && Date.now() < s.pendiente.hasta && s.pendiente.quien === miembro.id) {
    const n0 = norm(sinNombre(texto));
    const p = s.pendiente;
    if (/^(si|sii|dale|confirmo|confirmado|hazlo|borralo|si borralo|si borra|si eliminalo|eliminalo|si dale|si porfa|si seguro)\b/.test(n0)) {
      s.pendiente = null;
      log(`🎙️ ${quien}: ${texto}  → confirmo ${p.accion}`);
      try {
        const r = await portal({ modo: "confirmar", accion: p.accion, id: p.id });
        enviarChat(s, `🗑️ ${r.texto}`);
        return decir(s, r.texto);
      } catch (e) {
        return decir(s, "No pude hacerlo: " + e.message);
      }
    }
    if (/^(no|nop|mejor no|cancela|cancelalo|no lo borres|deja|dejalo)\b/.test(n0)) {
      s.pendiente = null;
      return decir(s, "Ok, no lo borro.");
    }
  }
  // «sí» justo después de «¿sigo leyendo?»
  const siSigue = s.lector && !s.lector.terminado && !s.hablando && Date.now() - s.ultimaVez < 15_000 && /^(si|si porfa|si por favor|si sigue|si dale|si continua|dale sigue|ok sigue|ya sigue|sigamos)$/.test(norm(texto));
  if (!(atento || conversando || siSigue)) return log(`💤 ${quien}: «${texto}» (no me nombraron: di «Cinnabot, …»)`); // hablan entre ellos
  // leyendo y no lo llamaron: no interrumpe la lectura (salvo que esté sola en la llamada)
  if (s.hablando && s.lector && !nombrado && humanos > 1) return log(`💤 ${quien}: «${texto}» (estoy leyendo; para preguntarme, di «Cinnabot, …»)`);

  const q = sinNombre(texto);
  if (s.lector && !s.lector.terminado && !s.hablando && /^(si|si porfa|si por favor|si sigue|si dale|si continua|dale sigue|ok sigue|ya sigue|sigamos)$/.test(norm(q || texto))) {
    log(`🎙️ ${quien}: ${texto}  → seguir leyendo`);
    return leerDesde(s);
  }
  log(`🎙️ ${quien}: ${texto}`);
  if (!q) return decir(s, "¿Sí? Dime.");
  callar(s);
  s.ultimoHablante = miembro.id;

  if (s.adjunto && (quiereAdjuntar(q) || quiereGuardarArchivo(q))) {
    const adjuntar = quiereAdjuntar(q);
    if (!s.adjunto.bytes) return decir(s, "Ese archivo ya no lo tengo; mándalo de nuevo al chat.");
    const turno = ++s.turno;
    reproducir(s, PLIN, turno).catch(() => {});
    try {
      const doc = await subirBiblioteca(s);
      const r = await portal({ modo: "archivo-guardado", id: doc.id, texto: q, quien, adjuntar });
      enviarChat(s, `🎙️ **${quien}:** ${q}\n📚 ${r.texto}`);
      return decir(s, r.texto, { turno });
    } catch (e) {
      log("⚠️ ", e.message);
      return decir(s, "No pude guardar el archivo en el portal. Prueba de nuevo en un rato.", { turno });
    }
  }
  if (s.adjunto && leerAdjunto(q)) {
    if (!s.adjunto.texto) return decir(s, "No pude sacar texto de ese archivo.");
    return empezarLectura(s, s.adjunto.nombre, s.adjunto.texto, s.adjunto.aviso, s.adjunto.partes, quiereLiteral(q) || LECTURA_LITERAL);
  }
  // preguntas sobre lo que se está leyendo, o sobre el archivo del chat
  let adjunto;
  const reciente = s.adjunto && Date.now() - s.adjunto.cuando < 30 * 60_000;
  const L = s.lector;
  const conLectura = L && (!L.terminado || Date.now() - L.cuando < 30 * 60_000);
  if (conLectura && !/\b(leeme|anota|apunta)\b/.test(norm(q))) adjunto = contextoLectura(L);
  else if (reciente && (hablaDelAdjunto(q) || Date.now() - s.adjunto.cuando < 3 * 60_000)) adjunto = { nombre: s.adjunto.nombre, texto: s.adjunto.texto?.slice(0, 28000), imagen: s.adjunto.imagen };

  if (s.ocupado) return;
  s.ocupado = true;
  const turno = ++s.turno;
  reproducir(s, PLIN, turno).catch(() => {});
  const vivo = vozEnVivo(s, turno);
  const corte = new AbortController();
  const vigia = setInterval(() => s.turno !== turno && corte.abort(), 300);
  let esperando = null;
  const espera = setTimeout(() => s.turno === turno && !vivo.recibio && (esperando = decir(s, "Dame un segundo.", { turno })), 7000);
  try {
    const r = await portalEnVivo({ texto: q, quien, historial: s.historial.slice(-8), adjunto }, (d) => (clearTimeout(espera), vivo.texto(d)), corte.signal);
    clearTimeout(espera);
    await esperando;
    if (s.turno !== turno) return;
    if (r.tipo === "leer") {
      vivo.cerrar();
      enviarChat(s, `🎙️ **${quien}:** ${q}`);
      return await empezarLectura(s, r.titulo, r.texto, r.aviso, null, true); // apuntes y apps ya vienen limpios
    }
    if (r.tipo === "archivo") {
      vivo.cerrar();
      decir(s, `Abro ${r.titulo}.`, { turno });
      const bytes = Buffer.from(await (await fetch(r.url)).arrayBuffer());
      const leido = await leerArchivo(r.titulo, bytes);
      if (s.turno !== turno) return;
      s.adjunto = { nombre: r.titulo, texto: leido.texto, partes: leido.partes, cuando: Date.now(), aviso: leido.avisos?.[0] };
      enviarChat(s, `🎙️ **${quien}:** ${q}`);
      return await empezarLectura(s, r.titulo, leido.texto, leido.avisos?.[0], leido.partes, quiereLiteral(q) || LECTURA_LITERAL);
    }
    const resp = r.texto || "";
    if (r.imagen?.data)
      s.canal
        .send({ content: `🗺️ **${r.imagen.titulo || "Esquema"}** · pedido por ${quien}`, files: [{ attachment: Buffer.from(r.imagen.data, "base64"), name: r.imagen.nombre || "esquema.png" }], allowedMentions: { parse: [] } })
        .catch((e) => log("⚠️  no pude mandar el esquema:", e.message));
    // respuesta que no llegó «en vivo» (anotar, crear…) o que llegó después de un «Va, lo preparo»
    if (!vivo.recibio || !norm(resp).startsWith(norm(vivo.dicho).slice(0, 15))) vivo.texto((vivo.recibio ? " " : "") + resp);
    if (r.confirmar) s.pendiente = { ...r.confirmar, quien: miembro.id, hasta: Date.now() + 60_000 };
    s.historial.push({ rol: "user", texto: `${quien}: ${q}` }, { rol: "bot", texto: resp });
    s.historial = s.historial.slice(-12);
    s.ultimaRespuesta = resp;
    enviarChat(s, `🎙️ **${quien}:** ${q}\n🌸 ${resp}`);
    await vivo.cerrar();
    s.ultimaVez = Date.now();
  } catch (e) {
    clearTimeout(espera);
    vivo.cerrar();
    if (s.turno !== turno) return; // la interrumpieron
    log("⚠️ ", e.message);
    await decir(s, /clave/i.test(e.message) ? "No puedo hablar con el portal: revisa la clave de voz." : "Uy, se me enredó la conexión con el portal. ¿Me lo repites?");
  } finally {
    clearInterval(vigia);
    s.ocupado = false;
  }
}

async function ejecutarOrden(s, ord) {
  const L = s.lector;
  const leyendo = L && !L.terminado;
  const sinLectura = () => decir(s, "No estoy leyendo nada ahora.");
  const ir = (p, i = 0) => {
    callar(s);
    L.p = Math.max(0, Math.min(L.partes.length - 1, p));
    L.i = Math.max(0, i);
    return leerDesde(s);
  };
  switch (ord) {
    case "parar":
      callar(s);
      return;
    case "seguir":
      if (leyendo) return leerDesde(s);
      if (L?.terminado) return decir(s, "Ya terminé de leerlo. Si quieres, dime «desde el principio».");
      return decir(s, "Te escucho.");
    case "repetir": {
      const hablaba = s.hablando;
      callar(s);
      if (leyendo) return (L.i = Math.max(0, L.i - (hablaba ? 0 : 1))), leerDesde(s);
      return s.ultimaRespuesta ? decir(s, s.ultimaRespuesta) : decir(s, "No he dicho nada todavía.");
    }
    case "lento":
    case "rapido":
      s.velocidad = Math.max(0.7, Math.min(1.6, s.velocidad * (ord === "lento" ? 0.88 : 1.12)));
      callar(s);
      await decir(s, ord === "lento" ? "Ok, más lento." : "Ok, más rápido.");
      if (leyendo) return leerDesde(s);
      return;
    case "saltar":
    case "atras":
      if (!L) return sinLectura();
      return ir(L.p, L.i + (ord === "saltar" ? 4 : -4));
    case "pagina+1":
      if (!L) return sinLectura();
      if (L.p + 1 >= L.partes.length) return decir(s, "Esa era la última página.");
      return ir(L.p + 1);
    case "pagina-1":
      if (!L) return sinLectura();
      return ir(L.p - 1);
    case "inicio":
      if (!L) return sinLectura();
      return ir(0);
    case "salir":
      callar(s);
      return salir(s.guildId, true);
    default: {
      const n = /^pagina:(\d+)$/.exec(ord)?.[1];
      if (n && L) {
        if (+n > L.partes.length) return decir(s, `Tiene ${L.partes.length} páginas no más.`);
        return ir(+n - 1);
      }
      if (n) return sinLectura();
    }
  }
}

/* ------------------------------------------------------------------ Discord */
async function iniciar(conContenido = true) {
  const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMessages];
  if (conContenido) intents.push(GatewayIntentBits.MessageContent);
  const client = new Client({ intents });

  client.once(Events.ClientReady, (c) => {
    log(`✅ Conectado como ${c.user.tag}. ${C.entrar === "auto" ? `Entro solo cuando alguien entra a ${C.canal ? `«${C.canal}»` : "un canal de voz"}.` : "Escribe «cinnabot ven» en un chat para que entre."}`);
    const PERMISOS = 36801600; // ver canales, mandar mensajes, reaccionar, historial, adjuntar, conectar, hablar, actividad de voz
    const invitar = `https://discord.com/oauth2/authorize?client_id=${c.user.id}&scope=bot%20applications.commands&permissions=${PERMISOS}`;
    if (!c.guilds.cache.size) log(`⚠️  El bot no está en ningún servidor. Invítalo con este enlace:\n   ${invitar}`);
    else log(`📡 Servidores: ${[...c.guilds.cache.values()].map((g) => g.name).join(", ")}  (si no puede entrar a la llamada, vuelve a invitarlo: ${invitar})`);
    if (!conContenido) log("ℹ️  Sin «Message Content Intent»: para pasarme archivos, menciónenme (@Cinnabot) en el mensaje.");
    // si ya hay alguien en un canal al arrancar
    if (C.entrar === "auto")
      for (const g of c.guilds.cache.values()) {
        const canal = g.channels.cache.find((ch) => canalOk(ch) && humanosEn(ch) > 0);
        if (canal) entrar(canal, true);
      }
  });

  client.on(Events.VoiceStateUpdate, (antes, ahora) => {
    if (ahora.member?.user.bot) return;
    const g = ahora.guild;
    const s = sesiones.get(g.id);
    if (C.entrar === "auto" && ahora.channel && canalOk(ahora.channel) && (!s || (s.canalId !== ahora.channelId && humanosEn(s.canal) === 0))) setTimeout(() => entrar(ahora.channel), 1200);
    // se fueron todos: salir
    if (s && antes.channelId === s.canalId && humanosEn(s.canal) === 0)
      setTimeout(() => {
        const t = sesiones.get(g.id);
        if (t && humanosEn(t.canal) === 0) salir(g.id, false);
      }, 15_000);
  });

  client.on(Events.MessageCreate, async (msg) => {
    if (msg.author.bot || !msg.guild) return;
    const s = sesiones.get(msg.guild.id);
    const n = norm(msg.content);
    const mencion = msg.mentions.users.has(client.user.id);
    // «cinnabot ven» / «cinnabot vete»
    if ((mencion || llamado(msg.content, C.nombre)) && /\b(ven|entra|unete|metete)\b/.test(n)) {
      const canal = msg.member?.voice?.channel;
      if (!canal) return msg.reply("Primero entra tú a un canal de voz y me llamas 🙂").catch(() => {});
      await entrar(canal);
      return msg.react("🎧").catch(() => {});
    }
    if ((mencion || llamado(msg.content, C.nombre)) && /\b(vete|sal|chao|adios)\b/.test(n) && s) return salir(msg.guild.id);
    // archivos mandados al chat de la llamada (o mencionándolo)
    if (!s || !msg.attachments.size) return;
    if (!(msg.channelId === s.canalId || mencion || (process.env.CANAL_TEXTO && msg.channelId === process.env.CANAL_TEXTO))) return;
    const a = msg.attachments.first();
    if (a.size > 40_000_000) return msg.reply("Ese archivo pesa demasiado (máximo 40 MB).").catch(() => {});
    try {
      await msg.react("📥").catch(() => {});
      const bytes = Buffer.from(await (await fetch(a.url)).arrayBuffer());
      const esImg = /^image\/(png|jpe?g|webp|gif)/.test(a.contentType || "");
      const leido = await leerArchivo(a.name, bytes).catch((e) => ({ texto: "", paginas: 0, avisos: [e.message] }));
      s.adjunto = {
        archivo: a.name,
        bytes,
        mime: (a.contentType || "").split(";")[0],
        nombre: a.name.replace(/\.[a-z0-9]+$/i, ""),
        texto: leido.texto,
        partes: leido.partes,
        aviso: leido.avisos?.[0],
        imagen: esImg && bytes.length < 4_000_000 ? { mime: a.contentType.split(";")[0], data: bytes.toString("base64") } : undefined,
        cuando: Date.now(),
      };
      const pags = leido.paginas > 1 ? ` (${leido.paginas} páginas)` : "";
      await msg.reply(`📄 Listo, tengo **${a.name}**${pags}. Díganme «léelo», «resúmelo», «guárdalo en la biblioteca», «adjúntalo al apunte de …» o pregúntenme lo que quieran.${leido.avisos?.length ? `\n-# ${leido.avisos.join(" · ")}` : ""}`).catch(() => {});
      log(`📄 Archivo recibido: ${a.name}${pags}`);
    } catch (e) {
      log("⚠️  archivo:", e.message);
      msg.reply("No pude abrir ese archivo 😿").catch(() => {});
    }
  });

  client.on(Events.Error, (e) => log("Discord:", e.message));
  try {
    await client.login(C.token);
  } catch (e) {
    if (conContenido && /disallowed intents/i.test(e.message)) {
      log("ℹ️  El bot no tiene activado «Message Content Intent»; sigo sin él.");
      client.destroy();
      return iniciar(false);
    }
    log("❌ No pude conectarme a Discord:", e.message);
    process.exit(1);
  }
}

/* ------------------------------------------------------------------ arranque */
async function esperarServicio() {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(C.servicio + "/salud");
      if (r.ok) return log("🔊 Servicio de voz:", JSON.stringify(await r.json()));
    } catch {}
    if (i === 3) log("⏳ Esperando el servicio de voz (la primera vez descarga los modelos)…");
    await new Promise((r) => setTimeout(r, 2000));
  }
}

async function revisarPortal() {
  try {
    const r = await fetch(C.portal + "/api/voz", { headers: { "x-voz-clave": C.clave } });
    const d = await r.json();
    if (!d.claveConfigurada) log("⚠️  En Netlify falta la variable VOZ_CLAVE (pon la misma del .env y haz un deploy).");
    else if (!d.claveCorrecta) log("⚠️  La VOZ_CLAVE del .env no es igual a la de Netlify.");
    else log("🌐 Portal conectado:", C.portal);
  } catch (e) {
    log("⚠️  No pude revisar el portal:", e.message);
  }
}

// Los errores también van al registro del portal (panel de admin → 🐞 Errores y #log-cinnabot)
const reportados = new Map();
function reportarError(e, donde = "bot") {
  const mensaje = String(e?.message || e || "Error").slice(0, 500);
  if (Date.now() - (reportados.get(mensaje) || 0) < 10 * 60_000) return;
  reportados.set(mensaje, Date.now());
  fetch(`${C.portal}/api/errores`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ origen: "voz-pc", mensaje, detalle: String(e?.stack || "").slice(0, 3000), donde, dispositivo: `${process.platform} · Node ${process.version}` }),
  }).catch(() => {});
}
process.on("unhandledRejection", (e) => (log("⚠️ ", e?.message || e), reportarError(e)));
process.on("uncaughtException", (e) => (log("💥", e?.message || e), reportarError(e, "bot (error grave)")));
await esperarServicio();
await revisarPortal();
await iniciar(true);
