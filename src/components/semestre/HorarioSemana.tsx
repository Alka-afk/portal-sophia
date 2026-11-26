/**
 * Grilla semanal editable de «Mi semestre».
 * - Arrastrar un bloque: cambia de día y de hora (cada 15 min).
 * - Tirador de arriba o de abajo: lo estira o lo acorta.
 * - Tocar un espacio vacío: agrega una clase ahí. Tocar un bloque: lo edita.
 * - Las clases que no hay «esta semana» se ven punteadas (se pueden volver a activar).
 */
import React from "react";
import { DIAS_CORTOS, aHora, aMin, choques, colorDe, hayClase, lunesDe, nombreClase, rangoHoras, sumarDias, TIPOS, type Clase, type Semestre } from "../../shared/semestre";
import { Icon } from "../cuaderno/Dialogos";

const PX = 56; // alto de una hora
const SNAP = 15;
type Arrastre = { id: string; modo: "mover" | "arriba" | "abajo"; x0: number; y0: number; movio: boolean; dia: number; ini: number; fin: number };

export function estiloBloque(sem: Semestre, c: Clase): React.CSSProperties {
  const col = colorDe(sem, c);
  return { ["--c-bg" as any]: col.bg, ["--c-borde" as any]: col.borde, ["--c-texto" as any]: col.texto, ["--c-oscuro" as any]: col.oscuro };
}

export default function HorarioSemana({
  sem,
  hoy,
  ahoraMin,
  lunes,
  setLunes,
  onEditar,
  onNueva,
  onCambiar,
}: {
  sem: Semestre;
  hoy: string;
  ahoraMin: number;
  lunes: string;
  setLunes: (l: string) => void;
  onEditar: (id: string) => void;
  onNueva: (dia: number, inicio: string) => void;
  onCambiar: (id: string, ch: Partial<Clase>) => void;
}) {
  const conFinde = sem.clases.some((c) => c.dia === 6 || c.dia === 0);
  const [finde, setFinde] = React.useState(conFinde);
  React.useEffect(() => {
    if (conFinde) setFinde(true);
  }, [conFinde]);
  const dias = finde ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5];
  const { desde, hasta } = rangoHoras(sem);
  const alto = (hasta - desde) * PX;
  const cols = React.useRef<HTMLDivElement>(null);
  const [arr, setArr] = React.useState<Arrastre | null>(null);
  const arrRef = React.useRef<Arrastre | null>(null);
  arrRef.current = arr;

  const fechaDe = (dia: number) => sumarDias(lunes, (dia + 6) % 7);
  const colAncho = () => (cols.current ? cols.current.getBoundingClientRect().width / dias.length : 100);

  const empezar = (e: React.PointerEvent, c: Clase, modo: Arrastre["modo"]) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setArr({ id: c.id, modo, x0: e.clientX, y0: e.clientY, movio: false, dia: c.dia, ini: aMin(c.inicio), fin: aMin(c.fin) });
  };
  const mover = (e: React.PointerEvent) => {
    const a = arrRef.current;
    if (!a) return;
    const c = sem.clases.find((x) => x.id === a.id)!;
    const dx = e.clientX - a.x0,
      dy = e.clientY - a.y0;
    if (!a.movio && Math.hypot(dx, dy) < 5) return;
    const dMin = Math.round(((dy / PX) * 60) / SNAP) * SNAP;
    const i0 = aMin(c.inicio),
      f0 = aMin(c.fin),
      dur = f0 - i0;
    let { dia, ini, fin } = a;
    if (a.modo === "mover") {
      const idx = Math.max(0, Math.min(dias.length - 1, dias.indexOf(c.dia) + Math.round(dx / colAncho())));
      dia = dias[idx];
      ini = Math.max(desde * 60, Math.min(hasta * 60 - dur, i0 + dMin));
      fin = ini + dur;
    } else if (a.modo === "abajo") fin = Math.max(i0 + SNAP, Math.min(24 * 60, f0 + dMin));
    else ini = Math.min(f0 - SNAP, Math.max(0, i0 + dMin));
    setArr({ ...a, movio: true, dia, ini, fin });
  };
  const soltar = () => {
    const a = arrRef.current;
    setArr(null);
    if (!a) return;
    if (!a.movio) return onEditar(a.id);
    onCambiar(a.id, { dia: a.dia, inicio: aHora(a.ini), fin: aHora(a.fin) });
  };
  const tocarVacio = (e: React.MouseEvent, dia: number) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const min = desde * 60 + Math.floor((((e.clientY - r.top) / PX) * 60) / 30) * 30;
    onNueva(dia, aHora(Math.min(min, hasta * 60 - 60)));
  };

  const etiquetaSemana = () => {
    const f = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
    return `${f(lunes)} – ${f(sumarDias(lunes, 6))}`;
  };
  const esEstaSemana = lunes === lunesDe(hoy);

  return (
    <div className="materia-card overflow-hidden p-0" data-horario-semana>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/60 px-4 py-3 dark:border-white/10">
        <button type="button" onClick={() => setLunes(sumarDias(lunes, -7))} className="glass-pill-btn grid h-8 w-8 cursor-pointer place-items-center rounded-full" aria-label="Semana anterior">
          <Icon name="chevron_left" className="!text-[18px]" />
        </button>
        <span className="min-w-[130px] text-center text-[13px] font-extrabold">{etiquetaSemana()}</span>
        <button type="button" onClick={() => setLunes(sumarDias(lunes, 7))} className="glass-pill-btn grid h-8 w-8 cursor-pointer place-items-center rounded-full" aria-label="Semana siguiente">
          <Icon name="chevron_right" className="!text-[18px]" />
        </button>
        {!esEstaSemana && (
          <button type="button" onClick={() => setLunes(lunesDe(hoy))} className="cursor-pointer rounded-full bg-sky-100 px-3 py-1 text-[11.5px] font-extrabold text-sky-700 dark:bg-sky-500/20 dark:text-sky-200">
            Esta semana
          </button>
        )}
        <span className="flex-1" />
        <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] font-bold opacity-70">
          <input type="checkbox" checked={finde} onChange={(e) => setFinde(e.target.checked)} className="accent-pink-500" /> Sáb y dom
        </label>
        <span className="hidden text-[11px] font-semibold opacity-50 md:inline">Arrastra para mover · estira desde los bordes · toca un espacio para agregar</span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          {/* encabezado de días */}
          <div className="grid border-b border-slate-200/60 dark:border-white/10" style={{ gridTemplateColumns: `46px repeat(${dias.length}, minmax(0,1fr))` }}>
            <span />
            {dias.map((d) => {
              const f = fechaDe(d);
              const esHoy = f === hoy;
              const ex = sem.evaluaciones.filter((e) => e.fecha === f);
              return (
                <div key={d} className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 ${esHoy ? "bg-gradient-to-b from-sky-100/80 to-transparent dark:from-sky-500/15" : ""}`}>
                  <span className={`text-[11px] font-black uppercase tracking-wider ${esHoy ? "text-sky-600 dark:text-sky-300" : "opacity-55"}`}>{DIAS_CORTOS[d]}</span>
                  <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1 text-[12.5px] font-extrabold ${esHoy ? "bg-sky-500 text-white" : ""}`}>{Number(f.slice(8))}</span>
                  {ex.slice(0, 2).map((e) => (
                    <span key={e.id} title={`${e.titulo} (${e.peso} %)`} className="max-w-full truncate rounded-full bg-pink-100 px-1.5 text-[10px] font-extrabold text-pink-700 dark:bg-pink-500/20 dark:text-pink-200">
                      📝 {e.titulo}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>

          {/* cuerpo */}
          <div className="relative grid" style={{ gridTemplateColumns: `46px repeat(${dias.length}, minmax(0,1fr))`, height: alto }}>
            <div className="relative">
              {Array.from({ length: hasta - desde }, (_, i) => (
                <span key={i} className={`absolute right-1.5 text-[10.5px] font-bold tabular-nums opacity-45 ${i ? "-translate-y-1/2" : "translate-y-0.5"}`} style={{ top: i * PX }}>
                  {`${String(desde + i).padStart(2, "0")}:00`}
                </span>
              ))}
            </div>
            <div ref={cols} className="relative col-span-full col-start-2 grid" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0,1fr))` }}>
              {/* líneas de hora */}
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                {Array.from({ length: hasta - desde }, (_, i) => (
                  <div key={i} className="absolute inset-x-0 border-t border-slate-200/55 dark:border-white/[.06]" style={{ top: i * PX }} />
                ))}
              </div>
              {dias.map((d) => {
                const f = fechaDe(d);
                const esHoy = f === hoy;
                return (
                  <div key={d} className={`relative border-l border-slate-200/55 dark:border-white/[.06] ${esHoy ? "bg-sky-50/40 dark:bg-sky-500/[.04]" : ""}`} onClick={(e) => e.target === e.currentTarget && tocarVacio(e, d)} data-dia={d}>
                    {esHoy && ahoraMin >= desde * 60 && ahoraMin <= hasta * 60 && (
                      <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: ((ahoraMin - desde * 60) / 60) * PX }}>
                        <span className="-ml-1 h-2.5 w-2.5 rounded-full bg-pink-500 shadow" />
                        <span className="h-0.5 flex-1 bg-pink-500/80" />
                      </div>
                    )}
                  </div>
                );
              })}
              {/* bloques */}
              {sem.clases.map((c) => {
                const a = arr?.id === c.id ? arr : null;
                const dia = a ? a.dia : c.dia;
                const col = dias.indexOf(dia);
                if (col < 0) return null;
                const ini = a ? a.ini : aMin(c.inicio),
                  fin = a ? a.fin : aMin(c.fin);
                const salta = !hayClase(c, lunes);
                const choca = !a && choques(sem, c).length > 0;
                const corto = fin - ini < 60;
                return (
                  <div
                    key={c.id}
                    data-clase={c.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${nombreClase(sem, c)}, ${c.inicio} a ${c.fin}`}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onEditar(c.id))}
                    onPointerDown={(e) => empezar(e, c, "mover")}
                    onPointerMove={mover}
                    onPointerUp={soltar}
                    onPointerCancel={() => setArr(null)}
                    style={{ ...estiloBloque(sem, c), left: `calc(${(col / dias.length) * 100}% + 3px)`, width: `calc(${100 / dias.length}% - 6px)`, top: ((ini - desde * 60) / 60) * PX + 1, height: ((fin - ini) / 60) * PX - 2, touchAction: "none" }}
                    className={`group absolute z-10 flex cursor-grab select-none flex-col overflow-hidden rounded-xl border-l-4 border-[var(--c-borde)] bg-[var(--c-bg)] px-2 py-1 text-[var(--c-texto)] shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing dark:bg-[var(--c-oscuro)] dark:text-white ${a?.movio ? "z-30 opacity-90 shadow-xl ring-2 ring-pink-400" : ""} ${salta ? "border-dashed opacity-45" : ""} ${choca ? "ring-2 ring-amber-400/80" : ""}`}
                  >
                    <span
                      onPointerDown={(e) => empezar(e, c, "arriba")}
                      className="absolute inset-x-0 top-0 h-2 cursor-ns-resize opacity-0 group-hover:opacity-100"
                      aria-hidden
                    >
                      <span className="mx-auto mt-0.5 block h-1 w-6 rounded-full bg-current opacity-40" />
                    </span>
                    <span className={`truncate font-extrabold leading-tight ${corto ? "text-[11px]" : "text-[12.5px]"}`}>
                      {sem.materias.find((m) => m.id === c.materiaId)?.icono} {nombreClase(sem, c)}
                    </span>
                    {!corto && (
                      <span className="truncate text-[11px] font-bold opacity-75">
                        {aHora(ini)}–{aHora(fin)}
                        {c.lugar ? ` · ${c.lugar}` : ""}
                      </span>
                    )}
                    {fin - ini >= 120 && c.tipo !== "clase" && <span className="mt-auto truncate text-[10.5px] font-bold opacity-60">{TIPOS[c.tipo]}</span>}
                    {salta && <span className="mt-auto text-[10px] font-black uppercase">No hay esta semana</span>}
                    <span onPointerDown={(e) => empezar(e, c, "abajo")} className="absolute inset-x-0 bottom-0 h-2.5 cursor-ns-resize opacity-0 group-hover:opacity-100" aria-hidden>
                      <span className="mx-auto mt-1 block h-1 w-6 rounded-full bg-current opacity-40" />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {!sem.clases.length && <p className="border-t border-slate-200/60 px-4 py-3 text-center text-[12.5px] font-bold opacity-60 dark:border-white/10">Toca cualquier espacio de la grilla para agregar tu primera clase 🌸</p>}
    </div>
  );
}
