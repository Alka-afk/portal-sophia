/**
 * Grilla semanal editable de «Mi semestre» (lunes a sábado; domingo opcional).
 * - Arrastrar un bloque: cambia de día y de hora (cada 15 min).
 * - Tirador de arriba o de abajo: lo estira o lo acorta.
 * - Tocar un espacio vacío: agrega una clase ahí. Tocar un bloque: lo edita.
 * - Las clases que no hay «esta semana» se ven punteadas (se pueden volver a activar).
 * La hora de «ahora» y el día de hoy son los de Colombia.
 */
import React from "react";
import { DIAS_CORTOS, aHora, aMin, carriles, choques, colorDe, hayClase, lunesDe, nombreClase, rangoHoras, sumarDias, TIPOS, type Clase, type Semestre } from "../../shared/semestre";
import { Icon } from "../cuaderno/Dialogos";

const PX = 60; // alto de una hora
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
  const conDomingo = sem.clases.some((c) => c.dia === 0);
  const [domingo, setDomingo] = React.useState(conDomingo);
  React.useEffect(() => {
    if (conDomingo) setDomingo(true);
  }, [conDomingo]);
  const dias = domingo ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5, 6];
  const { desde, hasta } = rangoHoras(sem);
  const alto = (hasta - desde) * PX;
  const cols = React.useRef<HTMLDivElement>(null);
  const [arr, setArr] = React.useState<Arrastre | null>(null);
  const arrRef = React.useRef<Arrastre | null>(null);
  const [foco, setFoco] = React.useState<string | null>(null); // materia resaltada desde la leyenda
  const [fijo, setFijo] = React.useState<string | null>(null);
  const resaltada = foco || fijo;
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

  const fmt = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
  const esEstaSemana = lunes === lunesDe(hoy);
  const enSemana = sem.clases.filter((c) => hayClase(c, lunes));
  const horasSemana = enSemana.reduce((a, c) => a + (aMin(c.fin) - aMin(c.inicio)), 0) / 60;
  const columnas = `44px repeat(${dias.length}, minmax(0,1fr))`;
  const lanes = carriles(
    sem.clases
      .filter((c) => hayClase(c, lunes) || c.id === arr?.id)
      .map((c) => (arr?.id === c.id ? { id: c.id, dia: arr.dia, ini: arr.ini, fin: arr.fin } : { id: c.id, dia: c.dia, ini: aMin(c.inicio), fin: aMin(c.fin) })),
  );

  return (
    <div className="materia-card overflow-hidden !p-0" data-horario-semana>
      {/* barra de la semana */}
      <div className="flex flex-wrap items-center gap-2 px-4 pb-2 pt-3.5">
        <div className="flex items-center gap-1 rounded-full bg-white/60 p-1 shadow-sm dark:bg-white/10">
          <button type="button" onClick={() => setLunes(sumarDias(lunes, -7))} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full transition hover:bg-white dark:hover:bg-white/10" aria-label="Semana anterior">
            <Icon name="chevron_left" className="!text-[19px]" />
          </button>
          <span className="min-w-[124px] text-center text-[13px] font-extrabold">
            {fmt(lunes)} – {fmt(sumarDias(lunes, 6))}
          </span>
          <button type="button" onClick={() => setLunes(sumarDias(lunes, 7))} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full transition hover:bg-white dark:hover:bg-white/10" aria-label="Semana siguiente">
            <Icon name="chevron_right" className="!text-[19px]" />
          </button>
        </div>
        {!esEstaSemana && (
          <button type="button" onClick={() => setLunes(lunesDe(hoy))} className="cursor-pointer rounded-full bg-gradient-to-r from-sky-400 to-pink-400 px-3 py-1.5 text-[11.5px] font-extrabold text-white shadow-sm">
            Volver a esta semana
          </button>
        )}
        <span className="rounded-full bg-white/60 px-3 py-1.5 text-[11.5px] font-bold opacity-80 dark:bg-white/10">
          {enSemana.length} clases · {Number(horasSemana.toFixed(1)).toString().replace(".", ",")} h
        </span>
        <span className="flex-1" />
        <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white/60 px-3 py-1.5 text-[11.5px] font-bold dark:bg-white/10">
          <input type="checkbox" checked={domingo} onChange={(e) => setDomingo(e.target.checked)} className="accent-pink-500" /> Domingo
        </label>
      </div>
      {/* leyenda: pasa el mouse (o toca) una materia para resaltar sus clases */}
      {sem.materias.some((m) => enSemana.some((c) => c.materiaId === m.id)) && (
        <div className="flex flex-wrap gap-1.5 px-4 pb-2" data-leyenda>
          {sem.materias
            .filter((m) => sem.clases.some((c) => c.materiaId === m.id))
            .map((m) => {
              const col = colorDe(sem, { materiaId: m.id } as Clase);
              const horas = enSemana.filter((c) => c.materiaId === m.id).reduce((a, c) => a + aMin(c.fin) - aMin(c.inicio), 0) / 60;
              const activa = resaltada === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onMouseEnter={() => setFoco(m.id)}
                  onMouseLeave={() => setFoco(null)}
                  onClick={() => setFijo(fijo === m.id ? null : m.id)}
                  style={{ background: col.bg, color: col.texto, borderColor: activa ? col.texto : col.borde }}
                  className={`flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-extrabold transition dark:!bg-white/10 dark:!text-white ${activa ? "scale-105 shadow-md" : resaltada ? "opacity-50" : ""}`}
                >
                  {m.icono} {m.nombre}
                  <span className="opacity-60">· {Number(horas.toFixed(1)).toString().replace(".", ",")} h</span>
                </button>
              );
            })}
        </div>
      )}
      <p className="hidden px-4 pb-2 text-[11px] font-semibold opacity-50 md:block">✋ Arrastra para mover · estira desde los bordes · toca un espacio libre para agregar una clase</p>

      <div className="overflow-x-auto px-2 pb-3">
        <div className="min-w-[500px]">
          {/* encabezado de días */}
          <div className="grid gap-1 pb-2" style={{ gridTemplateColumns: columnas }}>
            <span />
            {dias.map((d) => {
              const f = fechaDe(d);
              const esHoy = f === hoy;
              const ex = sem.evaluaciones.filter((e) => e.fecha === f);
              return (
                <div
                  key={d}
                  className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 transition ${esHoy ? "bg-gradient-to-br from-sky-400 to-pink-400 text-white shadow-md shadow-pink-300/30 dark:shadow-none" : "bg-white/45 dark:bg-white/[.04]"}`}
                >
                  <span className={`text-[10.5px] font-black uppercase tracking-[.14em] ${esHoy ? "" : "opacity-55"}`}>{esHoy ? "Hoy" : DIAS_CORTOS[d]}</span>
                  <span className="font-display text-[19px] font-bold leading-none">{Number(f.slice(8))}</span>
                  {!ex.length && (
                    <span className={`text-[9.5px] font-bold ${esHoy ? "opacity-90" : "opacity-45"}`}>
                      {(() => {
                        const n = enSemana.filter((c) => c.dia === d).length;
                        return n ? `${n} clase${n > 1 ? "s" : ""}` : "libre";
                      })()}
                    </span>
                  )}
                  {ex.slice(0, 1).map((e) => (
                    <span key={e.id} title={`${e.titulo} (${e.peso} %)`} className={`max-w-full truncate rounded-full px-1.5 text-[9.5px] font-extrabold ${esHoy ? "bg-white/30" : "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200"}`}>
                      📝 {e.titulo}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>

          {/* cuerpo */}
          <div className="relative grid" style={{ gridTemplateColumns: columnas, height: alto }}>
            <div className="relative">
              {Array.from({ length: hasta - desde }, (_, i) => (
                <span key={i} className={`absolute right-2 rounded-full px-1 text-[10.5px] font-bold tabular-nums ${esEstaSemana && Math.floor(ahoraMin / 60) === desde + i ? "bg-pink-500 text-white opacity-100" : "opacity-45"} ${i ? "-translate-y-1/2" : "translate-y-0.5"}`} style={{ top: i * PX }}>
                  {`${String(desde + i).padStart(2, "0")}:00`}
                </span>
              ))}
            </div>
            <div ref={cols} className="relative col-span-full col-start-2 grid gap-1" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0,1fr))` }}>
              {/* franjas de hora */}
              <div className="pointer-events-none absolute inset-0" aria-hidden>
                {Array.from({ length: hasta - desde }, (_, i) => (
                  <div key={i} className={`absolute inset-x-0 border-t border-slate-200/50 dark:border-white/[.05] ${i % 2 ? "bg-slate-100/30 dark:bg-white/[.015]" : ""}`} style={{ top: i * PX, height: PX }}>
                    <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200/40 dark:border-white/[.03]" />
                  </div>
                ))}
              </div>
              {dias.map((d) => {
                const f = fechaDe(d);
                const esHoy = f === hoy;
                const libre = !enSemana.some((c) => c.dia === d);
                return (
                  <div key={d} className={`relative rounded-2xl ${esHoy ? "bg-gradient-to-b from-sky-100/50 via-pink-50/30 to-transparent dark:from-sky-500/[.07] dark:via-pink-500/[.04]" : ""}`} onClick={(e) => e.target === e.currentTarget && tocarVacio(e, d)} data-dia={d}>
                    {libre && <span className="pointer-events-none absolute inset-x-0 top-6 text-center text-[11.5px] font-bold opacity-35">Día libre 🌸</span>}
                    {esHoy && ahoraMin >= desde * 60 && ahoraMin <= hasta * 60 && (
                      <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: ((ahoraMin - desde * 60) / 60) * PX }} data-linea-ahora>
                        <span className="-ml-1 rounded-full bg-pink-500 px-1.5 py-px text-[9.5px] font-black tabular-nums text-white shadow">{aHora(ahoraMin)}</span>
                        <span className="h-[2px] flex-1 rounded-full bg-gradient-to-r from-pink-500 to-pink-300/40" />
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
                const dur = fin - ini;
                const corto = dur < 60;
                const esHoy = fechaDe(dia) === hoy;
                const ahora = esHoy && !salta && ini <= ahoraMin && ahoraMin < fin;
                const paso = esHoy && fin <= ahoraMin;
                const m = sem.materias.find((x) => x.id === c.materiaId);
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
                    style={{
                      ...estiloBloque(sem, c),
                      left: `calc((100% - ${(dias.length - 1) * 4}px) / ${dias.length} * (${col} + ${(lanes.get(c.id)?.carril || 0) / (lanes.get(c.id)?.de || 1)}) + ${col * 4 + 1}px)`,
                      width: `calc((100% - ${(dias.length - 1) * 4}px) / ${dias.length} / ${lanes.get(c.id)?.de || 1} - 2px)`,
                      top: ((ini - desde * 60) / 60) * PX + 2,
                      height: (dur / 60) * PX - 4,
                      touchAction: "none",
                    }}
                    className={`group absolute z-10 flex cursor-grab select-none flex-col gap-0.5 overflow-hidden rounded-2xl bg-[linear-gradient(160deg,var(--c-bg)_0%,var(--c-bg)_55%,color-mix(in_srgb,var(--c-borde)_45%,var(--c-bg))_100%)] py-1.5 pl-3 pr-2 text-[var(--c-texto)] shadow-[0_6px_16px_-10px_var(--c-borde)] ring-1 ring-[var(--c-borde)] transition-[box-shadow,transform,opacity] hover:-translate-y-px hover:shadow-[0_10px_22px_-10px_var(--c-borde)] active:cursor-grabbing dark:bg-[linear-gradient(160deg,var(--c-oscuro),rgba(15,23,42,.35))] dark:text-white dark:ring-white/10 ${a?.movio ? "z-30 scale-[1.02] opacity-95 shadow-xl !ring-2 !ring-pink-400" : ""} ${salta ? "!bg-none border-2 border-dashed border-[var(--c-borde)] opacity-50" : ""} ${choca ? "!ring-2 !ring-amber-400" : ""} ${ahora ? "!ring-2 !ring-pink-400 shadow-[0_0_0_4px_rgba(244,114,182,.18)]" : ""} ${paso ? "opacity-55 saturate-50" : ""} ${resaltada && resaltada !== c.materiaId ? "!opacity-20 saturate-0" : ""} ${resaltada === c.materiaId ? "z-20 scale-[1.03] shadow-lg" : ""}`}
                  >
                    <span className="absolute inset-y-1.5 left-1 w-1 rounded-full bg-[var(--c-borde)]" aria-hidden />
                    <span onPointerDown={(e) => empezar(e, c, "arriba")} className="absolute inset-x-0 top-0 h-2 cursor-ns-resize opacity-0 transition group-hover:opacity-100" aria-hidden>
                      <span className="mx-auto mt-0.5 block h-1 w-7 rounded-full bg-current opacity-40" />
                    </span>
                    <span className="flex min-w-0 items-center gap-1">
                      {!corto && <span className="grid h-5 w-5 shrink-0 place-items-center rounded-lg bg-white/70 text-[12px] dark:bg-white/15">{m?.icono}</span>}
                      <span className={`truncate font-extrabold leading-tight ${corto ? "text-[11px]" : "text-[12.5px]"}`}>
                        {corto && m?.icono} {m?.nombre}
                      </span>
                    </span>
                    {!corto && c.titulo && <span className="truncate text-[11px] font-bold opacity-80">{c.titulo}</span>}
                    {!corto && (
                      <span className="truncate text-[10.5px] font-bold tabular-nums opacity-70">
                        {aHora(ini)} – {aHora(fin)}
                      </span>
                    )}
                    {dur >= 105 && c.lugar && <span className="truncate text-[10.5px] font-semibold opacity-65">📍 {c.lugar}</span>}
                    <span className="mt-auto flex flex-wrap items-center gap-1">
                      {ahora && <span className="animate-pulse rounded-full bg-pink-500 px-1.5 text-[9px] font-black uppercase tracking-wider text-white">Ahora</span>}
                      {salta && <span className="text-[9.5px] font-black uppercase">No hay esta semana</span>}
                      {!salta && dur >= 120 && c.tipo !== "clase" && <span className="rounded-full bg-white/60 px-1.5 text-[9.5px] font-extrabold dark:bg-white/10">{TIPOS[c.tipo]}</span>}
                    </span>
                    <span onPointerDown={(e) => empezar(e, c, "abajo")} className="absolute inset-x-0 bottom-0 h-2.5 cursor-ns-resize opacity-0 transition group-hover:opacity-100" aria-hidden>
                      <span className="mx-auto mt-1 block h-1 w-7 rounded-full bg-current opacity-40" />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {!sem.clases.length && <p className="px-4 pb-4 text-center text-[12.5px] font-bold opacity-60">Toca cualquier espacio de la grilla para agregar tu primera clase 🌸</p>}
    </div>
  );
}
