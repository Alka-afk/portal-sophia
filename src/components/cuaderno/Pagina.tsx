/** Una página del cuaderno: papel + imágenes + texto + trazos, y todo lo que se hace con lápiz, dedo o mouse. */
import React from "react";
import { PAGE_H, PAGE_W, uid, type Figura, type Fondo, type Imagen, type Item, type Texto, type Trazo } from "../../shared/cuadernos";
import { arrowHead, boxOf, centerOf, cleanHtml, hits, intersects, moved, resized, rotPt, simplify, strokePath, unionBox, type Box } from "../../lib/cuadernoDraw";

export type Tool = "sel" | "txt" | "pen" | "hl" | "era" | "r" | "e" | "l" | "a";
export interface UI {
  tool: Tool;
  color: string;
  width: number;
  hlColor: string;
  fingerDraws: boolean;
}
export interface PaginaProps {
  id: string;
  n: number;
  items: Item[];
  scale: number;
  fondo: Fondo;
  tool: Tool;
  ui: React.MutableRefObject<UI>;
  sel: string[];
  editing: string | null;
  /** history: undefined = guarda el estado actual para deshacer · false = sin historial · Item[] = ese estado anterior */
  apply: (pageId: string, items: Item[], history?: Item[] | false) => void;
  onSelect: (pageId: string, ids: string[]) => void;
  onEdit: (pageId: string, itemId: string | null) => void;
  onPen: () => void;
  onPan: (dx: number, dy: number) => void;
  onPinch: (factor: number, cx: number, cy: number) => void;
  textEls: React.MutableRefObject<Map<string, HTMLElement>>;
}

const PAPER: Record<Fondo, React.CSSProperties> = {
  liso: {},
  lineas: { backgroundImage: "linear-gradient(to bottom, transparent 35px, #c7d7ea 35px, #c7d7ea 36px)", backgroundSize: "100% 36px", backgroundPosition: "0 44px" },
  cuadros: { backgroundImage: "linear-gradient(#d5e1ef 1px, transparent 1px), linear-gradient(90deg, #d5e1ef 1px, transparent 1px)", backgroundSize: "30px 30px" },
  puntos: { backgroundImage: "radial-gradient(#b3c4d9 1.3px, transparent 1.4px)", backgroundSize: "28px 28px" },
};

/* ------------------------------ piezas ------------------------------ */
const TrazoEl = React.memo(function TrazoEl({ it }: { it: Trazo }) {
  return <path d={strokePath(it.p)} fill="none" stroke={it.c} strokeWidth={it.w} strokeOpacity={it.hl ? 0.38 : 1} strokeLinecap={it.hl ? "butt" : "round"} strokeLinejoin="round" />;
});
const FiguraEl = React.memo(function FiguraEl({ it }: { it: Figura }) {
  const common = { fill: it.f || "none", stroke: it.c, strokeWidth: it.sw, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (it.t === "r") return <rect x={Math.min(it.x, it.x + it.w)} y={Math.min(it.y, it.y + it.h)} width={Math.abs(it.w)} height={Math.abs(it.h)} rx={6} {...common} />;
  if (it.t === "e") return <ellipse cx={it.x + it.w / 2} cy={it.y + it.h / 2} rx={Math.abs(it.w) / 2} ry={Math.abs(it.h) / 2} {...common} />;
  return (
    <g {...common} fill="none">
      <line x1={it.x} y1={it.y} x2={it.x + it.w} y2={it.y + it.h} />
      {it.t === "a" && <path d={arrowHead(it)} />}
    </g>
  );
});
const ImagenEl = React.memo(function ImagenEl({ it }: { it: Imagen }) {
  return (
    <div className="absolute" style={{ left: it.x, top: it.y, width: it.w, ...(it.r ? { transform: `rotate(${it.r}deg)`, transformOrigin: `${it.w / 2}px ${it.h / 2}px` } : {}) }}>
      <div style={{ width: it.w, height: it.h, borderRadius: it.clip ? "50%" : 8, overflow: "hidden", boxShadow: "0 2px 10px rgba(30,41,59,.14)", background: "#f1f5f9" }}>
        <img src={it.src} alt={it.pie || ""} draggable={false} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", userSelect: "none" }} />
      </div>
      {it.pie && <div style={{ fontSize: 13, lineHeight: 1.3, color: "#64748b", fontWeight: 600, textAlign: "center", marginTop: 4 }}>{it.pie}</div>}
    </div>
  );
});

function TextoEl({ it, editable, focusMe, onInput, onFocus, onBlur, reg }: { it: Texto; editable: boolean; focusMe: boolean; onInput: (html: string) => void; onFocus: () => void; onBlur: (html: string) => void; reg: (el: HTMLElement | null) => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement !== el && el.innerHTML !== it.html) el.innerHTML = cleanHtml(it.html);
  }, [it.html]);
  React.useEffect(() => {
    const el = ref.current;
    if (focusMe && el && document.activeElement !== el) {
      el.focus();
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      const s = getSelection();
      s?.removeAllRanges();
      s?.addRange(r);
    }
  }, [focusMe, editable]);
  return (
    <div
      ref={(el) => {
        (ref as any).current = el;
        reg(el);
      }}
      data-texto={it.id}
      className="cuad-texto absolute"
      contentEditable={editable}
      suppressContentEditableWarning
      spellCheck={false}
      onInput={(e) => onInput((e.currentTarget as HTMLElement).innerHTML)}
      onFocus={onFocus}
      onBlur={(e) => onBlur((e.currentTarget as HTMLElement).innerHTML)}
      style={{ left: it.x, top: it.y, width: it.w, fontSize: it.fs, minHeight: it.fs * 1.5, pointerEvents: editable ? "auto" : "none", userSelect: editable ? "text" : "none" }}
    />
  );
}

/** Si lo seleccionado es una sola foto, esa foto. */
const soloImg = (list: Item[], ids: string[]): Imagen | null => {
  if (ids.length !== 1) return null;
  const it = list.find((i) => i.id === ids[0]);
  return it?.t === "i" ? it : null;
};

/** Marco de una foto seleccionada: gira con ella; abajo a la derecha cambia el tamaño, las otras esquinas la giran. */
function SelFoto({ im, hs, scale }: { im: Imagen; hs: number; scale: number }) {
  const c = centerOf(im), P = 5;
  const rot = (cx: number, cy: number) => (
    <g key={`${cx}-${cy}`} data-girar>
      <circle cx={cx} cy={cy} r={hs * 1.15} fill="#fff" stroke="#ec4899" strokeWidth={2.2 / scale} />
      <path d={`M${cx - hs * 0.5} ${cy - hs * 0.15}A${hs * 0.52} ${hs * 0.52} 0 1 1 ${cx - hs * 0.12} ${cy + hs * 0.5}`} fill="none" stroke="#ec4899" strokeWidth={2 / scale} strokeLinecap="round" />
      <path d={`M${cx - hs * 0.78} ${cy - hs * 0.42}L${cx - hs * 0.5} ${cy - hs * 0.08}L${cx - hs * 0.15} ${cy - hs * 0.4}`} fill="none" stroke="#ec4899" strokeWidth={2 / scale} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
  return (
    <g transform={im.r ? `rotate(${im.r} ${c.x} ${c.y})` : undefined}>
      <rect x={im.x - P} y={im.y - P} width={im.w + P * 2} height={im.h + P * 2} rx={8} fill="rgba(56,189,248,.06)" stroke="#0ea5e9" strokeWidth={1.6 / scale} strokeDasharray={`${7 / scale} ${4 / scale}`} />
      {rot(im.x - P, im.y - P)}
      {rot(im.x + im.w + P, im.y - P)}
      {rot(im.x - P, im.y + im.h + P)}
      <circle cx={im.x + im.w + P} cy={im.y + im.h + P} r={hs} fill="#fff" stroke="#0ea5e9" strokeWidth={2.4 / scale} />
      <path d={`M${im.x + im.w + P - hs * 0.4} ${im.y + im.h + P + hs * 0.4}L${im.x + im.w + P + hs * 0.4} ${im.y + im.h + P - hs * 0.4}`} stroke="#0ea5e9" strokeWidth={2 / scale} strokeLinecap="round" />
    </g>
  );
}

/* ------------------------------ la página ------------------------------ */
type Action =
  | { k: "draw"; pts: number[]; hl: boolean }
  | { k: "shape"; t: Figura["t"]; x: number; y: number }
  | { k: "erase"; gone: Set<string> }
  | { k: "move"; x: number; y: number; base: Item[]; did: boolean }
  | { k: "resize"; from: Box; base: Item[] }
  | { k: "resizeImg"; img: Imagen; base: Item[] }
  | { k: "rotate"; img: Imagen; a0: number; base: Item[] }
  | { k: "marquee"; x: number; y: number };

export const Pagina = React.memo(function Pagina(p: PaginaProps) {
  const { id, items, scale, tool, sel } = p;
  const box = React.useRef<HTMLDivElement>(null);
  const livePath = React.useRef<SVGPathElement>(null);
  const [preview, setPreview] = React.useState<Item[] | null>(null);
  const [ghost, setGhost] = React.useState<Figura | Box | null>(null); // figura que se está dibujando, o el recuadro de selección
  const act = React.useRef<Action | null>(null);
  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  const selRef = React.useRef(sel);
  selRef.current = sel;
  const touches = React.useRef(new Map<number, { x: number; y: number }>());
  const gesture = React.useRef<{ d: number; cx: number; cy: number } | null>(null);
  const lastTap = React.useRef<{ t: number; id: string }>({ t: 0, id: "" });
  const textBefore = React.useRef<Item[] | null>(null);
  const raf = React.useRef(0);

  const shown = preview ?? items;
  const textH = React.useCallback((tid: string) => p.textEls.current.get(tid)?.offsetHeight || 40, [p.textEls]);
  const pt = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  const selBox = (list: Item[], ids: string[]) => unionBox(list.filter((i) => ids.includes(i.id)).map((i) => boxOf(i, textH)));

  /** El elemento de más arriba bajo el punto (trazos y figuras van encima del texto, y el texto encima de las fotos). */
  const pick = (x: number, y: number): Item | null => {
    const tol = Math.max(6, 9 / scale);
    const list = itemsRef.current;
    const layers = [list.filter((i) => i.t !== "t" && i.t !== "i"), list.filter((i) => i.t === "t"), list.filter((i) => i.t === "i")];
    for (const layer of layers) for (let i = layer.length - 1; i >= 0; i--) if (hits(layer[i], x, y, tol, textH)) return layer[i];
    return null;
  };

  const cancel = () => {
    act.current = null;
    setPreview(null);
    setGhost(null);
    livePath.current?.setAttribute("d", "");
  };

  const down = (e: React.PointerEvent) => {
    const ui = p.ui.current;
    if (e.pointerType === "pen") p.onPen();
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size >= 2 || !ui.fingerDraws) {
        cancel(); // dos dedos (o dedo en «modo lápiz») = mover y acercar la hoja
        const t = [...touches.current.values()];
        gesture.current = t.length >= 2 ? { d: Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y), cx: (t[0].x + t[1].x) / 2, cy: (t[0].y + t[1].y) / 2 } : { d: 0, cx: e.clientX, cy: e.clientY };
        return;
      }
    } else if (e.button !== 0) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
    const { x, y } = pt(e);
    if (ui.tool === "pen" || ui.tool === "hl") {
      act.current = { k: "draw", pts: [x, y], hl: ui.tool === "hl" };
      const el = livePath.current!;
      el.setAttribute("stroke", ui.tool === "hl" ? ui.hlColor : ui.color);
      el.setAttribute("stroke-width", String(ui.tool === "hl" ? ui.width * 5 + 8 : ui.width));
      el.setAttribute("stroke-opacity", ui.tool === "hl" ? "0.38" : "1");
      el.setAttribute("stroke-linecap", ui.tool === "hl" ? "butt" : "round");
      el.setAttribute("d", strokePath([x, y]));
      if (selRef.current.length) p.onSelect(id, []);
    } else if (ui.tool === "era") {
      act.current = { k: "erase", gone: new Set() };
      erase(x, y);
    } else if (ui.tool === "r" || ui.tool === "e" || ui.tool === "l" || ui.tool === "a") {
      act.current = { k: "shape", t: ui.tool, x, y };
    } else if (ui.tool === "sel") {
      const ids = selRef.current;
      const sb = ids.length ? selBox(itemsRef.current, ids) : null;
      const hr = Math.max(14, 20 / scale);
      const img = soloImg(itemsRef.current, ids);
      if (img) {
        // una foto: esquina de abajo a la derecha = tamaño; las otras tres = girar
        const c = centerOf(img);
        const lp = rotPt(x, y, c.x, c.y, -(img.r || 0));
        const corner = (cx: number, cy: number) => Math.abs(lp.x - cx) < hr && Math.abs(lp.y - cy) < hr;
        const P = 5;
        if (corner(img.x + img.w + P, img.y + img.h + P)) {
          act.current = { k: "resizeImg", img, base: itemsRef.current };
          return;
        }
        if (corner(img.x - P, img.y - P) || corner(img.x + img.w + P, img.y - P) || corner(img.x - P, img.y + img.h + P)) {
          act.current = { k: "rotate", img, a0: Math.atan2(y - c.y, x - c.x), base: itemsRef.current };
          return;
        }
      }
      if (sb && !img && Math.abs(x - (sb.x + sb.w)) < hr && Math.abs(y - (sb.y + sb.h)) < hr) {
        act.current = { k: "resize", from: sb, base: itemsRef.current };
        return;
      }
      const hit = pick(x, y);
      if (hit) {
        const now = Date.now();
        if (hit.t === "t" && lastTap.current.id === hit.id && now - lastTap.current.t < 380) {
          p.onEdit(id, hit.id); // doble toque en un texto = escribir en él
          return;
        }
        lastTap.current = { t: now, id: hit.id };
        if (!ids.includes(hit.id)) p.onSelect(id, e.shiftKey ? [...ids, hit.id] : [hit.id]);
        else if (e.shiftKey) p.onSelect(id, ids.filter((i) => i !== hit.id));
        act.current = { k: "move", x, y, base: itemsRef.current, did: false };
      } else if (sb && x > sb.x && x < sb.x + sb.w && y > sb.y && y < sb.y + sb.h) {
        act.current = { k: "move", x, y, base: itemsRef.current, did: false };
      } else {
        if (ids.length) p.onSelect(id, []);
        act.current = { k: "marquee", x, y };
      }
    }
  };

  const erase = (x: number, y: number) => {
    const a = act.current;
    if (a?.k !== "erase") return;
    const tol = Math.max(8, 12 / scale);
    let changed = false;
    for (const it of itemsRef.current) if (!a.gone.has(it.id) && it.t !== "t" && it.t !== "i" && hits(it, x, y, tol)) (a.gone.add(it.id), (changed = true));
    if (changed) setPreview(itemsRef.current.filter((i) => !a.gone.has(i.id)));
  };

  const move = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" && touches.current.has(e.pointerId) && gesture.current) {
      const prev = touches.current.get(e.pointerId)!;
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const t = [...touches.current.values()];
      if (t.length >= 2) {
        const d = Math.hypot(t[0].x - t[1].x, t[0].y - t[1].y), cx = (t[0].x + t[1].x) / 2, cy = (t[0].y + t[1].y) / 2;
        const g = gesture.current;
        p.onPan(cx - g.cx, cy - g.cy);
        if (g.d > 30 && Math.abs(d / g.d - 1) > 0.015) p.onPinch(d / g.d, cx, cy), (g.d = d);
        g.cx = cx;
        g.cy = cy;
      } else p.onPan(e.clientX - prev.x, e.clientY - prev.y);
      return;
    }
    const a = act.current;
    if (!a) return;
    const { x, y } = pt(e);
    if (a.k === "draw") {
      const evs = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() || [];
      for (const ev of evs.length ? evs : [e.nativeEvent]) {
        const q = pt(ev as PointerEvent);
        const n = a.pts.length;
        if (Math.hypot(q.x - a.pts[n - 2], q.y - a.pts[n - 1]) > 0.6) a.pts.push(q.x, q.y);
      }
      livePath.current?.setAttribute("d", strokePath(a.pts));
      return;
    }
    if (a.k === "erase") return erase(x, y);
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      if (act.current !== a) return;
      if (a.k === "shape") {
        const ui = p.ui.current;
        setGhost({ id: "ghost", t: a.t, x: a.x, y: a.y, w: x - a.x, h: y - a.y, c: ui.color, sw: Math.max(2, ui.width) });
      } else if (a.k === "marquee") {
        setGhost({ x: Math.min(a.x, x), y: Math.min(a.y, y), w: Math.abs(x - a.x), h: Math.abs(y - a.y) });
      } else if (a.k === "move") {
        const dx = x - a.x, dy = y - a.y;
        if (!a.did && Math.hypot(dx, dy) < 3 / scale) return;
        a.did = true;
        const ids = selRef.current;
        setPreview(a.base.map((i) => (ids.includes(i.id) ? moved(i, dx, dy) : i)));
      } else if (a.k === "rotate") {
        const c = centerOf(a.img);
        let deg = (a.img.r || 0) + ((Math.atan2(y - c.y, x - c.x) - a.a0) * 180) / Math.PI;
        deg = ((deg % 360) + 360) % 360;
        const step = e.shiftKey ? 15 : 90;
        const near = Math.round(deg / step) * step;
        if (e.shiftKey || Math.abs(deg - near) < 6) deg = near % 360; // se «pega» a 0°, 90°, 180°, 270°
        deg = Math.round(deg * 10) / 10;
        setPreview(a.base.map((i) => (i.id === a.img.id ? { ...(i as Imagen), r: deg || undefined } : i)));
      } else if (a.k === "resizeImg") {
        const im = a.img, r = im.r || 0, c = centerOf(im);
        const lp = rotPt(x, y, c.x, c.y, -r);
        const w = Math.max(30, lp.x - im.x), h = (w * im.h) / (im.w || 1);
        // la esquina de arriba a la izquierda queda quieta (aunque la foto esté girada)
        const A = rotPt(im.x, im.y, c.x, c.y, r);
        const nc = { x: A.x + (w / 2) * Math.cos((r * Math.PI) / 180) - (h / 2) * Math.sin((r * Math.PI) / 180), y: A.y + (w / 2) * Math.sin((r * Math.PI) / 180) + (h / 2) * Math.cos((r * Math.PI) / 180) };
        const r1 = (n: number) => Math.round(n * 10) / 10;
        setPreview(a.base.map((i) => (i.id === im.id ? { ...(i as Imagen), x: r1(nc.x - w / 2), y: r1(nc.y - h / 2), w: r1(w), h: r1(h) } : i)));
      } else if (a.k === "resize") {
        const ids = selRef.current;
        const chosen = a.base.filter((i) => ids.includes(i.id));
        const one = chosen.length === 1 ? chosen[0] : null;
        let w = Math.max(24, x - a.from.x), h = Math.max(24, y - a.from.y);
        if (one?.t === "t") h = a.from.h;
        else if (!(one && (one.t === "r" || one.t === "e" || one.t === "l" || one.t === "a"))) h = (w * a.from.h) / (a.from.w || 1); // mantiene la proporción
        const to = { x: a.from.x, y: a.from.y, w, h };
        setPreview(a.base.map((i) => (ids.includes(i.id) ? resized(i, a.from, to) : i)));
      }
    });
  };

  const up = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") {
      touches.current.delete(e.pointerId);
      if (gesture.current) {
        if (!touches.current.size) gesture.current = null;
        return;
      }
    }
    cancelAnimationFrame(raf.current);
    const a = act.current;
    act.current = null;
    if (!a) return;
    const ui = p.ui.current;
    const { x, y } = pt(e);
    const cur = itemsRef.current;
    if (a.k === "draw") {
      livePath.current?.setAttribute("d", "");
      const pts = simplify(a.pts, a.hl ? 1.6 : 0.7);
      const it: Trazo = a.hl ? { id: uid(), t: "s", c: ui.hlColor, w: ui.width * 5 + 8, hl: 1, p: pts } : { id: uid(), t: "s", c: ui.color, w: ui.width, p: pts };
      p.apply(id, [...cur, it]);
    } else if (a.k === "erase") {
      setPreview(null);
      if (a.gone.size) p.apply(id, cur.filter((i) => !a.gone.has(i.id)));
    } else if (a.k === "shape") {
      setGhost(null);
      let w = x - a.x, h = y - a.y;
      if (Math.hypot(w, h) < 8) (w = a.t === "l" || a.t === "a" ? 160 : 180), (h = a.t === "l" || a.t === "a" ? 0 : 120); // un toque = figura de tamaño normal
      const r = (n: number) => Math.round(n * 10) / 10;
      const it: Figura = { id: uid(), t: a.t, x: r(a.x), y: r(a.y), w: r(w), h: r(h), c: ui.color, sw: Math.max(2, ui.width) };
      p.apply(id, [...cur, it]);
    } else if (a.k === "marquee") {
      setGhost(null);
      const m = { x: Math.min(a.x, x), y: Math.min(a.y, y), w: Math.abs(x - a.x), h: Math.abs(y - a.y) };
      if (m.w > 6 || m.h > 6) p.onSelect(id, cur.filter((i) => intersects(boxOf(i, textH), m)).map((i) => i.id));
    } else if (a.k === "move" || a.k === "resize" || a.k === "resizeImg" || a.k === "rotate") {
      const next = preview;
      setPreview(null);
      if (next && (a.k !== "move" || a.did)) p.apply(id, next, a.base);
    }
  };

  /* texto */
  const newText = (e: React.PointerEvent) => {
    if (p.ui.current.tool !== "txt" || e.target !== e.currentTarget) return;
    if (p.editing) return; // el primer toque fuera solo cierra el texto que se estaba escribiendo
    e.preventDefault();
    const { x, y } = pt(e);
    const tx = Math.max(30, Math.min(x - 6, PAGE_W - 160));
    const it: Texto = { id: uid(), t: "t", x: Math.round(tx), y: Math.round(Math.max(20, y - 16)), w: Math.round(Math.min(620, PAGE_W - tx - 40)), html: "", fs: 20 };
    textBefore.current = itemsRef.current;
    p.apply(id, [...itemsRef.current, it], false);
    p.onEdit(id, it.id);
  };
  const textInput = (tid: string, html: string) => p.apply(id, itemsRef.current.map((i) => (i.id === tid ? { ...(i as Texto), html } : i)), false);
  const textBlur = (tid: string, html: string) => {
    const before = textBefore.current || itemsRef.current;
    textBefore.current = null;
    const empty = !html.replace(/<[^>]+>|&nbsp;|\s/g, "");
    const next = empty ? itemsRef.current.filter((i) => i.id !== tid) : itemsRef.current.map((i) => (i.id === tid ? { ...(i as Texto), html: cleanHtml(html) } : i));
    const was = before.find((i) => i.id === tid) as Texto | undefined;
    if (empty && !was?.html) p.apply(id, next, false); // caja creada y dejada vacía: no cuenta como cambio
    else if (was?.html !== html || empty) p.apply(id, next, before);
    p.onEdit(id, null);
  };

  const sb = sel.length ? selBox(shown, sel) : null;
  const hs = Math.max(9, 12 / scale);
  const selImg = soloImg(shown, sel);
  const drawing = tool !== "txt";

  return (
    <div ref={box} data-pagina={id} className="cuad-pagina relative mx-auto bg-white shadow-[0_6px_28px_rgba(30,41,59,.16)]" style={{ width: PAGE_W * scale, height: PAGE_H * scale, borderRadius: 10 * scale + 4 }}>
      <div className="absolute left-0 top-0 origin-top-left overflow-hidden" style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})`, borderRadius: 14, ...PAPER[p.fondo] }}>
        {/* fotos y recortes */}
        <div className="absolute inset-0">{shown.map((it) => (it.t === "i" ? <ImagenEl key={it.id} it={it} /> : null))}</div>
        {/* texto */}
        <div className="absolute inset-0" style={{ cursor: tool === "txt" ? "text" : undefined }} onPointerDown={newText}>
          {shown.map((it) =>
            it.t === "t" ? (
              <TextoEl
                key={it.id}
                it={it}
                editable={tool === "txt"}
                focusMe={p.editing === it.id}
                onInput={(h) => textInput(it.id, h)}
                onFocus={() => {
                  if (!textBefore.current) textBefore.current = itemsRef.current;
                  if (p.editing !== it.id) p.onEdit(id, it.id);
                }}
                onBlur={(h) => textBlur(it.id, h)}
                reg={(el) => (el ? p.textEls.current.set(it.id, el) : p.textEls.current.delete(it.id))}
              />
            ) : null,
          )}
        </div>
        {/* trazos y figuras */}
        <svg className="absolute inset-0 pointer-events-none" width={PAGE_W} height={PAGE_H} viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}>
          {shown.map((it) => (it.t === "s" && it.hl ? <TrazoEl key={it.id} it={it} /> : null))}
          {shown.map((it) => (it.t === "s" ? it.hl ? null : <TrazoEl key={it.id} it={it} /> : it.t === "t" || it.t === "i" ? null : <FiguraEl key={it.id} it={it} />))}
          {ghost && "t" in ghost && <FiguraEl it={ghost} />}
          {ghost && !("t" in ghost) && <rect x={ghost.x} y={ghost.y} width={ghost.w} height={ghost.h} fill="rgba(56,189,248,.12)" stroke="#38bdf8" strokeWidth={1.5 / scale} strokeDasharray={`${6 / scale} ${4 / scale}`} />}
          <path ref={livePath} data-vivo fill="none" strokeLinejoin="round" />
          {selImg && tool === "sel" && <SelFoto im={selImg} hs={hs} scale={scale} />}
          {sb && !selImg && tool === "sel" && (
            <g>
              <rect x={sb.x - 5} y={sb.y - 5} width={sb.w + 10} height={sb.h + 10} rx={8} fill="rgba(56,189,248,.06)" stroke="#0ea5e9" strokeWidth={1.6 / scale} strokeDasharray={`${7 / scale} ${4 / scale}`} />
              <circle cx={sb.x + sb.w + 5} cy={sb.y + sb.h + 5} r={hs} fill="#fff" stroke="#0ea5e9" strokeWidth={2.4 / scale} />
              <path d={`M${sb.x + sb.w + 5 - hs * 0.4} ${sb.y + sb.h + 5 + hs * 0.4}L${sb.x + sb.w + 5 + hs * 0.4} ${sb.y + sb.h + 5 - hs * 0.4}`} stroke="#0ea5e9" strokeWidth={2 / scale} strokeLinecap="round" />
            </g>
          )}
        </svg>
      </div>
      {/* capa que recibe el lápiz / dedo / mouse (apagada al escribir texto) */}
      <div
        className="absolute inset-0"
        data-capa
        style={{ touchAction: "none", pointerEvents: drawing ? "auto" : "none", cursor: tool === "sel" ? "default" : tool === "era" ? "cell" : "crosshair", borderRadius: 14 }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={(e) => {
          touches.current.delete(e.pointerId);
          if (!touches.current.size) gesture.current = null;
          cancel();
        }}
      />
      <span className="absolute -bottom-6 right-1 text-[11px] font-bold opacity-50 select-none">{p.n}</span>
    </div>
  );
});

/** La hoja en chiquito (portada de la tarjeta): solo se muestra, no se edita. */
export const MiniPagina = React.memo(function MiniPagina({ items, fondo, width, height }: { items: Item[]; fondo: Fondo; width: number; height: number }) {
  // se acerca a donde hay contenido (para que se lea), sin pasar de la hoja
  const est = (id: string) => {
    const t = items.find((i) => i.id === id) as Texto | undefined;
    if (!t) return 40;
    const plain = t.html.replace(/<(br|div|p|li|h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "");
    const perLine = Math.max(8, t.w / (t.fs * 0.52));
    return plain.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / perLine)), 0) * t.fs * 1.5;
  };
  const b = unionBox(items.map((i) => boxOf(i, est)));
  let vw = PAGE_W, vx = 0, vy = 0;
  if (b) {
    vw = Math.max(440, Math.min(PAGE_W, b.w + 80, ((b.h + 80) * width) / height));
    vx = Math.max(0, Math.min(PAGE_W - vw, b.x - 30)); // desde el margen izquierdo del contenido (así se lee el comienzo)
    vy = Math.max(0, Math.min(PAGE_H - (vw * height) / width, b.y - 40));
  }
  const k = width / vw;
  return (
    <div className="pointer-events-none relative overflow-hidden bg-white" style={{ width, height }} aria-hidden>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${k}) translate(${-vx}px, ${-vy}px)`, ...PAPER[fondo] }}>
        {items.map((it) => (it.t === "i" ? <ImagenEl key={it.id} it={it} /> : null))}
        {items.map((it) =>
          it.t === "t" ? <div key={it.id} className="cuad-texto absolute" style={{ left: it.x, top: it.y, width: it.w, fontSize: it.fs }} dangerouslySetInnerHTML={{ __html: cleanHtml(it.html) }} /> : null,
        )}
        <svg className="absolute inset-0" width={PAGE_W} height={PAGE_H} viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}>
          {items.map((it) => (it.t === "s" && it.hl ? <TrazoEl key={it.id} it={it} /> : null))}
          {items.map((it) => (it.t === "s" ? it.hl ? null : <TrazoEl key={it.id} it={it} /> : it.t === "t" || it.t === "i" ? null : <FiguraEl key={it.id} it={it} />))}
        </svg>
      </div>
    </div>
  );
});
