import React from "react";
import { ImageSearchCard } from "./ImageSearchCard";
import { AnimatePresence, motion } from "motion/react";
import { CinnabotLogo } from "./CinnabotLogo";
import { DG_VOICES, NATURAL_VOICES, ScreenEyes, VoiceMic, blobToDataUrl, pickSpanishVoice, playPcm, speak, spanishVoices, chunkForSpeech, cleanForSpeech, speechRate, voicePrefs, wantsToLook } from "../lib/voice";
import { transcribeVoice, voiceChat, voiceSpeak } from "../lib/geminiClient";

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
  const [voiceName, setVoiceName] = React.useState("");
  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);
  const [showVoices, setShowVoices] = React.useState(false);
  const [engine, setEngine] = React.useState(voicePrefs.engine);
  const [natural, setNatural] = React.useState(voicePrefs.natural);
  const [dg, setDg] = React.useState(() => voicePrefs.dg);
  const [seen, setSeen] = React.useState<string | null>(null);
  const [picture, setPicture] = React.useState<{ query: string; caption: string } | null>(null);
  const [voiceNote, setVoiceNote] = React.useState("");
  const [rate, setRate] = React.useState(() => speechRate.value);
  const [lookNext, setLookNext] = React.useState(false);
  const lookNextRef = React.useRef(false);
  const [looking, setLooking] = React.useState(false);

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

  /* voces disponibles */
  React.useEffect(() => {
    const load = () => {
      setVoices(spanishVoices());
      setVoiceName(pickSpanishVoice()?.name || "");
    };
    load();
    speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);

  /* una frase completa → texto → respuesta → voz */
  const handleUtterance = async (wav: Blob) => {
    setP("thinking");
    mic.current?.setMuted(true);
    try {
      const text = (await transcribeVoice(await blobToDataUrl(wav), `Tema: ${topic}.`)).trim();
      if (!text) {
        setP("listening");
        mic.current?.setMuted(false);
        return;
      }
      setHeard(text);
      setSaid("");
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
      const { text: reply, image } = await voiceChat({ messages: msgs, topic });
      setPicture(image || null);
      // en el chat escrito queda también la imagen (bloque que el chat busca y muestra)
      turns.current.push({ role: "assistant", content: image ? `${reply}\n\n\`\`\`imagen\n${image.query}\n${image.caption}\n\`\`\`` : reply });
      setSaid(cleanForSpeech(reply));
      await say(reply);
    } catch (e: any) {
      setSaid(`⚠️ ${e?.message || "No pude responder."}`);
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
    if (voicePrefs.engine !== "natural") return playSystem(text);
    const parts = chunkForSpeech(text);
    const reqs: Promise<{ audio: string; mime: string } | null>[] = [];
    const fetchPart = (i: number) => (reqs[i] ??= voiceSpeak(parts[i], voicePrefs.natural, i).catch(() => null));
    fetchPart(0);
    if (parts.length > 1) fetchPart(1);
    for (let i = 0; i < parts.length && !stopped; i++) {
      const a = await fetchPart(i);
      if (stopped) break;
      if (!a) {
        setVoiceNote("La voz natural no respondió (límite gratis): sigo con la voz del navegador.");
        await playSystem(parts.slice(i).join(" "));
        return;
      }
      if (i + 2 < parts.length) fetchPart(i + 2); // mientras suena este, se prepara el subsiguiente
      setVoiceNote("");
      setP("talking");
      const s = playPcm(a.audio, a.mime, setMouth, speechRate.value);
      speech.current = { stop: () => ((stopped = true), s.stop()) };
      await s.done;
    }
  };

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
    if (phaseRef.current === "talking") {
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

  return (
    <div className="relative flex h-full flex-col overflow-hidden" role="region" aria-label="Modo voz de Cinnabot">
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
                  <p className="px-2 pb-1 pt-1 text-[10px] font-black uppercase tracking-wider opacity-50">Voz natural principal (Deepgram)</p>
                  {DG_VOICES.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={async () => {
                        voicePrefs.engine = "natural";
                        voicePrefs.dg = v.id;
                        setEngine("natural");
                        setDg(v.id);
                        setShowVoices(false);
                        await say("Hola, Sophia. Así sueno ahora. ¿Te gusta?");
                        if (phaseRef.current === "talking") setP(mic.current?.isMuted ? "paused" : "listening");
                      }}
                      className={`block w-full cursor-pointer rounded-xl px-2.5 py-2 text-left text-[12px] font-bold capitalize hover:bg-white/50 dark:hover:bg-white/10 ${engine === "natural" && dg === v.id ? "text-pink-500" : ""}`}
                    >
                      {engine === "natural" && dg === v.id ? "♥ " : ""}
                      {v.id} <span className="normal-case opacity-50">· {v.desc}</span>
                    </button>
                  ))}
                  <p className="px-2 pb-1 pt-2 text-[10px] font-black uppercase tracking-wider opacity-50">Voz de respaldo (Gemini)</p>
                  {NATURAL_VOICES.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={async () => {
                        voicePrefs.engine = "natural";
                        voicePrefs.natural = v.id;
                        setEngine("natural");
                        setNatural(v.id);
                        setShowVoices(false);
                        await say("Hola, Sophia. Así sueno ahora. ¿Te gusta?");
                        if (phaseRef.current === "talking") setP(mic.current?.isMuted ? "paused" : "listening");
                      }}
                      className={`block w-full cursor-pointer rounded-xl px-2.5 py-2 text-left text-[12px] font-bold hover:bg-white/50 dark:hover:bg-white/10 ${engine === "natural" && natural === v.id ? "text-sky-600" : ""}`}
                    >
                      {engine === "natural" && natural === v.id ? "✓ " : ""}
                      {v.id} <span className="opacity-50">· {v.desc}</span>
                    </button>
                  ))}
                  <p className="px-2 pb-1 pt-2 text-[10px] font-black uppercase tracking-wider opacity-50">Voz del navegador (sin límite)</p>
                  {voices.length === 0 && <p className="px-2 py-1.5 text-[12px] font-semibold opacity-70">Tu navegador no tiene voces en español.</p>}
                  {voices.map((v) => (
                    <button
                      key={v.name}
                      type="button"
                      onClick={() => {
                        localStorage.setItem("sophia_voice_name", v.name);
                        voicePrefs.engine = "system";
                        setEngine("system");
                        setVoiceName(v.name);
                        setShowVoices(false);
                        speak("Hola, así sueno ahora.", setMouth);
                      }}
                      className={`block w-full cursor-pointer rounded-xl px-2.5 py-2 text-left text-[12px] font-bold hover:bg-white/50 dark:hover:bg-white/10 ${engine === "system" && voiceName === v.name ? "text-sky-600" : ""}`}
                    >
                      {v.name} <span className="opacity-50">· {v.lang}</span>
                    </button>
                  ))}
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

      {/* Cinnabot */}
      <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center-safe overflow-y-auto px-6 py-2">
        <motion.button
          type="button"
          onClick={tapLogo}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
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
          <CinnabotLogo svgRef={logoRef} mood={mood as any} className={`relative w-[min(78vw,340px)] drop-shadow-xl ${phase === "paused" ? "grayscale-[.6] opacity-70" : ""}`} />
        </motion.button>

        <motion.p key={phase} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6 text-center font-display text-[15px] font-bold" role="status" aria-live="polite">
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
          <div className="mt-5 w-full max-w-lg space-y-2 text-center">
            {heard && <p className="text-[12.5px] font-semibold opacity-55">Tú: “{heard}”</p>}
            {said && <p className="text-[14px] font-semibold leading-relaxed opacity-85">{said}</p>}
          </div>
        )}
      </div>

      <p className="relative z-10 px-4 pb-4 text-center text-[11px] font-semibold opacity-50">
        Con la pantalla conectada, Cinnabot mira solo si dices “mira esto”, “esta parte”, “aquí”… o tocas 📸 · Espacio = pausar/interrumpir · Esc = volver
      </p>
    </div>
  );
}
