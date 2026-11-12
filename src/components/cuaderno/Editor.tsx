/**
 * El tablero de un apunte (pantalla completa): escribir, dibujar con lápiz, figuras, resaltar,
 * pegar imágenes y recortes de PDF, y pedirle a la IA que lea la letra o busque una imagen de ejemplo.
 */
import React from "react";
import { AnimatePresence } from "motion/react";
import { PAGE_H, PAGE_W, deletePagina, loadPagina, mutateIndice, paginaVersion, savePagina, textoDePagina, uid, type Apunte, type Fondo, type Imagen, type Indice, type Item, type Materia, type Texto } from "../../shared/cuadernos";
import { boxOf, fileToCanvas, moved, notePng, strokesToPng, unionBox, uploadCanvas } from "../../lib/cuadernoDraw";
import { toast } from "../../lib/toast";
import { Pagina, type Tool, type UI } from "./Pagina";
import { BibliotecaPicker, Icon, ImagenEjemploDialog, LeerLetraDialog, libUrl, type LibDoc } from "./Dialogos";

const PdfPanel = React.lazy(() => import("./PdfPanel").then((m) => ({ default: m.PdfPanel })));
const CinnabotPanel = React.lazy(() => import("./CinnabotPanel"));

const COLORS = ["#1f2937", "#ef4444", "#f97316", "#16a34a", "#0ea5e9", "#6366f1", "#ec4899"];
const HL = ["#fde047", "#86efac", "#f9a8d4", "#93c5fd", "#fdba74"];
const WIDTHS = [2, 4, 7];
const FONDOS: [Fondo, string][] = [["lineas", "Líneas"], ["cuadros", "Cuadros"], ["puntos", "Puntos"], ["liso", "Liso"]];
const cacheKey = (id: string) => `cuad.p.${id}`;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const keep = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault(); // no quitarle el cursor al texto

type Status = "ok" | "pending" | "saving" | "error";

function TB({ on, title, onClick, children, disabled, wide }: { on?: boolean; title: string; onClick: () => void; children: React.ReactNode; disabled?: boolean; wide?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={on}
      disabled={disabled}
      onPointerDown={keep}
      onClick={onClick}
      className={`grid h-10 shrink-0 cursor-pointer place-items-center rounded-xl text-[12px] font-extrabold transition disabled:cursor-default disabled:opacity-30 ${wide ? "px-3" : "w-10"} ${
        on ? "bg-sky-500 text-white shadow-md" : "text-slate-600 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
const Sep = () => <span className="mx-1 h-6 w-px shrink-0 bg-slate-200 dark:bg-white/15" />;

export function Editor({ apunte, materia, onClose, onIndice }: { apunte: Apunte; materia: Materia; onClose: () => void; onIndice: (ix: Indice) => void }) {
  const [note, setNote] = React.useState(apunte);
  const noteRef = React.useRef(note);
  noteRef.current = note;
  const [pages, setPages] = React.useState<Record<string, Item[]>>({});
  const pagesRef = React.useRef(pages);
  const [loaded, setLoaded] = React.useState<Record<string, boolean>>({});
  const versions = React.useRef<Record<string, string>>({});
  const dirty = React.useRef(new Set<string>());
  const [status, setStatus] = React.useState<Status>("ok");
  const saveTimer = React.useRef<number>(0);
  const indexDue = React.useRef(false);
  const undo = React.useRef<{ pageId: string; items: Item[] }[]>([]);
  const redo = React.useRef<{ pageId: string; items: Item[] }[]>([]);
  const [, bump] = React.useReducer((n: number) => n + 1, 0);

  const [tool, setToolState] = React.useState<Tool>("txt");
  const [color, setColor] = React.useState(COLORS[0]);
  const [hlColor, setHlColor] = React.useState(HL[0]);
  const [width, setWidth] = React.useState(WIDTHS[0]);
  const [fingerDraws, setFingerDraws] = React.useState(true);
  const penSeen = React.useRef(false);
  const ui = React.useRef<UI>({ tool, color, width, hlColor, fingerDraws });
  ui.current = { tool, color, width, hlColor, fingerDraws };

  const [sel, setSel] = React.useState<{ pageId: string; ids: string[] } | null>(null);
  const [editing, setEditing] = React.useState<{ pageId: string; id: string } | null>(null);
  const textEls = React.useRef(new Map<string, HTMLElement>());
  const scroller = React.useRef<HTMLDivElement>(null);
  const [fit, setFit] = React.useState(0.8);
  const [zoom, setZoom] = React.useState(1);
  const scale = fit * zoom;
  const [wideScreen, setWideScreen] = React.useState(true);

  const [menu, setMenu] = React.useState(false);
  const [picker, setPicker] = React.useState(false);
  // al lado de las hojas: el PDF adjunto o Cinnabot
  const [side, setSide] = React.useState<"pdf" | "bot" | null>(null);
  const pdfOpen = side === "pdf";
  const setPdfOpen = (v: boolean) => setSide(v ? "pdf" : null);
  const [adj, setAdj] = React.useState(apunte.adjuntos[0]?.id || "");
  const [ejemplo, setEjemplo] = React.useState<string | null>(null);
  const [leer, setLeer] = React.useState<{ png: string; pageId: string; y: number } | null>(null);
  const [busy, setBusy] = React.useState("");
  const [confirmDel, setConfirmDel] = React.useState(false);
  const fileInput = React.useRef<HTMLInputElement>(null);

  /* ------------------------------ guardar ------------------------------ */
  const touchIndex = React.useCallback(async () => {
    indexDue.current = false;
    const n = noteRef.current;
    const first = pagesRef.current[n.paginas[0]];
    const vista = first ? textoDePagina({ items: first }).slice(0, 140) : n.vista;
    try {
      onIndice(await mutateIndice((ix) => {
        const a = ix.apuntes.find((x) => x.id === n.id);
        if (a) (a.actualizado = new Date().toISOString()), (a.vista = vista);
      }));
    } catch {}
  }, [onIndice]);

  /** Ids que este tablero ya conoce en cada página (lo que no conoce y aparece en la nube es nuevo de otro lado). */
  const known = React.useRef(new Map<string, Set<string>>());
  const remember = (pageId: string, items: Item[]) => {
    const k = known.current.get(pageId) || new Set<string>();
    items.forEach((i) => k.add(i.id));
    known.current.set(pageId, k);
  };
  const flush = React.useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    if (!dirty.current.size) return true;
    setStatus("saving");
    let ok = true;
    for (const id of [...dirty.current]) {
      let items = pagesRef.current[id];
      if (!items) continue;
      try {
        // ¿alguien agregó algo mientras tanto (Discord, el otro dispositivo)? se junta, no se pisa
        const v = versions.current[id] ? await paginaVersion(id).catch(() => "") : "";
        if (v && v !== versions.current[id]) {
          const remote = await loadPagina(id);
          const k = known.current.get(id) || new Set<string>();
          const extra = remote.pagina.items.filter((i) => !k.has(i.id));
          if (extra.length) {
            items = [...pagesRef.current[id], ...extra];
            pagesRef.current = { ...pagesRef.current, [id]: items };
            setPages(pagesRef.current);
            remember(id, extra);
          }
        }
        dirty.current.delete(id);
        versions.current[id] = await savePagina(id, { items });
        if (!dirty.current.has(id)) try { localStorage.removeItem(cacheKey(id)); } catch {}
      } catch (e: any) {
        dirty.current.add(id);
        ok = false;
        if (/muy llena/.test(e?.message || "")) toast.error(e.message);
      }
    }
    setStatus(ok ? (dirty.current.size ? "pending" : "ok") : "error");
    if (!ok) saveTimer.current = window.setTimeout(flush, 8000);
    else indexDue.current = true;
    return ok;
  }, []);

  /** Cambia una página sin marcarla para guardar (la caja de texto vacía del principio). */
  const setItemsQuiet = (pageId: string, items: Item[]) => {
    pagesRef.current = { ...pagesRef.current, [pageId]: items };
    setPages(pagesRef.current);
  };
  const setItems = React.useCallback((pageId: string, items: Item[]) => {
    remember(pageId, items);
    pagesRef.current = { ...pagesRef.current, [pageId]: items };
    setPages(pagesRef.current);
    dirty.current.add(pageId);
    try { localStorage.setItem(cacheKey(pageId), JSON.stringify(items)); } catch {}
    setStatus((s) => (s === "saving" ? s : "pending"));
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flush, 1400);
  }, [flush]);

  const apply = React.useCallback((pageId: string, items: Item[], history?: Item[] | false) => {
    if (history !== false) {
      undo.current.push({ pageId, items: history ?? pagesRef.current[pageId] ?? [] });
      if (undo.current.length > 80) undo.current.shift();
      redo.current = [];
      bump();
    }
    setItems(pageId, items);
  }, [setItems]);

  const step = (from: typeof undo, to: typeof undo) => {
    const u = from.current.pop();
    if (!u) return;
    to.current.push({ pageId: u.pageId, items: pagesRef.current[u.pageId] || [] });
    setSel(null);
    setItems(u.pageId, u.items);
    bump();
  };

  /* ------------------------------ cargar y mantenerse al día ------------------------------ */
  const asked = React.useRef(new Set<string>());
  const loadPage = React.useCallback(async (id: string) => {
    if (asked.current.has(id)) return; // cada página se pide una sola vez (si no, la 2.ª respuesta pisaría lo recién escrito)
    asked.current.add(id);
    let local: Item[] | null = null;
    try { local = JSON.parse(localStorage.getItem(cacheKey(id)) || "null"); } catch {}
    try {
      const r = await loadPagina(id);
      versions.current[id] = r.updatedAt;
      if (Array.isArray(local)) {
        pagesRef.current = { ...pagesRef.current, [id]: local }; // había cambios sin subir (se cortó internet): se recuperan
        dirty.current.add(id);
        saveTimer.current = window.setTimeout(flush, 800);
      } else pagesRef.current = { ...pagesRef.current, [id]: r.pagina.items };
      remember(id, r.pagina.items);
    } catch {
      pagesRef.current = { ...pagesRef.current, [id]: Array.isArray(local) ? local : [] };
      if (!Array.isArray(local)) toast.error("No pude abrir una página (¿sin internet?).");
    }
    setPages(pagesRef.current);
    setLoaded((l) => ({ ...l, [id]: true }));
  }, [flush]);

  React.useEffect(() => {
    apunte.paginas.forEach(loadPage);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Apunte recién creado: queda listo para escribir (como abrir una hoja nueva)
  const started = React.useRef(false);
  React.useEffect(() => {
    const first = note.paginas[0];
    if (started.current || !loaded[first]) return;
    started.current = true;
    if (note.paginas.length === 1 && !(pagesRef.current[first] || []).length) {
      const it: Texto = { id: uid(), t: "t", x: 70, y: 62, w: 860, html: "", fs: 20 };
      setItemsQuiet(first, [it]);
      setEditing({ pageId: first, id: it.id });
    } else setToolState("sel");
  }, [loaded, note.paginas]);

  React.useEffect(() => {
    // si la otra persona cambió una página (o se restauró un respaldo), se actualiza sola
    const iv = window.setInterval(async () => {
      if (document.hidden || editing) return;
      if (indexDue.current) touchIndex();
      for (const id of noteRef.current.paginas) {
        if (dirty.current.has(id) || !versions.current[id]) continue;
        const v = await paginaVersion(id).catch(() => "");
        if (v && v !== versions.current[id] && !dirty.current.has(id)) {
          const r = await loadPagina(id).catch(() => null);
          if (!r || dirty.current.has(id)) continue;
          versions.current[id] = r.updatedAt;
          pagesRef.current = { ...pagesRef.current, [id]: r.pagina.items };
          remember(id, r.pagina.items);
          setPages(pagesRef.current);
          undo.current = undo.current.filter((u) => u.pageId !== id);
          redo.current = redo.current.filter((u) => u.pageId !== id);
        }
      }
    }, 12000);
    const hide = () => document.hidden && flush();
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [editing, flush, touchIndex]);

  const close = async () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    await new Promise((r) => setTimeout(r, 30));
    setBusy("Guardando…");
    const ok = await flush();
    await touchIndex();
    if (!ok) toast.info("Sin conexión: tus cambios quedaron guardados en este dispositivo y se subirán al volver a abrir el apunte.");
    onClose();
  };

  /* ------------------------------ tamaño de la hoja ------------------------------ */
  React.useEffect(() => {
    const el = scroller.current!;
    const ro = new ResizeObserver(() => {
      setFit(Math.max(0.3, Math.min(1.15, (el.clientWidth - 28) / PAGE_W)));
      setWideScreen(window.innerWidth >= 1000 && window.innerWidth > window.innerHeight);
    });
    ro.observe(el);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      ro.disconnect();
      document.body.style.overflow = prev;
    };
  }, []);
  const onPan = React.useCallback((dx: number, dy: number) => scroller.current?.scrollBy(-dx, -dy), []);
  const onPinch = React.useCallback((f: number, cx: number, cy: number) => {
    setZoom((z) => {
      const nz = Math.max(0.5, Math.min(3, z * f));
      const el = scroller.current;
      if (el && nz !== z) {
        const r = el.getBoundingClientRect(), k = nz / z;
        requestAnimationFrame(() => {
          el.scrollLeft = (el.scrollLeft + cx - r.left) * k - (cx - r.left);
          el.scrollTop = (el.scrollTop + cy - r.top) * k - (cy - r.top);
        });
      }
      return nz;
    });
  }, []);
  const onPen = React.useCallback(() => {
    if (penSeen.current) return;
    penSeen.current = true;
    setFingerDraws(false); // con lápiz: el lápiz escribe y el dedo mueve la hoja (como GoodNotes)
    toast.info("✍️ Lápiz detectado: el lápiz escribe y con el dedo mueves la hoja.");
  }, []);

  /* ------------------------------ helpers ------------------------------ */
  const setTool = (t: Tool) => {
    if (t !== "txt") (document.activeElement as HTMLElement | null)?.blur?.();
    if (t !== "sel") setSel(null);
    setToolState(t);
  };
  /** La página que más se ve ahora y el centro de lo visible (en medidas de la hoja). */
  const where = () => {
    const sr = scroller.current!.getBoundingClientRect();
    let best = noteRef.current.paginas[0], bestV = -1, cx = PAGE_W / 2, cy = 300;
    for (const id of noteRef.current.paginas) {
      const el = scroller.current!.querySelector(`[data-pagina="${id}"]`);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const top = Math.max(r.top, sr.top), bot = Math.min(r.bottom, sr.bottom);
      if (bot - top > bestV) {
        bestV = bot - top;
        best = id;
        cx = ((Math.max(r.left, sr.left) + Math.min(r.right, sr.right)) / 2 - r.left) / scale;
        cy = ((top + bot) / 2 - r.top) / scale;
      }
    }
    return { pageId: best, cx, cy };
  };
  const insertImage = (img: { src: string; w: number; h: number; pie?: string }, circle = false) => {
    (document.activeElement as HTMLElement | null)?.blur?.(); // si estabas escribiendo, se cierra el texto
    const { pageId, cx, cy } = where();
    const w = Math.min(circle ? 300 : 460, img.w, PAGE_W - 100);
    const h = (w * img.h) / (img.w || 1);
    // si ya hay algo justo ahí (pegaste varias seguidas), se corre un poco para que no queden una encima de otra
    const here = (pagesRef.current[pageId] || []).filter((i) => i.t === "i" && Math.abs(i.x + i.w / 2 - cx) < 90 && Math.abs(i.y + i.h / 2 - cy) < 90).length;
    const ox = cx + here * 34, oy = cy + here * 34;
    const it: Imagen = { id: uid(), t: "i", x: Math.round(Math.max(20, Math.min(PAGE_W - w - 20, ox - w / 2))), y: Math.round(Math.max(20, Math.min(PAGE_H - h - 20, oy - h / 2))), w: Math.round(w), h: Math.round(h), src: img.src, ...(circle ? { clip: "e" as const } : {}), ...(img.pie ? { pie: img.pie } : {}) };
    apply(pageId, [...(pagesRef.current[pageId] || []), it]);
    setToolState("sel");
    setSel({ pageId, ids: [it.id] });
  };
  const addFiles = async (files: Blob[]) => {
    const imgs = files.filter((f) => f.type.startsWith("image/"));
    if (!imgs.length) return;
    setBusy("Subiendo imagen…");
    try {
      for (const f of imgs) insertImage(await uploadCanvas(await fileToCanvas(f)));
    } catch (e: any) {
      toast.error(e.message || "No se pudo subir la imagen");
    }
    setBusy("");
  };

  /* texto */
  const fmt = (cmd: string, val?: string) => {
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand(cmd, false, val);
  };
  const editingItem = editing ? ((pages[editing.pageId] || []).find((i) => i.id === editing.id) as Texto | undefined) : undefined;
  const boxFont = (d: number) => editing && editingItem && apply(editing.pageId, pagesRef.current[editing.pageId].map((i) => (i.id === editing.id ? { ...(i as Texto), fs: Math.max(13, Math.min(54, (i as Texto).fs + d)) } : i)), false);
  const askEjemplo = () => {
    let t = (getSelection()?.toString() || "").trim();
    if (!t && editing) t = textEls.current.get(editing.id)?.innerText.trim() || "";
    if (!t && sel) t = sel.ids.map((id) => textEls.current.get(id)?.innerText.trim() || "").filter(Boolean).join("\n");
    if (!t) t = textoDePagina({ items: pagesRef.current[where().pageId] || [] });
    if (!t) return toast.info("Escribe algo primero (o selecciona el texto que quieres ilustrar).");
    setEjemplo(t.slice(0, 1200));
  };
  const askLeer = () => {
    const pageId = sel?.pageId || where().pageId;
    const all = pagesRef.current[pageId] || [];
    const chosen = sel ? all.filter((i) => sel.ids.includes(i.id) && i.t === "s") : [];
    const use = chosen.length ? chosen : all.filter((i) => i.t === "s");
    const png = strokesToPng(use);
    if (!png) return toast.info("En esta página no hay nada escrito con lápiz todavía.");
    const b = unionBox(use.map((i) => boxOf(i)))!;
    setLeer({ png, pageId, y: b.y + b.h + 16 });
  };

  /* selección */
  const selItems = sel ? (pages[sel.pageId] || []).filter((i) => sel.ids.includes(i.id)) : [];
  const changeSel = (fn: (list: Item[], ids: string[]) => Item[]) => sel && apply(sel.pageId, fn(pagesRef.current[sel.pageId] || [], sel.ids));
  const delSel = () => {
    changeSel((l, ids) => l.filter((i) => !ids.includes(i.id)));
    setSel(null);
  };
  const dupSel = () => {
    if (!sel) return;
    const copies = selItems.map((i) => ({ ...moved(i, 24, 24), id: uid() }));
    apply(sel.pageId, [...(pagesRef.current[sel.pageId] || []), ...copies]);
    setSel({ pageId: sel.pageId, ids: copies.map((c) => c.id) });
  };
  const pickColor = (c: string) => {
    if (editing) return fmt("foreColor", c);
    if (tool === "hl") return setHlColor(c);
    setColor(c);
    if (sel && selItems.some((i) => i.t !== "t" && i.t !== "i")) changeSel((l, ids) => l.map((i) => (ids.includes(i.id) && i.t !== "t" && i.t !== "i" ? { ...i, c } : i)));
  };

  /* páginas, título, fondo, adjuntos */
  const patchNote = async (fn: (a: Apunte) => void) => {
    const next = { ...noteRef.current, paginas: [...noteRef.current.paginas], adjuntos: [...noteRef.current.adjuntos] };
    fn(next);
    setNote(next);
    noteRef.current = next;
    try {
      onIndice(await mutateIndice((ix) => {
        const a = ix.apuntes.find((x) => x.id === next.id);
        if (a) fn(a);
      }));
    } catch {
      toast.error("No se pudo guardar el cambio en la nube (¿sin internet?).");
    }
  };
  const addPage = async () => {
    const id = uid();
    pagesRef.current = { ...pagesRef.current, [id]: [] };
    setPages(pagesRef.current);
    setLoaded((l) => ({ ...l, [id]: true }));
    versions.current[id] = "";
    dirty.current.add(id);
    await patchNote((a) => void a.paginas.push(id));
    flush();
    requestAnimationFrame(() => scroller.current?.querySelector(`[data-pagina="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const delPage = async () => {
    const { pageId } = where();
    if (noteRef.current.paginas.length < 2) return;
    setConfirmDel(false);
    setMenu(false);
    dirty.current.delete(pageId);
    undo.current = undo.current.filter((u) => u.pageId !== pageId);
    redo.current = redo.current.filter((u) => u.pageId !== pageId);
    await patchNote((a) => void (a.paginas = a.paginas.filter((x) => x !== pageId)));
    deletePagina(pageId);
    try { localStorage.removeItem(cacheKey(pageId)); } catch {}
  };
  const pickLib = async (d: LibDoc) => {
    setPicker(false);
    if (d.tipo.startsWith("image/")) {
      setBusy("Pegando la imagen…");
      try {
        insertImage(await uploadCanvas(await fileToCanvas(await (await fetch(libUrl(d))).blob())));
      } catch (e: any) {
        toast.error(e.message || "No pude traer esa imagen");
      }
      return setBusy("");
    }
    if (!noteRef.current.adjuntos.some((a) => a.id === d.id)) await patchNote((a) => void (a.adjuntos = [...(a.adjuntos || []).filter((x) => x.id !== d.id), { id: d.id, nombre: d.nombre }]));
    setAdj(d.id);
    setPdfOpen(true);
  };
  const pegarPdf = async (c: HTMLCanvasElement, circle: boolean) => {
    setBusy("Pegando el recorte…");
    try {
      insertImage(await uploadCanvas(c), circle);
    } catch (e: any) {
      toast.error(e.message || "No se pudo pegar");
    }
    setBusy("");
  };

  /* teclado, pegar y soltar */
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t?.tagName || "");
      if (e.key === "Escape") {
        if (typing) return t.blur();
        if (sel) return setSel(null);
        return;
      }
      if (typing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") return e.preventDefault(), e.shiftKey ? step(redo, undo) : step(undo, redo);
      if (mod && e.key.toLowerCase() === "y") return e.preventDefault(), step(redo, undo);
      if (mod && e.key.toLowerCase() === "d" && sel) return e.preventDefault(), dupSel();
      if ((e.key === "Delete" || e.key === "Backspace") && sel) return e.preventDefault(), delSel();
      if (mod || e.altKey) return;
      const map: Record<string, Tool> = { v: "sel", t: "txt", p: "pen", l: "pen", h: "hl", r: "hl", e: "era", b: "era" };
      if (map[e.key.toLowerCase()]) setTool(map[e.key.toLowerCase()]);
    };
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) (e.preventDefault(), addFiles(files));
    };
    window.addEventListener("keydown", key);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("paste", paste);
    };
  });

  const onSelect = React.useCallback((pageId: string, ids: string[]) => setSel(ids.length ? { pageId, ids } : null), []);
  const onEdit = React.useCallback((pageId: string, id: string | null) => {
    if (id) {
      setToolState("txt");
      setSel(null);
      setEditing({ pageId, id });
    } else setEditing((e) => (e && e.pageId === pageId ? null : e));
  }, []);

  const palette = tool === "hl" && !editing ? HL : COLORS;
  const current = editing ? "" : tool === "hl" ? hlColor : color;
  const statusText: Record<Status, string> = { ok: "Guardado", pending: "Guardando…", saving: "Guardando…", error: "Sin conexión" };
  const hasStrokes = selItems.some((i) => i.t === "s");
  const oneImg = selItems.length === 1 && selItems[0].t === "i" ? (selItems[0] as Imagen) : null;

  return (
    <div className="fixed inset-0 z-[550] flex flex-col bg-[#e6edf5] text-slate-800 dark:bg-[#141a24] dark:text-slate-100" data-cuaderno-editor>
      {/* barra superior */}
      <div className="flex items-center gap-1.5 border-b border-slate-200/80 bg-white/95 px-2.5 py-1.5 dark:border-white/10 dark:bg-slate-900/95">
        <button type="button" onClick={close} className="flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-gradient-to-r from-sky-400 to-pink-400 pl-2 pr-3.5 text-[12.5px] font-extrabold text-white shadow" aria-label="Volver a los apuntes">
          <Icon name="chevron_left" className="!text-[20px]" />
          <span className="hidden sm:inline">Apuntes</span>
        </button>
        <span className="ml-1 hidden h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-xl text-lg sm:grid" style={{ background: materia.color + "33" }} aria-hidden>
          {materia.foto ? <img src={materia.foto} alt="" className="h-full w-full object-cover" /> : materia.icono}
        </span>
        <input
          defaultValue={note.titulo}
          key={note.id}
          onBlur={(e) => {
            const v = e.target.value.trim().slice(0, 90);
            if (v && v !== note.titulo) patchNote((a) => void (a.titulo = v));
            else e.target.value = note.titulo;
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="font-display min-w-0 flex-1 truncate rounded-lg bg-transparent px-2 py-1 text-[15px] font-bold outline-none focus:bg-slate-100 dark:focus:bg-white/10"
          aria-label="Nombre del apunte"
        />
        <span className={`hidden shrink-0 items-center gap-1 text-[11px] font-extrabold md:flex ${status === "error" ? "text-rose-500" : "opacity-55"}`} data-estado={status} aria-live="polite">
          <Icon name={status === "ok" ? "cloud_done" : status === "error" ? "cloud_off" : "cloud_sync"} className="!text-[16px]" />
          {statusText[status]}
        </span>
        <TB title="Deshacer (Ctrl+Z)" disabled={!undo.current.length} onClick={() => step(undo, redo)}>
          <Icon name="undo" className="!text-[20px]" />
        </TB>
        <TB title="Rehacer (Ctrl+Y)" disabled={!redo.current.length} onClick={() => step(redo, undo)}>
          <Icon name="redo" className="!text-[20px]" />
        </TB>
        <TB title="Alejar" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}>
          <Icon name="remove" className="!text-[19px]" />
        </TB>
        <button type="button" onClick={() => setZoom(1)} className="hidden w-11 shrink-0 cursor-pointer text-center text-[11px] font-extrabold tabular-nums opacity-70 sm:block" title="Volver al tamaño normal">
          {Math.round(zoom * 100)}%
        </button>
        <TB title="Acercar" onClick={() => setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)))}>
          <Icon name="add" className="!text-[19px]" />
        </TB>
        <div className="relative">
          <TB title="Más opciones" on={menu} onClick={() => (setMenu(!menu), setConfirmDel(false))}>
            <Icon name="more_vert" className="!text-[20px]" />
          </TB>
          {menu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
              <div className="absolute right-0 top-full z-20 mt-1.5 w-64 rounded-2xl border border-slate-200 bg-white p-2 text-[12.5px] font-bold shadow-2xl dark:border-white/10 dark:bg-slate-900">
                <p className="px-2 pb-1 pt-1 text-[10px] font-black uppercase tracking-wider opacity-50">Papel</p>
                <div className="grid grid-cols-4 gap-1 px-1 pb-2">
                  {FONDOS.map(([f, label]) => (
                    <button key={f} type="button" onClick={() => patchNote((a) => void (a.fondo = f))} className={`cursor-pointer rounded-xl px-1 py-2 text-[11px] font-extrabold ${note.fondo === f ? "bg-sky-500 text-white" : "bg-slate-100 dark:bg-white/10"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => (setMenu(false), addPage())} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-white/10">
                  <Icon name="note_add" className="!text-[18px]" /> Agregar página
                </button>
                {note.paginas.length > 1 &&
                  (confirmDel ? (
                    <div className="flex items-center gap-2 px-2.5 py-2">
                      <span className="flex-1">¿Borrar la página que ves?</span>
                      <button type="button" onClick={delPage} className="cursor-pointer rounded-full bg-rose-500 px-3 py-1 text-white">
                        Sí
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDel(true)} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-white/10">
                      <Icon name="delete" className="!text-[18px]" /> Eliminar esta página
                    </button>
                  ))}
                <button type="button" onClick={() => (setMenu(false), setFingerDraws(!fingerDraws))} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 hover:bg-slate-100 dark:hover:bg-white/10">
                  <Icon name={fingerDraws ? "touch_app" : "stylus"} className="!text-[18px]" /> {fingerDraws ? "El dedo dibuja (cambiar a mover)" : "El dedo mueve la hoja (cambiar a dibujar)"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* herramientas */}
      <div className="cuad-tools flex flex-wrap items-center gap-0.5 border-b border-slate-200/80 bg-white/90 px-2 py-1 dark:border-white/10 dark:bg-slate-900/90" role="toolbar" aria-label="Herramientas">
        <TB title="Escribir texto (T)" on={tool === "txt"} onClick={() => setTool("txt")}>
          <Icon name="title" className="!text-[21px]" />
        </TB>
        <TB title="Lápiz (P)" on={tool === "pen"} onClick={() => setTool("pen")}>
          <Icon name="edit" className="!text-[21px]" />
        </TB>
        <TB title="Resaltador (H)" on={tool === "hl"} onClick={() => setTool("hl")}>
          <Icon name="ink_highlighter" className="!text-[21px]" />
        </TB>
        <TB title="Borrador (E)" on={tool === "era"} onClick={() => setTool("era")}>
          <Icon name="ink_eraser" className="!text-[21px]" />
        </TB>
        <TB title="Seleccionar y mover (V)" on={tool === "sel"} onClick={() => setTool("sel")}>
          <Icon name="arrow_selector_tool" className="!text-[21px]" />
        </TB>
        <Sep />
        <TB title="Rectángulo" on={tool === "r"} onClick={() => setTool("r")}>
          <Icon name="rectangle" className="!text-[20px]" />
        </TB>
        <TB title="Círculo" on={tool === "e"} onClick={() => setTool("e")}>
          <Icon name="circle" className="!text-[20px]" />
        </TB>
        <TB title="Flecha" on={tool === "a"} onClick={() => setTool("a")}>
          <Icon name="arrow_right_alt" className="!text-[22px]" />
        </TB>
        <TB title="Línea" on={tool === "l"} onClick={() => setTool("l")}>
          <Icon name="horizontal_rule" className="!text-[20px]" />
        </TB>
        <Sep />
        {palette.map((c) => (
          <button key={c} type="button" title="Color" aria-label={`Color ${c}`} onPointerDown={keep} onClick={() => pickColor(c)} className="grid h-10 w-8 shrink-0 cursor-pointer place-items-center">
            <span className="block rounded-full transition-transform" style={{ background: c, width: 22, height: 22, boxShadow: current === c ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : "inset 0 0 0 1px rgba(0,0,0,.12)", transform: current === c ? "scale(1.05)" : "none" }} />
          </button>
        ))}
        {!editing && (
          <>
            <Sep />
            {WIDTHS.map((w) => (
              <button key={w} type="button" title={`Grosor ${w}`} aria-label={`Grosor ${w}`} aria-pressed={width === w} onClick={() => setWidth(w)} className={`grid h-10 w-9 shrink-0 cursor-pointer place-items-center rounded-xl ${width === w ? "bg-slate-100 dark:bg-white/15" : ""}`}>
                <span className="block rounded-full bg-slate-700 dark:bg-slate-200" style={{ width: w * 1.6 + 4, height: w * 1.6 + 4 }} />
              </button>
            ))}
          </>
        )}
        <Sep />
        <TB title="Pegar una imagen o foto" onClick={() => fileInput.current?.click()}>
          <Icon name="add_photo_alternate" className="!text-[21px]" />
        </TB>
        <TB title={note.adjuntos.length ? "Abrir el PDF adjunto" : "Adjuntar archivo de la biblioteca"} on={pdfOpen} wide onClick={() => (note.adjuntos.length ? setPdfOpen(!pdfOpen) : setPicker(true))}>
          <span className="flex items-center gap-1">
            <Icon name="picture_as_pdf" className="!text-[20px]" />
            <span className="hidden lg:inline">{note.adjuntos.length ? `PDF (${note.adjuntos.length})` : "Adjuntar"}</span>
          </span>
        </TB>
        <Sep />
        <TB title="Imagen de ejemplo para lo que escribiste (IA)" wide onClick={askEjemplo}>
          <span className="flex items-center gap-1 text-pink-500">
            <Icon name="auto_awesome" className="!text-[19px]" />
            <span className="hidden lg:inline">Imagen</span>
          </span>
        </TB>
        <TB title="Preguntarle a Cinnabot sobre este apunte" on={side === "bot"} wide onClick={() => setSide(side === "bot" ? null : "bot")}>
          <span className={`flex items-center gap-1 ${side === "bot" ? "" : "text-violet-600 dark:text-violet-300"}`}>
            <Icon name="smart_toy" className="!text-[19px]" />
            <span className="hidden lg:inline">Cinnabot</span>
          </span>
        </TB>
        <TB title="Que la IA lea lo escrito con lápiz" wide onClick={askLeer}>
          <span className="flex items-center gap-1 text-sky-600 dark:text-sky-300">
            <Icon name="document_scanner" className="!text-[19px]" />
            <span className="hidden lg:inline">Leer letra</span>
          </span>
        </TB>
      </div>

      {/* barra según lo que estés haciendo */}
      {(editing || sel) && (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200/80 bg-sky-50/95 px-2 py-1 dark:border-white/10 dark:bg-slate-800/95" data-barra-contexto>
          {editing ? (
            <>
              <TB title="Negrita" onClick={() => fmt("bold")}>
                <Icon name="format_bold" className="!text-[21px]" />
              </TB>
              <TB title="Cursiva" onClick={() => fmt("italic")}>
                <Icon name="format_italic" className="!text-[21px]" />
              </TB>
              <TB title="Subrayado" onClick={() => fmt("underline")}>
                <Icon name="format_underlined" className="!text-[21px]" />
              </TB>
              <Sep />
              <span className="shrink-0 px-1 text-[10.5px] font-black uppercase tracking-wide opacity-50">Resaltar</span>
              {HL.map((c) => (
                <button key={c} type="button" title="Resaltar" aria-label={`Resaltar ${c}`} onPointerDown={keep} onClick={() => fmt("hiliteColor", c)} className="grid h-10 w-8 shrink-0 cursor-pointer place-items-center">
                  <span className="block h-5 w-6 rounded-md" style={{ background: c, boxShadow: "inset 0 0 0 1px rgba(0,0,0,.1)" }} />
                </button>
              ))}
              <TB title="Quitar resaltado" onClick={() => fmt("hiliteColor", "transparent")}>
                <Icon name="format_color_reset" className="!text-[20px]" />
              </TB>
              <Sep />
              <TB title="Título" wide onClick={() => fmt("formatBlock", document.queryCommandValue("formatBlock").toLowerCase() === "h2" ? "div" : "h2")}>
                Título
              </TB>
              <TB title="Lista con puntos" onClick={() => fmt("insertUnorderedList")}>
                <Icon name="format_list_bulleted" className="!text-[21px]" />
              </TB>
              <TB title="Lista numerada" onClick={() => fmt("insertOrderedList")}>
                <Icon name="format_list_numbered" className="!text-[21px]" />
              </TB>
              <Sep />
              <TB title="Letra más chica" onClick={() => boxFont(-2)}>
                <Icon name="text_decrease" className="!text-[21px]" />
              </TB>
              <TB title="Letra más grande" onClick={() => boxFont(2)}>
                <Icon name="text_increase" className="!text-[21px]" />
              </TB>
              <Sep />
              <TB title="Listo" wide onClick={() => (document.activeElement as HTMLElement | null)?.blur?.()}>
                <span className="text-sky-600 dark:text-sky-300">Listo</span>
              </TB>
            </>
          ) : (
            <>
              <span className="shrink-0 px-2 text-[11.5px] font-extrabold opacity-60">{selItems.length} seleccionado{selItems.length === 1 ? "" : "s"}</span>
              <TB title="Duplicar (Ctrl+D)" wide onClick={dupSel}>
                <span className="flex items-center gap-1">
                  <Icon name="content_copy" className="!text-[18px]" /> Duplicar
                </span>
              </TB>
              <TB title="Traer al frente" onClick={() => changeSel((l, ids) => [...l.filter((i) => !ids.includes(i.id)), ...l.filter((i) => ids.includes(i.id))])}>
                <Icon name="flip_to_front" className="!text-[20px]" />
              </TB>
              <TB title="Enviar al fondo" onClick={() => changeSel((l, ids) => [...l.filter((i) => ids.includes(i.id)), ...l.filter((i) => !ids.includes(i.id))])}>
                <Icon name="flip_to_back" className="!text-[20px]" />
              </TB>
              {oneImg && (
                <>
                  <TB title="Girar a la izquierda" onClick={() => changeSel((l, ids) => l.map((i) => (ids.includes(i.id) && i.t === "i" ? { ...i, r: ((((i.r || 0) - 90) % 360) + 360) % 360 || undefined } : i)))}>
                    <Icon name="rotate_left" className="!text-[20px]" />
                  </TB>
                  <TB title="Girar a la derecha" onClick={() => changeSel((l, ids) => l.map((i) => (ids.includes(i.id) && i.t === "i" ? { ...i, r: (((i.r || 0) + 90) % 360) || undefined } : i)))}>
                    <Icon name="rotate_right" className="!text-[20px]" />
                  </TB>
                </>
              )}
              {oneImg && (
                <TB title={oneImg.clip ? "Mostrar cuadrada" : "Recortar en círculo"} wide onClick={() => changeSel((l, ids) => l.map((i) => (ids.includes(i.id) && i.t === "i" ? (i.clip ? (({ clip, ...r }) => r)(i) : { ...i, clip: "e" as const }) : i)))}>
                  <span className="flex items-center gap-1">
                    <Icon name={oneImg.clip ? "crop_square" : "circle"} className="!text-[18px]" /> {oneImg.clip ? "Cuadrada" : "En círculo"}
                  </span>
                </TB>
              )}
              {selItems.length === 1 && selItems[0].t === "t" && (
                <TB title="Escribir en este texto" wide onClick={() => onEdit(sel!.pageId, selItems[0].id)}>
                  <span className="flex items-center gap-1">
                    <Icon name="edit_note" className="!text-[19px]" /> Editar
                  </span>
                </TB>
              )}
              {hasStrokes && (
                <TB title="Que la IA lea lo seleccionado" wide onClick={askLeer}>
                  <span className="flex items-center gap-1 text-sky-600 dark:text-sky-300">
                    <Icon name="document_scanner" className="!text-[18px]" /> Leer letra
                  </span>
                </TB>
              )}
              <TB title="Eliminar (Supr)" wide onClick={delSel}>
                <span className="flex items-center gap-1 text-rose-500">
                  <Icon name="delete" className="!text-[18px]" /> Eliminar
                </span>
              </TB>
            </>
          )}
        </div>
      )}

      {/* hojas + PDF */}
      <div className={`flex min-h-0 flex-1 ${wideScreen ? "flex-row" : "flex-col"}`}>
        <div
          ref={scroller}
          className="cuad-scroll min-h-0 min-w-0 flex-1 overflow-auto px-3 pb-24 pt-4"
          data-hojas
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles([...e.dataTransfer.files]);
          }}
        >
          <div className="mx-auto flex w-fit flex-col gap-9">
            {note.paginas.map((pid, n) =>
              loaded[pid] ? (
                <Pagina key={pid} id={pid} n={n + 1} items={pages[pid] || []} scale={scale} fondo={note.fondo} tool={tool} ui={ui} sel={sel?.pageId === pid ? sel.ids : NONE} editing={editing?.pageId === pid ? editing.id : null} apply={apply} onSelect={onSelect} onEdit={onEdit} onPen={onPen} onPan={onPan} onPinch={onPinch} textEls={textEls} />
              ) : (
                <div key={pid} className="skeleton mx-auto rounded-2xl" style={{ width: PAGE_W * scale, height: PAGE_H * scale }} />
              ),
            )}
            <button type="button" onClick={addPage} className="mx-auto flex cursor-pointer items-center gap-2 rounded-full bg-white/80 px-5 py-2.5 text-[13px] font-extrabold text-sky-600 shadow hover:bg-white dark:bg-white/10 dark:text-sky-200" data-agregar-pagina>
              <Icon name="add" className="!text-[19px]" /> Agregar página
            </button>
          </div>
        </div>
        {side === "bot" && (
          <div className={wideScreen ? "w-[38%] min-w-[340px] max-w-[520px] shrink-0 border-l border-slate-300/70 dark:border-white/10" : "h-[50%] shrink-0 border-t border-slate-300/70 dark:border-white/10"}>
            <React.Suspense fallback={<div className="skeleton h-full w-full" />}>
              <CinnabotPanel
                onClose={() => setSide(null)}
                ctx={() => {
                  const ps = noteRef.current.paginas.map((id) => pagesRef.current[id] || []);
                  const texto = ps
                    .map((items, n) => {
                      const t = textoDePagina({ items });
                      const pies = items.filter((i): i is Imagen => i.t === "i" && !!i.pie).map((i) => `[imagen: ${i.pie}]`);
                      const body = [t, ...pies].filter(Boolean).join("\n");
                      return body ? `--- Página ${n + 1} ---\n${body}` : "";
                    })
                    .filter(Boolean)
                    .join("\n\n");
                  return { titulo: noteRef.current.titulo, materia: materia.nombre, texto: texto.slice(0, 120_000), tinta: notePng(ps) };
                }}
                onPegar={(txt) => {
                  const { pageId, cy } = where();
                  const html = esc(txt.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#+\s*/gm, "").replace(/^\s*[-*]\s+/gm, "• ")).replace(/\n/g, "<br>");
                  const it: Texto = { id: uid(), t: "t", x: 70, y: Math.round(Math.max(40, Math.min(PAGE_H - 200, cy - 60))), w: 860, fs: 18, html };
                  apply(pageId, [...(pagesRef.current[pageId] || []), it]);
                  setToolState("sel");
                  setSel({ pageId, ids: [it.id] });
                  toast.success("Pegado en el apunte ✨");
                }}
              />
            </React.Suspense>
          </div>
        )}
        {pdfOpen && note.adjuntos.length > 0 && (
          <div className={wideScreen ? "w-[44%] max-w-[640px] shrink-0 border-l border-slate-300/70 dark:border-white/10" : "h-[46%] shrink-0 border-t border-slate-300/70 dark:border-white/10"}>
            <React.Suspense fallback={<div className="skeleton h-full w-full" />}>
              <PdfPanel
                adjuntos={note.adjuntos}
                activo={adj}
                onActivo={setAdj}
                onAttach={() => setPicker(true)}
                onQuitar={(id) => {
                  patchNote((a) => void (a.adjuntos = a.adjuntos.filter((x) => x.id !== id)));
                  if (note.adjuntos.length <= 1) setPdfOpen(false);
                  else setAdj(note.adjuntos.find((x) => x.id !== id)!.id);
                }}
                onClose={() => setPdfOpen(false)}
                onPegar={pegarPdf}
              />
            </React.Suspense>
          </div>
        )}
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          addFiles([...(e.target.files || [])]);
          e.target.value = "";
        }}
      />
      {busy && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[720] flex justify-center">
          <span className="flex items-center gap-2 rounded-full bg-slate-900/85 px-4 py-2 text-[12.5px] font-extrabold text-white shadow-xl">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> {busy}
          </span>
        </div>
      )}
      <AnimatePresence>
        {picker && <BibliotecaPicker onClose={() => setPicker(false)} onPick={pickLib} />}
        {ejemplo && <ImagenEjemploDialog texto={ejemplo} materia={materia.nombre} onClose={() => setEjemplo(null)} onInsert={(img) => insertImage(img)} />}
        {leer && (
          <LeerLetraDialog
            png={leer.png}
            materia={materia.nombre}
            onClose={() => setLeer(null)}
            onInsert={(text) => {
              const it: Texto = { id: uid(), t: "t", x: 70, y: Math.round(Math.min(PAGE_H - 120, Math.max(40, leer.y))), w: 860, fs: 20, html: esc(text).replace(/\n/g, "<br>") };
              apply(leer.pageId, [...(pagesRef.current[leer.pageId] || []), it]);
              setToolState("sel");
              setSel({ pageId: leer.pageId, ids: [it.id] });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
const NONE: string[] = [];

export default Editor;
