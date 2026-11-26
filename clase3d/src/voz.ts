/**
 * La voz de Cinnabot y el micrófono.
 *  - Voz: Edge (gratis y natural, la genera el programa) · la del portal (Deepgram/Gemini) · la del sistema si todo falla.
 *  - Habla EN VIVO: le llegan frases mientras la IA escribe; cada una se pide apenas llega y las 2 siguientes
 *    se preparan mientras suena la actual (sin silencios entre frases).
 *  - Mide el volumen de lo que suena para mover la boca.
 */
import { VoiceMic, blobToDataUrl, cleanForSpeech } from "../../src/lib/voice";
import { ajustes } from "./ajustes";

export { VoiceMic, blobToDataUrl };

let ctx: AudioContext | null = null;
const audioCtx = () => (ctx ??= new AudioContext());

type Audio = { buf: AudioBuffer } | null;

async function pedirEdge(texto: string): Promise<Audio> {
  const r = await fetch("/local/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: texto, voz: ajustes.vozEdge, velocidad: ajustes.velocidad }) });
  if (!r.ok) throw new Error("edge");
  return { buf: await audioCtx().decodeAudioData(await r.arrayBuffer()) };
}
async function pedirPortal(texto: string, slot: number): Promise<Audio> {
  // Deepgram o Gemini (la voz elegida); si esa falla, el portal prueba las demás
  const r = await fetch("/api/voice/speak", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: texto, voice: ajustes.vozGemini || "Leda", slot, dgVoice: ajustes.vozDg || "selena", deepgram: ajustes.motor !== "gemini" }) });
  if (!r.ok) throw new Error("portal");
  const j = await r.json();
  return { buf: await decodificar(j.audio, j.mime) };
}
async function decodificar(b64: string, mime: string): Promise<AudioBuffer> {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (/L16|pcm/i.test(mime)) {
    const sr = Number(/rate=(\d+)/.exec(mime)?.[1]) || 24000;
    const n = bytes.length >> 1;
    const ab = audioCtx().createBuffer(1, n, sr);
    const ch = ab.getChannelData(0);
    const dv = new DataView(bytes.buffer);
    for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
    return ab;
  }
  return audioCtx().decodeAudioData(bytes.buffer);
}

/** Pide el audio de una frase con la voz elegida (y si falla, prueba la otra). */
/** Cómo se PRONUNCIA (el texto en pantalla no cambia): «Sophia» se dice «Sofía», con acento en la í. */
const pronunciar = (t: string) => t.replace(/\bSo(?:ph|f)[ií]a\b/g, "Sofía").replace(/\bSO(?:PH|F)[IÍ]A\b/g, "SOFÍA");

async function audioDe(texto: string, slot: number): Promise<Audio> {
  texto = pronunciar(texto);
  // la voz elegida primero; si falla, la otra. En la página (sin el programa de escritorio) no hay Edge.
  const escritorio = !!(window as any).escritorio;
  if (ajustes.motor === "sistema") return null;
  const orden = ajustes.motor === "edge" && escritorio ? [pedirEdge, pedirPortal] : escritorio ? [pedirPortal, pedirEdge] : [pedirPortal];
  for (const f of orden) {
    try {
      return await f(texto, slot);
    } catch {}
  }
  return null; // → voz del sistema
}

function hablarSistema(texto: string, onBoca: (v: number) => void): { done: Promise<void>; stop: () => void } {
  const u = new SpeechSynthesisUtterance(pronunciar(texto));
  u.lang = "es-MX";
  u.rate = ajustes.velocidad;
  const v = speechSynthesis.getVoices().find((x) => /^es/i.test(x.lang) && /female|mujer|dalia|helena|sabina|paulina/i.test(x.name)) || speechSynthesis.getVoices().find((x) => /^es/i.test(x.lang));
  if (v) u.voice = v;
  let fin!: () => void;
  const done = new Promise<void>((r) => (fin = r));
  const iv = setInterval(() => onBoca(0.3 + Math.random() * 0.5), 90);
  u.onend = u.onerror = () => (clearInterval(iv), onBoca(0), fin());
  speechSynthesis.speak(u);
  return { done, stop: () => (speechSynthesis.cancel(), clearInterval(iv), onBoca(0), fin()) };
}

function sonar(a: AudioBuffer, onBoca: (v: number) => void): { done: Promise<void>; stop: () => void } {
  const c = audioCtx();
  if (c.state === "suspended") c.resume();
  const src = c.createBufferSource();
  src.buffer = a;
  // la voz de Edge ya viene a la velocidad pedida; la del portal se acelera aquí
  if (ajustes.motor !== "edge") src.playbackRate.value = ajustes.velocidad;
  const an = c.createAnalyser();
  an.fftSize = 512;
  src.connect(an);
  an.connect(c.destination);
  const data = new Uint8Array(an.fftSize);
  let raf = 0;
  const tick = () => {
    an.getByteTimeDomainData(data);
    let s = 0;
    for (let i = 0; i < data.length; i++) s += ((data[i] - 128) / 128) ** 2;
    onBoca(Math.min(1, Math.sqrt(s / data.length) * 5));
    raf = requestAnimationFrame(tick);
  };
  let fin!: () => void;
  const done = new Promise<void>((r) => (fin = r));
  src.onended = () => (cancelAnimationFrame(raf), onBoca(0), fin());
  src.start();
  tick();
  return { done, stop: () => (src.onended = null, src.stop(), cancelAnimationFrame(raf), onBoca(0), fin()) };
}

export interface Vivo {
  push(frase: string): void;
  close(): void;
  stop(): void;
  done: Promise<void>;
}

/**
 * Voz en vivo: le vas pasando frases (push) y suenan en orden.
 * onParte avisa cada frase que empieza (lo dicho hasta ahora, n.º, total conocido, la frase) para sincronizar la pizarra.
 */
export function vozEnVivo(onBoca: (v: number) => void, onParte?: (dicho: string, i: number, total: number, frase: string, cerrado: boolean) => void, onHablando?: (h: boolean) => void): Vivo {
  const partes: string[] = [];
  const reqs: Promise<Audio>[] = [];
  let cerrado = false;
  let parado = false;
  let sistema = false;
  let actual = -1;
  let cur: { stop: () => void } | null = null;
  let wake: (() => void) | null = null;
  const despertar = () => {
    const w = wake;
    wake = null;
    w?.();
  };
  const pedir = (i: number) => (reqs[i] ??= audioDe(partes[i], i));
  const done = (async () => {
    for (let i = 0; ; i++) {
      while (i >= partes.length && !cerrado && !parado) await new Promise<void>((r) => (wake = r));
      if (parado || i >= partes.length) break;
      actual = i;
      const a = sistema ? null : await pedir(i);
      if (parado) break;
      if (i + 1 < partes.length) pedir(i + 1);
      if (i + 2 < partes.length) pedir(i + 2);
      onHablando?.(true);
      onParte?.(partes.slice(0, i + 1).join(" "), i, partes.length, partes[i], cerrado);
      if (!a) sistema = true;
      const s = a ? sonar(a.buf, onBoca) : hablarSistema(partes[i], onBoca);
      cur = s;
      await s.done;
    }
    onHablando?.(false);
  })();
  return {
    push(f) {
      const t = cleanForSpeech(f);
      if (!t) return;
      partes.push(t);
      const i = partes.length - 1;
      if (!sistema && i <= actual + 2) pedir(i); // las 2 que siguen a la que suena se preparan ya
      despertar();
    },
    close() {
      cerrado = true;
      despertar();
    },
    stop() {
      parado = true;
      cur?.stop();
      despertar();
    },
    done,
  };
}

/** Corta el texto que va llegando en frases listas para decir (la 1.ª corta, para empezar a hablar rápido). */
export function cortarFrases(buf: string, primera: boolean): { listas: string[]; resto: string } {
  const listas: string[] = [];
  for (;;) {
    const m = /[.!?…]+["»)]*(?=\s)|\n/.exec(buf);
    if (m && (m.index >= 12 || m[0] === "\n")) {
      const fin = m.index + m[0].length;
      const f = buf.slice(0, fin).trim();
      if (f) listas.push(f);
      buf = buf.slice(fin).replace(/^\s+/, "");
      continue;
    }
    if (primera && !listas.length && buf.length > 110) {
      const c = buf.lastIndexOf(",", 100);
      const cut = c > 40 ? c + 1 : buf.lastIndexOf(" ", 100);
      if (cut > 20) {
        listas.push(buf.slice(0, cut).trim());
        buf = buf.slice(cut).replace(/^\s+/, "");
        continue;
      }
    }
    break;
  }
  return { listas, resto: buf };
}
export const esMarca = (t: string) => /^\s*\**(IMAGEN|ESQUEMA|GESTO)\**\s*:/i.test(t);
export const sinMarcas = (t: string) => t.replace(/^\s*\**(IMAGEN|ESQUEMA|GESTO)\**\s*:.*$/gim, "").trim();

export async function transcribir(wav: Blob, pista: string): Promise<string> {
  const r = await fetch("/api/voice/transcribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ audio: await blobToDataUrl(wav), prompt: pista }) });
  if (!r.ok) throw new Error("No te escuché bien");
  return String((await r.json()).text || "").trim();
}
