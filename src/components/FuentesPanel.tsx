/**
 * Panel "Fuentes" de Cinnabot: qué puede consultar, interruptores, @menciones, estado del lector
 * y "Pegar datos del visor" (para la versión web del lector, que Claude no deja conectarse).
 */
import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { toast } from "../lib/toast";
import {
  PORTAL_SOURCES,
  LECTOR_SOURCE,
  SourceIndex,
  buildContext,
  getDisabledSources,
  documentosFragments,
  gradeFragments,
  importLectorText,
  lectorFragments,
  loadLector,
  loadPages,
  normalize,
  parseMentions,
  portalFragments,
  setDisabledSources,
  type Citation,
  type Fragment,
  type SourceInfo,
} from "../lib/fuentes";

export interface RetrieveResult {
  context: string;
  citations: Citation[];
  searched: number; // fuentes en las que buscó
  mentioned: string[];
  cleanQuery: string;
  /** Pregunta amplia o búsqueda pobre: conviene mandar la app completa. */
  broad?: boolean;
}

/** Preguntas que piden mirar todo el material (texto ya normalizado, sin tildes). */
const BROAD_RE =
  /\b(resum\w*|repas\w*|esquema\w*|todo el|toda la|todos los|todas las|en general|lo mas importante|de que trata|que temas|que entra|mapa conceptual|compar\w*|diferencia\w*|relaciona\w*|integra\w*|panorama|visi[o]n general)\b/;

/* ------------------------------ hook ------------------------------ */
export function useFuentes() {
  const app: any = useApp();
  const [pages, setPages] = React.useState<{ infos: SourceInfo[]; frags: Fragment[] }>({ infos: [], frags: [] });
  const [pagesStatus, setPagesStatus] = React.useState<"loading" | "ok" | "error">("loading");
  const [grades, setGrades] = React.useState<Fragment[]>([]);
  const [gradesStatus, setGradesStatus] = React.useState<"loading" | "ok" | "error">("loading");
  const [lector, setLector] = React.useState<Awaited<ReturnType<typeof loadLector>>>({ data: null, origin: "ninguno" });
  const [lectorStatus, setLectorStatus] = React.useState<"loading" | "ok" | "error">("loading");
  const [docs, setDocs] = React.useState<Fragment[]>([]);
  const [disabled, setDisabled] = React.useState<Set<string>>(() => getDisabledSources());

  const refresh = React.useCallback(() => {
    setPagesStatus("loading");
    loadPages()
      .then((p) => (setPages(p), setPagesStatus("ok")))
      .catch(() => setPagesStatus("error"));
    setGradesStatus("loading");
    gradeFragments()
      .then((g) => (setGrades(g), setGradesStatus("ok")))
      .catch(() => setGradesStatus("error"));
    documentosFragments()
      .then(setDocs)
      .catch(() => {});
    setLectorStatus("loading");
    loadLector().then((l) => (setLector(l), setLectorStatus(l.error && !l.data ? "error" : "ok")));
  }, []);
  React.useEffect(() => refresh(), [refresh]);

  const portal = React.useMemo(
    () => portalFragments({ notes: app.notes, schedule: app.schedule, calendarNotes: app.calendarNotes, googleTasks: app.googleTasks, library: app.library }),
    [app.notes, app.schedule, app.calendarNotes, app.googleTasks, app.library],
  );
  const lectorFr = React.useMemo(() => lectorFragments(lector.data), [lector.data]);
  const all = React.useMemo(() => [...portal, ...grades, ...docs, ...pages.frags, ...lectorFr], [portal, grades, docs, pages.frags, lectorFr]);
  const index = React.useMemo(() => new SourceIndex(all), [all]);

  const sources: SourceInfo[] = React.useMemo(() => {
    const count = (id: string) => all.filter((f) => f.sourceId === id).length;
    const portalInfos = PORTAL_SOURCES.map((s) => ({
      ...s,
      count: count(s.id),
      status: (s.id === "notas" ? (gradesStatus === "loading" ? "loading" : gradesStatus === "error" ? "error" : count(s.id) ? "ok" : "empty") : count(s.id) ? "ok" : "empty") as SourceInfo["status"],
      note: s.id === "notas" && gradesStatus === "error" ? "No se pudieron leer las notas (sin conexión con Firebase)." : undefined,
    }));
    const lectorInfo: SourceInfo = {
      ...LECTOR_SOURCE,
      count: lectorFr.length,
      updatedAt: lector.data?.actualizado,
      status: lectorStatus === "loading" ? "loading" : lectorFr.length ? "ok" : lectorStatus === "error" ? "error" : "empty",
      note:
        lector.origin === "pegado"
          ? "Datos pegados desde la versión web del lector."
          : lector.origin === "nube"
            ? "Sincronizado desde la app del lector."
            : "Aún no hay datos: abre la app del lector con internet, o pega los datos de la versión web.",
    };
    const pageInfos = pages.infos.length
      ? pages.infos
      : pagesStatus === "error"
        ? [{ id: "paginas", name: "Páginas de estudio", icon: "📄", group: "paginas" as const, aliases: [], description: "", link: { kind: "tab" as const, tab: "cinnabot" }, status: "error" as const, note: "No se pudieron cargar." }]
        : [];
    return [...portalInfos, ...pageInfos, lectorInfo];
  }, [all, pages.infos, pagesStatus, gradesStatus, lector, lectorFr.length, lectorStatus]);

  const toggle = React.useCallback((id: string) => {
    setDisabled((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      setDisabledSources(next);
      return next;
    });
  }, []);

  const retrieve = React.useCallback(
    (query: string, opts: { only?: string[] } = {}): RetrieveResult => {
      const parsed = parseMentions(query, sources);
      const clean = parsed.clean;
      const ids = opts.only?.length ? opts.only : parsed.ids;
      const allowed = new Set(ids.length ? ids : sources.filter((s) => !disabled.has(s.id)).map((s) => s.id));
      if (!allowed.size) return { context: "", citations: [], searched: 0, mentioned: ids, cleanQuery: clean };
      let hits = index.search(clean || query, { sources: allowed, k: ids.length ? 6 : 6, perSource: ids.length === 1 ? 6 : 3 });
      // "Hoy y mañana" ayuda en preguntas de agenda aunque no compartan palabras
      if (allowed.has("horario") && /\b(hoy|manana|mañana|ahora|clase|clases|horario|semana|tengo)\b/i.test(normalize(clean)) && !hits.some((h) => h.id === "horario-hoy")) {
        const today = all.find((f) => f.id === "horario-hoy");
        if (today) hits = [{ ...today, score: 0, n: 0 }, ...hits].slice(0, 6);
      }
      hits = hits.map((h, i) => ({ ...h, n: i + 1 }));
      const { context, citations } = buildContext(hits, sources);
      // Pregunta amplia (resumen, repaso, comparar…) o la búsqueda encontró poco → conviene leer la app completa
      const broad = hits.length < 2 || BROAD_RE.test(normalize(clean || query));
      return { context, citations, searched: allowed.size, mentioned: ids, cleanQuery: clean, broad };
    },
    [index, sources, disabled, all],
  );

  /** Fragmentos de esas fuentes, en orden (título, sección y texto). */
  const fragmentsOf = React.useCallback((ids: string[]) => {
    const want = new Set(ids);
    return all.filter((f) => want.has(f.sourceId)).map((f) => ({ sourceId: f.sourceId, title: f.title, section: f.section || "", text: f.text }));
  }, [all]);

  /** Secciones (temas) de esas fuentes, sin repetir: sirven para sugerir temas de clase. */
  const sectionsOf = React.useCallback(
    (ids: string[]) => {
      const want = new Set(ids);
      const seen = new Set<string>();
      const out: string[] = [];
      for (const f of all) {
        if (!want.has(f.sourceId) || !f.section) continue;
        const k = f.section.toLowerCase();
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(f.section);
      }
      return out;
    },
    [all],
  );

  /** Todo el texto de esas fuentes (para que Claude lea la app completa). */
  const fullText = React.useCallback(
    (ids: string[], max = 380_000) => {
      if (!ids.length) return "";
      const want = new Set(ids);
      let out = "",
        last = "";
      for (const f of all) {
        if (!want.has(f.sourceId)) continue;
        const head = f.section && f.section !== last ? `\n## ${f.section}\n` : "";
        last = f.section || last;
        const block = `${head}### ${f.title}\n${f.text}\n`;
        if (out.length + block.length > max) break;
        out += block;
      }
      return out.trim();
    },
    [all],
  );

  const importLector = React.useCallback(async (text: string) => {
    const data = await importLectorText(text);
    setLector({ data, origin: "pegado" });
    setLectorStatus("ok");
    return data;
  }, []);

  const active = sources.filter((s) => !disabled.has(s.id) && s.status !== "error").length;
  return { sources, disabled, toggle, retrieve, fullText, sectionsOf, fragmentsOf, refresh, importLector, active, total: index.size };
}

export type FuentesApi = ReturnType<typeof useFuentes>;

/* ------------------------------ UI ------------------------------ */
const GROUPS: { id: SourceInfo["group"]; label: string }[] = [
  { id: "portal", label: "Del portal" },
  { id: "paginas", label: "Páginas de estudio" },
  { id: "visor", label: "Lector comparado" },
];

function ago(t?: number) {
  if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "hace un momento" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
}

export function FuentesBar({ api, input, onPickMention }: { api: FuentesApi; input: string; onPickMention: (alias: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [paste, setPaste] = React.useState("");
  const [importing, setImporting] = React.useState(false);

  // sugerencias de @menciones mientras escribe
  const m = /(^|\s)@([\wáéíóúñ-]*)$/i.exec(input);
  const suggestions = m
    ? api.sources
        .filter((s) => s.status !== "error")
        .filter((s) => !m[2] || s.aliases.some((a) => normalize(a).startsWith(normalize(m[2]))) || normalize(s.name).includes(normalize(m[2])))
        .slice(0, 6)
    : [];

  const doImport = async () => {
    setImporting(true);
    try {
      const d = await api.importLector(paste);
      toast.success(`Listo: ${d.anotaciones.length} subrayados y ${d.tablero?.length || 0} ideas del lector ya están en Cinnabot 🌸`);
      setPaste("");
    } catch (e: any) {
      toast.error(e?.message || "No se pudo importar.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="relative px-4 pt-2.5 -mb-1">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="glass-pill-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-extrabold text-sky-700 dark:text-sky-200 cursor-pointer"
          title="Elegir en qué fuentes busca Cinnabot"
        >
          <span aria-hidden>📚</span>
          Fuentes · {api.active} activas
          <span aria-hidden className={`material-symbols-outlined text-[15px] transition-transform ${open ? "rotate-180" : ""}`}>
            expand_more
          </span>
        </button>
        <span className="hidden text-[10.5px] font-semibold opacity-60 sm:inline">
          Escribe <b>@</b> para preguntar a una fuente: <code className="font-bold">@apuntes</code>, <code className="font-bold">@lector</code>, <code className="font-bold">@clase</code>…
        </span>
      </div>

      <AnimatePresence>
        {suggestions.length > 0 && !open && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute left-4 right-4 bottom-full mb-2 z-30 liquid-glass p-2 flex flex-wrap gap-1.5" role="listbox" aria-label="Fuentes para mencionar">
            {suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                role="option"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onPickMention(s.aliases[0] || s.id);
                }}
                className="glass-pill-btn rounded-full px-3 py-1.5 text-[11.5px] font-bold cursor-pointer"
              >
                {s.icon} @{s.aliases[0] || s.id} <span className="opacity-60 font-semibold">· {s.name}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className="absolute left-3 right-3 bottom-full mb-2 z-30 liquid-glass p-4 max-h-[min(70vh,560px)] overflow-y-auto space-y-4"
            role="dialog"
            aria-label="Fuentes de Cinnabot"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="font-display text-base font-bold">Fuentes de Cinnabot</h4>
                <p className="text-[11.5px] font-semibold opacity-70">
                  Busca primero en tus páginas y apuntes ({api.total} fragmentos) y cita de dónde sacó cada cosa. La búsqueda es local: no gasta IA.
                </p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button type="button" onClick={api.refresh} className="glass-pill-btn w-9 h-9 rounded-full grid place-items-center cursor-pointer" title="Actualizar fuentes" aria-label="Actualizar fuentes">
                  <span className="material-symbols-outlined text-[18px]">refresh</span>
                </button>
                <button type="button" onClick={() => setOpen(false)} className="glass-pill-btn w-9 h-9 rounded-full grid place-items-center cursor-pointer" aria-label="Cerrar">
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            </div>

            {GROUPS.map((g) => {
              const list = api.sources.filter((s) => s.group === g.id);
              if (!list.length) return null;
              return (
                <section key={g.id} className="space-y-2">
                  <p className="text-[10.5px] font-black uppercase tracking-[0.14em] opacity-55">{g.label}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {list.map((s) => {
                      const on = !api.disabled.has(s.id);
                      return (
                        <div key={s.id} className={`rounded-2xl border p-3 flex items-start gap-3 transition-colors ${on ? "border-sky-300/60 bg-sky-400/10" : "border-[color:var(--ink)]/10 opacity-70"}`}>
                          <span className="text-xl leading-none mt-0.5" aria-hidden>
                            {s.icon}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-extrabold leading-tight">{s.name}</p>
                            <p className="text-[11px] font-semibold opacity-65 leading-snug">
                              {s.status === "loading" ? "Cargando…" : s.status === "error" ? s.note || "No disponible" : `${s.count || 0} fragmentos`}
                              {s.updatedAt ? ` · ${ago(s.updatedAt)}` : ""} · <code>@{s.aliases[0] || s.id}</code>
                            </p>
                            {s.note && s.status !== "error" && <p className="text-[10.5px] font-semibold opacity-55 mt-0.5">{s.note}</p>}
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={on}
                            aria-label={`Usar ${s.name}`}
                            onClick={() => api.toggle(s.id)}
                            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${on ? "bg-sky-400" : "bg-black/15 dark:bg-white/15"}`}
                          >
                            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[1.4rem]" : "left-0.5"}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            <section className="rounded-2xl border border-pink-300/50 bg-pink-400/10 p-3 space-y-2">
              <p className="text-[12px] font-extrabold">🖍️ Pegar datos del visor (versión web en Claude)</p>
              <p className="text-[11px] font-semibold opacity-70">
                La app del lector se sincroniza sola. La versión dentro de Claude no puede conectarse: ahí toca 🌸 → «Copiar para Cinnabot» y pégalo aquí.
              </p>
              <textarea
                value={paste}
                onChange={(e) => setPaste(e.target.value)}
                placeholder="SOPHIA-LECTOR v1 …"
                rows={2}
                className="input-soft w-full px-3 py-2 text-[11.5px] font-mono"
                aria-label="Datos copiados del lector"
              />
              <button
                type="button"
                disabled={!paste.trim() || importing}
                onClick={doImport}
                className="rounded-full px-4 py-2 text-[12px] font-extrabold text-white bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] disabled:opacity-50 cursor-pointer"
              >
                {importing ? "Importando…" : "Importar al Cinnabot"}
              </button>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Chips de citas debajo de una respuesta de Cinnabot. */
export function CitationChips({ citations, searched }: { citations: Citation[]; searched?: number }) {
  const { setActiveTab, openApp } = useApp() as any;
  const [open, setOpen] = React.useState<number | null>(null);
  if (!citations?.length) return null;
  return (
    <div className="mt-3 pt-3 border-t border-[color:var(--ink)]/10 space-y-2">
      <p className="text-[10.5px] font-black uppercase tracking-[0.12em] opacity-55">
        🔎 Fuentes usadas{searched ? ` · buscó en ${searched} fuentes` : ""}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {citations.map((c) => (
          <button
            key={c.n}
            type="button"
            onClick={() => setOpen(open === c.n ? null : c.n)}
            aria-expanded={open === c.n}
            className={`inline-flex items-center gap-1 max-w-full rounded-full border px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${open === c.n ? "border-sky-400 bg-sky-400/20" : "border-sky-300/50 bg-sky-400/10 hover:bg-sky-400/20"}`}
            title={`${c.sourceName} · ${c.section}`}
          >
            <span className="font-black text-sky-700 dark:text-sky-200">[{c.n}]</span>
            <span aria-hidden>{c.icon}</span>
            <span className="truncate max-w-[220px]">{c.title}</span>
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {open !== null &&
          (() => {
            const c = citations.find((x) => x.n === open);
            if (!c) return null;
            return (
              <motion.div key={c.n} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="rounded-2xl border border-sky-300/50 bg-sky-400/10 p-3 text-[11.5px] space-y-1.5">
                  <p className="font-extrabold">
                    {c.icon} {c.sourceName}
                  </p>
                  <p className="font-semibold opacity-70">{c.section}</p>
                  <p className="font-medium leading-relaxed">«{c.snippet}»</p>
                  {c.link.kind === "app" ? (
                    <button type="button" onClick={() => openApp(c.link.kind === "app" ? c.link.slug : null)} className="font-extrabold text-sky-700 dark:text-sky-200 hover:underline cursor-pointer">
                      Abrir la app →
                    </button>
                  ) : c.link.kind === "tab" ? (
                    <button type="button" onClick={() => setActiveTab(c.link.kind === "tab" ? c.link.tab : "hub")} className="font-extrabold text-sky-700 dark:text-sky-200 hover:underline cursor-pointer">
                      Abrir en el portal →
                    </button>
                  ) : (
                    <a href={c.link.url} target="_blank" rel="noreferrer" className="font-extrabold text-sky-700 dark:text-sky-200 hover:underline">
                      Abrir la página →
                    </a>
                  )}
                </div>
              </motion.div>
            );
          })()}
      </AnimatePresence>
    </div>
  );
}
