/**
 * Fichas de Cinnabot en la biblioteca:
 *  - useColaFichas: mientras la biblioteca está abierta, Cinnabot lee solo (de a uno) lo que todavía no tiene ficha
 *    (lo que se subió desde el portal, Discord o las llamadas).
 *  - FichaPanel: resumen, temas, conceptos, flashcards para practicar y «convertir en banco de preguntas».
 */
import React from "react";
import { motion } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Ficha } from "../../shared/bibliotecaFicha";
import { toast } from "../../lib/toast";

export interface DocFicha {
  id: string;
  nombre: string;
  tipo: string;
  materia: string;
  pdf?: string;
  desde?: string;
  estado?: "listo" | "error" | "omitido";
  temas?: string[];
  claves?: string[];
  esBanco?: boolean;
  nota?: string;
}
const Icon = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>
    {name}
  </span>
);

/** Igual que pendientes() del servidor: sin ficha, o Word que ya tiene PDF y estaba omitido. */
export const esPendiente = (d: DocFicha) => !d.desde && (!d.estado || (d.estado === "omitido" && /wordprocessingml|\.docx$/i.test(d.tipo + d.nombre) && !!d.pdf));

export async function procesar(id: string): Promise<{ ficha?: Ficha; omitido?: string }> {
  const r = await fetch(`/api/biblioteca/procesar/${id}`, { method: "POST" });
  if (!r.ok || !/ndjson/.test(r.headers.get("content-type") || "")) {
    const j = await r.json().catch(() => ({}));
    throw Object.assign(new Error(j.error || `Error ${r.status}`), { retryAfterSec: j.retryAfterSec });
  }
  const rd = r.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let fin: any = null;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let k: number;
    while ((k = buf.indexOf("\n")) >= 0) {
      const l = buf.slice(0, k).trim();
      buf = buf.slice(k + 1);
      if (!l) continue;
      const o = JSON.parse(l);
      if (o.error) throw Object.assign(new Error(o.error), { retryAfterSec: o.retryAfterSec });
      if (o.done) fin = o;
    }
  }
  if (!fin) throw new Error("La conexión se cortó.");
  return fin;
}

/** Cola automática: procesa de a uno lo pendiente. Si las IAs no tienen cuota, espera y sigue después. */
export function useColaFichas(docs: DocFicha[] | null, recargar: () => void) {
  const [actual, setActual] = React.useState<string | null>(null);
  const [pausaHasta, setPausaHasta] = React.useState(0);
  const corriendo = React.useRef(false);
  const fallados = React.useRef(new Set<string>());
  React.useEffect(() => {
    if (!docs || corriendo.current || Date.now() < pausaHasta) return;
    const sig = docs.find((d) => esPendiente(d) && !fallados.current.has(d.id));
    if (!sig) return;
    corriendo.current = true;
    setActual(sig.id);
    procesar(sig.id)
      .then((r) => r.ficha && toast.success(`✨ Cinnabot leyó «${sig.nombre}»`))
      .catch((e: any) => {
        fallados.current.add(sig.id);
        if (e?.retryAfterSec) {
          const ms = Math.min(10 * 60_000, e.retryAfterSec * 1000);
          setPausaHasta(Date.now() + ms);
          setTimeout(() => (fallados.current.delete(sig.id), setPausaHasta(0)), ms);
        }
      })
      .finally(() => {
        corriendo.current = false;
        setActual(null);
        recargar();
      });
  }, [docs, pausaHasta, recargar]);
  const quedan = docs ? docs.filter((d) => esPendiente(d) && !fallados.current.has(d.id)).length : 0;
  return { actual, quedan };
}

/* ------------------------------ estado en la tarjeta ------------------------------ */
export function EstadoFicha({ d, leyendo, onVer, onReintentar }: { d: DocFicha; leyendo: boolean; onVer: () => void; onReintentar: () => void }) {
  if (leyendo)
    return (
      <p className="flex items-center gap-1.5 rounded-xl bg-sky-50/80 px-2.5 py-1.5 text-[11.5px] font-bold text-sky-800 dark:bg-sky-500/10 dark:text-sky-100" data-ficha="leyendo">
        <span className="inline-block animate-spin">✨</span> Cinnabot lo está leyendo…
      </p>
    );
  if (d.estado === "listo")
    return (
      <button type="button" onClick={onVer} className="group/f flex w-full cursor-pointer flex-wrap items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-50/80 to-pink-50/80 px-2.5 py-1.5 text-left text-[11.5px] font-bold dark:from-sky-500/10 dark:to-pink-500/10" data-ficha="lista">
        <span>✨ Ficha</span>
        {(d.temas || []).slice(0, 3).map((t) => (
          <span key={t} className="rounded-full bg-white/80 px-2 py-0.5 text-[10.5px] dark:bg-white/10">
            {t}
          </span>
        ))}
        {d.esBanco && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">❓ banco</span>}
        <Icon name="chevron_right" className="ml-auto !text-[16px] transition group-hover/f:translate-x-0.5" />
      </button>
    );
  if (d.estado === "error")
    return (
      <p className="flex items-center gap-1.5 rounded-xl bg-rose-50/80 px-2.5 py-1.5 text-[11.5px] font-bold text-rose-800 dark:bg-rose-500/10 dark:text-rose-100" data-ficha="error">
        <span className="min-w-0 flex-1 truncate" title={d.nota}>⚠️ No pude leerlo{d.nota ? `: ${d.nota}` : ""}</span>
        <button type="button" onClick={onReintentar} className="cursor-pointer underline">Reintentar</button>
      </p>
    );
  if (d.estado === "omitido") return <p className="rounded-xl bg-slate-100/70 px-2.5 py-1.5 text-[11px] font-semibold opacity-70 dark:bg-white/5">💤 {d.nota || "Sin ficha"}</p>;
  return <p className="px-1 text-[11px] font-semibold opacity-50" data-ficha="pendiente">⏳ En la fila para que Cinnabot lo lea</p>;
}

/* ------------------------------ flashcards ------------------------------ */
function Flashcards({ cards }: { cards: Ficha["flashcards"] }) {
  const [orden, setOrden] = React.useState(() => cards.map((_, i) => i));
  const [i, setI] = React.useState(0);
  const [vuelta, setVuelta] = React.useState(false);
  const [mal, setMal] = React.useState<Set<number>>(new Set());
  const c = cards[orden[i]];
  if (!c) return null;
  const ir = (k: number) => (setI((x) => (x + k + orden.length) % orden.length), setVuelta(false));
  return (
    <div className="space-y-2" data-flashcards>
      <button type="button" onClick={() => setVuelta(!vuelta)} className="relative grid min-h-[150px] w-full cursor-pointer place-items-center rounded-3xl border border-white/70 bg-white/80 p-5 text-center shadow-md transition hover:shadow-lg dark:border-white/10 dark:bg-white/5" aria-live="polite">
        <span className="absolute left-4 top-3 text-[10.5px] font-black uppercase tracking-wider opacity-40">{vuelta ? "Respuesta" : "Pregunta"} · {i + 1}/{orden.length}</span>
        <motion.span key={`${i}-${vuelta}`} initial={{ opacity: 0, rotateX: 60 }} animate={{ opacity: 1, rotateX: 0 }} transition={{ duration: 0.25 }} className={`text-[15px] font-bold leading-snug ${vuelta ? "text-emerald-700 dark:text-emerald-300" : ""}`}>
          {vuelta ? c.a : c.f}
        </motion.span>
        {!vuelta && <span className="absolute bottom-3 text-[11px] font-bold opacity-40">toca para ver la respuesta</span>}
      </button>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={() => ir(-1)} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-extrabold">←</button>
        {vuelta && (
          <>
            <button type="button" onClick={() => (setMal((s) => new Set(s).add(orden[i])), ir(1))} className="cursor-pointer rounded-full bg-rose-100 px-3 py-1.5 text-[12px] font-extrabold text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">No me la sabía</button>
            <button type="button" onClick={() => (setMal((s) => (s.delete(orden[i]), new Set(s))), ir(1))} className="cursor-pointer rounded-full bg-emerald-100 px-3 py-1.5 text-[12px] font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">Me la sabía</button>
          </>
        )}
        <button type="button" onClick={() => ir(1)} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-extrabold">→</button>
        <button type="button" onClick={() => (setOrden((o) => [...o].sort(() => Math.random() - 0.5)), setI(0), setVuelta(false))} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-extrabold">🔀</button>
        {mal.size > 0 && (
          <button type="button" onClick={() => (setOrden([...mal]), setI(0), setVuelta(false), setMal(new Set()))} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-extrabold">
            🔁 Repasar las {mal.size} que no sabía
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ panel de la ficha ------------------------------ */
export function FichaPanel({ d, onClose, onReprocesar, onBanco }: { d: DocFicha; onClose: () => void; onReprocesar: () => void; onBanco: () => void }) {
  const [f, setF] = React.useState<Ficha | null>(null);
  const [error, setError] = React.useState("");
  const [tab, setTab] = React.useState<"resumen" | "flash">("resumen");
  React.useEffect(() => {
    fetch(`/api/biblioteca/ficha/${d.id}`)
      .then(async (r) => ((await r.json()) as any))
      .then((j) => (j.ficha ? setF(j.ficha) : setError(j.error || "Sin ficha.")))
      .catch(() => setError("No pude abrir la ficha."));
  }, [d.id]);
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] grid place-items-center bg-slate-900/40 p-3 backdrop-blur-sm" onClick={onClose} data-ficha-panel>
      <motion.div initial={{ y: 20, scale: 0.98 }} animate={{ y: 0, scale: 1 }} className="liquid-glass max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[28px] p-5 sm:p-6" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Ficha de ${d.nombre}`}>
        <div className="flex items-start gap-3">
          <span className="text-3xl">✨</span>
          <div className="min-w-0 flex-1">
            <p className="text-[10.5px] font-black uppercase tracking-[.16em] opacity-50">Ficha de Cinnabot</p>
            <h2 className="font-display break-words text-lg font-bold leading-snug">{d.nombre}</h2>
            {f && <p className="text-[12px] font-bold opacity-60">{[f.materia, `${f.conceptos.length} conceptos`, `${f.flashcards.length} flashcards`].filter(Boolean).join(" · ")}</p>}
          </div>
          <button type="button" onClick={onClose} className="glass-pill-btn grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full" aria-label="Cerrar">
            <Icon name="close" className="!text-[18px]" />
          </button>
        </div>
        {error && <p className="mt-4 text-[13px] font-bold opacity-70">{error}</p>}
        {!f && !error && <div className="skeleton mt-4 h-40 rounded-2xl" />}
        {f && (
          <div className="mt-4 space-y-4">
            {f.temas.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {f.temas.map((t) => (
                  <span key={t} className="rounded-full bg-white/80 px-2.5 py-1 text-[11.5px] font-extrabold shadow-sm dark:bg-white/10">{t}</span>
                ))}
              </div>
            )}
            <p className="text-[13.5px] font-semibold leading-relaxed">{f.resumen}</p>
            {f.esBanco && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50/80 px-3.5 py-2.5 text-[12.5px] font-bold text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">
                ❓ Parece un banco de preguntas.
                <button type="button" onClick={onBanco} className="cursor-pointer rounded-full bg-amber-500 px-3 py-1 text-white">Convertirlo en banco interactivo</button>
              </div>
            )}
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setTab("resumen")} className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${tab === "resumen" ? "bg-sky-500 text-white" : "glass-pill-btn"}`}>📝 Resumen y conceptos</button>
              {f.flashcards.length > 0 && <button type="button" onClick={() => setTab("flash")} className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${tab === "flash" ? "bg-pink-500 text-white" : "glass-pill-btn"}`}>🃏 Flashcards ({f.flashcards.length})</button>}
            </div>
            {tab === "resumen" ? (
              <div className="space-y-4">
                {f.resumenLargo && (
                  <article className="prose prose-slate max-w-none text-[13.5px] leading-relaxed dark:prose-invert [&_h2]:font-display [&_h2]:text-[15px]">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{f.resumenLargo}</ReactMarkdown>
                  </article>
                )}
                {f.conceptos.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-black uppercase tracking-wider opacity-50">Conceptos clave</p>
                    <dl className="grid gap-1.5 sm:grid-cols-2">
                      {f.conceptos.map((c) => (
                        <div key={c.t} className="rounded-2xl bg-white/70 px-3 py-2 dark:bg-white/5">
                          <dt className="text-[12.5px] font-extrabold">{c.t}</dt>
                          <dd className="text-[12px] font-semibold opacity-75">{c.idea}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </div>
            ) : (
              <Flashcards cards={f.flashcards} />
            )}
            <div className="flex flex-wrap items-center gap-2 border-t border-[color:var(--ink)]/10 pt-3 text-[11.5px] font-semibold opacity-60">
              <span>Leído con {f.ia} · {new Date(f.fecha).toLocaleDateString("es-CL", { day: "numeric", month: "short" })}</span>
              <span className="flex-1" />
              <button type="button" onClick={onReprocesar} className="cursor-pointer font-extrabold underline">🔁 Volver a leer</button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
