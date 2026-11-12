/**
 * Cuadernos: biblioteca de materias → apuntes → tablero para escribir y dibujar (tipo GoodNotes).
 * Todo se guarda en la nube compartida (lo ven Ale y Sophia) y entra en los respaldos.
 */
import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { deletePagina, fechaCorta, loadIndice, loadPagina, mutateIndice, uid, type Adjunto, type Apunte, type Fondo, type Indice, type Item, type Materia } from "../shared/cuadernos";
import { fileToCanvas, iconFromFile, uploadCanvas } from "../lib/cuadernoDraw";
import { MiniPagina } from "./cuaderno/Pagina";
import { toast } from "../lib/toast";
import { BibliotecaPicker, Icon, Modal } from "./cuaderno/Dialogos";

const Editor = React.lazy(() => import("./cuaderno/Editor"));
const ease = [0.22, 1, 0.36, 1] as const;
const EMOJIS = ["📓", "🫀", "🧠", "🫁", "🦴", "🧬", "🔬", "💊", "🩺", "🧪", "🦠", "🩸", "👶", "🧫", "🦷", "👁️", "🧮", "📐", "📖", "✏️", "🌸", "⭐", "☁️", "🐾", "🎀", "🍓", "🌙", "🔥", "💡", "🗂️"];
const COLORES = ["#4db6f2", "#ff8fc3", "#a78bfa", "#34d399", "#fbbf24", "#fb7185", "#22d3ee", "#f97316"];
const LS = "cuad.indice";
const fmtFecha = (iso: string) => {
  const d = new Date(iso);
  return isNaN(+d) ? "" : d.toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
};

function MateriaIcon({ m, size = 56 }: { m: Pick<Materia, "icono" | "foto" | "color">; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-2xl shadow-sm" style={{ width: size, height: size, fontSize: size * 0.5, background: `linear-gradient(140deg, ${m.color}55, ${m.color}22)` }} aria-hidden>
      {m.foto ? <img src={m.foto} alt="" className="h-full w-full object-cover" /> : m.icono}
    </span>
  );
}

/* ------------------------------ portada de un apunte ------------------------------ */
const thumbs = new Map<string, Promise<Item[]>>();
/** La primera hoja (guardada en el dispositivo hasta que el apunte cambie). */
function primeraHoja(a: Apunte): Promise<Item[]> {
  const pid = a.paginas[0];
  const key = `cuad.mini.${pid}`;
  const mem = `${pid}|${a.actualizado}`;
  if (!thumbs.has(mem)) {
    thumbs.set(
      mem,
      (async () => {
        try {
          const c = JSON.parse(localStorage.getItem(key) || "null");
          if (c && c.v === a.actualizado && Array.isArray(c.items)) return c.items;
        } catch {}
        const { pagina } = await loadPagina(pid);
        try {
          localStorage.setItem(key, JSON.stringify({ v: a.actualizado, items: pagina.items }));
        } catch {}
        return pagina.items;
      })().catch(() => []),
    );
  }
  return thumbs.get(mem)!;
}

function Portada({ a, color }: { a: Apunte; color: string }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(0);
  const [h, setH] = React.useState(0);
  const [items, setItems] = React.useState<Item[] | null>(null);
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => (setW(el.clientWidth), setH(el.clientHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  React.useEffect(() => {
    if (a.portada || !a.paginas[0]) return;
    let alive = true;
    primeraHoja(a).then((it) => alive && setItems(it));
    return () => {
      alive = false;
    };
  }, [a.portada, a.paginas[0], a.actualizado]);
  return (
    <div ref={box} className="relative h-40 overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-inner dark:border-white/10" data-portada>
      {a.portada ? (
        <img src={a.portada} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : items === null ? (
        <div className="skeleton h-full w-full" />
      ) : items.length ? (
        w > 0 && <MiniPagina items={items} fondo={a.fondo} width={w} height={h} />
      ) : (
        <div className="grid h-full place-items-center text-[12px] font-bold text-slate-400" style={{ backgroundImage: "linear-gradient(to bottom, transparent 17px, #dbe6f3 17px, #dbe6f3 18px)", backgroundSize: "100% 18px" }}>
          Hoja en blanco ✏️
        </div>
      )}
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: color }} />
    </div>
  );
}

/* ------------------------------ foto de una página (para Discord) ------------------------------ */
/** /?cuaderno=<id>&foto=<n>: la hoja n a tamaño real, sola, para que Cloudflare le saque una foto. */
function FotoApunte({ a, n }: { a: Apunte; n: number }) {
  const [items, setItems] = React.useState<Item[] | null>(null);
  const [listo, setListo] = React.useState(false);
  const pid = a.paginas[Math.min(Math.max(1, n), a.paginas.length) - 1];
  React.useEffect(() => {
    loadPagina(pid)
      .then((r) => setItems(r.pagina.items))
      .catch(() => setItems([]));
  }, [pid]);
  React.useEffect(() => {
    if (!items) return;
    let alive = true;
    (async () => {
      await document.fonts?.ready;
      const imgs = [...document.querySelectorAll<HTMLImageElement>("[data-foto-apunte] img")];
      await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
      await new Promise((r) => setTimeout(r, 150));
      if (alive) setListo(true);
    })();
    return () => {
      alive = false;
    };
  }, [items]);
  return (
    <div className="fixed left-0 top-0 z-[9999] bg-white" style={{ width: 1000, height: 1414 }} data-foto-apunte {...(listo ? { "data-foto-listo": "" } : {})}>
      {items && <MiniPagina items={items.map((i) => (i.t === "i" ? { ...i, src: i.src } : i))} fondo={a.fondo} width={1000} height={1414} full />}
    </div>
  );
}

/* ------------------------------ crear / editar materia ------------------------------ */
function MateriaDialog({ inicial, onClose, onSave, onDelete }: { inicial?: Materia; onClose: () => void; onSave: (m: Omit<Materia, "id">) => void; onDelete?: () => void }) {
  const [nombre, setNombre] = React.useState(inicial?.nombre || "");
  const [icono, setIcono] = React.useState(inicial?.icono || "📓");
  const [foto, setFoto] = React.useState(inicial?.foto || "");
  const [color, setColor] = React.useState(inicial?.color || COLORES[0]);
  const [sure, setSure] = React.useState(false);
  const file = React.useRef<HTMLInputElement>(null);
  return (
    <Modal title={inicial ? "Editar materia" : "Nueva materia"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (nombre.trim()) onSave({ nombre: nombre.trim().slice(0, 50), icono, color, ...(foto ? { foto } : {}) });
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-3">
          <MateriaIcon m={{ icono, foto, color }} size={64} />
          <input autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre de la materia" className="input-soft min-w-0 flex-1 px-4 py-3 text-[15px] font-bold" aria-label="Nombre de la materia" />
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider opacity-50">Icono</p>
          <div className="flex flex-wrap gap-1">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => (setIcono(e), setFoto(""))} className={`grid h-10 w-10 cursor-pointer place-items-center rounded-xl text-xl ${!foto && icono === e ? "bg-sky-100 ring-2 ring-sky-400 dark:bg-sky-400/20" : "hover:bg-slate-100 dark:hover:bg-white/10"}`} aria-label={`Icono ${e}`}>
                {e}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => file.current?.click()} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-[12.5px] font-extrabold dark:bg-white/10">
              <Icon name="add_photo_alternate" className="!text-[18px]" /> {foto ? "Cambiar foto" : "Subir icono o foto"}
            </button>
            {foto && (
              <button type="button" onClick={() => setFoto("")} className="cursor-pointer text-[12px] font-bold underline opacity-60">
                Quitar foto
              </button>
            )}
            <input
              ref={file}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  setFoto(await iconFromFile(f));
                } catch {
                  toast.error("No pude abrir esa imagen");
                }
              }}
            />
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider opacity-50">Color</p>
          <div className="flex flex-wrap gap-2">
            {COLORES.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} className="h-8 w-8 cursor-pointer rounded-full" style={{ background: c, boxShadow: color === c ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : "none" }} aria-label={`Color ${c}`} />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <button disabled={!nombre.trim()} className="flex-1 cursor-pointer rounded-2xl bg-gradient-to-r from-sky-400 to-pink-400 px-4 py-3 text-[14px] font-extrabold text-white shadow disabled:opacity-40">
            {inicial ? "Guardar" : "Crear materia"}
          </button>
          {onDelete &&
            (sure ? (
              <button type="button" onClick={onDelete} className="cursor-pointer rounded-2xl bg-rose-500 px-4 py-3 text-[13px] font-extrabold text-white">
                Sí, borrar con sus apuntes
              </button>
            ) : (
              <button type="button" onClick={() => setSure(true)} className="grid h-12 w-12 cursor-pointer place-items-center rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-400/10" aria-label="Eliminar materia" title="Eliminar materia">
                <Icon name="delete" className="!text-[20px]" />
              </button>
            ))}
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ crear apunte ------------------------------ */
function ApunteDialog({ onClose, onCreate }: { onClose: () => void; onCreate: (a: { titulo: string; fondo: Fondo; adjuntos: Adjunto[] }) => void }) {
  const hoy = fechaCorta();
  const [titulo, setTitulo] = React.useState("");
  const [fondo, setFondo] = React.useState<Fondo>("lineas");
  const [adjuntos, setAdjuntos] = React.useState<Adjunto[]>([]);
  const [picker, setPicker] = React.useState(false);
  return (
    <>
      <Modal title="Nuevo apunte" onClose={onClose}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreate({ titulo: titulo.trim().slice(0, 90) || hoy, fondo, adjuntos });
          }}
          className="space-y-4"
        >
          <div>
            <input autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={`Nombre (si lo dejas vacío: ${hoy})`} className="input-soft w-full px-4 py-3 text-[15px] font-bold" aria-label="Nombre del apunte" />
            <button type="button" onClick={() => setTitulo(hoy)} className="mt-2 flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-[12px] font-extrabold dark:bg-white/10">
              <Icon name="event" className="!text-[16px]" /> Usar la fecha de hoy ({hoy})
            </button>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider opacity-50">Papel</p>
            <div className="grid grid-cols-4 gap-1.5">
              {(["lineas", "cuadros", "puntos", "liso"] as Fondo[]).map((f) => (
                <button key={f} type="button" onClick={() => setFondo(f)} className={`cursor-pointer rounded-xl px-1 py-2.5 text-[12px] font-extrabold capitalize ${fondo === f ? "bg-sky-500 text-white" : "bg-slate-100 dark:bg-white/10"}`}>
                  {f === "lineas" ? "Líneas" : f}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-black uppercase tracking-wider opacity-50">PDF para tener al lado (opcional)</p>
            {adjuntos.map((a) => (
              <div key={a.id} className="mb-1.5 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-[12.5px] font-bold dark:bg-white/5">
                📕 <span className="min-w-0 flex-1 truncate">{a.nombre}</span>
                <button type="button" onClick={() => setAdjuntos(adjuntos.filter((x) => x.id !== a.id))} className="cursor-pointer opacity-60" aria-label="Quitar">
                  ✕
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setPicker(true)} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-[12.5px] font-extrabold dark:bg-white/10">
              <Icon name="attach_file" className="!text-[17px]" /> Adjuntar archivo de la biblioteca
            </button>
          </div>
          <button className="w-full cursor-pointer rounded-2xl bg-gradient-to-r from-sky-400 to-pink-400 px-4 py-3 text-[14px] font-extrabold text-white shadow">Crear y abrir</button>
        </form>
      </Modal>
      <AnimatePresence>
        {picker && (
          <BibliotecaPicker
            onClose={() => setPicker(false)}
            onPick={(d) => {
              setPicker(false);
              if (!d.tipo.startsWith("application/pdf")) return toast.info("Aquí se adjuntan PDF. Las imágenes las pegas dentro del apunte.");
              setAdjuntos((l) => [...l.filter((x) => x.id !== d.id), { id: d.id, nombre: d.nombre }]);
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

/* ------------------------------ sección ------------------------------ */
export function Cuadernos() {
  const [ix, setIx] = React.useState<Indice | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(LS) || "null");
    } catch {
      return null;
    }
  });
  const [error, setError] = React.useState("");
  const [fresh, setFresh] = React.useState(false);
  const [materiaId, setMateriaId] = React.useState<string | null>(null);
  const [abierto, setAbierto] = React.useState<string | null>(null);
  const [dlgMateria, setDlgMateria] = React.useState<Materia | "nueva" | null>(null);
  const [dlgApunte, setDlgApunte] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [delId, setDelId] = React.useState<string | null>(null);
  const [portadaMenu, setPortadaMenu] = React.useState<string | null>(null);
  const portadaFor = React.useRef<Apunte | null>(null);
  const portadaFile = React.useRef<HTMLInputElement>(null);

  const put = React.useCallback((n: Indice) => {
    setIx(n);
    try {
      localStorage.setItem(LS, JSON.stringify(n));
    } catch {}
  }, []);
  const load = React.useCallback(() => {
    loadIndice()
      .then((n) => (put(n), setError(""), setFresh(true)))
      .catch((e) => setError(e.message || "Sin conexión"));
  }, [put]);
  // Enlace directo a un apunte (por ejemplo, desde Discord): /?cuaderno=<id>
  const deep = React.useRef(typeof location !== "undefined" ? new URLSearchParams(location.search).get("cuaderno") : null);
  const [foto, setFoto] = React.useState<{ id: string; n: number } | null>(() => {
    const q = typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
    return q?.get("cuaderno") && q.get("foto") ? { id: q.get("cuaderno")!, n: Number(q.get("foto")) || 1 } : null;
  });
  React.useEffect(() => {
    const want = deep.current;
    if (!want || !ix || foto) return;
    const a = ix.apuntes.find((x) => x.id === want);
    if (!a && !fresh) return; // puede que la copia guardada en el dispositivo sea vieja: se espera la de la nube
    deep.current = null;
    try {
      const u = new URL(location.href);
      u.searchParams.delete("cuaderno");
      history.replaceState(history.state, "", u.pathname + u.search);
    } catch {}
    if (a) {
      setMateriaId(a.materiaId);
      setAbierto(a.id);
    } else toast.info("No encontré ese apunte (¿lo borraron?).");
  }, [ix, fresh, foto]);

  React.useEffect(() => {
    load();
    const iv = setInterval(() => !document.hidden && load(), 30000);
    return () => clearInterval(iv);
  }, [load]);

  const change = async (fn: (ix: Indice) => void, okMsg?: string) => {
    try {
      put(await mutateIndice(fn));
      if (okMsg) toast.success(okMsg);
      return true;
    } catch (e: any) {
      toast.error("No se pudo guardar en la nube: " + (e.message || "sin conexión"));
      return false;
    }
  };

  const materias = ix?.materias || [];
  const apuntes = ix?.apuntes || [];
  const materia = materias.find((m) => m.id === materiaId) || null;
  const nota = apuntes.find((a) => a.id === abierto) || null;
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const lista = apuntes.filter((a) => a.materiaId === materiaId && (!q || norm(`${a.titulo} ${a.vista || ""}`).includes(norm(q)))).sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  const recientes = [...apuntes].sort((a, b) => b.actualizado.localeCompare(a.actualizado)).slice(0, 4);

  const saveMateria = async (data: Omit<Materia, "id">) => {
    const editing = dlgMateria !== "nueva" ? dlgMateria : null;
    setDlgMateria(null);
    await change((i) => {
      if (editing) {
        const m = i.materias.find((x) => x.id === editing.id);
        if (m) (Object.assign(m, data), !data.foto && delete m.foto);
      } else i.materias.push({ id: uid(), ...data });
    }, editing ? undefined : `📚 «${data.nombre}» creada`);
  };
  const deleteMateria = async (m: Materia) => {
    setDlgMateria(null);
    setMateriaId(null);
    const pages = apuntes.filter((a) => a.materiaId === m.id).flatMap((a) => a.paginas);
    if (await change((i) => ((i.materias = i.materias.filter((x) => x.id !== m.id)), (i.apuntes = i.apuntes.filter((a) => a.materiaId !== m.id))), `Se eliminó «${m.nombre}»`)) pages.forEach(deletePagina);
  };
  const createApunte = async (d: { titulo: string; fondo: Fondo; adjuntos: Adjunto[] }) => {
    if (!materia) return;
    setDlgApunte(false);
    const now = new Date().toISOString();
    const a: Apunte = { id: uid(), materiaId: materia.id, titulo: d.titulo, creado: now, actualizado: now, paginas: [uid()], fondo: d.fondo, adjuntos: d.adjuntos };
    if (await change((i) => void i.apuntes.push(a))) setAbierto(a.id);
  };
  const setPortada = async (a: Apunte, url: string | undefined) => {
    await change((i) => {
      const x = i.apuntes.find((y) => y.id === a.id);
      if (!x) return;
      if (url) x.portada = url;
      else delete x.portada;
    }, url ? "🖼️ Portada cambiada" : "Ahora se ve la primera hoja");
  };
  const deleteApunte = async (a: Apunte) => {
    setDelId(null);
    if (await change((i) => void (i.apuntes = i.apuntes.filter((x) => x.id !== a.id)), `Se eliminó «${a.titulo}»`)) a.paginas.forEach(deletePagina);
  };

  const apunteCard = (a: Apunte, i: number, conMateria = false) => {
    const m = materias.find((x) => x.id === a.materiaId);
    return (
      <motion.article key={a.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.35, delay: Math.min(i, 8) * 0.03, ease }} className="materia-card group flex flex-col gap-2 p-4" data-apunte={a.titulo}>
        <button type="button" onClick={() => setAbierto(a.id)} className="flex cursor-pointer flex-col gap-2 text-left" aria-label={`Abrir ${a.titulo}`}>
          <Portada a={a} color={m?.color || "#4db6f2"} />
          <h3 className="font-display line-clamp-2 text-[15px] font-bold leading-snug">{a.titulo}</h3>
        </button>
        <div className="mt-auto flex items-center gap-2 text-[11px] font-bold opacity-60">
          {conMateria && m && <span className="truncate">{m.icono} {m.nombre} ·</span>}
          <span className="whitespace-nowrap">{fmtFecha(a.actualizado)}</span>
          <span className="whitespace-nowrap">· {a.paginas.length} pág.</span>
          {a.adjuntos?.length > 0 && <span title="Tiene PDF adjunto">· 📎</span>}
          {!conMateria && delId !== a.id && (
            <span className="relative ml-auto">
              <button type="button" onClick={() => setPortadaMenu(portadaMenu === a.id ? null : a.id)} className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-white/10" aria-label={`Cambiar la portada de ${a.titulo}`} title="Cambiar portada">
                <Icon name="wallpaper" className="!text-[16px]" />
              </button>
              {portadaMenu === a.id && (
                <>
                  <span className="fixed inset-0 z-10" onClick={() => setPortadaMenu(null)} />
                  <span className="absolute bottom-full right-0 z-20 mb-1.5 flex w-52 flex-col rounded-2xl border border-slate-200 bg-white p-1.5 text-[12.5px] font-bold text-slate-700 opacity-100 shadow-2xl dark:border-white/10 dark:bg-slate-900 dark:text-slate-100" data-menu-portada>
                    <button type="button" onClick={() => (setPortadaMenu(null), portadaFor.current = a, portadaFile.current?.click())} className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-white/10">
                      <Icon name="add_photo_alternate" className="!text-[18px]" /> Poner una foto
                    </button>
                    <button type="button" disabled={!a.portada} onClick={() => (setPortadaMenu(null), setPortada(a, undefined))} className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-white/10">
                      <Icon name="description" className="!text-[18px]" /> Mostrar la primera hoja
                    </button>
                  </span>
                </>
              )}
            </span>
          )}
          {!conMateria &&
            (delId === a.id ? (
              <span className="ml-auto flex items-center gap-1.5 opacity-100">
                ¿Borrar?
                <button type="button" onClick={() => deleteApunte(a)} className="cursor-pointer rounded-full bg-rose-500 px-2.5 py-0.5 text-white">
                  Sí
                </button>
                <button type="button" onClick={() => setDelId(null)} className="cursor-pointer rounded-full bg-slate-200 px-2.5 py-0.5 text-slate-700">
                  No
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setDelId(a.id)} className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-white/10" aria-label={`Eliminar ${a.titulo}`} title="Eliminar apunte">
                <Icon name="delete" className="!text-[16px]" />
              </button>
            ))}
        </div>
      </motion.article>
    );
  };

  const fotoApunte = foto && ix ? ix.apuntes.find((x) => x.id === foto.id) : null;
  if (foto && fotoApunte) return <FotoApunte a={fotoApunte} n={foto.n} />;
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="space-y-5" data-cuadernos>
      <div className="liquid-glass relative overflow-hidden px-5 py-6 sm:px-7" style={{ isolation: "isolate" }}>
        <div className="lib-aurora" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4">
          {materia ? (
            <>
              <button type="button" onClick={() => (setMateriaId(null), setQ(""))} className="glass-pill-btn grid h-10 w-10 cursor-pointer place-items-center rounded-full" aria-label="Volver a las materias">
                <Icon name="arrow_back" className="!text-[19px]" />
              </button>
              <MateriaIcon m={materia} />
              <div className="min-w-0 flex-1">
                <span className="text-[10.5px] font-black uppercase tracking-[.18em] opacity-50">Cuaderno</span>
                <h1 className="font-display truncate text-2xl font-bold tracking-tight sm:text-3xl">{materia.nombre}</h1>
              </div>
              <button type="button" onClick={() => setDlgMateria(materia)} className="glass-pill-btn flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[12.5px] font-extrabold">
                <Icon name="tune" className="!text-[18px]" /> Editar
              </button>
              <button type="button" onClick={() => setDlgApunte(true)} className="flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] px-5 text-[13.5px] font-extrabold text-white shadow-md" data-nuevo-apunte>
                <Icon name="add" className="!text-[19px]" /> Nuevo apunte
              </button>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1 space-y-1">
                <span className="text-[10.5px] font-black uppercase tracking-[.18em] opacity-50">Escribe y dibuja</span>
                <h1 className="font-display text-3xl font-bold tracking-tight">
                  <span className="lib-gradient-text">Cuadernos</span> ✏️
                </h1>
                <p className="max-w-xl text-[13px] font-semibold opacity-70">Tus apuntes por materia: escribe, dibuja con lápiz, pega imágenes y recortes de tus PDF. Se guardan solos y los ven los dos.</p>
              </div>
              <button type="button" onClick={() => setDlgMateria("nueva")} className="flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] px-5 text-[13.5px] font-extrabold text-white shadow-md" data-nueva-materia>
                <Icon name="add" className="!text-[19px]" /> Nueva materia
              </button>
            </>
          )}
        </div>
        {materia && apuntes.some((a) => a.materiaId === materia.id) && (
          <div className="relative mt-4 max-w-md">
            <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en estos apuntes…" className="input-soft w-full py-2.5 pl-12 pr-4 text-[13.5px] font-semibold" aria-label="Buscar apuntes" />
          </div>
        )}
      </div>

      {error && !ix && (
        <div className="materia-card space-y-3 p-6" role="alert">
          <p className="font-display text-lg font-bold">☁️ No pude abrir los cuadernos</p>
          <p className="text-[13px] font-semibold opacity-75">{error}</p>
          <button type="button" onClick={load} className="glass-pill-btn cursor-pointer rounded-full px-4 py-2 text-[12.5px] font-extrabold">
            Reintentar
          </button>
        </div>
      )}
      {!ix && !error && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="materia-card skeleton h-36" />
          ))}
        </div>
      )}

      {ix && !materia && (
        <>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,210px),1fr))] gap-4">
            <AnimatePresence>
              {materias.map((m, i) => {
                const n = apuntes.filter((a) => a.materiaId === m.id).length;
                return (
                  <motion.button key={m.id} layout type="button" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.4, delay: Math.min(i, 10) * 0.035, ease }} onClick={() => setMateriaId(m.id)} className="materia-card group flex cursor-pointer flex-col items-start gap-3 p-5 text-left" data-materia={m.nombre}>
                    <span className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <MateriaIcon m={m} size={60} />
                    </span>
                    <span className="min-w-0">
                      <span className="font-display line-clamp-2 block text-[16px] font-bold leading-snug">{m.nombre}</span>
                      <span className="text-[11.5px] font-bold opacity-55">
                        {n} apunte{n === 1 ? "" : "s"}
                      </span>
                    </span>
                    <span className="mt-auto h-1 w-10 rounded-full" style={{ background: m.color }} />
                  </motion.button>
                );
              })}
            </AnimatePresence>
            <button type="button" onClick={() => setDlgMateria("nueva")} className="materia-card grid min-h-36 cursor-pointer place-items-center border-2 border-dashed border-sky-300/60 p-5 text-center text-[13px] font-extrabold text-sky-600 dark:text-sky-200">
              <span>
                <span className="mb-1 block text-3xl">＋</span>
                {materias.length ? "Otra materia" : "Crea tu primera materia"}
              </span>
            </button>
          </div>
          {recientes.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display flex items-center gap-2 text-lg font-bold">
                <Icon name="history" className="!text-[20px] opacity-60" /> Últimos apuntes
              </h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4">
                {recientes.map((a, i) => apunteCard(a, i, true))}
              </div>
            </div>
          )}
        </>
      )}

      {ix && materia && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4">
          <AnimatePresence>
            {lista.map((a, i) => apunteCard(a, i))}
          </AnimatePresence>
          {!lista.length && (
            <button type="button" onClick={() => setDlgApunte(true)} className="materia-card col-span-full cursor-pointer space-y-2 border-2 border-dashed border-sky-300/60 p-10 text-center">
              <p className="text-5xl">📝</p>
              <p className="font-display text-lg font-bold">{q ? "Ningún apunte con ese nombre" : "Todavía no hay apuntes aquí"}</p>
              {!q && <p className="text-[13px] font-semibold opacity-70">Toca para crear el primero.</p>}
            </button>
          )}
        </div>
      )}

      <input
        ref={portadaFile}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          const a = portadaFor.current;
          if (!f || !a) return;
          try {
            toast.info("Subiendo la portada…");
            setPortada(a, (await uploadCanvas(await fileToCanvas(f, 900))).src);
          } catch (err: any) {
            toast.error(err.message || "No se pudo subir la foto");
          }
        }}
      />
      <AnimatePresence>
        {dlgMateria && <MateriaDialog inicial={dlgMateria === "nueva" ? undefined : dlgMateria} onClose={() => setDlgMateria(null)} onSave={saveMateria} onDelete={dlgMateria !== "nueva" ? () => deleteMateria(dlgMateria) : undefined} />}
        {dlgApunte && <ApunteDialog onClose={() => setDlgApunte(false)} onCreate={createApunte} />}
      </AnimatePresence>
      {nota && (
        <React.Suspense fallback={<div className="fixed inset-0 z-[550] grid place-items-center bg-[#e6edf5] text-[13px] font-bold dark:bg-[#141a24]">Abriendo el apunte…</div>}>
          <Editor key={nota.id} apunte={nota} materia={materias.find((m) => m.id === nota.materiaId) || { id: "", nombre: "Apuntes", icono: "📓", color: "#4db6f2" }} onClose={() => (setAbierto(null), load())} onIndice={put} />
        </React.Suspense>
      )}
    </motion.div>
  );
}

export default Cuadernos;
