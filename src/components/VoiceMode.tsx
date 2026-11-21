import React from "react";
import { ImageSearchCard } from "./ImageSearchCard";
import { AnimatePresence, motion } from "motion/react";
import { CinnabotLogo, type Expresion } from "./CinnabotLogo";
import { EsquemaAnimado } from "./EsquemaAnimado";
import { piezasEsquema, sincronizarEsquema } from "../shared/esquema";
import { createPortal } from "react-dom";
import { ScreenEyes, VoiceMic, blobToDataUrl, playPcm, speak, chunkForSpeech, cleanForSpeech, speechRate, voiceProvider, wantsToLook } from "../lib/voice";
import { guardarClase, transcribeVoice, voiceClase, type EsquemaVoz, type ModoVoz } from "../lib/geminiClient";
import { loadIndice, type Materia } from "../shared/cuadernos";
import { toast } from "../lib/toast";
import { speechAudio } from "../lib/speaker";
import { VoiceList } from "./VoicePicker";

/**
 * Modo voz: hablas con Cinnabot en vez de escribirle.
 * - Te escucha solo (detecta cuándo terminas de hablar).
 * - Si activas "Ver mi pantalla", en cada pregunta mira lo que tienes delante ("mira esto", "explícame esto").
 * - Responde corto y en voz alta; el logo mueve la boca mientras habla.
 * Al salir, la conversación queda escrita en el chat.
 */

export interface VoiceTurn {
  role: "user" | "assistant";
  content: string;
  sawScreen?: boolean;
}

type Phase = "starting" | "listening" | "hearing" | "thinking" | "talking" | "paused" | "error";

/** Modos de estudio: cambian cuánto piensa y cómo responde Cinnabot. */
const MODOS: { id: ModoVoz; icono: string; nombre: string; ayuda: string; saludo: string }[] = [
  { id: "rapido", icono: "bolt", nombre: "Rápido", ayuda: "Dudas cortas, responde al tiro", saludo: "Modo rápido: pregúntame lo que quieras." },
  { id: "clase", icono: "school", nombre: "Clase", ayuda: "Explica a fondo, con ejemplos (tarda un poco más)", saludo: "Modo clase: ¿qué tema vemos?" },
  { id: "quiz", icono: "quiz", nombre: "Quiz", ayuda: "Te pregunta, te corrige y sube la dificultad", saludo: "Modo quiz: dime de qué tema y empiezo a preguntarte." },
  { id: "caso", icono: "stethoscope", nombre: "Caso clínico", ayuda: "Un paciente paso a paso: tú decides qué hacer", saludo: "Modo caso clínico: dime el tema y te presento un paciente." },
  { id: "repaso", icono: "replay", nombre: "Repaso", ayuda: "Lo esencial para el examen", saludo: "Modo repaso: ¿qué tema repasamos?" },
];

/** Saca las frases ya completas del texto que va llegando; la primera se corta antes (en una coma) para hablar rápido. */
function cortarFrases(buf: string, primera: boolean): { listas: string[]; resto: string } {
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
    return { listas, resto: buf };
  }
}
/** Líneas que son para la pantalla, no para leer. */
const esMarca = (t: string) => /^\s*\**(IMAGEN|ESQUEMA|GESTO)\**\s*:/i.test(t);
const sinMarcas = (t: string) => t.replace(/^\s*\**(IMAGEN|ESQUEMA|GESTO)\**\s*:.*$/gim, "").trim();
const EXPRESIONES: Expresion[] = ["feliz", "explica", "piensa", "confundido", "sorprendido", "celebra", "preocupado"];
const azar = (a: number, b: number) => a + Math.random() * (b - a);

const COLORS = ["#7cc8ff", "#ff8fc3", "#b69cff", "#7ee0b5", "#ffd27a", "#8fd3ff", "#ffb3d9", "#a5f3fc"];

/** Explosión de colores al entrar. */
export function ColorBurst({ onDone }: { onDone: () => void }) {
  const parts = React.useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => {
        const a = (i / 46) * Math.PI * 2 + Math.random() * 0.4;
        const d = 160 + Math.random() * 360;
        return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 8 + Math.random() * 26, c: COLORS[i % COLORS.length], delay: Math.random() * 0.12 };
      }),
    [],
  );
  React.useEffect(() => {
    const t = setTimeout(onDone, 900);
    return () => clearTimeout(t);
  }, [onDone]);
  return (
    <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center overflow-hidden" aria-hidden>
      <motion.div
        className="absolute rounded-full"
        style={{ background: "conic-gradient(from 0deg, #7cc8ff, #ff8fc3, #b69cff, #7ee0b5, #ffd27a, #7cc8ff)", filter: "blur(30px)" }}
        initial={{ width: 40, height: 40, opacity: 0.9 }}
        animate={{ width: 1600, height: 1600, opacity: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ width: p.s, height: p.s, background: p.c, boxShadow: `0 0 18px ${p.c}` }}
          initial={{ x: 0, y: 0, scale: 0.2, opacity: 1 }}
          animate={{ x: p.x, y: p.y, scale: [0.2, 1.2, 0.4], opacity: [1, 1, 0] }}
          transition={{ duration: 0.85, delay: p.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

export default function VoiceMode({
  topic,
  focusEl,
  getContext,
  onExit,
}: {
  topic: string;
  /** Elemento a "mirar" cuando se comparte esta pestaña (la app abierta) */
  focusEl?: () => Element | null;
  /** Fragmentos de las fuentes para la pregunta (apuntes, páginas…) */
  getContext?: (q: string) => string;
  onExit: (turns: VoiceTurn[]) => void;
}) {
  const [phase, setPhase] = React.useState<Phase>("starting");
  const [burst, setBurst] = React.useState(true);
  const [heard, setHeard] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [subs, setSubs] = React.useState(() => localStorage.getItem("sophia_voice_subs") !== "0");
  const [eyesOn, setEyesOn] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [showVoices, setShowVoices] = React.useState(false);
  const [seen, setSeen] = React.useState<string | null>(null);
  const [picture, setPicture] = React.useState<{ query: string; caption: string } | null>(null);
  const [voiceNote, setVoiceNote] = React.useState("");
  const [rate, setRate] = React.useState(() => speechRate.value);
  const [lookNext, setLookNext] = React.useState(false);
  const lookNextRef = React.useRef(false);
  const [looking, setLooking] = React.useState(false);
  const [modo, setModo] = React.useState<ModoVoz>(() => (localStorage.getItem("sophia_voice_modo") as ModoVoz) || "clase");
  const modoRef = React.useRef(modo);
  const [esquema, setEsquema] = React.useState<EsquemaVoz | null>(null);
  // el esquema se va dibujando al ritmo de la voz: lo que ya dijo y cuántas piezas se ven
  const [dicho, setDicho] = React.useState("");
  const [sync, setSync] = React.useState<{ ver: number; foco: number } | null>(null);
  const ultimoTrozo = React.useRef("");
  const [preparando, setPreparando] = React.useState("");
  const [expr, setExpr] = React.useState<Expresion>("feliz");
  const exprHasta = React.useRef(0); // una expresión "fuerte" (celebra, confundido…) se mantiene un rato
  const gestoIA = React.useRef<Expresion | null>(null); // el gesto que eligió la IA para esta respuesta
  const [grande, setGrande] = React.useState(false);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = React.useState(400);
  const [pose, setPose] = React.useState({ tilt: 0, y: 0 });
  const mirar = (x: number, y = 0) => {
    logoRef.current?.style.setProperty("--cb-look-x", x.toFixed(2));
    logoRef.current?.style.setProperty("--cb-look-y", y.toFixed(2));
  };
  const gesto = (e: Expresion, ms = 0) => {
    setExpr(e);
    exprHasta.current = ms ? Date.now() + ms : 0;
  };
  const [guardar, setGuardar] = React.useState<null | { cuadernos: Materia[] | null; guardando: string }>(null);

  const logoRef = React.useRef<SVGSVGElement>(null);
  const ringRef = React.useRef<HTMLDivElement>(null);
  const mic = React.useRef<VoiceMic | null>(null);
  const eyes = React.useRef(new ScreenEyes());
  const speech = React.useRef<{ stop: () => void } | null>(null);
  const turns = React.useRef<VoiceTurn[]>([]);
  const phaseRef = React.useRef<Phase>("starting");
  const queue = React.useRef(Promise.resolve());
  const setP = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };

  const setLevel = (v: number) => {
    logoRef.current?.style.setProperty("--cb-level", v.toFixed(3));
    if (ringRef.current) ringRef.current.style.transform = `scale(${1 + v * 0.35})`;
  };
  const setMouth = (v: number) => logoRef.current?.style.setProperty("--cb-talk", v.toFixed(3));


  /* una frase completa → texto → respuesta → voz */
  const handleUtterance = async (wav: Blob) => {
    setP("thinking");
    mic.current?.setMuted(true);
    try {
      const text = (await transcribeVoice(await blobToDataUrl(wav), `Tema: ${topic}.`)).trim();
      if (!text) {
        // no se entendió: cara de «¿qué?» un ratito
        gesto("confundido", 2200);
        setP("listening");
        mic.current?.setMuted(false);
        return;
      }
      setHeard(text);
      setSaid("");
      gestoIA.current = null;
      gesto("piensa");
      setEsquema(null);
      setPreparando("");
      setDicho("");
      setSync(null);
      // Solo mira la pantalla cuando se lo pides ("mira esto", "esta parte"…) o tocaste 📸
      const look = eyes.current.active && (lookNextRef.current || wantsToLook(text));
      const shot = look ? eyes.current.snapshot(focusEl?.()) : null;
      lookNextRef.current = false;
      setLookNext(false);
      setLooking(!!shot);
      if (shot) setSeen(shot);
      // con captura, menos texto de apuntes: la pregunta es sobre lo que se ve
      const ctx = (getContext?.(text) || "").slice(0, shot ? 2200 : 6000);
      turns.current.push({ role: "user", content: text, sawScreen: !!shot });
      const msgs = turns.current.slice(-8).map((t, i, arr) => ({
        role: t.role,
        content: t.content,
        ...(i === arr.length - 1 && shot ? { imageBase64: shot, imageMime: "image/jpeg" } : {}),
        ...(i === arr.length - 1 && ctx ? { sourcesContext: ctx } : {}),
      }));
      // respuesta EN VIVO: cada frase se pide a la voz apenas llega (no espera la respuesta completa)
      const vivo = sayLive();
      const corte = new AbortController();
      speech.current = { stop: () => (vivo.stop(), corte.abort()) };
      let todo = "";
      let resto = "";
      let primera = true;
      const r = await voiceClase(
        { messages: msgs, topic, modo: modoRef.current },
        {
          texto: (d) => {
            todo += d;
            setSaid(cleanForSpeech(sinMarcas(todo)));
            const x = cortarFrases(resto + d, primera);
            resto = x.resto;
            if (x.listas.length) primera = false;
            for (const f of x.listas) if (!esMarca(f)) vivo.push(f);
          },
          esquema: (e) => (setEsquema(e), setPreparando(""), setSync({ ver: 0, foco: -1 })),
          imagen: (i) => setPicture(i),
          gesto: (g) => {
            if (!EXPRESIONES.includes(g as Expresion)) return;
            gestoIA.current = g as Expresion;
            setExpr(g as Expresion);
          },
          preparando: (t) => setPreparando(t || "esquema"),
        },
        corte.signal,
      );
      if (resto.trim() && !esMarca(resto)) vivo.push(resto);
      if (!todo.trim() && r.text) vivo.push(r.text); // respuesta sin «en vivo»
      vivo.close();
      const reply = r.text;
      setPicture(r.image || null);
      if (r.esquema) (setEsquema(r.esquema), setPreparando(""));
      else setPreparando("");
      // en el chat escrito queda también la imagen (bloque que el chat busca y muestra)
      turns.current.push({ role: "assistant", content: r.image ? `${reply}\n\n\`\`\`imagen\n${r.image.query}\n${r.image.caption}\n\`\`\`` : reply });
      setSaid(cleanForSpeech(reply));
      await vivo.done;
      setSync((v) => v && { ver: 99, foco: -1 }); // terminó de hablar: el esquema queda completo
    } catch (e: any) {
      if (e?.name !== "AbortError") (setSaid(`⚠️ ${e?.message || "No pude responder."}`), gesto("preocupado", 3000));
    } finally {
      speech.current = null;
      if (phaseRef.current !== "paused" && phaseRef.current !== "error") {
        setP("listening");
        mic.current?.setMuted(false);
      }
    }
  };

  /**
   * Habla con la voz natural (Gemini) en trozos: el 1.º es corto y suena en ~1 s; mientras suena,
   * los siguientes ya se están generando (alternando tus claves). Si la voz natural falla, usa la del navegador.
   */
  const say = async (raw: string) => {
    const text = cleanForSpeech(raw);
    let stopped = false;
    const playSystem = async (t: string) => {
      setP("talking");
      const s = speak(t, setMouth);
      speech.current = { stop: () => ((stopped = true), s.stop()) };
      await s.done;
    };
    const prov = voiceProvider.get("chat");
    if (prov === "system") return playSystem(text);
    const parts = chunkForSpeech(text);
    const reqs: Promise<{ audio: string; mime: string } | null>[] = [];
    const fetchPart = (i: number) => (reqs[i] ??= speechAudio(parts[i], i, prov === "deepgram"));
    fetchPart(0);
    for (let i = 0; i < parts.length && !stopped; i++) {
      const a = await fetchPart(i);
      if (stopped) break;
      if (!a) {
        setVoiceNote("La voz natural no respondió (límite gratis): sigo con la voz del navegador.");
        await playSystem(parts.slice(i).join(" "));
        return;
      }
      if (i + 1 < parts.length) fetchPart(i + 1); // los 2 siguientes se preparan mientras suena este (sin silencios)
      if (i + 2 < parts.length) fetchPart(i + 2);
      setVoiceNote("");
      setP("talking");
      const s = playPcm(a.audio, a.mime, setMouth, speechRate.value);
      speech.current = { stop: () => ((stopped = true), s.stop()) };
      await s.done;
    }
  };

  /**
   * Voz EN VIVO: le van llegando frases (push) mientras la IA escribe. Cada frase se pide a la voz natural
   * apenas llega y suenan en orden; si la voz natural falla, sigue con la del navegador.
   */
  const sayLive = () => {
    const partes: string[] = [];
    const reqs: Promise<{ audio: string; mime: string } | null>[] = [];
    const prov = voiceProvider.get("chat");
    let sistema = prov === "system";
    let cerrado = false;
    let parado = false;
    let actual = -1;
    let cur: { stop: () => void } | null = null;
    let wake: (() => void) | null = null;
    const despertar = () => {
      const w = wake;
      wake = null;
      w?.();
    };
    const fetchPart = (i: number) => (reqs[i] ??= speechAudio(partes[i], i, prov === "deepgram"));
    const done = (async () => {
      for (let i = 0; ; i++) {
        while (i >= partes.length && !cerrado && !parado) await new Promise<void>((r) => (wake = r));
        if (parado || i >= partes.length) break;
        actual = i;
        ultimoTrozo.current = partes[i];
        setDicho((d) => `${d} ${partes[i]}`);
        if (sistema) {
          setP("talking");
          const sp = speak(partes[i], setMouth);
          cur = sp;
          await sp.done;
          continue;
        }
        const a = await fetchPart(i);
        if (parado) break;
        if (!a) {
          setVoiceNote("La voz natural no respondió (límite gratis): sigo con la voz del navegador.");
          sistema = true;
          i--;
          continue;
        }
        if (i + 1 < partes.length) fetchPart(i + 1);
        if (i + 2 < partes.length) fetchPart(i + 2);
        setVoiceNote("");
        setP("talking");
        const pl = playPcm(a.audio, a.mime, setMouth, speechRate.value);
        cur = pl;
        await pl.done;
      }
    })();
    return {
      push(t: string) {
        for (const c of chunkForSpeech(cleanForSpeech(t))) {
          partes.push(c);
          const i = partes.length - 1;
          if (!sistema && (i === 0 || i <= actual + 2)) fetchPart(i); // las 2 que siguen se preparan mientras suena la actual
        }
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
  };

  const elegirModo = (m: ModoVoz) => {
    setModo(m);
    modoRef.current = m;
    try {
      localStorage.setItem("sophia_voice_modo", m);
    } catch {}
  };

  const abrirGuardar = async () => {
    if (!turns.current.some((t) => t.role === "assistant")) return toast.info("Primero conversa un poco con Cinnabot y después guardas la clase.");
    setGuardar({ cuadernos: null, guardando: "" });
    try {
      const ix = await loadIndice();
      setGuardar({ cuadernos: ix.materias, guardando: "" });
    } catch {
      toast.error("No pude abrir tus cuadernos.");
      setGuardar(null);
    }
  };
  const guardarEn = async (m: Materia) => {
    setGuardar((g) => g && { ...g, guardando: m.id });
    try {
      const r = await guardarClase({ turns: turns.current.map((t) => ({ role: t.role, content: t.content })), topic, cuaderno: m.id });
      toast.success(`📓 Guardé la clase como «${r.apunte.titulo}» en ${r.cuaderno}${r.paginas > 1 ? ` (${r.paginas} páginas)` : ""}`);
      setGuardar(null);
    } catch (e: any) {
      toast.error(e?.message || "No pude guardar la clase.");
      setGuardar((g) => g && { ...g, guardando: "" });
    }
  };

  /* ---------- el personaje se mueve solo según lo que pasa ---------- */
  // cada pieza aparece cuando Cinnabot la nombra; si no la nombra, igual avanza una cada ~2,5 s mientras habla
  React.useEffect(() => {
    if (!esquema || !sync) return;
    setSync((v) => {
      if (!v) return v;
      const r = sincronizarEsquema(piezasEsquema(esquema), dicho, 0, 1, ultimoTrozo.current, { ya: v.ver, nota: !!esquema.nota });
      return { ver: r.ver, foco: r.foco };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dicho, esquema]);
  React.useEffect(() => {
    if (!esquema || !sync || phase !== "talking") return;
    const max = piezasEsquema(esquema).length - (esquema.nota ? 1 : 0); // la nota sale al terminar
    const t = setInterval(() => setSync((v) => v && { ...v, ver: Math.min(max, v.ver + 1) }), 2500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [esquema, !!sync, phase]);

  const lado = !!(esquema || preparando);
  const anchoRef = React.useRef(ancho);
  anchoRef.current = ancho;
  React.useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setAncho(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [grande]);
  const wide = ancho >= 620;
  React.useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const fuerte = () => Date.now() < exprHasta.current;
    const tick = () => {
      const ph = phaseRef.current;
      if (ph === "thinking") {
        // piensa: mira arriba, a un lado y al otro
        if (!fuerte()) setExpr(gestoIA.current || "piensa");
        mirar(azar(-0.9, 0.9), azar(-0.9, -0.4));
        setPose({ tilt: azar(-7, 7), y: -4 });
        t = setTimeout(tick, azar(700, 1300));
        return;
      }
      if (ph === "talking") {
        // habla: a veces mira el esquema (al lado o abajo), a veces a Sophia, y se balancea
        if (gestoIA.current) setExpr(gestoIA.current);
        const alEsquema = lado && Math.random() < 0.65;
        if (alEsquema) mirar(wide ? azar(0.7, 1) : azar(-0.2, 0.2), wide ? azar(-0.1, 0.3) : azar(0.6, 0.9));
        else mirar(azar(-0.5, 0.5), azar(-0.25, 0.2));
        setPose({ tilt: azar(-5, 5), y: azar(-6, 2) });
        t = setTimeout(tick, azar(1400, 3200));
        return;
      }
      // escuchando / en pausa: vuelve al centro, cara tranquila (celebrar o preocuparse dura un poco más)
      const g = gestoIA.current;
      gestoIA.current = null;
      if (g === "celebra" || g === "preocupado" || g === "sorprendido") gesto(g, 2500);
      if (!fuerte()) setExpr(ph === "listening" || ph === "hearing" ? "neutral" : ph === "error" ? "preocupado" : "neutral");
      mirar(ph === "hearing" ? 0 : azar(-0.2, 0.2), 0);
      setPose({ tilt: 0, y: 0 });
      t = setTimeout(tick, azar(2500, 4000));
    };
    tick();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, lado, wide]);

  /* arrancar micrófono al terminar la explosión */
  const startMic = React.useCallback(async () => {
    try {
      const m = new VoiceMic({
        onLevel: setLevel,
        onSpeechStart: () => phaseRef.current === "listening" && setP("hearing"),
        onUtterance: (wav) => {
          queue.current = queue.current.then(() => handleUtterance(wav));
        },
      });
      await m.start();
      mic.current = m;
      setP("listening");
    } catch (e: any) {
      setErr(
        e?.name === "NotAllowedError"
          ? "No tengo permiso para usar el micrófono. Haz clic en el candado 🔒 junto a la dirección de la página, permite el micrófono y vuelve a entrar."
          : "No encontré un micrófono que funcione.",
      );
      setP("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(
    () => () => {
      mic.current?.stop();
      eyes.current.stop();
      speech.current?.stop();
      speechSynthesis.cancel();
    },
    [],
  );

  const toggleEyes = async () => {
    if (eyes.current.active) {
      eyes.current.stop();
      setEyesOn(false);
      return;
    }
    try {
      eyes.current.onEnded = () => setEyesOn(false);
      await eyes.current.start();
      setEyesOn(true);
    } catch {
      setEyesOn(false);
    }
  };

  const tapLogo = () => {
    if (phaseRef.current === "talking" || (phaseRef.current === "thinking" && speech.current)) {
      speech.current?.stop(); // interrumpir
      return;
    }
    if (phaseRef.current === "listening" || phaseRef.current === "hearing") {
      mic.current?.setMuted(true);
      setP("paused");
      setLevel(0);
    } else if (phaseRef.current === "paused") {
      mic.current?.setMuted(false);
      setP("listening");
    }
  };

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") exit();
      if (e.code === "Space" && (e.target as HTMLElement)?.tagName !== "BUTTON") {
        e.preventDefault();
        tapLogo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exit = () => {
    speech.current?.stop();
    mic.current?.stop();
    eyes.current.stop();
    onExit(turns.current);
  };

  const mood = phase === "talking" ? "talking" : phase === "thinking" ? "thinking" : phase === "listening" || phase === "hearing" ? "listening" : "idle";
  const status: Record<Phase, string> = {
    starting: "Preparando el micrófono…",
    listening: eyesOn ? (lookNext ? "Te escucho… y en tu próxima pregunta miro la pantalla 📸" : "Te escucho… di «mira esto» cuando quieras que mire") : "Te escucho… háblame cuando quieras",
    hearing: "Escuchando…",
    thinking: looking ? "Mirando tu pantalla… 👀" : "Pensando…",
    talking: "Hablando · toca a Cinnabot para interrumpir",
    paused: "Micrófono en pausa · toca a Cinnabot para seguir",
    error: "No puedo escucharte",
  };

  const escena = (
    <div className={`relative flex h-full flex-col overflow-hidden ${grande ? "bg-gradient-to-br from-sky-50 via-white to-pink-50 dark:from-[#0f1730] dark:via-[#121a33] dark:to-[#22152e]" : ""}`} role="region" aria-label="Modo voz de Cinnabot">
      {/* fondo de colores */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div
          className="voz-aurora absolute -inset-1/2 opacity-60 dark:opacity-40"
          style={{
            background:
              "radial-gradient(circle at 30% 30%, #7cc8ff88, transparent 40%), radial-gradient(circle at 70% 35%, #ff8fc388, transparent 42%), radial-gradient(circle at 40% 75%, #b69cff88, transparent 40%), radial-gradient(circle at 75% 75%, #7ee0b588, transparent 38%)",
            filter: "blur(30px)",
          }}
        />
      </div>

      {burst && <ColorBurst onDone={() => (setBurst(false), startMic())} />}

      {/* barra superior */}
      <div className="relative z-40 flex items-center justify-between gap-2 p-3">
        <button type="button" onClick={exit} className="glass-pill-btn grid h-10 w-10 cursor-pointer place-items-center rounded-full" aria-label="Volver al chat escrito" title="Volver (Esc)">
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleEyes}
            className={`flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12px] font-extrabold transition ${eyesOn ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/30" : "glass-pill-btn"}`}
            title={eyesOn ? "Desconectar la pantalla" : "Conectar mi pantalla (elige «Esta pestaña»). Cinnabot solo mira cuando le dices «mira esto»"}
            aria-pressed={eyesOn}
          >
            <span className="material-symbols-outlined text-[18px]">{eyesOn ? "visibility" : "screen_share"}</span>
            {eyesOn ? "Pantalla conectada" : "Ver mi pantalla"}
          </button>
          {eyesOn && (
            <motion.button
              type="button"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              onClick={() => {
                const v = !lookNextRef.current;
                lookNextRef.current = v;
                setLookNext(v);
              }}
              className={`grid h-10 w-10 cursor-pointer place-items-center rounded-full transition ${lookNext ? "bg-pink-400 text-white shadow-md shadow-pink-400/40" : "glass-pill-btn"}`}
              aria-pressed={lookNext}
              aria-label="Mirar la pantalla en mi próxima pregunta"
              title="Mirar la pantalla en mi próxima pregunta"
            >
              <span className="material-symbols-outlined text-[19px]">photo_camera</span>
            </motion.button>
          )}
          <button
            type="button"
            onClick={() => setGrande((g) => !g)}
            className="glass-pill-btn grid h-10 w-10 cursor-pointer place-items-center rounded-full"
            aria-label={grande ? "Achicar" : "Pantalla completa"}
            title={grande ? "Volver al panel" : "Pantalla completa (más espacio para Cinnabot y sus esquemas)"}
          >
            <span className="material-symbols-outlined text-[19px]">{grande ? "close_fullscreen" : "open_in_full"}</span>
          </button>
          <button
            type="button"
            onClick={abrirGuardar}
            className="glass-pill-btn flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-extrabold"
            title="Guardar lo conversado como apunte en un cuaderno"
          >
            <span className="material-symbols-outlined text-[18px]">note_add</span>
            <span className="hidden sm:inline">Guardar como apunte</span>
          </button>
          <div className="relative">
            <button type="button" onClick={() => setShowVoices((v) => !v)} className="glass-pill-btn grid h-10 w-10 cursor-pointer place-items-center rounded-full" aria-label="Elegir voz" title="Elegir la voz de Cinnabot">
              <span className="material-symbols-outlined text-[19px]">record_voice_over</span>
            </button>
            <AnimatePresence>
              {showVoices && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="liquid-glass absolute right-0 top-12 z-20 max-h-72 w-72 overflow-y-auto p-2 shadow-xl"
                >
                  <p className="px-2 pb-1 text-[10px] font-black uppercase tracking-wider opacity-50">Velocidad · {Math.round(rate * 100)}%</p>
                  <div className="flex gap-1 px-1 pb-1">
                    {[
                      [1, "Normal"],
                      [1.25, "Rápido"],
                      [1.5, "Muy rápido"],
                    ].map(([v, l]) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => {
                          speechRate.value = v as number;
                          setRate(v as number);
                        }}
                        className={`flex-1 cursor-pointer rounded-xl px-1.5 py-1.5 text-[11px] font-extrabold transition ${Math.abs(rate - (v as number)) < 0.01 ? "bg-sky-500 text-white shadow" : "bg-white/50 hover:bg-white/80 dark:bg-white/10"}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min={0.8}
                    max={1.75}
                    step={0.05}
                    value={rate}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      speechRate.value = v;
                      setRate(v);
                    }}
                    className="mx-2 mb-2 w-[calc(100%-1rem)] accent-sky-500"
                    aria-label="Velocidad del habla"
                  />
                  <VoiceList
                    surface="chat"
                    onPicked={async () => {
                      setShowVoices(false);
                      await say("Hola, Sophia. Así sueno ahora. ¿Te gusta?");
                      if (phaseRef.current === "talking") setP(mic.current?.isMuted ? "paused" : "listening");
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const s = !subs;
                      setSubs(s);
                      localStorage.setItem("sophia_voice_subs", s ? "1" : "0");
                    }}
                    className="mt-1 block w-full cursor-pointer rounded-xl border-t border-[color:var(--ink)]/10 px-2.5 pt-2 pb-1.5 text-left text-[12px] font-bold"
                  >
                    {subs ? "✓ " : ""}Mostrar subtítulos
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* modos de estudio */}
      <div className="relative z-30 flex flex-wrap justify-center gap-1.5 px-3" role="radiogroup" aria-label="Modo de estudio">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={modo === m.id}
            onClick={() => elegirModo(m.id)}
            title={m.ayuda}
            className={`flex h-9 cursor-pointer items-center gap-1 rounded-full px-3 text-[12.5px] font-extrabold transition ${modo === m.id ? "bg-gradient-to-r from-sky-500 to-violet-500 text-white shadow-md shadow-violet-500/30" : "glass-pill-btn"}`}
          >
            <span className="material-symbols-outlined text-[17px]">{m.icono}</span>
            {m.nombre}
          </button>
        ))}
      </div>
      <p className="relative z-30 mt-1 text-center text-[11px] font-semibold opacity-55">{MODOS.find((m) => m.id === modo)?.ayuda}</p>

      {/* escenario: Cinnabot (y, cuando explica con esquema, se corre a un lado y lo dibuja al otro) */}
      <div ref={stageRef} className={`relative z-10 flex min-h-0 flex-1 overflow-hidden px-4 py-2 ${lado && wide ? "flex-row items-stretch gap-4" : "flex-col items-center"}`}>
        <motion.div
          layout="position"
          transition={{ type: "spring", stiffness: 110, damping: 20 }}
          className={`flex min-h-0 flex-col items-center overflow-y-auto ${lado ? (wide ? "w-[36%] shrink-0 justify-center" : "w-full shrink-0") : "w-full flex-1 justify-center-safe"}`}
        >
          <motion.div animate={{ rotate: pose.tilt, y: pose.y }} transition={{ type: "spring", stiffness: 60, damping: 11 }}>
            <motion.button
              type="button"
              onClick={tapLogo}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: expr === "celebra" ? [1, 1.08, 1] : 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 180, damping: 16, delay: 0.25 }}
              className="relative cursor-pointer outline-none"
              aria-label={phase === "talking" ? "Interrumpir a Cinnabot" : phase === "paused" ? "Volver a escuchar" : "Pausar el micrófono"}
            >
              <div
                ref={ringRef}
                className={`absolute inset-[-14%] rounded-full transition-transform duration-75 ${phase === "paused" || phase === "error" ? "opacity-20" : "opacity-80"}`}
                style={{ background: "radial-gradient(circle, #8fd3ff55 0%, #ff8fc333 45%, transparent 70%)" }}
                aria-hidden
              />
              {phase === "thinking" && (
                <motion.div
                  className="absolute inset-[-8%] rounded-full border-[3px] border-transparent"
                  style={{ borderTopColor: "#7cc8ff", borderRightColor: "#ff8fc3" }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
                  aria-hidden
                />
              )}
              <CinnabotLogo
                svgRef={logoRef}
                mood={mood as any}
                expr={phase === "talking" && expr === "piensa" ? "explica" : expr}
                className={`relative drop-shadow-xl transition-[width] duration-500 ${lado ? (wide ? "w-[min(30vw,300px)]" : "w-[min(46vw,190px)]") : "w-[min(78vw,340px)]"} ${phase === "paused" ? "grayscale-[.6] opacity-70" : ""}`}
              />
            </motion.button>
          </motion.div>

          <motion.p key={phase} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`${lado ? "mt-2" : "mt-6"} text-center font-display text-[15px] font-bold`} role="status" aria-live="polite">
            {status[phase]}
          </motion.p>

          {err && <p className="mt-3 max-w-sm text-center text-[13px] font-semibold text-rose-600">{err}</p>}

          {voiceNote && <p className="mt-3 max-w-sm text-center text-[11.5px] font-semibold opacity-60">{voiceNote}</p>}

          {eyesOn && seen && looking && (
            <figure className="mt-4 flex items-center gap-2 rounded-2xl bg-white/50 p-1.5 pr-3 shadow-sm dark:bg-white/10" title="Esto es lo que Cinnabot miró en tu pantalla">
              <img src={seen} alt="Lo que Cinnabot vio en tu pantalla" className="h-14 w-24 rounded-xl object-cover object-top" />
              <figcaption className="text-[11px] font-bold opacity-70">👀 Lo que vi</figcaption>
            </figure>
          )}

          {picture && (
            <div className="relative mt-4 w-full max-w-md">
              <ImageSearchCard query={picture.query} caption={picture.caption} compact />
              <button
                type="button"
                onClick={() => setPicture(null)}
                className="absolute right-2 top-5 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/70"
                aria-label="Cerrar imagen"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}

          {subs && (heard || said) && (
            <div className={`mt-4 w-full max-w-lg space-y-2 text-center ${lado ? "max-h-[22vh] overflow-y-auto" : ""}`}>
              {heard && <p className="text-[12.5px] font-semibold opacity-55">Tú: “{heard}”</p>}
              {said && <p className={`${lado ? "text-[13px]" : "text-[14px]"} font-semibold leading-relaxed opacity-85`}>{said}</p>}
            </div>
          )}
        </motion.div>

        <AnimatePresence>
          {lado && (
            <motion.div
              key="esquema"
              layout="position"
              initial={{ opacity: 0, x: wide ? 60 : 0, y: wide ? 0 : 40, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
              className={wide ? "min-w-0 flex-1 py-2" : "mt-3 h-[52%] w-full min-h-[220px]"}
            >
              <EsquemaAnimado
                key={esquema?.titulo || "boceto"}
                esquema={esquema}
                tema={preparando}
                ver={sync ? sync.ver : undefined}
                foco={sync?.foco ?? -1}
                onClose={() => {
                  setSync(null);
                  setEsquema(null);
                  setPreparando("");
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {guardar && (
          <motion.div className="absolute inset-0 z-50 grid place-items-center bg-black/30 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !guardar.guardando && setGuardar(null)}>
            <motion.div
              role="dialog"
              aria-label="Guardar la clase como apunte"
              className="liquid-glass w-full max-w-sm p-4 shadow-2xl"
              initial={{ scale: 0.95, y: 8 }}
              animate={{ scale: 1, y: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="font-display text-[16px] font-black">📓 Guardar la clase como apunte</p>
              <p className="mt-1 text-[12px] font-semibold opacity-60">Cinnabot ordena lo que conversaron (explicaciones, ejemplos, preguntas) y lo deja como apunte nuevo. ¿En qué cuaderno?</p>
              <div className="mt-3 grid max-h-72 gap-1.5 overflow-y-auto">
                {!guardar.cuadernos && <p className="py-4 text-center text-[13px] font-bold opacity-60">Cargando tus cuadernos…</p>}
                {guardar.cuadernos?.length === 0 && <p className="py-4 text-center text-[13px] font-bold opacity-60">Todavía no hay cuadernos. Crea uno en la sección Cuadernos.</p>}
                {guardar.cuadernos?.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!!guardar.guardando}
                    onClick={() => guardarEn(m)}
                    className="flex cursor-pointer items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5 text-left text-[14px] font-extrabold transition hover:bg-white disabled:cursor-wait disabled:opacity-60 dark:bg-white/10"
                  >
                    <span className="text-[20px]">{m.icono || "📒"}</span>
                    <span className="flex-1 truncate">{m.nombre}</span>
                    {guardar.guardando === m.id && <span className="text-[11px] font-bold text-violet-600">Guardando…</span>}
                  </button>
                ))}
              </div>
              <button type="button" disabled={!!guardar.guardando} onClick={() => setGuardar(null)} className="mt-3 w-full cursor-pointer rounded-2xl py-2 text-[13px] font-bold opacity-70 hover:opacity-100">
                Cancelar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="relative z-10 px-4 pb-4 text-center text-[11px] font-semibold opacity-50">
        Con la pantalla conectada, Cinnabot mira solo si dices “mira esto”, “esta parte”, “aquí”… o tocas 📸 · Espacio = pausar/interrumpir · Esc = volver
      </p>
    </div>
  );
  return grande && typeof document !== "undefined" ? createPortal(<div className="fixed inset-0 z-[95]">{escena}</div>, document.body) : escena;
}
