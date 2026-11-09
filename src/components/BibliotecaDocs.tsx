/**
 * Biblioteca de documentos (Apps → 📚 Biblioteca): PDF, imágenes y resúmenes guardados desde el portal o desde Discord.
 * Los archivos viven en Netlify Blobs (ver src/shared/biblioteca.ts).
 */
import React from "react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "../lib/toast";
import { CinnabotLogo } from "./CinnabotLogo";
import { needsPdfJs } from "./PdfView";
const PdfView = React.lazy(() => import("./PdfView"));

interface Doc {
  id: string;
  nombre: string;
  tipo: string;
  size: number;
  materia: string;
  creado: string;
  origen: "discord" | "portal";
  autor?: string;
  resumen?: string;
}
interface ListResp {
  docs: Doc[];
  usado: number;
  max: number;
  maxArchivo: number;
  parte: number;
}

const ease = [0.22, 1, 0.36, 1] as const;
const Icon = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>
    {name}
  </span>
);
const fileUrl = (d: Doc, download = false) => `/api/biblioteca/archivo/${d.id}/${encodeURIComponent(d.nombre)}${download ? "?descargar=1" : ""}`;
const size = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const kind = (d: Doc) =>
  d.tipo.startsWith("application/pdf") ? "pdf" : d.tipo.startsWith("image/") ? "img" : /markdown|text\/plain/.test(d.tipo) ? "text" : "otro";
const ICON: Record<string, { emoji: string; color: string }> = {
  pdf: { emoji: "📕", color: "#f87171" },
  img: { emoji: "🖼️", color: "#60a5fa" },
  text: { emoji: "📝", color: "#f9a8d4" },
  otro: { emoji: "📎", color: "#a3a3a3" },
};
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => (x % 36).toString(36)).join("") + Date.now().toString(36).slice(-4);

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, init);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Error ${r.status}`);
  return j as T;
}

/* ------------------------------ subir ------------------------------ */
async function uploadFile(file: File, materia: string, part: number, onProgress: (p: number) => void) {
  const id = newId();
  const total = Math.max(1, Math.ceil(file.size / part));
  for (let i = 0; i < total; i++) {
    const blob = file.slice(i * part, (i + 1) * part);
    await api(`/api/biblioteca/subir`, {
      method: "POST",
      headers: {
        "content-type": "application/octet-stream",
        "x-id": id,
        "x-parte": String(i),
        "x-total": String(total),
        "x-size": String(file.size),
        "x-nombre": encodeURIComponent(file.name),
        "x-tipo": file.type || "",
        "x-materia": encodeURIComponent(materia),
      },
      body: blob,
    });
    onProgress((i + 1) / total);
  }
}

/* ------------------------------ visor ------------------------------ */
function Viewer({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const k = kind(doc);
  const [text, setText] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (k !== "text") return;
    fetch(fileUrl(doc))
      .then((r) => r.text())
      .then(setText)
      .catch(() => setText("No se pudo abrir el texto."));
  }, [doc, k]);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-[400] bg-slate-900/55 backdrop-blur-sm p-3 sm:p-6 flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} role="dialog" aria-modal="true" aria-label={doc.nombre}>
      <motion.div
        className="liquid-glass flex-1 flex flex-col overflow-hidden p-0"
        initial={{ scale: 0.97, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.97, y: 12 }}
        transition={{ duration: 0.3, ease }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[color:var(--ink)]/10">
          <span className="text-2xl" aria-hidden>
            {ICON[k].emoji}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display font-bold truncate">{doc.nombre}</h3>
            <p className="text-[11px] font-semibold opacity-60">
              {[doc.materia, size(doc.size), fecha(doc.creado)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <a href={fileUrl(doc, true)} className="glass-pill-btn rounded-full px-3 py-2 text-[12px] font-extrabold flex items-center gap-1">
            <Icon name="download" className="!text-[17px]" /> <span className="hidden sm:inline">Descargar</span>
          </a>
          <a href={fileUrl(doc)} target="_blank" rel="noreferrer" className="glass-pill-btn w-9 h-9 rounded-full grid place-items-center" title="Abrir en una pestaña nueva">
            <Icon name="open_in_new" className="!text-[17px]" />
          </a>
          <button type="button" onClick={onClose} className="glass-pill-btn w-9 h-9 rounded-full grid place-items-center cursor-pointer" aria-label="Cerrar">
            <Icon name="close" className="!text-[18px]" />
          </button>
        </div>
        <div className="flex-1 min-h-0 bg-white/60 dark:bg-slate-950/40">
          {k === "pdf" &&
            (needsPdfJs() ? (
              <React.Suspense fallback={<div className="skeleton h-full w-full" />}>
                <PdfView url={fileUrl(doc)} />
              </React.Suspense>
            ) : (
              <iframe src={fileUrl(doc)} title={doc.nombre} className="w-full h-full border-0" />
            ))}
          {k === "img" && (
            <div className="w-full h-full grid place-items-center p-4 overflow-auto">
              <img src={fileUrl(doc)} alt={doc.nombre} className="max-w-full max-h-full object-contain rounded-xl shadow" />
            </div>
          )}
          {k === "text" && (
            <div className="h-full overflow-auto px-5 py-4 sm:px-10">
              {text === null ? (
                <div className="skeleton h-40 w-full" />
              ) : (
                <article className="prose prose-slate dark:prose-invert max-w-3xl mx-auto text-[14px] leading-relaxed [&_h1]:font-display [&_h2]:font-display">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
                </article>
              )}
            </div>
          )}
          {k === "otro" && (
            <div className="h-full grid place-items-center text-center p-6">
              <div className="space-y-3">
                <p className="text-5xl">📎</p>
                <p className="font-bold">Este tipo de archivo no se puede ver aquí.</p>
                <a href={fileUrl(doc, true)} className="glass-pill-btn rounded-full px-4 py-2 text-[13px] font-extrabold inline-flex items-center gap-1">
                  <Icon name="download" className="!text-[17px]" /> Descargarlo
                </a>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------ tarjeta ------------------------------ */
function DocCard({ d, i, onOpen, onChanged, onDeleted }: { d: Doc; i: number; onOpen: () => void; onChanged: (d: Doc) => void; onDeleted: () => void }) {
  const k = kind(d);
  const [edit, setEdit] = React.useState(false);
  const [confirm, setConfirm] = React.useState(false);
  const [nombre, setNombre] = React.useState(d.nombre);
  const [materia, setMateria] = React.useState(d.materia);
  const save = async () => {
    try {
      const r = await api<{ doc: Doc }>(`/api/biblioteca/${d.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ nombre, materia }) });
      onChanged(r.doc);
      setEdit(false);
      toast.success("Guardado ✨");
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const del = async () => {
    try {
      await api(`/api/biblioteca/${d.id}`, { method: "DELETE" });
      onDeleted();
      toast.success(`Se borró «${d.nombre}»`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.origin + fileUrl(d));
      toast.success("Enlace copiado 📋");
    } catch {
      toast.error("No se pudo copiar");
    }
  };
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.4, delay: Math.min(i, 10) * 0.035, ease }}
      className="materia-card p-4 flex flex-col gap-3 group"
      data-doc={d.nombre}
    >
      <button type="button" onClick={onOpen} className="flex items-start gap-3 text-left cursor-pointer" aria-label={`Ver ${d.nombre}`}>
        <span
          className="w-12 h-12 rounded-2xl grid place-items-center text-2xl shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
          style={{ background: `linear-gradient(140deg, color-mix(in srgb, ${ICON[k].color} 38%, white), color-mix(in srgb, ${ICON[k].color} 12%, transparent))` }}
          aria-hidden
        >
          {ICON[k].emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[14.5px] font-bold leading-snug break-words line-clamp-2">{d.nombre}</h3>
          <p className="text-[11px] font-semibold opacity-60 mt-0.5">
            {size(d.size)} · {fecha(d.creado)} · {d.origen === "discord" ? `Discord${d.autor ? ` (${d.autor})` : ""}` : "portal"}
          </p>
          {d.materia && <span className="inline-block mt-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold border border-sky-300/60 bg-sky-100/50 dark:bg-sky-400/10">{d.materia}</span>}
        </div>
      </button>
      {d.resumen && <p className="text-[12px] font-medium opacity-70 line-clamp-2">{d.resumen}</p>}
      {edit && (
        <div className="space-y-2">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} className="input-soft w-full px-3 py-2 text-[13px] font-semibold" aria-label="Nombre" />
          <input value={materia} onChange={(e) => setMateria(e.target.value)} placeholder="Materia" className="input-soft w-full px-3 py-2 text-[13px] font-semibold" aria-label="Materia" />
          <div className="flex gap-2">
            <button type="button" onClick={save} className="flex-1 rounded-full bg-sky-500 text-white px-3 py-1.5 text-[12px] font-extrabold cursor-pointer">
              Guardar
            </button>
            <button type="button" onClick={() => setEdit(false)} className="glass-pill-btn rounded-full px-3 py-1.5 text-[12px] font-extrabold cursor-pointer">
              Cancelar
            </button>
          </div>
        </div>
      )}
      <div className="flex items-center gap-1.5 pt-2 mt-auto border-t border-[color:var(--ink)]/10">
        <button type="button" onClick={onOpen} className="text-[12px] font-extrabold text-sky-700 dark:text-sky-200 flex items-center gap-1 cursor-pointer mr-auto">
          Ver <Icon name="arrow_forward" className="!text-[16px] transition-transform group-hover:translate-x-1" />
        </button>
        {confirm ? (
          <>
            <span className="text-[11.5px] font-bold opacity-80">¿Borrar?</span>
            <button type="button" onClick={del} className="rounded-full bg-rose-500 text-white px-2.5 py-1 text-[11.5px] font-extrabold cursor-pointer">
              Sí
            </button>
            <button type="button" onClick={() => setConfirm(false)} className="glass-pill-btn rounded-full px-2.5 py-1 text-[11.5px] font-extrabold cursor-pointer">
              No
            </button>
          </>
        ) : (
          <>
            <a href={fileUrl(d, true)} className="glass-pill-btn w-8 h-8 rounded-full grid place-items-center" title="Descargar">
              <Icon name="download" className="!text-[16px]" />
            </a>
            <button type="button" onClick={copy} className="glass-pill-btn w-8 h-8 rounded-full grid place-items-center cursor-pointer" title="Copiar enlace">
              <Icon name="link" className="!text-[16px]" />
            </button>
            <button type="button" onClick={() => setEdit((x) => !x)} className="glass-pill-btn w-8 h-8 rounded-full grid place-items-center cursor-pointer" title="Cambiar nombre o materia">
              <Icon name="edit" className="!text-[16px]" />
            </button>
            <button type="button" onClick={() => setConfirm(true)} className="glass-pill-btn w-8 h-8 rounded-full grid place-items-center cursor-pointer" title="Borrar">
              <Icon name="delete" className="!text-[16px]" />
            </button>
          </>
        )}
      </div>
    </motion.article>
  );
}

/* ------------------------------ página ------------------------------ */
export function BibliotecaDocs({ onBack }: { onBack: () => void }) {
  const [data, setData] = React.useState<ListResp | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [materia, setMateria] = React.useState("");
  const [uploadMateria, setUploadMateria] = React.useState("");
  const [uploads, setUploads] = React.useState<{ name: string; p: number }[]>([]);
  const [drag, setDrag] = React.useState(false);
  const [open, setOpen] = React.useState<Doc | null>(null);
  const input = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(() => {
    api<ListResp>("/api/biblioteca")
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(e.message));
  }, []);
  React.useEffect(() => {
    load();
    const iv = setInterval(load, 30000); // lo que llegue desde Discord aparece solo
    return () => clearInterval(iv);
  }, [load]);

  const send = async (files: File[]) => {
    if (!data || !files.length) return;
    for (const f of files) {
      if (f.size > data.maxArchivo) {
        toast.error(`«${f.name}» pesa ${size(f.size)}; el máximo es ${size(data.maxArchivo)}.`);
        continue;
      }
      setUploads((u) => [...u, { name: f.name, p: 0 }]);
      try {
        await uploadFile(f, uploadMateria, data.parte, (p) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, p } : x))));
        toast.success(`📚 «${f.name}» guardado`);
      } catch (e: any) {
        toast.error(`«${f.name}»: ${e.message}`);
      } finally {
        setUploads((u) => u.filter((x) => x.name !== f.name));
        load();
      }
    }
  };

  const docs = data?.docs || [];
  const materias = [...new Set(docs.map((d) => d.materia).filter(Boolean))].sort();
  const list = docs.filter((d) => (!materia || d.materia === materia) && (!q || norm(`${d.nombre} ${d.materia} ${d.resumen || ""}`).includes(norm(q))));
  const pct = data ? Math.min(100, (data.usado / data.max) * 100) : 0;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="space-y-5">
      <div
        className={`liquid-glass relative overflow-hidden px-5 py-6 sm:px-7 transition-shadow ${drag ? "ring-4 ring-pink-300/70" : ""}`}
        style={{ isolation: "isolate" }}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          send(Array.from(e.dataTransfer.files));
        }}
      >
        <div className="lib-aurora" aria-hidden />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-5 justify-between">
          <div className="max-w-xl space-y-1">
            <button type="button" onClick={onBack} className="glass-pill-btn h-9 px-3 rounded-full text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer mb-2">
              <Icon name="arrow_back" className="!text-[17px]" /> Apps
            </button>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              <span className="lib-gradient-text">Biblioteca</span> de documentos 📚
            </h1>
            <p className="text-[13px] font-semibold opacity-70">
              PDF, imágenes y resúmenes. Arrastra archivos aquí, o desde Discord usa <b>/guardar</b> o clic derecho → Apps → <b>Guardar en la biblioteca</b>. Para pedirlos: <b>/archivo</b>.
            </p>
          </div>
          <CinnabotLogo className="w-40 sm:w-48 shrink-0 cb-float self-center" mood={uploads.length ? "thinking" : "happy"} />
        </div>
        <div className="relative mt-5 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un documento…" aria-label="Buscar un documento" className="input-soft w-full pl-12 pr-4 py-3 min-h-[48px] text-[14px] font-semibold" />
          </div>
          <input value={uploadMateria} onChange={(e) => setUploadMateria(e.target.value)} list="bib-materias" placeholder="Materia (opcional)" aria-label="Materia para lo que subas" className="input-soft sm:w-48 px-4 py-3 min-h-[48px] text-[14px] font-semibold" />
          <datalist id="bib-materias">
            {materias.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <button type="button" onClick={() => input.current?.click()} disabled={!data} className="rounded-2xl px-5 min-h-[48px] text-[14px] font-extrabold text-white bg-gradient-to-br from-[#4db6f2] to-[#ff8fc3] shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2">
            <Icon name="upload" className="!text-[19px]" /> Subir archivos
          </button>
          <input
            ref={input}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              send(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </div>
        {data && (
          <div className="relative mt-4 flex items-center gap-3 text-[11.5px] font-bold opacity-70">
            <div className="h-1.5 flex-1 max-w-xs rounded-full bg-[color:var(--ink)]/10 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-pink-400" style={{ width: `${Math.max(pct, 1)}%` }} />
            </div>
            {docs.length} documentos · {size(data.usado)} de {size(data.max)}
          </div>
        )}
      </div>

      {uploads.length > 0 && (
        <div className="liquid-glass p-4 space-y-2" aria-live="polite">
          {uploads.map((u) => (
            <div key={u.name} className="flex items-center gap-3 text-[12.5px] font-bold">
              <span className="truncate flex-1">⬆️ {u.name}</span>
              <div className="h-1.5 w-40 rounded-full bg-[color:var(--ink)]/10 overflow-hidden">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${Math.max(4, u.p * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {materias.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por materia">
          {["", ...materias].map((m) => (
            <button
              key={m || "todas"}
              type="button"
              onClick={() => setMateria(m)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-extrabold cursor-pointer transition ${materia === m ? "bg-sky-500 text-white shadow" : "glass-pill-btn"}`}
              aria-pressed={materia === m}
            >
              {m || "Todas"}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="materia-card p-6 space-y-3" role="alert">
          <p className="font-display text-lg font-bold">☁️ No pude abrir la biblioteca</p>
          <p className="text-[13px] font-semibold opacity-75">{error}</p>
          <button type="button" onClick={load} className="glass-pill-btn rounded-full px-4 py-2 text-[12.5px] font-extrabold cursor-pointer">
            Reintentar
          </button>
        </div>
      )}
      {!data && !error && (
        <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="materia-card p-4 space-y-3">
              <div className="skeleton h-12 w-12 rounded-2xl" />
              <div className="skeleton h-4 w-3/4" />
            </div>
          ))}
        </div>
      )}
      {data && !docs.length && (
        <button type="button" onClick={() => input.current?.click()} className="materia-card w-full p-10 text-center space-y-2 cursor-pointer border-2 border-dashed border-sky-300/60">
          <p className="text-5xl">📂</p>
          <p className="font-display text-lg font-bold">Todavía no hay documentos</p>
          <p className="text-[13px] font-semibold opacity-70">Arrastra un PDF aquí o toca para elegir archivos.</p>
        </button>
      )}
      {data && docs.length > 0 && !list.length && <p className="text-center text-[13px] font-bold opacity-60 py-6">No hay documentos que calcen con la búsqueda.</p>}

      <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))]">
        <AnimatePresence>
          {list.map((d, i) => (
            <DocCard
              key={d.id}
              d={d}
              i={i}
              onOpen={() => setOpen(d)}
              onChanged={(nd) => setData((x) => (x ? { ...x, docs: x.docs.map((y) => (y.id === nd.id ? nd : y)) } : x))}
              onDeleted={() => setData((x) => (x ? { ...x, docs: x.docs.filter((y) => y.id !== d.id), usado: x.usado - d.size } : x))}
            />
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>{open && <Viewer doc={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </motion.div>
  );
}

export default BibliotecaDocs;
