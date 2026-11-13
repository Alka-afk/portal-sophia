/** PDF adjunto al apunte: verlo al lado del tablero y pegar una página entera o un recorte (cuadrado o círculo). */
import React from "react";
import type { Adjunto } from "../../shared/cuadernos";
import { Icon, libUrl } from "./Dialogos";
import { pdfDeWord } from "../../lib/docxPdf";

type Crop = "rect" | "circ" | null;

export function PdfPanel({ adjuntos, activo, onActivo, onAttach, onQuitar, onClose, onPegar }: { adjuntos: Adjunto[]; activo: string; onActivo: (id: string) => void; onAttach: () => void; onQuitar: (id: string) => void; onClose: () => void; onPegar: (c: HTMLCanvasElement, circle: boolean) => void }) {
  const doc = adjuntos.find((a) => a.id === activo) || adjuntos[0];
  const wrap = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const [pdf, setPdf] = React.useState<any>(null);
  const [page, setPage] = React.useState(1);
  const [error, setError] = React.useState("");
  const [crop, setCrop] = React.useState<Crop>(null);
  const [drag, setDrag] = React.useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [width, setWidth] = React.useState(0);
  const start = React.useRef<{ x: number; y: number } | null>(null);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    if (!doc) return;
    let task: any, alive = true;
    setPdf(null);
    setError("");
    setPage(1);
    (async () => {
      try {
        const lib: any = await import("pdfjs-dist");
        lib.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
        // un Word adjunto: se abre su versión en PDF (si no existe, se crea)
        let src: { id: string; nombre: string } = doc;
        if (/\.docx$/i.test(doc.nombre)) {
          const meta = ((await fetch("/api/biblioteca").then((r) => r.json())).docs || []).find((x: any) => x.id === doc.id);
          if (meta) src = await pdfDeWord(meta);
        }
        if (!alive) return;
        task = lib.getDocument({ url: libUrl(src), rangeChunkSize: 262144 });
        const d = await task.promise;
        if (alive) setPdf(d);
      } catch (e: any) {
        if (alive) setError(e?.message || "No se pudo abrir el PDF");
      }
    })();
    return () => {
      alive = false;
      task?.destroy?.();
    };
  }, [doc?.id]);

  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth - 20));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    if (!pdf || !width || !canvas.current) return;
    let task: any, cancelled = false;
    setReady(false);
    pdf.getPage(page).then((pg: any) => {
      if (cancelled || !canvas.current) return;
      const base = pg.getViewport({ scale: 1 });
      // se dibuja a buena resolución (≈1500 px de ancho) para que los recortes salgan nítidos
      const vp = pg.getViewport({ scale: Math.min(3, Math.max(1500, width * 2) / base.width) });
      const c = canvas.current;
      c.width = vp.width;
      c.height = vp.height;
      c.style.width = width + "px";
      c.style.height = (width * vp.height) / vp.width + "px";
      task = pg.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c });
      task.promise.then(() => !cancelled && setReady(true)).catch(() => {});
    });
    return () => {
      cancelled = true;
      task?.cancel?.();
    };
  }, [pdf, page, width]);

  const rel = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) };
  };
  const cut = (d: { x: number; y: number; w: number; h: number }) => {
    const c = canvas.current!;
    const k = c.width / c.getBoundingClientRect().width;
    const out = document.createElement("canvas");
    out.width = Math.max(8, Math.round(d.w * k));
    out.height = Math.max(8, Math.round(d.h * k));
    const g = out.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, out.width, out.height);
    g.drawImage(c, d.x * k, d.y * k, d.w * k, d.h * k, 0, 0, out.width, out.height);
    return out;
  };

  const btn = (on = false) => `flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-extrabold transition ${on ? "bg-sky-500 text-white shadow" : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-100"}`;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-100" data-pdf-panel>
      <div className="flex items-center gap-2 border-b border-slate-200/70 px-3 py-2 dark:border-white/10">
        <Icon name="picture_as_pdf" className="!text-[20px] text-rose-500" />
        <select value={doc?.id || ""} onChange={(e) => onActivo(e.target.value)} className="min-w-0 flex-1 truncate rounded-xl bg-slate-100 px-2.5 py-1.5 text-[12.5px] font-extrabold dark:bg-white/10" aria-label="Documento adjunto">
          {adjuntos.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nombre}
            </option>
          ))}
        </select>
        <button type="button" onClick={onAttach} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10" title="Adjuntar otro archivo de la biblioteca" aria-label="Adjuntar otro archivo">
          <Icon name="add" className="!text-[19px]" />
        </button>
        {doc && (
          <button type="button" onClick={() => onQuitar(doc.id)} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10" title="Quitar este adjunto del apunte" aria-label="Quitar adjunto">
            <Icon name="link_off" className="!text-[18px]" />
          </button>
        )}
        <button type="button" onClick={onClose} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Cerrar el PDF">
          <Icon name="close" className="!text-[19px]" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/70 px-3 py-2 dark:border-white/10">
        <button type="button" className={btn()} disabled={page <= 1} onClick={() => setPage((n) => Math.max(1, n - 1))} aria-label="Página anterior">
          ‹
        </button>
        <span className="text-[11.5px] font-extrabold tabular-nums" data-pdf-pag>
          {page} / {pdf?.numPages || "…"}
        </span>
        <button type="button" className={btn()} disabled={!pdf || page >= pdf.numPages} onClick={() => setPage((n) => Math.min(pdf.numPages, n + 1))} aria-label="Página siguiente">
          ›
        </button>
        <span className="mx-1 h-5 w-px bg-slate-200 dark:bg-white/15" />
        <button type="button" className={btn()} disabled={!ready} onClick={() => onPegar(cut({ x: 0, y: 0, w: canvas.current!.getBoundingClientRect().width, h: canvas.current!.getBoundingClientRect().height }), false)}>
          <Icon name="content_paste" className="!text-[15px]" /> Pegar página
        </button>
        <button type="button" className={btn(crop === "rect")} disabled={!ready} onClick={() => setCrop(crop === "rect" ? null : "rect")}>
          <Icon name="crop_square" className="!text-[15px]" /> Recorte
        </button>
        <button type="button" className={btn(crop === "circ")} disabled={!ready} onClick={() => setCrop(crop === "circ" ? null : "circ")}>
          <Icon name="circle" className="!text-[15px]" /> Círculo
        </button>
      </div>
      {crop && <p className="bg-sky-50 px-3 py-1.5 text-center text-[11.5px] font-bold text-sky-700 dark:bg-sky-400/10 dark:text-sky-200">Arrastra sobre la página para marcar {crop === "circ" ? "el círculo" : "el recuadro"} que quieres pegar.</p>}
      <div ref={wrap} className="min-h-0 flex-1 overflow-auto bg-slate-100 p-2.5 dark:bg-slate-950/60">
        {error && <p className="p-6 text-center text-[13px] font-bold">😿 {error}</p>}
        {!pdf && !error && <div className="skeleton h-[60vh] w-full" />}
        <div className="relative mx-auto w-fit" style={{ display: pdf ? "block" : "none" }}>
          <canvas ref={canvas} className="block rounded-md bg-white shadow" />
          {crop && (
            <div
              className="absolute inset-0"
              data-pdf-crop
              style={{ touchAction: "none", cursor: "crosshair" }}
              onPointerDown={(e) => {
                try {
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                } catch {}
                start.current = rel(e);
                setDrag({ ...start.current, w: 0, h: 0 });
              }}
              onPointerMove={(e) => {
                if (!start.current) return;
                const q = rel(e), s = start.current;
                setDrag({ x: Math.min(s.x, q.x), y: Math.min(s.y, q.y), w: Math.abs(q.x - s.x), h: Math.abs(q.y - s.y) });
              }}
              onPointerUp={() => {
                const d = drag;
                start.current = null;
                setDrag(null);
                if (d && d.w > 12 && d.h > 12) {
                  onPegar(cut(d), crop === "circ");
                  setCrop(null);
                }
              }}
            >
              {drag && <div className="absolute border-2 border-sky-500 bg-sky-400/15" style={{ left: drag.x, top: drag.y, width: drag.w, height: drag.h, borderRadius: crop === "circ" ? "50%" : 6, boxShadow: "0 0 0 9999px rgba(15,23,42,.28)" }} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
