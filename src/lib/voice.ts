/**
 * Motor del modo voz de Cinnabot (todo en el navegador, gratis):
 *  - Micrófono con detección de voz: sabe cuándo empiezas y terminas de hablar (sin botones).
 *  - Graba cada frase como WAV (16 kHz) para transcribirla con Whisper (Groq).
 *    No usa el reconocimiento de voz del navegador porque Brave lo bloquea.
 *  - Pantalla compartida: cuando hablas, toma una foto de lo que tienes delante ("mira esto").
 *  - Voz de Cinnabot con las voces en español del sistema (speechSynthesis) y nivel de "boca" para animar el logo.
 */

/* ============================== micrófono + detección de voz ============================== */
export interface MicOptions {
  onLevel?: (level: number) => void; // 0..1, para animar
  onSpeechStart?: () => void;
  onUtterance: (wav: Blob, durationMs: number) => void;
  /** true mientras Cinnabot habla: hace falta hablar más fuerte para interrumpirlo (evita que se escuche a sí mismo) */
  isBusy?: () => boolean;
}

export class VoiceMic {
  private ctx?: AudioContext;
  private stream?: MediaStream;
  private node?: ScriptProcessorNode;
  private src?: MediaStreamAudioSourceNode;
  private raf = 0;
  private analyser?: AnalyserNode;
  private muted = false;
  private chunks: Float32Array[] = [];
  private preroll: Float32Array[] = [];
  private speaking = false;
  private speechMs = 0;
  private silenceMs = 0;
  private noise = 0.006;
  private sampleRate = 48000;

  constructor(private o: MicOptions) {}

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    this.ctx = new Ctx();
    this.sampleRate = this.ctx.sampleRate;
    this.src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.src.connect(this.analyser);
    this.node = this.ctx.createScriptProcessor(4096, 1, 1);
    this.src.connect(this.node);
    this.node.connect(this.ctx.destination); // necesario para que procese (no suena: la salida queda en silencio)
    const frameMs = (4096 / this.sampleRate) * 1000;
    this.node.onaudioprocess = (e) => {
      const input = e.inputBuffer.getChannelData(0);
      const out = e.outputBuffer.getChannelData(0);
      out.fill(0);
      if (this.muted) return;
      const buf = new Float32Array(input);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      const busy = this.o.isBusy?.() ?? false;
      const threshold = Math.max(0.012, this.noise * (busy ? 6 : 3));
      const loud = rms > threshold;
      if (!this.speaking) {
        // aprende el ruido de fondo cuando nadie habla
        this.noise = this.noise * 0.95 + Math.min(rms, 0.05) * 0.05;
        this.preroll.push(buf);
        if (this.preroll.length > 3) this.preroll.shift();
        if (loud) {
          this.speechMs += frameMs;
          this.chunks.push(buf);
          if (this.speechMs >= 160) {
            this.speaking = true;
            this.silenceMs = 0;
            this.chunks = [...this.preroll, ...this.chunks];
            this.o.onSpeechStart?.();
          }
        } else {
          this.speechMs = 0;
          this.chunks = [];
        }
      } else {
        this.chunks.push(buf);
        this.speechMs += frameMs;
        this.silenceMs = loud ? 0 : this.silenceMs + frameMs;
        // termina la frase tras ~0,9 s de silencio (o a los 45 s)
        if (this.silenceMs > 900 || this.speechMs > 45000) this.finish();
      }
    };
    const data = new Uint8Array(this.analyser.fftSize);
    const tick = () => {
      if (!this.analyser) return;
      this.analyser.getByteTimeDomainData(data);
      let s = 0;
      for (let i = 0; i < data.length; i++) s += ((data[i] - 128) / 128) ** 2;
      this.o.onLevel?.(this.muted ? 0 : Math.min(1, Math.sqrt(s / data.length) * 9));
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  private finish() {
    const chunks = this.chunks;
    const ms = this.speechMs;
    this.chunks = [];
    this.preroll = [];
    this.speaking = false;
    this.speechMs = 0;
    this.silenceMs = 0;
    if (ms < 450) return; // ruiditos
    this.o.onUtterance(encodeWav(chunks, this.sampleRate, 16000), ms);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (m) {
      this.chunks = [];
      this.speaking = false;
      this.speechMs = 0;
    }
  }
  get isMuted() {
    return this.muted;
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.node?.disconnect();
    this.src?.disconnect();
    this.analyser = undefined;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
  }
}

/** Junta los trozos, baja a 16 kHz (lo que usa Whisper) y arma un WAV. */
export function encodeWav(chunks: Float32Array[], inRate: number, outRate = 16000): Blob {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(total);
  let o = 0;
  for (const c of chunks) {
    all.set(c, o);
    o += c.length;
  }
  const ratio = inRate / outRate;
  const len = Math.floor(all.length / ratio);
  const pcm = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(all.length, Math.floor((i + 1) * ratio));
    let acc = 0;
    for (let j = start; j < end; j++) acc += all[j];
    const v = Math.max(-1, Math.min(1, acc / Math.max(1, end - start)));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const dv = new DataView(buf);
  const w = (p: number, s: string) => [...s].forEach((ch, i) => dv.setUint8(p + i, ch.charCodeAt(0)));
  w(0, "RIFF");
  dv.setUint32(4, 36 + pcm.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, outRate, true);
  dv.setUint32(28, outRate * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, "data");
  dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return new Blob([buf], { type: "audio/wav" });
}

export const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsDataURL(b);
  });

/* ============================== pantalla compartida ============================== */
export class ScreenEyes {
  private stream?: MediaStream;
  private video?: HTMLVideoElement;
  onEnded?: () => void;

  get active() {
    return !!this.stream?.getVideoTracks().some((t) => t.readyState === "live");
  }

  async start() {
    const opts: any = { video: { frameRate: 4, cursor: "always" }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "include" };
    this.stream = await navigator.mediaDevices.getDisplayMedia(opts);
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.srcObject = this.stream;
    await this.video.play();
    this.stream.getVideoTracks()[0].addEventListener("ended", () => {
      this.stop();
      this.onEnded?.();
    });
  }

  /**
   * Foto de lo que se ve. Si compartiste esta misma pestaña, se recorta al área de la app
   * (lo que estás estudiando), sin el chat ni el menú.
   */
  snapshot(focus?: Element | null, maxSide = 1600): string | null {
    const v = this.video;
    if (!v || !this.active || !v.videoWidth) return null;
    let sx = 0,
      sy = 0,
      sw = v.videoWidth,
      sh = v.videoHeight;
    const surface = (this.stream!.getVideoTracks()[0].getSettings() as any).displaySurface;
    const scale = v.videoWidth / window.innerWidth;
    const sameTab = surface === "browser" && Math.abs(v.videoHeight / scale - window.innerHeight) < 40;
    if (focus && sameTab) {
      const r = focus.getBoundingClientRect();
      sx = Math.max(0, r.left * scale);
      sy = Math.max(0, r.top * scale);
      sw = Math.min(v.videoWidth - sx, r.width * scale);
      sh = Math.min(v.videoHeight - sy, r.height * scale);
    }
    const k = Math.min(1, maxSide / Math.max(sw, sh));
    const c = document.createElement("canvas");
    c.width = Math.round(sw * k);
    c.height = Math.round(sh * k);
    c.getContext("2d")!.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  }

  stop() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    if (this.video) this.video.srcObject = null;
  }
}

/* ============================== voz de Cinnabot ============================== */
export function pickSpanishVoice(): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices().filter((v) => /^es([-_]|$)/i.test(v.lang));
  if (!voices.length) return null;
  const saved = localStorage.getItem("sophia_voice_name");
  const bySaved = saved && voices.find((v) => v.name === saved);
  if (bySaved) return bySaved;
  const score = (v: SpeechSynthesisVoice) =>
    (/natural|neural|online/i.test(v.name) ? 40 : 0) +
    (/google/i.test(v.name) ? 20 : 0) +
    (/es[-_](CL|419|US|MX|AR|CO)/i.test(v.lang) ? 10 : 0) +
    (/es[-_]CL/i.test(v.lang) ? 5 : 0) +
    (v.localService ? 0 : 3);
  return [...voices].sort((a, b) => score(b) - score(a))[0];
}

export const spanishVoices = () => speechSynthesis.getVoices().filter((v) => /^es([-_]|$)/i.test(v.lang));

/** Lee el texto en voz alta. `onMouth` recibe 0..1 para mover la boca del logo. */
export function speak(text: string, onMouth: (v: number) => void): { done: Promise<void>; stop: () => void } {
  let stopped = false;
  let timer = 0;
  const sentences = text.match(/[^.!?¿¡]+[.!?]*|[¿¡][^?!]+[?!]/g)?.map((s) => s.trim()).filter(Boolean) || [text];
  const voice = pickSpanishVoice();
  const wobble = () => {
    // boca: abre y cierra a ritmo de sílabas (las voces del sistema no avisan de cada sílaba)
    const t = performance.now() / 1000;
    onMouth(Math.max(0, 0.45 + 0.4 * Math.sin(t * 17) * Math.sin(t * 5.3 + 1) + (Math.random() - 0.5) * 0.25));
  };
  const done = (async () => {
    for (const s of sentences) {
      if (stopped) break;
      await new Promise<void>((res) => {
        const u = new SpeechSynthesisUtterance(s);
        if (voice) {
          u.voice = voice;
          u.lang = voice.lang;
        } else u.lang = "es-CL";
        u.rate = 1.04 * speechRate.value;
        u.pitch = 1.08;
        u.onstart = () => {
          clearInterval(timer);
          timer = window.setInterval(wobble, 70);
        };
        u.onboundary = () => onMouth(1);
        const end = () => {
          clearInterval(timer);
          onMouth(0);
          res();
        };
        u.onend = end;
        u.onerror = end;
        speechSynthesis.speak(u);
      });
    }
    onMouth(0);
  })();
  return {
    done,
    stop: () => {
      stopped = true;
      clearInterval(timer);
      speechSynthesis.cancel();
      onMouth(0);
    },
  };
}


/* ============================== voz natural (Gemini) ============================== */
export const NATURAL_VOICES: { id: string; desc: string }[] = [
  { id: "Leda", desc: "juvenil y dulce" },
  { id: "Achernar", desc: "suave" },
  { id: "Sulafat", desc: "cálida" },
  { id: "Vindemiatrix", desc: "tierna" },
  { id: "Aoede", desc: "fresca y alegre" },
  { id: "Despina", desc: "serena" },
  { id: "Callirrhoe", desc: "relajada" },
  { id: "Kore", desc: "segura" },
];
/** Voces de Deepgram (principales, si hay DEEPGRAM_API_KEY). */
export const DG_VOICES: { id: string; desc: string }[] = [
  { id: "selena", desc: "latina · cercana y tranquila" },
  { id: "olivia", desc: "mexicana · cálida" },
  { id: "estrella", desc: "mexicana · natural y serena" },
  { id: "celeste", desc: "colombiana · alegre" },
  { id: "gloria", desc: "colombiana · suave" },
  { id: "antonia", desc: "argentina · amigable" },
  { id: "diana", desc: "española · expresiva" },
  { id: "silvia", desc: "española · cálida" },
];
/** Dónde suena la voz: el modo voz del chat o las clases. Cada uno recuerda su propia voz. */
export type VoiceSurface = "chat" | "clase";
/** deepgram = voz premium (usa créditos) · gemini = natural gratis (se acaba en el día) · system = del navegador (gratis, sin límite) */
export type VoiceProvider = "deepgram" | "gemini" | "system";
export const voiceProvider = {
  get(s: VoiceSurface): VoiceProvider {
    const v = localStorage.getItem(`sophia_voice_provider_${s}`);
    if (v === "deepgram" || v === "gemini" || v === "system") return v;
    if (localStorage.getItem("sophia_voice_engine") === "system") return "system";
    return s === "clase" ? "deepgram" : "gemini"; // por defecto: clases con Deepgram, chat con Gemini (gratis)
  },
  set(s: VoiceSurface, p: VoiceProvider) {
    localStorage.setItem(`sophia_voice_provider_${s}`, p);
  },
};

export const voicePrefs = {
  get engine(): "natural" | "system" {
    return (localStorage.getItem("sophia_voice_engine") as any) || "natural";
  },
  set engine(v) {
    localStorage.setItem("sophia_voice_engine", v);
  },
  get natural() {
    return localStorage.getItem("sophia_voice_natural") || "Leda";
  },
  set natural(v: string) {
    localStorage.setItem("sophia_voice_natural", v);
  },
  get dg() {
    return localStorage.getItem("sophia_voice_dg") || "selena";
  },
  set dg(v: string) {
    localStorage.setItem("sophia_voice_dg", v);
  },
};

let audioCtx: AudioContext | null = null;
const getCtx = () => (audioCtx ||= new ((window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext)());

/** Reproduce PCM 16 bits (base64) a la velocidad elegida, sin cambiar el tono, y mueve la boca con el volumen real. */
export function playPcm(b64: string, mime: string, onMouth: (v: number) => void, rate = 1): { done: Promise<void>; stop: () => void } {
  const ctx = getCtx();
  const sr = Number(/rate=(\d+)/.exec(mime)?.[1]) || 24000;
  const bin = atob(b64);
  const pcmLen = bin.length - (bin.length % 2);
  const buf = new ArrayBuffer(44 + pcmLen);
  const dv = new DataView(buf);
  const w = (p: number, x: string) => [...x].forEach((ch, i) => dv.setUint8(p + i, ch.charCodeAt(0)));
  w(0, "RIFF");
  dv.setUint32(4, 36 + pcmLen, true);
  w(8, "WAVE");
  w(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  w(36, "data");
  dv.setUint32(40, pcmLen, true);
  const bytes = new Uint8Array(buf, 44);
  for (let i = 0; i < pcmLen; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
  const audio = new Audio(url);
  (audio as any).preservesPitch = true;
  audio.playbackRate = rate;
  const src = ctx.createMediaElementSource(audio);
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  src.connect(an);
  an.connect(ctx.destination);
  const data = new Uint8Array(an.fftSize);
  let raf = 0;
  const tick = () => {
    an.getByteTimeDomainData(data);
    let s2 = 0;
    for (let i = 0; i < data.length; i++) s2 += ((data[i] - 128) / 128) ** 2;
    onMouth(Math.min(1, Math.sqrt(s2 / data.length) * 5.5));
    raf = requestAnimationFrame(tick);
  };
  let finish!: () => void;
  const done = new Promise<void>((res) => (finish = res));
  const end = () => {
    cancelAnimationFrame(raf);
    onMouth(0);
    URL.revokeObjectURL(url);
    src.disconnect();
    finish();
  };
  audio.onended = end;
  audio.onerror = end;
  ctx.resume().then(() => audio.play().then(tick).catch(end));
  return {
    done,
    stop: () => {
      audio.pause();
      end();
    },
  };
}


/** Quita lo que no se debe leer en voz alta (citas [2], asteriscos…). */
export const cleanForSpeech = (t: string) =>
  t
    .replace(/\s*\[\d+(?:\s*[,–-]\s*\d+)*\]/g, "")
    .replace(/[*_#`>|]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

/**
 * Trozos para hablar rápido: el 1.º es corto (hasta la primera coma o pausa) para que suene en ~1 s;
 * los siguientes son frases agrupadas (~260 caracteres) que se generan mientras suena el anterior.
 */
export function chunkForSpeech(text: string): string[] {
  const sentences = text.split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
  if (!sentences.length) return [];
  const out: string[] = [];
  let first = sentences.shift()!;
  if (first.length > 110) {
    const cut = /^(.{30,105}?[,:;])\s+(.+)$/.exec(first) || /^(.{40,100})\s+(.+)$/.exec(first);
    if (cut) {
      out.push(cut[1]);
      sentences.unshift(cut[2]);
    } else out.push(first);
  } else out.push(first);
  // el resto de a una frase (o 2 muy cortas, hasta ~130 caracteres): cada trozo sale rápido de la voz natural y se prepara
  // mientras suena el anterior, así no quedan silencios largos entre frases
  let cur = "";
  for (const sen of sentences) {
    if (cur && cur.length + sen.length > 130) {
      out.push(cur);
      cur = sen;
    } else cur = cur ? `${cur} ${sen}` : sen;
  }
  if (cur) out.push(cur);
  return out;
}

/** Velocidad del habla (1 = normal). */
export const speechRate = {
  get value() {
    return Math.min(2, Math.max(0.7, Number(localStorage.getItem("sophia_voice_rate")) || 1));
  },
  set value(v: number) {
    localStorage.setItem("sophia_voice_rate", String(v));
  },
};

/** ¿Le está pidiendo que mire la pantalla? ("mira esto", "explícame esto", "esta parte", "aquí", "qué dice la tabla"…) */
export function wantsToLook(text: string): boolean {
  const t = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[¿?¡!.,;:]/g, " ");
  return (
    /\b(mira|mire|miralo|mirala|fijate|observa|ves|veas|viendo|pantalla|imagen|foto|figura|dibujo|esquema|grafico|tabla|diagrama|flecha|aqui|aca|subrayado|resaltado|seleccionado)\b/.test(t) ||
    /\b(esta|este) (parte|seccion|parrafo|frase|linea|pagina|cuadro|recuadro|slide|diapositiva)\b/.test(t) ||
    /\b(explica(me|lo|la)?|que es|que son|que significa|que dice|lee(me|lo)?|traduce(me|lo)?|resume(me)?|que pasa (en|con))\s+(esto|eso|esta|este|estos|estas|aqui|aca|lo que)\b/.test(t) ||
    /\b(esto|eso) de (aqui|aca|arriba|abajo|la derecha|la izquierda)\b/.test(t) ||
    /\b(de|a) la (derecha|izquierda)\b|\b(arriba|abajo) (de|del|a la)\b/.test(t)
  );
}
