/** Ventanas del cuaderno: imagen de ejemplo (IA), leer la letra, y elegir un archivo de la Biblioteca. */
import React from "react";
import { esWord, pdfDeWord } from "../../lib/docxPdf";
import { motion } from "motion/react";
import { generateMedicalImage, imagenEjemplo, leerLetra } from "../../lib/geminiClient";
import { searchImages, type FoundImage } from "../../lib/imageSearch";
import { fileToCanvas, uploadCanvas } from "../../lib/cuadernoDraw";

export const Icon = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>
    {name}
  </span>
);

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  React.useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && (e.stopPropagation(), onClose());
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);
  return (
    <motion.div className="fixed inset-0 z-[700] grid place-items-center bg-slate-900/45 p-3 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <motion.div
        className={`flex max-h-[88vh] w-full ${wide ? "max-w-3xl" : "max-w-lg"} flex-col overflow-hidden rounded-3xl bg-white text-slate-800 shadow-2xl dark:bg-slate-900 dark:text-slate-100`}
        initial={{ y: 16, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 16, scale: 0.97 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-slate-200/70 px-5 py-3.5 dark:border-white/10">
          <h3 className="font-display flex-1 text-lg font-bold">{title}</h3>
          <button type="button" onClick={onClose} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Cerrar">
            <Icon name="close" className="!text-[20px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
      </motion.div>
    </motion.div>
  );
}

const Spinner = ({ text }: { text: string }) => (
  <div className="flex flex-col items-center gap-3 py-10 text-[13px] font-bold opacity-70">
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-sky-200 border-t-sky-500" />
    {text}
  </div>
);

/** Trae una imagen de internet a nuestro almacén (si el sitio no deja, se usa su dirección tal cual). */
async function importImage(url: string): Promise<{ src: string; w: number; h: number }> {
  try {
    const blob = await (await fetch(url, { mode: "cors" })).blob();
    return await uploadCanvas(await fileToCanvas(blob, 1400));
  } catch {
    const size = await new Promise<{ w: number; h: number }>((res) => {
      const i = new Image();
      i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight });
      i.onerror = () => res({ w: 800, h: 600 });
      i.src = url;
    });
    return { src: url, ...size };
  }
}

/* ------------------------------ imagen de ejemplo ------------------------------ */
export function ImagenEjemploDialog({ texto, materia, onClose, onInsert }: { texto: string; materia: string; onClose: () => void; onInsert: (img: { src: string; w: number; h: number; pie: string }) => void }) {
  const [info, setInfo] = React.useState<{ busqueda: string; alternativa: string; pie: string; dibujo: string } | null>(null);
  const [found, setFound] = React.useState<FoundImage[] | null>(null);
  const [q, setQ] = React.useState("");
  const [ai, setAi] = React.useState<{ url: string; ready: boolean } | null>(null);
  const [busy, setBusy] = React.useState("");
  const [error, setError] = React.useState("");

  const search = React.useCallback(async (query: string, alt = "") => {
    setFound(null);
    let r = await searchImages(query, 8);
    if (r.length < 3 && alt) r = [...r, ...(await searchImages(alt, 8))];
    setFound(r.filter((f, i) => r.findIndex((x) => x.full === f.full) === i).slice(0, 8));
  }, []);
  React.useEffect(() => {
    let alive = true;
    imagenEjemplo(texto, materia)
      .then((r) => {
        if (!alive) return;
        setInfo(r);
        setQ(r.busqueda);
        search(r.busqueda, r.alternativa);
      })
      .catch((e) => alive && setError(e.message || "No pude preparar la búsqueda"));
    return () => {
      alive = false;
    };
  }, [texto, materia, search]);

  const use = async (url: string, pie: string) => {
    setBusy("Pegando la imagen…");
    try {
      onInsert({ ...(await importImage(url)), pie });
      onClose();
    } catch (e: any) {
      setError(e.message);
      setBusy("");
    }
  };
  const draw = async () => {
    if (!info) return;
    setAi({ url: await generateMedicalImage(info.dibujo, materia), ready: false });
  };

  return (
    <Modal title="✨ Imagen de ejemplo" onClose={onClose} wide>
      <p className="mb-3 rounded-2xl bg-sky-50 px-3.5 py-2.5 text-[12.5px] font-semibold text-slate-600 dark:bg-white/5 dark:text-slate-300">«{texto.length > 220 ? texto.slice(0, 220) + "…" : texto}»</p>
      {error && <p className="mb-3 rounded-2xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}
      {busy ? (
        <Spinner text={busy} />
      ) : !info ? (
        !error && <Spinner text="Cinnabot está pensando qué imagen sirve…" />
      ) : (
        <>
          <form
            className="mb-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              search(q);
            }}
          >
            <input value={q} onChange={(e) => setQ(e.target.value)} className="input-soft min-w-0 flex-1 px-3.5 py-2.5 text-[13px] font-semibold" aria-label="Buscar imágenes" placeholder="Buscar (mejor en inglés)" />
            <button className="cursor-pointer rounded-2xl bg-sky-500 px-4 text-[13px] font-extrabold text-white">Buscar</button>
          </form>
          <p className="mb-2 text-[11px] font-black uppercase tracking-wider opacity-50">Imágenes reales (Wikimedia)</p>
          {!found ? (
            <Spinner text="Buscando imágenes…" />
          ) : !found.length ? (
            <p className="py-4 text-center text-[13px] font-semibold opacity-60">No encontré imágenes con esa búsqueda. Prueba otras palabras o pídele el dibujo a la IA.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {found.map((f) => (
                <button key={f.full} type="button" onClick={() => use(f.thumb || f.full, `${info.pie} · ${f.author ? f.author + ", " : ""}${f.license || "Wikimedia"}`.slice(0, 160))} className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 text-left transition hover:border-sky-400 hover:shadow-md dark:border-white/10 dark:bg-white/5" title={f.title}>
                  <img src={f.thumb} alt={f.title} loading="lazy" className="h-28 w-full object-cover" />
                  <span className="block truncate px-2 py-1.5 text-[10.5px] font-bold opacity-70">{f.title}</span>
                </button>
              ))}
            </div>
          )}
          <p className="mb-2 mt-5 text-[11px] font-black uppercase tracking-wider opacity-50">O un dibujo hecho por IA</p>
          {!ai ? (
            <button type="button" onClick={draw} className="cursor-pointer rounded-2xl bg-gradient-to-r from-sky-400 to-pink-400 px-4 py-2.5 text-[13px] font-extrabold text-white shadow">
              🎨 Dibujar con IA
            </button>
          ) : (
            <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-end">
              <div className="relative h-52 w-52 overflow-hidden rounded-2xl bg-slate-100 dark:bg-white/5">
                {!ai.ready && <div className="absolute inset-0 grid place-items-center text-[12px] font-bold opacity-60">Dibujando… (10–30 s)</div>}
                <img src={ai.url} alt="Dibujo de IA" className="h-full w-full object-cover" onLoad={() => setAi({ ...ai, ready: true })} onError={() => setError("La IA de dibujo no respondió. Prueba de nuevo en un momento.")} />
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={!ai.ready} onClick={() => use(ai.url, `${info.pie} · dibujo de IA`)} className="cursor-pointer rounded-2xl bg-sky-500 px-4 py-2.5 text-[13px] font-extrabold text-white disabled:opacity-40">
                  Usar este
                </button>
                <button type="button" onClick={draw} className="cursor-pointer rounded-2xl bg-slate-100 px-4 py-2.5 text-[13px] font-extrabold dark:bg-white/10">
                  Otro
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

/* ------------------------------ leer la letra ------------------------------ */
export function LeerLetraDialog({ png, materia, onClose, onInsert }: { png: string; materia: string; onClose: () => void; onInsert: (text: string) => void }) {
  const [text, setText] = React.useState<string | null>(null);
  const [error, setError] = React.useState("");
  React.useEffect(() => {
    let alive = true;
    leerLetra(png, materia)
      .then((r) => alive && setText(r.text))
      .catch((e) => alive && setError(e.message || "No pude leer la letra"));
    return () => {
      alive = false;
    };
  }, [png, materia]);
  return (
    <Modal title="🔎 Leer mi letra" onClose={onClose}>
      <img src={png} alt="Lo escrito a mano" className="mb-3 max-h-40 w-full rounded-2xl border border-slate-200 bg-white object-contain dark:border-white/10" />
      {error ? (
        <p className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>
      ) : text === null ? (
        <Spinner text="Cinnabot está leyendo tu letra…" />
      ) : (
        <>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(12, Math.max(4, text.split("\n").length + 1))} className="input-soft w-full px-3.5 py-3 text-[14px] font-semibold leading-relaxed" aria-label="Texto leído" />
          <p className="mt-1.5 text-[11px] font-semibold opacity-55">Puedes corregirlo antes de pegarlo.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                onInsert(text);
                onClose();
              }}
              className="cursor-pointer rounded-2xl bg-sky-500 px-4 py-2.5 text-[13px] font-extrabold text-white"
            >
              Pegar como texto
            </button>
            <button type="button" onClick={() => navigator.clipboard?.writeText(text)} className="cursor-pointer rounded-2xl bg-slate-100 px-4 py-2.5 text-[13px] font-extrabold dark:bg-white/10">
              Copiar
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

/* ------------------------------ archivo de la biblioteca ------------------------------ */
export interface LibDoc {
  id: string;
  nombre: string;
  tipo: string;
  size: number;
  materia: string;
}
export const libUrl = (d: { id: string; nombre: string }) => `/api/biblioteca/archivo/${d.id}/${encodeURIComponent(d.nombre)}`;

export function BibliotecaPicker({ onClose, onPick }: { onClose: () => void; onPick: (d: LibDoc) => void }) {
  const [docs, setDocs] = React.useState<LibDoc[] | null>(null);
  const [error, setError] = React.useState("");
  const [q, setQ] = React.useState("");
  const [pasando, setPasando] = React.useState("");
  React.useEffect(() => {
    fetch("/api/biblioteca")
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error((await r.json().catch(() => ({}))).error || `Error ${r.status}`))))
      .then((j) => {
        const all: (LibDoc & { desde?: string })[] = j.docs || [];
        const ids = new Set(all.map((d) => d.id));
        // PDF, imágenes y Word (el Word se adjunta como su versión en PDF); sin repetir la versión PDF de un Word
        setDocs(all.filter((d) => (/^application\/pdf|^image\//.test(d.tipo) || esWord(d)) && !(d.desde && ids.has(d.desde))));
      })
      .catch((e) => setError(e.message));
  }, []);
  const elegir = (d: LibDoc) => {
    if (!esWord(d)) return onPick(d);
    setPasando(d.id);
    pdfDeWord(d as any)
      .then((pdf) => onPick(pdf as LibDoc))
      .catch((e) => setError(e.message))
      .finally(() => setPasando(""));
  };
  const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const list = (docs || []).filter((d) => !q || n(`${d.nombre} ${d.materia}`).includes(n(q)));
  return (
    <Modal title="📚 Adjuntar archivo de la biblioteca" onClose={onClose}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar un PDF, Word o imagen…" className="input-soft mb-3 w-full px-3.5 py-2.5 text-[13px] font-semibold" aria-label="Buscar en la biblioteca" />
      {error ? (
        <p className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>
      ) : !docs ? (
        <Spinner text="Abriendo la biblioteca…" />
      ) : !list.length ? (
        <p className="py-6 text-center text-[13px] font-semibold opacity-60">{docs.length ? "Nada con ese nombre." : "La biblioteca no tiene PDF, Word ni imágenes todavía. Súbelos en Apps → Biblioteca de documentos."}</p>
      ) : (
        <div className="space-y-1.5">
          {list.map((d) => (
            <button key={d.id} type="button" disabled={!!pasando} onClick={() => elegir(d)} className="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-sky-50 dark:hover:bg-white/10" data-lib-doc={d.nombre}>
              <span className="text-2xl" aria-hidden>
                {d.tipo.startsWith("image/") ? "🖼️" : esWord(d) ? "📘" : "📕"}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-extrabold">{d.nombre}</span>
                {pasando === d.id && <span className="block text-[11px] font-bold text-sky-600">Pasando el Word a PDF…</span>}
                <span className="block text-[11px] font-semibold opacity-55">
                  {[d.materia, d.size >= 1e6 ? `${(d.size / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(d.size / 1e3))} KB`].filter(Boolean).join(" · ")}
                </span>
              </span>
              <Icon name="add_circle" className="!text-[20px] text-sky-500" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
