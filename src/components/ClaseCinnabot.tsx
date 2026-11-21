/**
 * Clases con Cinnabot 🎓
 * Eliges materia y tema; Cinnabot da la clase hablando y, a su lado, la pizarra muestra imágenes reales,
 * diagramas que aparecen paso a paso, videos cortos de YouTube y animaciones que dibuja la IA.
 * Puedes interrumpirla hablando o escribiendo, pedirle que siga, que repita o que te haga preguntas
 * (las lee en voz alta y respondes con la voz o con el mouse).
 */
import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { CinnabotLogo } from "./CinnabotLogo";
import { ImageSearchCard } from "./ImageSearchCard";
import { EsquemaAnimado } from "./EsquemaAnimado";
import { esquemaDeMermaid, piezasEsquema, sincronizarEsquema, type EsquemaData } from "../shared/esquema";
import { useFuentes } from "./FuentesPanel";
import { useApp } from "../context/AppContext";
import { appUrl, loadCatalog, type StudyApp } from "../lib/apps";
import { findApp, resolveSection } from "../lib/claseApps";
import { claseAnimation, claseTurn, claseVideo, transcribeVoice } from "../lib/geminiClient";
import { VoiceList } from "./VoicePicker";
import { createSpeaker, classIntent, matchOption, type Speaker } from "../lib/speaker";
import { VoiceMic, blobToDataUrl, speechRate } from "../lib/voice";

type Board =
  | { type: "app"; slug: string; nombre: string; icono?: string; partes: string[]; resumen?: boolean; caption: string }
  | { type: "image"; query: string; caption: string }
  | { type: "diagram"; mermaid: string; caption: string }
  | { type: "esquema"; esquema: EsquemaData; caption: string }
  | { type: "video"; query: string; caption: string }
  | { type: "animation"; idea: string; caption: string }
  | { type: "card"; title: string; points: string[] };
/** Lo que se ve del esquema mientras Cinnabot habla (cuántas piezas y cuál está nombrando). */
type Sync = { ver: number; foco: number } | null;
interface Question {
  q: string;
  options: string[];
  correct: number;
  explanation: string;
}
type Pos = "center" | "left" | "right" | "top";
type Msg = { role: "user" | "assistant"; content: string };

const LETTERS = ["A", "B", "C", "D", "E"];

/* ============================== pizarra ============================== */

/** El esquema de la pizarra (los diagramas Mermaid antiguos también se dibujan así, nunca como código). */
function esquemaDe(item: Board): EsquemaData | null {
  if (item.type === "esquema") return item.esquema;
  if (item.type === "diagram") return esquemaDeMermaid(item.mermaid, item.caption);
  return null;
}

function BoardCard({ item, tema, sync }: { item: Board; tema: string; sync?: Sync }) {
  if (item.type === "app") return <AppFrame item={item} />;
  if (item.type === "image") return <ImageSearchCard query={item.query} caption={item.caption} />;
  if (item.type === "esquema" || item.type === "diagram") {
    const e = esquemaDe(item);
    if (!e) return null;
    return (
      <figure className="clase-esquema min-h-[240px]">
        <EsquemaAnimado esquema={e} tema={tema} ver={sync ? sync.ver : undefined} foco={sync?.foco ?? -1} compacto />
      </figure>
    );
  }
  if (item.type === "video") return <VideoCard query={item.query} caption={item.caption} />;
  if (item.type === "animation") return <AnimationCard idea={item.idea} caption={item.caption} tema={tema} />;
  return (
    <div className="rounded-2xl border-2 border-pink-200/80 bg-gradient-to-br from-white to-pink-50 p-4 shadow-sm dark:border-pink-400/20 dark:from-slate-900 dark:to-slate-800">
      <p className="mb-2 font-display text-base font-extrabold text-pink-700 dark:text-pink-200">📌 {item.title}</p>
      <ul className="space-y-1.5">
        {item.points.map((p, i) => (
          <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.35 }} className="flex gap-2 text-[14px] font-semibold leading-snug text-slate-700 dark:text-slate-200">
            <span className="mt-0.5 text-pink-500">●</span>
            <span>{p}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/** Una de tus apps de estudio abierta en la pizarra, en la sección pedida (la guía de la app la busca y la resalta). */
function AppFrame({ item }: { item: Extract<Board, { type: "app" }> }) {
  const ref = React.useRef<HTMLIFrameElement>(null);
  const [state, setState] = React.useState<"cargando" | "buscando" | "aqui" | "no">("cargando");
  const [big, setBig] = React.useState(false);
  const [tries, setTries] = React.useState(0);
  const go = React.useCallback(() => {
    const id = Math.random().toString(36).slice(2);
    let n = 0,
      acked = false;
    setState("buscando");
    const onMsg = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || e.data?.type !== "cinnabot:ir:ok" || e.data.id !== id) return;
      acked = true;
      setState(e.data.found ? "aqui" : "no");
      window.removeEventListener("message", onMsg);
    };
    window.addEventListener("message", onMsg);
    const send = () => {
      if (acked) return;
      if (n++ > 12) {
        window.removeEventListener("message", onMsg);
        return setState("no");
      }
      ref.current?.contentWindow?.postMessage({ type: "cinnabot:ir", partes: item.partes, resumen: item.resumen, id }, "*");
      setTimeout(send, 800);
    };
    setTimeout(send, 600); // la app necesita un momento para dibujarse
  }, [item.partes, item.resumen]);
  React.useEffect(() => {
    if (tries) go();
  }, [tries, go]);
  const label = item.caption || item.partes[0] || "";
  return (
    <figure className={`flex flex-col overflow-hidden rounded-2xl border-2 border-emerald-200/80 bg-white shadow-sm dark:border-emerald-400/20 dark:bg-slate-900 ${big ? "fixed inset-3 z-[300] sm:inset-6" : ""}`}>
      <figcaption className="flex items-center gap-2 border-b border-emerald-100 px-3 py-2 dark:border-white/10">
        <span className="text-lg">{item.icono || "📚"}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-extrabold text-slate-800 dark:text-slate-100">{item.nombre}</p>
          {item.partes.length > 0 && (
            <p className="truncate text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {state === "aqui" ? "📍 Aquí: " : state === "no" ? "🔎 No encontré la parte exacta (búscala en la app): " : "🔎 Buscando: "}
              {label}
            </p>
          )}
        </div>
        {item.partes.length > 0 && (
          <button type="button" onClick={() => setTries((t) => t + 1)} className="shrink-0 cursor-pointer rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100 dark:bg-white/10 dark:text-emerald-200" title="Volver a esa parte">
            Ir ahí ↻
          </button>
        )}
        <button type="button" onClick={() => setBig(!big)} className="shrink-0 cursor-pointer rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-100">
          {big ? "Achicar ✕" : "Agrandar ⤢"}
        </button>
      </figcaption>
      <iframe
        ref={ref}
        src={appUrl(item.slug)}
        title={item.nombre}
        onLoad={() => setTries((t) => t + 1)}
        className={`w-full border-0 bg-white ${big ? "flex-1" : "h-[60vh] min-h-[340px]"}`}
        allow="fullscreen; clipboard-write"
      />
    </figure>
  );
}

function VideoCard({ query, caption }: { query: string; caption: string }) {
  const [state, setState] = React.useState<{ items: any[]; reason?: string; error?: string } | null>(null);
  const [i, setI] = React.useState(0);
  React.useEffect(() => {
    let alive = true;
    setState(null);
    setI(0);
    claseVideo(query)
      .then((r) => alive && setState(r))
      .catch((e) => alive && setState({ items: [], error: e?.message }));
    return () => {
      alive = false;
    };
  }, [query]);
  if (!state) return <div className="grid h-56 place-items-center rounded-2xl border-2 border-red-200/70 bg-red-50/60 text-xs font-bold text-red-700 animate-pulse dark:bg-white/5 dark:text-red-200">▶️ Buscando un video de «{caption || query}»…</div>;
  if (!state.items.length)
    return (
      <div>
        <ImageSearchCard query={query} caption={caption} />
        <p className="mt-1 text-[10.5px] font-semibold opacity-60">
          {state.reason === "sin-clave" ? "🎬 Para mostrar videos falta agregar YOUTUBE_API_KEY en Netlify; mientras, te muestro una imagen." : `🎬 No encontré un video (${state.error || "sin resultados"}); te muestro una imagen.`}
        </p>
      </div>
    );
  const v = state.items[i];
  return (
    <figure className="overflow-hidden rounded-2xl border-2 border-red-200/80 bg-black shadow-sm dark:border-red-400/20">
      <div className="relative aspect-video">
        <iframe
          key={v.id}
          src={`https://www.youtube-nocookie.com/embed/${v.id}?rel=0&modestbranding=1&cc_lang_pref=es&hl=es`}
          title={v.title}
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
      <figcaption className="flex items-center gap-2 bg-white px-3 py-2 dark:bg-slate-900">
        <div className="min-w-0 flex-1">
          {caption && <p className="truncate text-[12px] font-extrabold text-slate-800 dark:text-slate-100">🎬 {caption}</p>}
          <p className="truncate text-[10.5px] font-semibold opacity-60">
            {v.title} · {v.channel}
          </p>
        </div>
        {state.items.length > 1 && (
          <button type="button" onClick={() => setI((i + 1) % state.items.length)} className="shrink-0 cursor-pointer rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-extrabold text-red-700 hover:bg-red-100 dark:bg-white/10 dark:text-red-200">
            Otro video ↻
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** La animación se muestra en un marco aislado: no puede leer nada del portal ni conectarse a internet. */
function safeDoc(html: string) {
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:">`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + csp);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => `${m}<head>${csp}</head>`);
  return `<!doctype html><html><head>${csp}<meta charset="utf-8"></head><body style="margin:0">${html}</body></html>`;
}

const animCache = new Map<string, Promise<string>>();
function AnimationCard({ idea, caption, tema }: { idea: string; caption: string; tema: string }) {
  const [html, setHtml] = React.useState<string | null>(null);
  const [err, setErr] = React.useState("");
  const [chars, setChars] = React.useState(0);
  const [big, setBig] = React.useState(false);
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    let alive = true;
    setHtml(null);
    setErr("");
    const key = `${tema}::${idea}`;
    if (!animCache.has(key) || tick) animCache.set(key, claseAnimation({ idea, tema }, (n) => alive && setChars(n)));
    animCache
      .get(key)!
      .then((h) => alive && setHtml(h))
      .catch((e) => {
        animCache.delete(key);
        alive && setErr(e?.message || "No salió la animación");
      });
    return () => {
      alive = false;
    };
  }, [idea, tema, tick]);
  const frame = html && (
    <iframe title={caption || "Animación"} sandbox="allow-scripts" srcDoc={safeDoc(html)} className="h-full w-full border-0 bg-[#fffaf7]" />
  );
  return (
    <figure className="overflow-hidden rounded-2xl border-2 border-violet-200/80 bg-white shadow-sm dark:border-violet-400/20 dark:bg-slate-900">
      <div className="relative aspect-[16/10] bg-[#fffaf7]">
        {frame || (
          <div className="absolute inset-0 grid place-items-center p-4 text-center">
            {err ? (
              <div className="text-xs font-bold text-violet-800">
                😿 {err}
                <button type="button" onClick={() => setTick((t) => t + 1)} className="ml-2 cursor-pointer rounded-full bg-violet-100 px-2.5 py-1 font-extrabold hover:bg-violet-200">
                  Reintentar
                </button>
              </div>
            ) : (
              <div className="w-full max-w-xs">
                <p className="text-[13px] font-extrabold text-violet-800">✏️ Cinnabot está dibujando la animación…</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-violet-100">
                  <div className="h-full rounded-full bg-gradient-to-r from-pink-400 to-violet-500 transition-all duration-500" style={{ width: `${Math.min(95, 8 + (chars / 6500) * 90)}%` }} />
                </div>
                <p className="mt-1.5 text-[10.5px] font-semibold text-violet-700/70">Tarda unos segundos; mientras, sigo explicando.</p>
              </div>
            )}
          </div>
        )}
      </div>
      <figcaption className="flex items-center gap-2 px-3 py-2">
        <p className="min-w-0 flex-1 truncate text-[12px] font-extrabold text-violet-900 dark:text-violet-100">🎞️ {caption || "Animación"}</p>
        {html && (
          <button type="button" onClick={() => setBig(true)} className="shrink-0 cursor-pointer rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-extrabold text-violet-700 hover:bg-violet-100 dark:bg-white/10 dark:text-violet-200">
            Agrandar ⤢
          </button>
        )}
      </figcaption>
      {big && html && (
        <div className="fixed inset-0 z-[300] grid place-items-center bg-black/75 p-4" onClick={() => setBig(false)}>
          <div className="relative aspect-[16/10] w-[min(96vw,1200px)] overflow-hidden rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <iframe title={caption || "Animación"} sandbox="allow-scripts" srcDoc={safeDoc(html)} className="h-full w-full border-0 bg-[#fffaf7]" />
            <button type="button" onClick={() => setBig(false)} className="absolute right-2 top-2 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-black/55 text-white">
              ✕
            </button>
          </div>
        </div>
      )}
    </figure>
  );
}

/* ============================ menú inicial ============================ */

function Setup({ onStart, onClose }: { onStart: (materia: string, tema: string) => void; onClose: () => void }) {
  const { subjects } = useApp() as any;
  const fuentes = useFuentes();
  const [apps, setApps] = React.useState<StudyApp[]>([]);
  const [materia, setMateria] = React.useState("");
  const [tema, setTema] = React.useState("");
  React.useEffect(() => {
    loadCatalog().then(setApps).catch(() => {});
  }, []);
  const materias = React.useMemo(() => {
    const set = new Map<string, string>();
    for (const a of apps) if (a.materia) set.set(a.materia.toLowerCase(), a.materia);
    for (const s of subjects || []) if (s?.name) set.set(String(s.name).toLowerCase(), s.name);
    return [...set.values()].slice(0, 14);
  }, [apps, subjects]);
  const temas = React.useMemo(() => {
    const m = materia.trim().toLowerCase();
    if (!m) return [];
    const mine = apps.filter((a) => (a.materia || "").toLowerCase() === m);
    const ids = mine.flatMap((a) => [a.fuente, ...(a.fuentesExtra || [])].filter(Boolean) as string[]);
    const fromApps = mine.map((a) => a.nombre);
    const secs = fuentes.sectionsOf(ids).filter((s) => s.length > 3 && s.length < 70);
    return [...new Set([...fromApps, ...secs])].slice(0, 18);
  }, [materia, apps, fuentes]);

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} className="mx-auto flex h-full w-full max-w-2xl flex-col items-center justify-center-safe gap-5 overflow-y-auto px-5 py-6">
      <CinnabotLogo mood="happy" className="w-44 drop-shadow-xl sm:w-52" />
      <div className="text-center">
        <h2 className="font-display text-2xl font-extrabold text-slate-800 dark:text-white sm:text-3xl">Clases con Cinnabot 🎓</h2>
        <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-300">Elige qué quieres aprender. Te explico hablando, con imágenes, videos y animaciones, y después te hago preguntas.</p>
      </div>
      <div className="w-full rounded-3xl border-2 border-white/80 bg-white/75 p-4 shadow-xl backdrop-blur dark:border-white/10 dark:bg-slate-900/70 sm:p-5">
        <label className="text-[11px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-300">1 · Materia</label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {materias.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => (setMateria(m), setTema(""))}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-[12.5px] font-extrabold transition ${materia === m ? "bg-sky-500 text-white shadow" : "bg-sky-50 text-sky-800 hover:bg-sky-100 dark:bg-white/10 dark:text-sky-100"}`}
            >
              {m}
            </button>
          ))}
        </div>
        <input
          value={materia}
          onChange={(e) => setMateria(e.target.value)}
          placeholder="…o escribe la materia (ej. Nefrología)"
          className="mt-2 w-full rounded-2xl border-2 border-sky-100 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-sky-400 dark:border-white/10 dark:bg-slate-800"
        />
        <label className="mt-4 block text-[11px] font-black uppercase tracking-wider text-pink-600 dark:text-pink-300">2 · Tema</label>
        {temas.length > 0 && (
          <div className="mt-2 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
            {temas.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTema(t)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-bold transition ${tema === t ? "bg-pink-500 text-white shadow" : "bg-pink-50 text-pink-800 hover:bg-pink-100 dark:bg-white/10 dark:text-pink-100"}`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        <input
          value={tema}
          onChange={(e) => setTema(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && materia.trim() && tema.trim() && onStart(materia.trim(), tema.trim())}
          placeholder="Escribe el tema (ej. Síndrome nefrótico en niños)"
          className="mt-2 w-full rounded-2xl border-2 border-pink-100 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-pink-400 dark:border-white/10 dark:bg-slate-800"
        />
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-extrabold text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10">
            Cancelar
          </button>
          <button
            type="button"
            disabled={!materia.trim() || !tema.trim()}
            onClick={() => onStart(materia.trim(), tema.trim())}
            className="flex-1 cursor-pointer rounded-2xl bg-gradient-to-r from-sky-500 via-violet-500 to-pink-500 px-4 py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            🎓 Empezar la clase
          </button>
        </div>
        <p className="mt-2 text-center text-[10.5px] font-semibold opacity-55">Te pediré permiso para el micrófono: puedes hablarme o escribirme.</p>
      </div>
    </motion.div>
  );
}

/* ============================ elegir la voz ============================ */
function VoicePicker({ onTry }: { onTry: (text: string) => void }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen(!open)} className="cursor-pointer rounded-full bg-white/70 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-700 hover:bg-white dark:bg-white/10 dark:text-slate-100" aria-label="Elegir la voz">
        🎙️ Voz
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-50 mt-2 max-h-[70vh] w-72 overflow-y-auto rounded-2xl border border-white/70 bg-white/95 p-1.5 shadow-2xl backdrop-blur dark:border-white/10 dark:bg-slate-900/95">
            <VoiceList
              surface="clase"
              onPicked={() => {
                setOpen(false);
                onTry("Hola, Sophia. Así sueno ahora. ¿Te gusta?");
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}

/* ============================== la clase ============================== */

export default function ClaseCinnabot({ onClose }: { onClose: () => void }) {
  const fuentes = useFuentes();
  const [apps, setApps] = React.useState<StudyApp[]>([]);
  React.useEffect(() => {
    loadCatalog().then(setApps).catch(() => {});
  }, []);

  const [phase, setPhase] = React.useState<"setup" | "class" | "quiz" | "results">("setup");
  const [materia, setMateria] = React.useState("");
  const [tema, setTema] = React.useState("");
  const [pos, setPos] = React.useState<Pos>("center");
  const [board, setBoard] = React.useState<Board[]>([]);
  const [boardKey, setBoardKey] = React.useState(0);
  const [sync, setSync] = React.useState<Sync>(null);
  const piezas = React.useRef<string[]>([]);
  const notaRef = React.useRef(false);
  const [said, setSaid] = React.useState("");
  const [heard, setHeard] = React.useState("");
  const [thinking, setThinking] = React.useState(false);
  const [talking, setTalking] = React.useState(false);
  const [outline, setOutline] = React.useState<string[]>([]);
  const [step, setStep] = React.useState(0);
  const [done, setDone] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [input, setInput] = React.useState("");
  const [micOn, setMicOn] = React.useState(false);
  const [hearing, setHearing] = React.useState(false);
  const [rate, setRate] = React.useState(() => speechRate.value);
  const [narrow, setNarrow] = React.useState(() => typeof window !== "undefined" && window.innerWidth < 820);
  // preguntas
  const [questions, setQuestions] = React.useState<Question[]>([]);
  const [qi, setQi] = React.useState(0);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [score, setScore] = React.useState(0);

  const logoRef = React.useRef<SVGSVGElement>(null);
  const speaker = React.useRef<Speaker | null>(null);
  const mic = React.useRef<VoiceMic | null>(null);
  const history = React.useRef<Msg[]>([]);
  const prefetch = React.useRef<{ step: number; p: Promise<any> } | null>(null);
  const lastSay = React.useRef("");
  const sideRef = React.useRef<"left" | "right">("left");
  const st = React.useRef({ phase, outline, step, questions, qi, picked, materia, tema, done });
  st.current = { phase, outline, step, questions, qi, picked, materia, tema, done };

  const setMouth = (v: number) => logoRef.current?.style.setProperty("--cb-talk", v.toFixed(3));
  const setLevel = (v: number) => logoRef.current?.style.setProperty("--cb-level", v.toFixed(3));

  React.useEffect(() => {
    speaker.current = createSpeaker(setMouth, setTalking, setNote, "clase");
    const onResize = () => setNarrow(window.innerWidth < 820);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      speaker.current?.stop();
      mic.current?.stop();
    };
  }, []);

  /* material de las apps de esa materia (para que la clase siga lo que entra en sus pruebas) */
  const contextFor = (q: string) => {
    const m = st.current.materia.toLowerCase();
    const only = apps.filter((a) => (a.materia || "").toLowerCase() === m).flatMap((a) => [a.fuente, ...(a.fuentesExtra || [])].filter(Boolean) as string[]);
    try {
      return fuentes.retrieve(`${st.current.tema} ${q}`, only.length ? { only } : {}).context || "";
    } catch {
      return "";
    }
  };

  const speak = async (text: string) => {
    lastSay.current = text;
    setSaid(text);
    history.current.push({ role: "assistant", content: text });
    // el esquema de la pizarra se va dibujando a medida que Cinnabot nombra cada parte
    const pz = piezas.current;
    const conNota = notaRef.current;
    let ultimo = "";
    let visto = 0;
    await speaker.current?.say(
      text,
      pz.length
        ? (dicho, i, total) => {
            const trozo = dicho.slice(ultimo.length);
            ultimo = dicho;
            const r = sincronizarEsquema(pz, dicho, i, total, trozo, { ya: visto, nota: conNota });
            visto = r.ver;
            setSync({ ver: r.ver, foco: r.foco });
          }
        : undefined,
    );
    if (pz.length && piezas.current === pz) setSync({ ver: pz.length, foco: -1 }); // terminó (o la callaste): queda completo
  };

  const show = (items: Board[]) => {
    if (!items?.length) return;
    sideRef.current = sideRef.current === "left" ? "right" : "left";
    setPos(sideRef.current);
    setBoard(items);
    setBoardKey((k) => k + 1);
    prepararEsquema(items);
  };
  const prepararEsquema = (items: Board[]) => {
    const e = items.map(esquemaDe).find(Boolean);
    piezas.current = e ? piezasEsquema(e) : [];
    notaRef.current = !!e?.nota;
    setSync(e ? { ver: 0, foco: -1 } : null);
  };

  /** Pide una parte de la clase; si falla (corte de conexión, IA ocupada), lo intenta una vez más sola. */
  const turnoId = React.useRef(0);
  const turn = async (body: any, fondo = false) => {
    // solo vale la respuesta a lo ÚLTIMO que dijiste: si hablaste de nuevo mientras pensaba, la anterior se descarta
    // (lo que se prepara de fondo, la parte siguiente, no cuenta como turno)
    const my = fondo ? -1 : ++turnoId.current;
    const vieja = () => {
      if (my !== -1 && my !== turnoId.current) throw Object.assign(new Error("vieja"), { vieja: true });
    };
    try {
      const r = await claseTurn(body);
      vieja();
      return r;
    } catch (e: any) {
      if (e?.vieja || /demasiadas consultas|falta el tema/i.test(e?.message || "")) throw e;
      await new Promise((r) => setTimeout(r, 1200));
      vieja();
      const r = await claseTurn(body);
      vieja();
      return r;
    }
  };
  const call = async (body: any, fondo = false) =>
    turn({ materia: st.current.materia, tema: st.current.tema, outline: st.current.outline, history: history.current.slice(-8), ...body }, fondo);

  /** Mientras habla de una parte, ya se prepara la siguiente (así "seguimos" es instantáneo). */
  const prepareNext = (nextStep: number, total: number) => {
    if (nextStep > total) return;
    const q = nextStep < st.current.outline.length ? st.current.outline[nextStep] : "cierre";
    prefetch.current = { step: nextStep, p: call({ mode: "next", step: nextStep, context: contextFor(q) }, true).catch(() => null) };
  };

  const fail = async (e: any) => {
    if (e?.vieja) return; // ya respondiste otra cosa después: esta respuesta se ignora en silencio
    setThinking(false);
    const msg = e?.message || "No pude preparar esta parte.";
    setNote(`No pude preparar esta parte: ${msg}`);
    if (/demasiadas consultas/i.test(msg)) await speak("Uf, voy muy rápido y necesito un respiro. Dame un par de minutos y seguimos.");
    else await speak("Uy, se me enredó la conexión. ¿Me lo repites o intentamos de nuevo?");
  };

  /* -------- acciones -------- */
  const start = async (m: string, t: string) => {
    setMateria(m);
    setTema(t);
    st.current.materia = m;
    st.current.tema = t;
    setPhase("class");
    setPos("center");
    setThinking(true);
    setSaid("");
    history.current = [];
    startMic();
    try {
      const r = await turn({ mode: "start", materia: m, tema: t, context: contextFor(t) });
      setThinking(false);
      const ol = r.outline?.length ? r.outline : [t];
      setOutline(ol);
      st.current.outline = ol;
      setStep(1);
      st.current.step = 1;
      show(r.board);
      prepareNext(1, ol.length);
      await speak(r.say);
    } catch (e) {
      await fail(e);
    }
  };

  const next = async () => {
    const { step: s, outline: ol, done: fin } = st.current;
    if (fin) return quiz(5);
    speaker.current?.stop();
    setThinking(true);
    try {
      const pre = prefetch.current?.step === s ? await prefetch.current.p : null;
      const r = pre || (await call({ mode: "next", step: s, context: contextFor(ol[s] || "cierre") }));
      setThinking(false);
      if (!r) throw new Error("sin respuesta");
      const ns = Math.min(s + 1, ol.length + 1);
      setStep(ns);
      st.current.step = ns;
      if (r.done || s >= ol.length) setDone(true);
      show(r.board);
      if (!r.done && s < ol.length) prepareNext(ns, ol.length);
      await speak(r.say);
    } catch (e) {
      await fail(e);
    }
  };

  const ask = async (q: string) => {
    speaker.current?.stop();
    history.current.push({ role: "user", content: q });
    setThinking(true);
    const app = findApp(q, apps);
    if (app) return openApp(q, app);
    try {
      const r = await call({ mode: "ask", question: q, step: st.current.step, context: contextFor(q) });
      setThinking(false);
      show(r.board);
      await speak(r.say);
    } catch (e) {
      await fail(e);
    }
  };

  /** «Revisa lector comparado, el resumen del capítulo 1»: abre la app en esa parte y la explica. */
  const openApp = async (q: string, app: StudyApp) => {
    const sec = resolveSection(q, app, fuentes.fragmentsOf([app.fuente, ...(app.fuentesExtra || [])].filter(Boolean) as string[]), fuentes.retrieve);
    const appItem: Board = { type: "app", slug: app.slug, nombre: app.nombre, icono: app.icono, partes: sec.partes, resumen: sec.resumen, caption: sec.seccion };
    show([appItem]); // se abre altiro, mientras Cinnabot prepara la explicación
    try {
      const r = await call({ mode: "ask", question: q, step: st.current.step, context: sec.context, abrir: { nombre: app.nombre, seccion: sec.seccion } });
      setThinking(false);
      if (r.board?.length) {
        setBoard([appItem, ...r.board.slice(0, 1)]);
        prepararEsquema(r.board.slice(0, 1));
      }
      await speak(r.say);
    } catch (e) {
      await fail(e);
    }
  };

  const readQuestion = async (qs: Question[], i: number) => {
    const q = qs[i];
    if (!q) return;
    setPicked(null);
    st.current.picked = null;
    await speak(`Pregunta ${i + 1}. ${q.q} ${q.options.map((o, k) => `${LETTERS[k]}: ${o}.`).join(" ")}`);
  };

  const quiz = async (n: number) => {
    speaker.current?.stop();
    setThinking(true);
    setPos("top");
    try {
      const r = await call({ mode: "quiz", n, context: contextFor("preguntas de prueba") });
      setThinking(false);
      if (!r.questions?.length) throw new Error("No salieron las preguntas");
      setQuestions(r.questions);
      st.current.questions = r.questions;
      setQi(0);
      st.current.qi = 0;
      setScore(0);
      setPhase("quiz");
      st.current.phase = "quiz";
      if (r.say) await speak(r.say);
      await readQuestion(r.questions, 0);
    } catch (e) {
      setPos("center");
      await fail(e);
    }
  };

  const answer = async (k: number) => {
    const { questions: qs, qi: i, picked: p } = st.current;
    if (p !== null || !qs[i]) return;
    speaker.current?.stop();
    setPicked(k);
    st.current.picked = k;
    const q = qs[i];
    const ok = k === q.correct;
    if (ok) setScore((s) => s + 1);
    await speak(ok ? `¡Correcto! ${q.explanation}` : `Casi. Era la ${LETTERS[q.correct]}: ${q.options[q.correct]}. ${q.explanation}`);
  };

  const nextQuestion = async () => {
    const { questions: qs, qi: i } = st.current;
    if (i + 1 >= qs.length) {
      setPhase("results");
      st.current.phase = "results";
      setPos("center");
      return;
    }
    setQi(i + 1);
    st.current.qi = i + 1;
    await readQuestion(qs, i + 1);
  };

  const backToClass = () => {
    speaker.current?.stop();
    setPhase("class");
    st.current.phase = "class";
    setPos(board.length ? sideRef.current : "center");
  };

  /** Lo que Sophia dice o escribe. */
  const handleInput = async (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    setHeard(text);
    const { phase: ph, questions: qs, qi: i, picked: p } = st.current;
    if (ph === "quiz") {
      if (p === null) {
        const k = matchOption(text, qs[i]?.options || []);
        if (k >= 0) return answer(k);
      }
      const it = classIntent(text);
      if (it.kind === "next") return p === null ? speak("Primero dime cuál eliges: A, B, C o D.") : nextQuestion();
      if (it.kind === "repeat") return readQuestion(qs, i);
      if (it.kind === "stop") return speaker.current?.stop();
      if (p === null) return speak("No te entendí cuál eliges. Dime la letra, por ejemplo: la B.");
      return ask(text);
    }
    if (ph === "results") {
      const it = classIntent(text);
      if (it.kind === "quiz") return quiz(it.n);
      backToClass();
      return it.kind === "ask" ? ask(text) : undefined;
    }
    const it = classIntent(text);
    if (it.kind === "next") return next();
    if (it.kind === "quiz") return quiz(it.n);
    if (it.kind === "repeat") return lastSay.current && speaker.current?.say(lastSay.current);
    if (it.kind === "stop") return speaker.current?.stop();
    return ask(it.text);
  };

  /* -------- micrófono -------- */
  const queue = React.useRef(Promise.resolve());
  const startMic = async () => {
    if (mic.current) return;
    try {
      const m = new VoiceMic({
        onLevel: setLevel,
        isBusy: () => !!speaker.current?.talking,
        onSpeechStart: () => {
          setHearing(true);
          if (speaker.current?.talking) speaker.current.stop(); // la interrumpes hablando
        },
        onUtterance: (wav) => {
          setHearing(false);
          // en la cola solo va la transcripción (en orden); la respuesta NO se espera aquí: si la cola esperara a que
          // Cinnabot termine de hablar, al interrumpirla saldría lo que dijiste antes en vez de lo último
          queue.current = queue.current.then(async () => {
            try {
              const text = await transcribeVoice(await blobToDataUrl(wav), `Clase de ${st.current.materia}: ${st.current.tema}`);
              if (text) void handleInput(text);
            } catch {
              setNote("No te escuché bien; puedes escribirme abajo.");
            }
          });
        },
      });
      await m.start();
      mic.current = m;
      setMicOn(true);
    } catch {
      setMicOn(false);
      setNote("Sin micrófono: escríbeme abajo 🌸");
    }
  };
  const toggleMic = () => {
    if (micOn) {
      mic.current?.stop();
      mic.current = null;
      setMicOn(false);
      setLevel(0);
    } else startMic();
  };

  const close = () => {
    speaker.current?.stop();
    mic.current?.stop();
    onClose();
  };

  /* -------- dibujo -------- */
  const mood = thinking ? "thinking" : talking ? "talking" : hearing ? "listening" : phase === "results" ? "happy" : "idle";
  const P = narrow
    ? {
        center: { left: "50%", top: "40%", w: 230 },
        left: { left: "50%", top: "13%", w: 120 },
        right: { left: "50%", top: "13%", w: 120 },
        top: { left: "50%", top: "10%", w: 105 },
      }[pos]
    : {
        center: { left: "50%", top: "42%", w: 330 },
        left: { left: "20%", top: "45%", w: 250 },
        right: { left: "80%", top: "45%", w: 250 },
        top: { left: "50%", top: "13%", w: 150 },
      }[pos];
  const boardBox = narrow ? "left-3 right-3 top-[25%] bottom-[5.2rem]" : pos === "left" ? "left-[38%] right-5 top-5 bottom-5" : "left-5 right-[38%] top-5 bottom-5";
  const q = questions[qi];

  // va directo al <body>: así ningún contenedor animado de la página la recorta ni la desplaza
  return createPortal(
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      className="fixed inset-2 z-[120] flex flex-col overflow-hidden rounded-[28px] border-2 border-white/70 bg-gradient-to-br from-sky-50 via-white to-pink-50 shadow-2xl dark:border-white/10 dark:from-slate-950 dark:via-slate-900 dark:to-[#2a1630] sm:inset-4"
      role="dialog"
      aria-label="Clases con Cinnabot"
    >
      <div aria-hidden className="voz-aurora pointer-events-none absolute -inset-1/4 opacity-40" />

      {/* barra superior */}
      <div className="relative z-30 flex items-center gap-2 border-b border-white/60 bg-white/50 px-3 py-2 backdrop-blur dark:border-white/10 dark:bg-slate-900/40">
        <button type="button" onClick={close} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/10" aria-label="Cerrar la clase">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[15px] font-extrabold text-slate-800 dark:text-white">{phase === "setup" ? "Clases con Cinnabot" : `🎓 ${tema}`}</p>
          {phase !== "setup" && <p className="truncate text-[11px] font-bold text-slate-500 dark:text-slate-300">{materia}</p>}
        </div>
        {outline.length > 0 && phase === "class" && (
          <div className="hidden items-center gap-1 md:flex" title={outline.map((o, i) => `${i + 1}. ${o}`).join("\n")}>
            {outline.map((o, i) => (
              <span key={i} className={`h-2 rounded-full transition-all ${i < step ? "w-6 bg-gradient-to-r from-sky-400 to-pink-400" : "w-2 bg-slate-300 dark:bg-white/20"}`} />
            ))}
            <span className="ml-1.5 text-[11px] font-extrabold text-slate-500 dark:text-slate-300">
              {Math.min(step, outline.length)}/{outline.length}
            </span>
          </div>
        )}
        {phase !== "setup" && <VoicePicker onTry={(t) => speaker.current?.say(t)} />}
        {phase !== "setup" && (
          <div className="flex items-center gap-1 rounded-full bg-white/70 p-0.5 dark:bg-white/10" title="Velocidad de la voz">
            {[1, 1.25, 1.5].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => ((speechRate.value = v), setRate(v))}
                className={`cursor-pointer rounded-full px-2 py-1 text-[10.5px] font-extrabold ${Math.abs(rate - v) < 0.01 ? "bg-sky-500 text-white" : "text-slate-600 dark:text-slate-200"}`}
              >
                {Math.round(v * 100)}%
              </button>
            ))}
          </div>
        )}
      </div>

      {/* escenario */}
      <div className="relative z-10 min-h-0 flex-1">
        <AnimatePresence mode="wait">
          {phase === "setup" && <Setup key="setup" onStart={start} onClose={close} />}
        </AnimatePresence>

        {phase !== "setup" && (
          <>
            {/* Cinnabot */}
            <motion.div
              className="absolute z-20 flex flex-col items-center"
              initial={false}
              animate={{ left: P.left, top: P.top, width: P.w }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
              style={{ x: "-50%", y: "-50%" }}
            >
              <button type="button" onClick={() => speaker.current?.stop()} className="w-full cursor-pointer" title={talking ? "Tócala para que se calle" : "Cinnabot"}>
                <CinnabotLogo svgRef={logoRef} mood={mood as any} className="w-full drop-shadow-xl" />
              </button>
              {thinking && <p className="mt-1 animate-pulse whitespace-nowrap text-[12px] font-extrabold text-violet-700 dark:text-violet-200">Preparando…</p>}
            </motion.div>

            {/* subtítulos */}
            {phase === "class" && (said || heard) && (
              <div className={`absolute z-20 px-3 ${narrow ? "bottom-2 left-3 right-3" : pos === "center" ? "bottom-4 left-1/2 w-[min(680px,90%)] -translate-x-1/2" : pos === "left" ? "bottom-4 left-4 w-[32%]" : "bottom-4 right-4 w-[32%]"}`}>
                {heard && <p className="mb-1 truncate text-right text-[11.5px] font-bold text-slate-500 dark:text-slate-300">Tú: «{heard}»</p>}
                {said && (
                  <p className={`overflow-y-auto rounded-2xl bg-white/80 px-3.5 py-2.5 font-semibold leading-snug text-slate-700 shadow backdrop-blur dark:bg-slate-900/70 dark:text-slate-100 ${narrow ? "line-clamp-3 text-[12.5px]" : "max-h-40 text-[13.5px]"}`}>{said}</p>
                )}
              </div>
            )}

            {/* pizarra */}
            <AnimatePresence mode="wait">
              {phase === "class" && board.length > 0 && pos !== "center" && (
                <motion.div
                  key={boardKey}
                  initial={{ opacity: 0, x: pos === "left" ? 40 : -40, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.45 }}
                  className={`absolute z-10 flex flex-col gap-3 overflow-y-auto rounded-3xl border-2 border-white/80 bg-white/55 p-3 shadow-xl backdrop-blur dark:border-white/10 dark:bg-slate-900/50 ${boardBox}`}
                >
                  {board.map((b, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.5 }}>
                      <BoardCard item={b} tema={tema} sync={sync} />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* preguntas */}
            {phase === "quiz" && q && (
              <motion.div key={qi} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-3 bottom-3 top-[24%] z-10 mx-auto flex max-w-3xl flex-col gap-3 overflow-y-auto sm:top-[25%]">
                <div className="rounded-3xl border-2 border-white/80 bg-white/85 p-4 shadow-xl backdrop-blur dark:border-white/10 dark:bg-slate-900/75 sm:p-5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-pink-600 dark:text-pink-300">
                    Pregunta {qi + 1} de {questions.length} · ✅ {score}
                  </p>
                  <p className="mt-1.5 font-display text-lg font-bold leading-snug text-slate-800 dark:text-white sm:text-xl">{q.q}</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, k) => {
                    const state = picked === null ? "" : k === q.correct ? "ok" : k === picked ? "bad" : "dim";
                    return (
                      <motion.button
                        key={k}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 + k * 0.12 }}
                        disabled={picked !== null}
                        onClick={() => answer(k)}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border-2 p-3 text-left text-[14px] font-bold shadow-sm transition disabled:cursor-default ${
                          state === "ok"
                            ? "border-emerald-400 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100"
                            : state === "bad"
                              ? "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-500/20 dark:text-rose-100"
                              : state === "dim"
                                ? "border-white/60 bg-white/50 text-slate-400 dark:bg-white/5"
                                : "border-white/80 bg-white/85 text-slate-700 hover:border-sky-300 hover:bg-white dark:border-white/10 dark:bg-slate-900/70 dark:text-slate-100"
                        }`}
                      >
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-black ${state === "ok" ? "bg-emerald-500 text-white" : state === "bad" ? "bg-rose-500 text-white" : "bg-sky-100 text-sky-700 dark:bg-white/10 dark:text-sky-200"}`}>
                          {state === "ok" ? "✓" : state === "bad" ? "✕" : LETTERS[k]}
                        </span>
                        <span className="pt-0.5">{o}</span>
                      </motion.button>
                    );
                  })}
                </div>
                {picked !== null && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-2xl bg-white/80 p-3 text-[13.5px] font-semibold leading-snug text-slate-700 shadow dark:bg-slate-900/70 dark:text-slate-100">
                    {picked === q.correct ? "🎉 " : "💡 "}
                    {q.explanation}
                    <div className="mt-2 flex justify-end">
                      <button type="button" onClick={nextQuestion} className="cursor-pointer rounded-full bg-gradient-to-r from-sky-500 to-pink-500 px-4 py-2 text-[13px] font-extrabold text-white shadow">
                        {qi + 1 >= questions.length ? "Ver resultado" : "Siguiente pregunta →"}
                      </button>
                    </div>
                  </motion.div>
                )}
                {picked === null && <p className="text-center text-[11.5px] font-bold text-slate-500 dark:text-slate-300">Toca una alternativa o dila en voz alta («la B», «la tercera»…)</p>}
              </motion.div>
            )}

            {/* resultado */}
            {phase === "results" && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-3 bottom-6 z-10 mx-auto max-w-md rounded-3xl border-2 border-white/80 bg-white/85 p-5 text-center shadow-xl backdrop-blur dark:border-white/10 dark:bg-slate-900/80">
                <p className="font-display text-3xl font-extrabold text-slate-800 dark:text-white">
                  {score}/{questions.length} {score === questions.length ? "🏆" : score >= questions.length / 2 ? "🌸" : "💪"}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-500 dark:text-slate-300">{score === questions.length ? "¡Perfecto! Te lo sabes de memoria." : score >= questions.length / 2 ? "¡Bien! Repasemos lo que falló." : "Vamos de nuevo, tú puedes."}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => quiz(5)} className="cursor-pointer rounded-full bg-gradient-to-r from-sky-500 to-pink-500 px-4 py-2 text-[13px] font-extrabold text-white shadow">
                    Otras 5 preguntas
                  </button>
                  <button type="button" onClick={backToClass} className="cursor-pointer rounded-full bg-white px-4 py-2 text-[13px] font-extrabold text-slate-700 shadow hover:bg-slate-50 dark:bg-white/10 dark:text-white">
                    Volver a la clase
                  </button>
                </div>
              </motion.div>
            )}
          </>
        )}
      </div>

      {/* barra inferior: hablar / escribir / acciones */}
      {phase !== "setup" && (
        <div className="relative z-30 border-t border-white/60 bg-white/60 px-3 py-2.5 backdrop-blur dark:border-white/10 dark:bg-slate-900/50">
          {note && (
            <p className="mb-1.5 text-center text-[11px] font-bold text-amber-700 dark:text-amber-300">
              {note}{" "}
              <button type="button" onClick={() => setNote("")} className="cursor-pointer underline">
                ok
              </button>
            </p>
          )}
          <div className="mx-auto flex max-w-4xl items-center gap-2">
            <button
              type="button"
              onClick={toggleMic}
              className={`relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-white shadow transition ${micOn ? (hearing ? "bg-rose-500" : "bg-gradient-to-br from-sky-500 to-pink-500") : "bg-slate-400"}`}
              title={micOn ? "Te estoy escuchando (toca para apagar el micrófono)" : "Encender el micrófono"}
              aria-label={micOn ? "Apagar micrófono" : "Encender micrófono"}
            >
              {micOn && <span className={`absolute inset-0 rounded-full ${hearing ? "animate-ping bg-rose-400/50" : ""}`} />}
              <span className="material-symbols-outlined relative">{micOn ? "mic" : "mic_off"}</span>
            </button>
            <form
              className="flex min-w-0 flex-1 items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const t = input;
                setInput("");
                handleInput(t);
              }}
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={phase === "quiz" ? "Responde: «la B»… o pregunta algo" : micOn ? "Háblame, o escribe aquí tu pregunta…" : "Escribe tu pregunta…"}
                className="min-w-0 flex-1 rounded-full border-2 border-white bg-white/90 px-4 py-2.5 text-sm font-semibold outline-none focus:border-sky-300 dark:border-white/10 dark:bg-slate-800"
                aria-label="Pregunta para Cinnabot"
              />
              <button type="submit" disabled={!input.trim()} className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full bg-sky-500 text-white shadow disabled:opacity-40" aria-label="Enviar">
                <span className="material-symbols-outlined">send</span>
              </button>
            </form>
            {phase === "class" && (
              <>
                <button type="button" onClick={next} disabled={thinking} className="hidden shrink-0 cursor-pointer rounded-full bg-white px-3.5 py-2.5 text-[12.5px] font-extrabold text-sky-700 shadow hover:bg-sky-50 disabled:opacity-50 dark:bg-white/10 dark:text-sky-200 sm:block">
                  {done ? "Hazme preguntas 🎯" : "Siguiente ▶"}
                </button>
                {!done && (
                  <button type="button" onClick={() => quiz(5)} disabled={thinking} className="shrink-0 cursor-pointer rounded-full bg-gradient-to-r from-pink-500 to-violet-500 px-3.5 py-2.5 text-[12.5px] font-extrabold text-white shadow disabled:opacity-50" title="Que Cinnabot te haga 5 preguntas">
                    🎯<span className="hidden sm:inline"> Preguntas</span>
                  </button>
                )}
              </>
            )}
            {phase === "quiz" && (
              <button type="button" onClick={backToClass} className="shrink-0 cursor-pointer rounded-full bg-white px-3.5 py-2.5 text-[12.5px] font-extrabold text-slate-600 shadow dark:bg-white/10 dark:text-white">
                Volver a la clase
              </button>
            )}
          </div>
          {phase === "class" && <p className="mt-1 text-center text-[10.5px] font-semibold opacity-55">Di «sigamos», «repite», «hazme 5 preguntas» o pregúntale lo que quieras. Tócala para que se calle.</p>}
        </div>
      )}
    </motion.div>,
    document.body,
  );
}
