/**
 * Esquema animado dentro de una respuesta del chat (bloque ```esquema que escribe Cinnabot).
 * Se dibuja solo (pasos con flechas, cajas que aparecen) y también se puede ver «paso a paso»,
 * como una profesora que va revelando la pizarra.
 *
 * Formato del bloque (fácil de escribir para la IA):
 *   # Título
 *   1. Primer paso          (o «→ Primer paso»)  → flujo con flechas
 *   ## Caja                                      → recuadro
 *   - punto                                      → puntos del recuadro
 *   > Nota final                                 → idea para recordar
 */
import React from "react";
import { EsquemaAnimado } from "../EsquemaAnimado";
import type { EsquemaVoz } from "../../lib/geminiClient";

export function leerEsquema(texto: string): EsquemaVoz | null {
  const e: EsquemaVoz = { flujo: [], bloques: [] };
  let caja: { titulo?: string; puntos?: string[] } | null = null;
  for (const bruta of texto.split("\n")) {
    const l = bruta.trim().replace(/\*\*/g, "");
    if (!l) continue;
    let m: RegExpExecArray | null;
    if ((m = /^#\s+(.+)$/.exec(l))) e.titulo = m[1].slice(0, 80);
    else if ((m = /^##+\s+(.+)$/.exec(l))) (caja = { titulo: m[1].slice(0, 60), puntos: [] }), e.bloques!.push(caja);
    else if ((m = /^(?:\d+[.)]|→|->)\s*(.+)$/.exec(l))) e.flujo!.push(m[1].slice(0, 70));
    else if ((m = /^[-•*]\s+(.+)$/.exec(l))) {
      if (!caja) (caja = { titulo: "", puntos: [] }), e.bloques!.push(caja);
      caja.puntos!.push(m[1].slice(0, 140));
    } else if ((m = /^>\s*(.+)$/.exec(l))) e.nota = m[1].slice(0, 200);
    else if (!e.titulo) e.titulo = l.slice(0, 80);
  }
  e.flujo = e.flujo!.slice(0, 8);
  e.bloques = e.bloques!.filter((b) => b.titulo || b.puntos?.length).slice(0, 6);
  return e.flujo.length || e.bloques.length ? e : null;
}

export function EsquemaChat({ texto }: { texto: string }) {
  const esquema = React.useMemo(() => leerEsquema(texto), [texto]);
  const [paso, setPaso] = React.useState<number | null>(null); // null = se dibuja solo
  const [auto, setAuto] = React.useState(false);
  const [clave, setClave] = React.useState(0);
  const total = esquema ? (esquema.flujo?.length || 0) + (esquema.bloques?.length || 0) + (esquema.nota ? 1 : 0) : 0;
  React.useEffect(() => {
    if (!auto || paso === null) return;
    if (paso >= total) return setAuto(false);
    const t = setTimeout(() => setPaso((p) => (p ?? 0) + 1), 1700);
    return () => clearTimeout(t);
  }, [auto, paso, total]);
  if (!esquema) return null;
  const angosto = typeof window !== "undefined" && window.innerWidth < 700;
  const filas = Math.ceil((esquema.bloques?.length || 0) / (angosto ? 1 : 2));
  const alto = Math.max(240, Math.min(620, 100 + (esquema.flujo?.length ? (angosto ? 60 * Math.ceil(esquema.flujo.length / 2) : 85) : 0) + filas * (angosto ? 150 : 130) + (esquema.nota ? 64 : 0)));
  const btn = "cursor-pointer rounded-full px-3 py-1 text-[12px] font-extrabold transition disabled:opacity-35";
  return (
    <div className="not-prose my-4" data-esquema-chat>
      <div style={{ height: alto }}>
        <EsquemaAnimado key={clave} esquema={esquema} ver={paso ?? undefined} foco={paso !== null ? paso - 1 : -1} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        {paso === null ? (
          <>
            <button type="button" className={`${btn} bg-violet-100 text-violet-700 hover:bg-violet-200 dark:bg-violet-400/15 dark:text-violet-200`} onClick={() => (setPaso(1), setAuto(false))}>
              ▶ Ver paso a paso
            </button>
            <button type="button" className={`${btn} text-slate-500 hover:bg-slate-100 dark:text-sky-200/70 dark:hover:bg-white/5`} onClick={() => setClave((k) => k + 1)}>
              ↻ Dibujar de nuevo
            </button>
          </>
        ) : (
          <>
            <button type="button" className={`${btn} bg-white text-violet-700 shadow-sm dark:bg-white/10 dark:text-violet-200`} disabled={paso <= 1} onClick={() => (setAuto(false), setPaso(paso - 1))}>
              ◀ Anterior
            </button>
            <span className="px-1 text-[12px] font-bold text-slate-500 tabular-nums dark:text-sky-200/70">
              Paso {Math.min(paso, total)} de {total}
            </span>
            <button type="button" className={`${btn} bg-white text-violet-700 shadow-sm dark:bg-white/10 dark:text-violet-200`} disabled={paso >= total} onClick={() => (setAuto(false), setPaso(paso + 1))}>
              Siguiente ▶
            </button>
            <button type="button" className={`${btn} bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-200`} onClick={() => (paso >= total ? (setPaso(1), setAuto(true)) : setAuto((a) => !a))}>
              {auto ? "⏸ Pausa" : "⏵ Reproducir"}
            </button>
            <button type="button" className={`${btn} text-slate-500 dark:text-sky-200/70`} onClick={() => (setAuto(false), setPaso(null))}>
              Ver todo
            </button>
          </>
        )}
      </div>
    </div>
  );
}
