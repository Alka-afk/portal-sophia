/**
 * Altavoz de Cinnabot: habla con la voz natural (Gemini) en trozos, preparando el siguiente mientras suena
 * el actual; si la voz natural no responde, usa la del navegador. Se puede cortar en cualquier momento.
 */
import { voiceSpeak } from "./geminiClient";
import { chunkForSpeech, cleanForSpeech, playPcm, speak, speechRate, voicePrefs, voiceProvider, type VoiceSurface } from "./voice";

/**
 * Audio ya generado, guardado en memoria (lo último ~40 trozos): si se repite el mismo texto con la misma voz
 * («repite», volver a leer una pregunta), no se paga de nuevo.
 */
const audioCache = new Map<string, Promise<{ audio: string; mime: string } | null>>();
export function speechAudio(text: string, slot = 0, deepgram = true): Promise<{ audio: string; mime: string } | null> {
  let dg = "";
  try {
    dg = localStorage.getItem("sophia_voice_dg") || "";
  } catch {}
  const key = `${deepgram ? dg : "-"}|${voicePrefs.natural}|${text}`;
  const hit = audioCache.get(key);
  if (hit) {
    audioCache.delete(key);
    audioCache.set(key, hit); // queda como reciente
    return hit;
  }
  const p = voiceSpeak(text, voicePrefs.natural, slot, deepgram).catch(() => null);
  audioCache.set(key, p);
  p.then((r) => !r && audioCache.delete(key)); // lo que falló no se guarda
  while (audioCache.size > 40) audioCache.delete(audioCache.keys().next().value!);
  return p;
}

export interface Speaker {
  /** onParte: avisa cada trozo que empieza a sonar (lo dicho hasta ahora, n.º de trozo, total), para sincronizar la pizarra. */
  say: (text: string, onParte?: (dicho: string, i: number, total: number) => void) => Promise<void>;
  stop: () => void;
  readonly talking: boolean;
}

export function createSpeaker(onMouth: (v: number) => void, onTalking?: (t: boolean) => void, onNote?: (note: string) => void, surface: VoiceSurface = "clase"): Speaker {
  let gen = 0;
  let current: { stop: () => void } | null = null;
  let talking = false;
  const setTalking = (t: boolean) => {
    talking = t;
    onTalking?.(t);
    if (!t) onMouth(0);
  };

  async function say(raw: string, onParte?: (dicho: string, i: number, total: number) => void) {
    const my = ++gen;
    current?.stop();
    const text = cleanForSpeech(raw);
    if (!text) return;
    const alive = () => my === gen;
    const playSystem = async (t: string) => {
      const s = speak(t, onMouth);
      current = s;
      await s.done;
    };
    setTalking(true);
    try {
      const prov = voiceProvider.get(surface);
      if (prov === "system") {
        onParte?.(text, 0, 1);
        return await playSystem(text);
      }
      const parts = chunkForSpeech(text);
      const reqs: Promise<{ audio: string; mime: string } | null>[] = [];
      const fetchPart = (i: number) => (reqs[i] ??= speechAudio(parts[i], i, prov === "deepgram"));
      fetchPart(0);
      for (let i = 0; i < parts.length && alive(); i++) {
        const a = await fetchPart(i);
        if (!alive()) return;
        if (!a) {
          onNote?.("La voz natural no respondió (límite gratis): sigo con la voz del navegador.");
          onParte?.(text, parts.length - 1, parts.length);
          await playSystem(parts.slice(i).join(" "));
          return;
        }
        // los 2 trozos que siguen se piden mientras suena este (sin silencios entre frases); si la interrumpes, solo se pagan esos
        if (i + 1 < parts.length) fetchPart(i + 1);
        if (i + 2 < parts.length) fetchPart(i + 2);
        onParte?.(parts.slice(0, i + 1).join(" "), i, parts.length);
        const s = playPcm(a.audio, a.mime, onMouth, speechRate.value);
        current = s;
        await s.done;
      }
    } finally {
      if (alive()) setTalking(false);
    }
  }

  return {
    say,
    stop() {
      gen++;
      current?.stop();
      current = null;
      setTalking(false);
    },
    get talking() {
      return talking;
    },
  };
}

/* ---------------------- entender lo que dice Sophia ---------------------- */
const norm = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿?¡!.,;:()"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const NUM: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };

export type ClassIntent =
  | { kind: "next" }
  | { kind: "quiz"; n: number }
  | { kind: "repeat" }
  | { kind: "stop" }
  | { kind: "ask"; text: string };

/** ¿Qué quiere hacer? (seguir, preguntas, repetir, callar o preguntar algo) */
export function classIntent(text: string): ClassIntent {
  const t = norm(text);
  const quiz = t.match(/\b(hazme|haz|dame|ponme|pregunta(?:me)?|preguntas|quiz|evalua(?:me)?|examina(?:me)?|ponme a prueba)\b/);
  if (quiz && /\b(pregunta|preguntas|quiz|prueba|evalua|examina|test)/.test(t)) {
    const m = t.match(/\b(\d{1,2})\b/) || t.match(/\b(un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/);
    const n = m ? Number(m[1]) || NUM[m[1]] || 5 : 5;
    return { kind: "quiz", n: Math.max(1, Math.min(10, n)) };
  }
  if (t.split(" ").length <= 5) {
    if (/^(si|sii+|ya|ok|okay|dale|vale|listo|claro|perfecto|bueno|sigamos|sigue|siguiente|continua|continuemos|adelante|avanza|next|si sigamos|si dale|si porfa|si por favor)( .*)?$/.test(t) && !/\bpero\b|\bque\b|\bcomo\b|\bpor que\b/.test(t)) return { kind: "next" };
    if (/\b(repite|repitelo|otra vez|de nuevo|no escuche)\b/.test(t)) return { kind: "repeat" };
    if (/^(para|pausa|detente|silencio|callate|espera|stop)\b/.test(t)) return { kind: "stop" };
  }
  return { kind: "ask", text: text.trim() };
}

/** En las preguntas: ¿qué alternativa eligió? (por letra, por número o diciendo la respuesta). -1 si no se entiende. */
export function matchOption(text: string, options: string[]): number {
  const t = norm(text);
  const words = t.split(" ");
  const letter = t.match(/\b(?:la|letra|opcion|alternativa|respuesta)\s+(a|b|c|d|e|be|ce|se|de)\b/) || (words.length <= 2 ? t.match(/^(?:la\s+)?(a|b|c|d|e|be|ce|se)$/) : null);
  if (letter) {
    const map: Record<string, number> = { a: 0, b: 1, be: 1, c: 2, ce: 2, se: 2, d: 3, de: 3, e: 4 };
    const i = map[letter[1]];
    if (i !== undefined && i < options.length) return i;
  }
  const ord = t.match(/\b(primera|primero|1|uno|segunda|segundo|2|dos|tercera|tercero|3|tres|cuarta|cuarto|4|cuatro|quinta|quinto|5|cinco)\b/);
  if (ord && words.length <= 4) {
    const k = ord[1];
    const i = /^(primer|1|uno)/.test(k) ? 0 : /^(segund|2|dos)/.test(k) ? 1 : /^(tercer|3|tres)/.test(k) ? 2 : /^(cuart|4|cuatro)/.test(k) ? 3 : 4;
    if (i < options.length) return i;
  }
  // diciendo el contenido de la alternativa
  const tw = new Set(words.filter((w) => w.length > 3));
  let best = -1,
    bestScore = 0;
  options.forEach((o, i) => {
    const ow = norm(o)
      .split(" ")
      .filter((w) => w.length > 3);
    if (!ow.length) return;
    const hit = ow.filter((w) => tw.has(w)).length / ow.length;
    if (hit > bestScore) {
      bestScore = hit;
      best = i;
    }
  });
  return bestScore >= 0.5 ? best : -1;
}
