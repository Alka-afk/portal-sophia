/**
 * Biblioteca pública de medicina (Europe PMC + MedlinePlus), pensada para estudiar en español.
 *  - Estantes por especialidad que se cargan solos al hacerse visibles.
 *  - Buscador con filtros: idioma, acceso abierto, orden.
 *  - Aviso claro cuando algo está en inglés + botón "Resumir en español" (IA gratuita).
 */
import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useApp } from "../context/AppContext";
import { searchLibrary, summarizeLibraryItem, type LibItem, type LibSummary, type LibSearchResult } from "../lib/geminiClient";
import type { LibLang, LibSort, LibSource } from "../shared/library";
import { toast } from "../lib/toast";

/* ------------------------------ datos de la interfaz ------------------------------ */
type Shelf = { id: string; title: string; emoji: string; query: string; source: LibSource; category: string; hue: string };

const SHELVES: Shelf[] = [
  { id: "ped", title: "Pediatría", emoji: "🧸", query: "pediatría niños", source: "epmc", category: "Pediatría", hue: "from-sky-400/30 to-cyan-300/10" },
  { id: "car", title: "Cardiología", emoji: "🫀", query: "cardiología insuficiencia cardiaca", source: "epmc", category: "Clínica Médica", hue: "from-rose-400/30 to-pink-300/10" },
  { id: "far", title: "Farmacología", emoji: "💊", query: "farmacología clínica", source: "epmc", category: "Farmacología", hue: "from-violet-400/30 to-fuchsia-300/10" },
  { id: "inf", title: "Infecciones y sepsis", emoji: "🦠", query: "infección sepsis antibióticos", source: "epmc", category: "Clínica Médica", hue: "from-emerald-400/30 to-lime-300/10" },
  { id: "int", title: "Medicina interna", emoji: "🩺", query: "diabetes hipertensión", source: "epmc", category: "Clínica Médica", hue: "from-amber-400/30 to-orange-300/10" },
  { id: "mp", title: "Temas de salud · MedlinePlus (NIH)", emoji: "📘", query: "corazón", source: "medlineplus", category: "Clínica Médica", hue: "from-indigo-400/30 to-sky-300/10" },
];

const QUICK = ["Soplos cardíacos", "Sepsis", "Farmacocinética", "Diabetes tipo 2", "Apendicitis", "Anemia", "Hipertensión arterial", "Asma"];

const SORTS: { id: LibSort; label: string }[] = [
  { id: "relevance", label: "Relevancia" },
  { id: "date", label: "Más recientes" },
  { id: "cited", label: "Más citados" },
];
const LANGS: { id: LibLang; label: string }[] = [
  { id: "es", label: "🇪🇸 Español" },
  { id: "all", label: "🌍 Todos" },
  { id: "en", label: "🇬🇧 Inglés" },
];

const ease = [0.22, 1, 0.36, 1] as const;

/* ------------------------------ piezas pequeñas ------------------------------ */
const Icon = ({ name, className = "" }: { name: string; className?: string }) => <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>{name}</span>;

function Chip({ children, tone = "sky", title }: { children: React.ReactNode; tone?: "sky" | "green" | "amber" | "pink" | "slate"; title?: string }) {
  const tones: Record<string, string> = {
    sky: "bg-sky-400/15 text-sky-700 dark:text-sky-200 border-sky-400/30",
    green: "bg-emerald-400/15 text-emerald-700 dark:text-emerald-200 border-emerald-400/35",
    amber: "bg-amber-400/20 text-amber-800 dark:text-amber-200 border-amber-400/45",
    pink: "bg-pink-400/15 text-pink-700 dark:text-pink-200 border-pink-400/35",
    slate: "bg-slate-400/15 text-slate-600 dark:text-slate-300 border-slate-400/30",
  };
  return (
    <span title={title} className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10.5px] font-extrabold leading-5 ${tones[tone]}`}>
      {children}
    </span>
  );
}

function CardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`materia-card p-5 space-y-3 ${compact ? "w-[320px] shrink-0" : ""}`} aria-hidden>
      <div className="skeleton h-4 w-1/3" />
      <div className="skeleton h-5 w-11/12" />
      <div className="skeleton h-5 w-2/3" />
      <div className="skeleton h-3 w-full" />
      <div className="skeleton h-3 w-5/6" />
      <div className="flex gap-2 pt-2">
        <div className="skeleton h-8 w-28" />
        <div className="skeleton h-8 w-20" />
      </div>
    </div>
  );
}

/* ------------------------------ tarjeta de resultado ------------------------------ */
type SumState = { status: "loading" } | { status: "done"; data: LibSummary; translated: boolean } | { status: "error"; message: string };

function ArticleCard({
  item,
  index,
  category,
  compact = false,
}: {
  item: LibItem;
  index: number;
  category: string;
  compact?: boolean;
}) {
  const { library, addLibraryResource, triggerCelebration } = useApp() as any;
  const reduce = useReducedMotion();
  const [sum, setSum] = React.useState<SumState | null>(null);
  const [open, setOpen] = React.useState(false);
  const saved = (library || []).some((l: any) => l.url === item.url);
  const english = item.language === "en";
  const isMp = item.source === "medlineplus";

  const summarize = async () => {
    if (sum?.status === "done") return setSum(null); // alterna
    setSum({ status: "loading" });
    try {
      const r = await summarizeLibraryItem({ title: item.title, abstract: item.abstract, language: item.language, pmid: item.pmid });
      setSum({ status: "done", data: r.summary, translated: r.translated });
    } catch (e: any) {
      setSum({ status: "error", message: e?.message || "No se pudo resumir." });
    }
  };

  const save = () => {
    if (saved) return;
    const s = sum?.status === "done" ? sum.data : null;
    addLibraryResource({
      title: s?.titleEs || item.title,
      category,
      type: "link",
      fileSize: isMp ? "MedlinePlus" : item.pmid ? `PubMed ID: ${item.pmid}` : "Europe PMC",
      url: item.url,
      description: s
        ? `${s.summary}\n\nPuntos clave: ${s.keyPoints.join(" · ")}\n\nFuente: ${item.journal || "Europe PMC"}${item.year ? ` (${item.year})` : ""}${english ? " · original en inglés" : ""}.`
        : `${item.authors ? `Autores: ${item.authors}. ` : ""}Fuente: ${item.journal || "Europe PMC"}${item.year ? ` (${item.year})` : ""}${english ? " · original en inglés" : ""}.`,
    });
    triggerCelebration?.();
    toast.success("Guardado en Mis Documentos 🌸");
  };

  const preview = item.abstract || (isMp ? "" : "Este artículo no incluye resumen público.");
  const long = preview.length > 260;

  return (
    <motion.article
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay: Math.min(index, 8) * 0.045, ease }}
      className={`materia-card p-5 flex flex-col gap-3 ${compact ? "w-[320px] shrink-0 snap-start" : ""} ${english ? "ring-1 ring-amber-400/40" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip tone={isMp ? "pink" : "sky"}>{isMp ? "📘 MedlinePlus" : "🔬 Europe PMC"}</Chip>
        {english ? (
          <Chip tone="amber" title="El texto original está en inglés. Usa «Resumir en español».">🇬🇧 En inglés</Chip>
        ) : item.language === "es" ? (
          <Chip tone="green">🇪🇸 Español</Chip>
        ) : null}
        {item.isOpenAccess && !isMp && <Chip tone="green" title="Texto completo gratuito">🔓 Acceso abierto</Chip>}
        {item.year && <span className="text-[11px] font-bold opacity-60">{item.year}</span>}
        {typeof item.citedBy === "number" && item.citedBy > 0 && <span className="text-[11px] font-bold opacity-60">· {item.citedBy} citas</span>}
      </div>

      <h3 className="font-display text-[15px] leading-snug font-bold text-sky-700 dark:text-[color:var(--brand)]">{item.title}</h3>

      {(item.authors || item.journal) && (
        <p className="text-[11.5px] font-semibold opacity-65 line-clamp-2">
          {[item.authors, item.journal].filter(Boolean).join(" · ")}
        </p>
      )}

      {preview && (
        <div>
          <p className={`text-[12.5px] leading-relaxed font-medium opacity-80 ${open ? "" : "line-clamp-4"}`}>{preview}</p>
          {long && (
            <button onClick={() => setOpen((o) => !o)} className="mt-1 text-[11px] font-extrabold text-pink-600 dark:text-[color:var(--blush)] hover:underline cursor-pointer">
              {open ? "Ver menos" : "Leer más"}
            </button>
          )}
        </div>
      )}

      {english && (
        <div className="flex items-start gap-2 rounded-xl px-3 py-2 text-[11.5px] font-bold bg-amber-400/15 border border-amber-400/40 text-amber-800 dark:text-amber-200">
          <Icon name="translate" className="!text-[16px] mt-px" />
          <span>Está en inglés. Pulsa «Resumir en español» para leerlo traducido.</span>
        </div>
      )}

      <AnimatePresence initial={false}>
        {sum && (
          <motion.div
            key="sum"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl p-4 border border-[color:var(--blush)]/35 bg-gradient-to-br from-pink-300/20 via-white/10 to-sky-300/20">
              {sum.status === "loading" && (
                <div className="space-y-2" aria-live="polite">
                  <p className="text-[12px] font-extrabold text-pink-600 dark:text-[color:var(--blush)] flex items-center gap-2">
                    <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-[color:var(--blush)] border-t-transparent animate-spin" />
                    Cinnabot está resumiendo en español…
                  </p>
                  <div className="skeleton h-3 w-full" />
                  <div className="skeleton h-3 w-4/5" />
                </div>
              )}
              {sum.status === "error" && <p className="text-[12px] font-bold text-rose-600 dark:text-rose-300">{sum.message}</p>}
              {sum.status === "done" && (
                <div className="space-y-2.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-pink-600 dark:text-[color:var(--blush)] flex items-center gap-1.5">
                    ✨ Resumen en español {sum.translated && <Chip tone="amber">traducido del inglés</Chip>}
                  </p>
                  {sum.data.titleEs && sum.data.titleEs !== item.title && <p className="text-[12.5px] font-extrabold">{sum.data.titleEs}</p>}
                  <p className="text-[12.5px] font-medium leading-relaxed">{sum.data.summary}</p>
                  {sum.data.keyPoints.length > 0 && (
                    <ul className="space-y-1">
                      {sum.data.keyPoints.map((k, i) => (
                        <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.08 * i, duration: 0.3 }} className="text-[12px] font-semibold flex gap-2">
                          <span className="text-sky-700 dark:text-[color:var(--brand)]">●</span>
                          <span>{k}</span>
                        </motion.li>
                      ))}
                    </ul>
                  )}
                  {sum.data.clinicalRelevance && (
                    <p className="text-[12px] font-semibold rounded-xl px-3 py-2 bg-sky-400/12 border border-sky-400/30">
                      <strong>💡 Por qué importa:</strong> {sum.data.clinicalRelevance}
                    </p>
                  )}
                  <p className="text-[10.5px] font-bold opacity-60">Nivel de evidencia: {sum.data.evidence}. Resumen generado por IA a partir del texto público; verifica en la fuente.</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-auto pt-3 border-t border-[color:var(--ink)]/10 flex flex-wrap items-center gap-1.5">
        <motion.button whileTap={{ scale: 0.95 }} onClick={summarize} disabled={sum?.status === "loading"} className="glass-pill-btn px-3.5 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold text-pink-600 dark:text-[color:var(--blush)] flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
          <Icon name="auto_awesome" className="!text-[16px]" />
          {sum?.status === "done" ? "Ocultar resumen" : english ? "Resumir en español" : "Resumir"}
        </motion.button>
        <a href={item.fullTextUrl || item.url} target="_blank" rel="noreferrer" className="glass-pill-btn px-3.5 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold text-sky-700 dark:text-[color:var(--brand)] flex items-center gap-1.5">
          <Icon name="open_in_new" className="!text-[16px]" />
          {isMp ? "Leer en MedlinePlus" : item.isOpenAccess ? "Leer completo" : "Ver ficha"}
        </a>
        {item.pdfUrl && (
          <a href={item.pdfUrl} target="_blank" rel="noreferrer" className="glass-pill-btn px-3 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold text-sky-700 dark:text-[color:var(--brand)] flex items-center gap-1" title="Descargar PDF gratuito">
            <Icon name="picture_as_pdf" className="!text-[16px]" />
            PDF
          </a>
        )}
        <motion.button whileTap={{ scale: 0.92 }} onClick={save} className={`ml-auto px-3.5 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold flex items-center gap-1.5 cursor-pointer border ${saved ? "bg-emerald-400/20 text-emerald-700 dark:text-emerald-200 border-emerald-400/40" : "glass-pill-btn text-[color:var(--ink)]"}`} aria-pressed={saved}>
          <Icon name={saved ? "bookmark_added" : "bookmark_add"} className="!text-[16px]" />
          {saved ? "Guardado" : "Guardar"}
        </motion.button>
      </div>
    </motion.article>
  );
}

/* ------------------------------ estante (carga al hacerse visible) ------------------------------ */
function ShelfRow({ shelf, onMore }: { shelf: Shelf; onMore: (s: Shelf) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [state, setState] = React.useState<{ status: "idle" | "loading" | "done" | "error"; res?: LibSearchResult; error?: string }>({ status: "idle" });

  const load = React.useCallback(async () => {
    setState({ status: "loading" });
    try {
      const res = await searchLibrary({ source: shelf.source, query: shelf.query, lang: "es", limit: 6, openAccess: false, translateQuery: false });
      setState({ status: "done", res });
    } catch (e: any) {
      setState({ status: "error", error: e?.message || "No se pudo cargar." });
    }
  }, [shelf]);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || state.status !== "idle") return;
    if (typeof IntersectionObserver === "undefined") return void load();
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          load();
        }
      },
      { rootMargin: "240px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [state.status, load]);

  return (
    <section ref={ref} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold flex items-center gap-2.5">
          <span className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${shelf.hue} border border-white/50 flex items-center justify-center text-xl shadow-sm`}>{shelf.emoji}</span>
          <span>{shelf.title}</span>
        </h3>
        <button onClick={() => onMore(shelf)} className="text-[12px] font-extrabold text-sky-700 dark:text-[color:var(--brand)] hover:underline flex items-center gap-1 cursor-pointer shrink-0">
          Ver más <Icon name="arrow_forward" className="!text-[15px]" />
        </button>
      </div>
      <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 -mx-1 px-1 no-scrollbar" style={{ scrollbarWidth: "none" }}>
        {(state.status === "idle" || state.status === "loading") && [0, 1, 2].map((i) => <CardSkeleton key={i} compact />)}
        {state.status === "error" && (
          <div className="materia-card p-5 text-[12.5px] font-bold w-full max-w-xl flex items-center gap-3">
            <Icon name="cloud_off" className="text-rose-400" />
            <span className="flex-1">{state.error}</span>
            <button onClick={load} className="glass-pill-btn px-3 py-1.5 rounded-full text-[12px] font-extrabold cursor-pointer">Reintentar</button>
          </div>
        )}
        {state.status === "done" && state.res && state.res.items.length === 0 && <p className="text-[12.5px] font-bold opacity-60 p-3">No hay resultados en español para este estante por ahora.</p>}
        {state.status === "done" && state.res?.items.map((it, i) => <ArticleCard key={it.id} item={it} index={i} category={shelf.category} compact />)}
      </div>
    </section>
  );
}

/* ------------------------------ componente principal ------------------------------ */
export const BibliotecaPublica = () => {
  const reduce = useReducedMotion();
  const [source, setSource] = React.useState<LibSource>("epmc");
  const [lang, setLang] = React.useState<LibLang>("es");
  const [openAccess, setOpenAccess] = React.useState(false);
  const [sort, setSort] = React.useState<LibSort>("relevance");
  const [query, setQuery] = React.useState("");
  const [submitted, setSubmitted] = React.useState<{ q: string; category: string } | null>(null);
  const [items, setItems] = React.useState<LibItem[]>([]);
  const [meta, setMeta] = React.useState<LibSearchResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const reqId = React.useRef(0);

  const run = React.useCallback(
    async (q: string, opts: { source: LibSource; lang: LibLang; openAccess: boolean; sort: LibSort }, page = 1, category = "Clínica Médica") => {
      const text = q.trim();
      if (!text) return;
      const id = ++reqId.current;
      setLoading(true);
      setError(null);
      if (page === 1) {
        setSubmitted({ q: text, category });
        setItems([]);
        setMeta(null);
      }
      try {
        const res = await searchLibrary({ source: opts.source, query: text, lang: opts.lang, openAccess: opts.openAccess, sort: opts.sort, page, limit: 10 });
        if (id !== reqId.current) return;
        setMeta(res);
        setItems((prev) => (page === 1 ? res.items : [...prev, ...res.items.filter((n) => !prev.some((p) => p.id === n.id))]));
        if (page === 1 && res.englishCount > 0)
          toast.info(`${res.englishCount} de ${res.items.length} resultados están en inglés. Los marqué con 🇬🇧: puedes pedir el resumen en español.`, 6500);
      } catch (e: any) {
        if (id === reqId.current) setError(e?.message || "No se pudo consultar la biblioteca.");
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    [],
  );

  const opts = { source, lang, openAccess, sort };
  const search = (q = query) => run(q, opts, 1);

  const changeOpts = (patch: Partial<typeof opts>) => {
    const next = { ...opts, ...patch };
    if (patch.source) {
      // MedlinePlus solo tiene español/inglés y no usa los demás filtros
      if (next.source === "medlineplus" && next.lang === "all") next.lang = "es";
    }
    if (patch.source !== undefined) setSource(next.source);
    if (patch.lang !== undefined || patch.source !== undefined) setLang(next.lang);
    if (patch.openAccess !== undefined) setOpenAccess(next.openAccess);
    if (patch.sort !== undefined) setSort(next.sort);
    if (submitted) run(submitted.q, next, 1, submitted.category);
  };

  const fromShelf = (s: Shelf) => {
    const next = { source: s.source, lang: "es" as LibLang, openAccess, sort };
    setSource(next.source);
    setLang("es");
    setQuery(s.query);
    run(s.query, next, 1, s.category);
  };

  const surprise = () => {
    const pool = [...QUICK, ...SHELVES.filter((s) => s.source === "epmc").map((s) => s.query)];
    const q = pool[Math.floor(Math.random() * pool.length)];
    setQuery(q);
    run(q, { source: "epmc", lang: "es", openAccess, sort }, 1);
    setSource("epmc");
    setLang("es");
  };

  const reset = () => {
    reqId.current++;
    setSubmitted(null);
    setItems([]);
    setMeta(null);
    setError(null);
    setLoading(false);
  };

  const hasMore = !!meta && items.length < meta.total && meta.items.length > 0;

  return (
    <div className="space-y-7">
      {/* ---------------- Hero + buscador ---------------- */}
      <div className="liquid-glass relative overflow-hidden p-4 sm:p-6 space-y-4" style={{ isolation: "isolate" }}>
        <div className="lib-aurora" aria-hidden />
        {!reduce &&
          ["🩺", "💊", "🧬", "🫀", "🔬"].map((e, i) => (
            <motion.span key={i} aria-hidden className="absolute select-none text-2xl opacity-60 hidden sm:block" style={{ top: `${8 + (i % 2) * 14}%`, right: `${3 + i * 6}%` }} animate={{ y: [0, -10, 0], rotate: [0, i % 2 ? 8 : -8, 0] }} transition={{ duration: 4 + i, repeat: Infinity, ease: "easeInOut", delay: i * 0.4 }}>
              {e}
            </motion.span>
          ))}
        <div className="relative max-w-2xl">
          <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
            Lee ciencia médica <span className="lib-gradient-text">en español</span> ✨
          </h2>
          <p className="text-[12.5px] font-semibold opacity-70 mt-1">
            Artículos de PubMed/PMC y guías de MedlinePlus (NIH). Si algo está en inglés te aviso y lo puedes resumir y traducir con un toque.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
          className="relative flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Busca un tema: «soplos cardíacos», «sepsis pediátrica», «farmacocinética»…"
              aria-label="Buscar en la biblioteca médica"
              className="input-soft w-full pl-12 pr-4 py-3.5 min-h-[52px] text-[14px] font-semibold"
            />
          </div>
          <motion.button whileTap={{ scale: 0.96 }} type="submit" disabled={loading || !query.trim()} className="min-h-[52px] px-7 rounded-2xl font-extrabold text-white text-[14px] bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] shadow-lg shadow-sky-400/30 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer">
            <Icon name="search" className="!text-[20px]" />
            {loading ? "Buscando…" : "Buscar"}
          </motion.button>
        </form>

        {/* Fuente (píldora animada) */}
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="relative inline-flex p-1 rounded-full glass-pill-btn" role="tablist" aria-label="Fuente">
            {([
              ["epmc", "🔬 Artículos científicos"],
              ["medlineplus", "📘 Temas de salud"],
            ] as [LibSource, string][]).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={source === id} onClick={() => changeOpts({ source: id })} className={`relative px-4 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold cursor-pointer transition-colors ${source === id ? "text-white" : "opacity-75 hover:opacity-100"}`}>
                {source === id && <motion.span layoutId="lib-source-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] shadow-md" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>

          <div className="inline-flex gap-1.5 flex-wrap" role="group" aria-label="Idioma">
            {LANGS.filter((l) => !(source === "medlineplus" && l.id === "all")).map((l) => (
              <button key={l.id} onClick={() => changeOpts({ lang: l.id })} aria-pressed={lang === l.id} className={`px-3.5 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold border cursor-pointer transition-all ${lang === l.id ? "bg-[color:var(--brand)]/20 border-[color:var(--brand)]/60 text-sky-700 dark:text-[color:var(--brand)] shadow-sm" : "glass-pill-btn opacity-80"}`}>
                {l.label}
              </button>
            ))}
          </div>

          {source === "epmc" && (
            <>
              <button onClick={() => changeOpts({ openAccess: !openAccess })} aria-pressed={openAccess} className={`px-3.5 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold border flex items-center gap-1.5 cursor-pointer transition-all ${openAccess ? "bg-emerald-400/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-200" : "glass-pill-btn opacity-80"}`}>
                <Icon name={openAccess ? "lock_open" : "lock"} className="!text-[16px]" />
                Solo texto completo gratis
              </button>
              <label className="flex items-center gap-2 text-[12px] font-extrabold opacity-80">
                Ordenar
                <select value={sort} onChange={(e) => changeOpts({ sort: e.target.value as LibSort })} className="input-soft px-3 py-2 min-h-[40px] text-[12px] font-bold cursor-pointer">
                  {SORTS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <button onClick={surprise} className="ml-auto glass-pill-btn px-4 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold text-pink-600 dark:text-[color:var(--blush)] flex items-center gap-1.5 cursor-pointer">
            <Icon name="casino" className="!text-[16px]" /> Sorpréndeme
          </button>
        </div>

        <div className="relative flex flex-wrap gap-2 items-center">
          <span className="text-[11px] font-extrabold opacity-60">Prueba con:</span>
          {QUICK.map((q) => (
            <motion.button key={q} whileHover={reduce ? undefined : { y: -2 }} whileTap={{ scale: 0.95 }} onClick={() => { setQuery(q); run(q, opts, 1); }} className="glass-pill-btn px-3 py-1.5 rounded-full text-[11.5px] font-bold cursor-pointer">
              {q}
            </motion.button>
          ))}
        </div>
      </div>

      {/* ---------------- Resultados o estantes ---------------- */}
      {submitted ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={reset} className="glass-pill-btn px-3.5 py-2 min-h-[40px] rounded-full text-[12px] font-extrabold flex items-center gap-1.5 cursor-pointer">
              <Icon name="arrow_back" className="!text-[16px]" /> Volver a los estantes
            </button>
            <p className="text-[13px] font-bold opacity-80">
              Resultados para <strong>«{submitted.q}»</strong>
              {meta?.translatedQuery && <span className="opacity-70"> · busqué: «{meta.translatedQuery}»</span>}
              {meta && <span className="opacity-60"> · {meta.total.toLocaleString("es-CL")} encontrados</span>}
            </p>
          </div>

          <AnimatePresence>
            {meta && meta.englishCount > 0 && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-start gap-3 rounded-2xl px-4 py-3 bg-amber-400/15 border border-amber-400/45 text-[12.5px] font-bold text-amber-800 dark:text-amber-200" role="status">
                <Icon name="translate" className="mt-0.5" />
                <span>
                  {meta.englishCount} de {meta.items.length} resultados están en inglés (marcados con 🇬🇧). Pulsa <strong>«Resumir en español»</strong> en cada uno para leerlo traducido, o cambia el filtro a <strong>🇪🇸 Español</strong>.
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <div className="materia-card p-5 flex items-center gap-3 text-[13px] font-bold" role="alert">
              <Icon name="cloud_off" className="text-rose-400" />
              <span className="flex-1">{error}</span>
              <button onClick={() => run(submitted.q, opts, 1, submitted.category)} className="glass-pill-btn px-3.5 py-2 rounded-full text-[12px] font-extrabold cursor-pointer">Reintentar</button>
            </div>
          )}

          {loading && items.length === 0 && (
            <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))]">
              {[0, 1, 2, 3].map((i) => <CardSkeleton key={i} />)}
            </div>
          )}

          {!loading && !error && items.length === 0 && meta && (
            <div className="materia-card p-8 text-center space-y-2">
              <p className="text-4xl">🔎</p>
              <p className="text-[14px] font-extrabold">No encontré resultados {lang === "es" ? "en español" : ""}.</p>
              <p className="text-[12.5px] font-semibold opacity-70">Prueba con otros términos{lang === "es" ? " o cambia el filtro a «🌍 Todos» para incluir artículos en inglés" : ""}{openAccess ? " (o desactiva «Solo texto completo gratis»)" : ""}.</p>
              {lang === "es" && source === "epmc" && (
                <button onClick={() => changeOpts({ lang: "all" })} className="glass-pill-btn px-4 py-2 rounded-full text-[12px] font-extrabold text-sky-700 dark:text-[color:var(--brand)] cursor-pointer">Buscar también en inglés</button>
              )}
            </div>
          )}

          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] items-start">
            {items.map((it, i) => (
              <ArticleCard key={it.id} item={it} index={i % 10} category={submitted.category} />
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <motion.button whileTap={{ scale: 0.96 }} disabled={loading} onClick={() => run(submitted.q, opts, (meta?.page || 1) + 1, submitted.category)} className="glass-pill-btn px-6 py-3 min-h-[46px] rounded-full text-[13px] font-extrabold text-sky-700 dark:text-[color:var(--brand)] flex items-center gap-2 cursor-pointer disabled:opacity-60">
                <Icon name="expand_more" /> {loading ? "Cargando…" : "Cargar más resultados"}
              </motion.button>
            </div>
          )}
        </div>
      ) : (
        <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
          {(source === "epmc" ? SHELVES : SHELVES.filter((s) => s.source === "medlineplus")).map((s) => (
            <ShelfRow key={`${s.id}-${source}`} shelf={s} onMore={fromShelf} />
          ))}
          {source === "medlineplus" && <ShelfRow key="mp-extra" shelf={{ ...SHELVES[5], id: "mp2", title: "Más temas de salud", emoji: "🌿", query: "diabetes" }} onMore={fromShelf} />}
        </motion.div>
      )}

      <p className="text-[11px] font-semibold opacity-55 text-center px-4">
        Datos de{" "}
        <a className="underline" href="https://europepmc.org" target="_blank" rel="noreferrer">Europe PMC</a> (EMBL-EBI) y{" "}
        <a className="underline" href="https://medlineplus.gov/spanish/" target="_blank" rel="noreferrer">MedlinePlus.gov</a> (Biblioteca Nacional de Medicina de EE. UU.). Material de estudio: no reemplaza el consejo de un profesional de la salud.
      </p>
    </div>
  );
};

export default BibliotecaPublica;
