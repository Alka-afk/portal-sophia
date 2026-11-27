/**
 * Malla curricular de Medicina (UPB Medellín): los 13 semestres como columnas, cada asignatura como una tarjeta
 * del color de su área y alta según sus créditos. Sophia marca en qué semestre va y ve su avance.
 * En celular, los semestres van uno debajo del otro.
 */
import React from "react";
import { AREAS, CREDITOS_TOTALES, ETAPAS, MALLA, MALLA_FUENTE, creditosDe, type Area, type Asignatura } from "../shared/malla";
import { cargarSemestre } from "../shared/semestre";

const Icon = ({ n, className = "" }: { n: string; className?: string }) => <span className={`material-symbols-outlined ${className}`}>{n}</span>;
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const CLAVE = "malla:actual";

export function MallaCurricular() {
  const [actual, setActual] = React.useState<number>(() => Number(localStorage.getItem(CLAVE)) || 0);
  const [area, setArea] = React.useState<Area | null>(null);
  const [busca, setBusca] = React.useState("");
  const [sel, setSel] = React.useState<Asignatura | null>(null);
  const riel = React.useRef<HTMLDivElement>(null);

  // si no lo ha elegido, se toma el número de «Mi semestre»
  React.useEffect(() => {
    if (actual) return;
    cargarSemestre()
      .then(({ sem }) => sem.numero && setActual(Math.min(13, sem.numero)))
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (actual) localStorage.setItem(CLAVE, String(actual));
  }, [actual]);
  // al abrir, la columna del semestre actual queda a la vista
  React.useEffect(() => {
    if (!actual) return;
    const r = riel.current;
    const el = r?.querySelector<HTMLElement>(`[data-semestre-malla="${actual}"]`);
    if (!el || !r || r.scrollWidth <= r.clientWidth) return;
    const x = el.getBoundingClientRect().left - r.getBoundingClientRect().left + r.scrollLeft;
    r.scrollTo({ left: Math.max(0, x - r.clientWidth * 0.3), behavior: "smooth" }); // se ve también lo que ya pasó
  }, [actual]);

  const hechos = MALLA.filter((s) => actual && s.numero < actual).reduce((a, s) => a + creditosDe(s), 0);
  const total = MALLA.reduce((a, s) => a + s.asignaturas.length, 0);
  const q = norm(busca.trim());
  const coincide = (x: Asignatura) => (!area || x.area === area) && (!q || norm(x.nombre).includes(q));
  const porArea = (Object.keys(AREAS) as Area[]).map((k) => ({ k, cr: MALLA.flatMap((s) => s.asignaturas).filter((x) => x.area === k).reduce((a, x) => a + x.creditos, 0) }));
  const mover = (d: number) => riel.current?.scrollBy({ left: d * 460, behavior: "smooth" });
  const semDe = (x: Asignatura) => MALLA.find((s) => s.asignaturas.includes(x))!.numero;

  return (
    <div className="space-y-5" data-malla>
      {/* encabezado */}
      <section className="materia-card relative overflow-hidden !p-0">
        <div className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-gradient-to-br from-sky-200/50 to-pink-200/40 blur-2xl dark:from-sky-500/10 dark:to-pink-500/10" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5 px-5 py-5 sm:px-7">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-gradient-to-br from-sky-100 to-pink-100 text-[34px] shadow-sm dark:from-sky-500/20 dark:to-pink-500/20">🎓</div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-[.16em] text-sky-600/80 dark:text-sky-300/80">Malla curricular</p>
            <h1 className="font-display text-[clamp(22px,3vw,30px)] font-bold leading-tight">
              Medicina <span className="bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] bg-clip-text text-transparent">UPB Medellín</span>
            </h1>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[12px] font-extrabold">
              <span className="rounded-full bg-white/80 px-2.5 py-1 shadow-sm dark:bg-white/10">📅 13 semestres</span>
              <span className="rounded-full bg-white/80 px-2.5 py-1 shadow-sm dark:bg-white/10">⭐ {CREDITOS_TOTALES} créditos</span>
              <span className="rounded-full bg-white/80 px-2.5 py-1 shadow-sm dark:bg-white/10">📚 {total} asignaturas</span>
            </div>
          </div>
          {/* en qué semestre va */}
          <div className="w-full rounded-3xl bg-white/75 p-4 shadow-sm sm:w-[340px] dark:bg-white/[.06]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-extrabold">Voy en el semestre</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setActual((a) => Math.max(1, (a || 1) - 1))} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-sky-50 hover:bg-sky-100 dark:bg-white/10" aria-label="Semestre anterior">
                  <Icon n="remove" className="!text-[18px]" />
                </button>
                <span className="font-display w-9 text-center text-[24px] font-bold tabular-nums text-sky-600 dark:text-sky-300" data-actual>
                  {actual || "–"}
                </span>
                <button type="button" onClick={() => setActual((a) => Math.min(13, (a || 0) + 1))} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-sky-50 hover:bg-sky-100 dark:bg-white/10" aria-label="Semestre siguiente">
                  <Icon n="add" className="!text-[18px]" />
                </button>
              </div>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-sky-100 dark:bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] transition-all duration-700" style={{ width: `${(hechos / CREDITOS_TOTALES) * 100}%` }} />
            </div>
            <p className="mt-1.5 text-[11.5px] font-bold opacity-65">
              {actual ? `${hechos} de ${CREDITOS_TOTALES} créditos aprobados · ${Math.round((hechos / CREDITOS_TOTALES) * 100)} % de la carrera` : "Elige tu semestre para ver tu avance"}
            </p>
          </div>
        </div>
        {/* barra de áreas (proporcional a sus créditos) */}
        <div className="flex h-2 w-full">
          {porArea.map(({ k, cr }) => (
            <span key={k} title={`${AREAS[k].nombre}: ${cr} créditos`} style={{ width: `${(cr / CREDITOS_TOTALES) * 100}%`, background: AREAS[k].color, opacity: 0.75 }} />
          ))}
        </div>
      </section>

      {/* filtros */}
      <div className="flex flex-wrap items-center gap-2">
        {porArea.map(({ k, cr }) => {
          const a = AREAS[k];
          const on = area === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setArea(on ? null : k)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-extrabold transition ${on ? "shadow-md" : "border-transparent bg-white/70 hover:bg-white dark:bg-white/[.06] dark:hover:bg-white/10"}`}
              style={on ? { background: a.suave, borderColor: a.color, color: a.color } : undefined}
              data-area={k}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />
              {a.icono} {a.nombre}
              <span className="opacity-50">{cr} cr</span>
            </button>
          );
        })}
        <div className="flex-1" />
        <label className="flex min-w-[200px] items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 shadow-sm dark:bg-white/[.06]">
          <Icon n="search" className="!text-[18px] opacity-50" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar asignatura" className="w-full bg-transparent text-[13px] font-semibold outline-none placeholder:opacity-50" />
        </label>
        <div className="hidden gap-1 md:flex">
          <button type="button" onClick={() => mover(-1)} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/80 shadow-sm hover:bg-white dark:bg-white/10" aria-label="Ver semestres anteriores">
            <Icon n="chevron_left" />
          </button>
          <button type="button" onClick={() => mover(1)} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/80 shadow-sm hover:bg-white dark:bg-white/10" aria-label="Ver semestres siguientes">
            <Icon n="chevron_right" />
          </button>
        </div>
      </div>

      {/* la malla */}
      <div ref={riel} className="malla-riel -mx-1 overflow-x-auto px-1 pb-3 max-md:overflow-visible">
        <div className="flex gap-4 max-md:flex-col md:w-max">
          {ETAPAS.map((et) => (
            <div key={et.nombre} className="flex flex-col gap-2">
              <div className="flex items-center gap-2 px-1">
                <span className="text-[11px] font-black uppercase tracking-[.16em] opacity-50">{et.nombre}</span>
                <span className="h-px flex-1 bg-gradient-to-r from-slate-300/80 to-transparent dark:from-white/15" />
              </div>
              <div className="flex gap-3 max-md:flex-col">
                {MALLA.filter((s) => s.numero >= et.desde && s.numero <= et.hasta).map((s) => {
                  const estado = !actual ? "" : s.numero < actual ? "hecho" : s.numero === actual ? "actual" : "";
                  return (
                    <section
                      key={s.numero}
                      data-semestre-malla={s.numero}
                      className={`relative mt-2 flex flex-col rounded-[26px] p-2.5 transition md:w-[212px] ${estado === "actual" ? "bg-gradient-to-b from-sky-100 to-pink-50 shadow-[0_0_0_3px_#7dd3fc,0_18px_40px_-20px_rgba(56,140,220,.7)] dark:from-sky-500/20 dark:to-pink-500/10" : "bg-white/55 dark:bg-white/[.04]"}`}
                    >
                      <header className="mb-2 flex items-center gap-2 px-1.5 pt-1">
                        <span className={`grid h-9 w-9 place-items-center rounded-2xl font-display text-[16px] font-bold ${estado === "actual" ? "bg-gradient-to-br from-[#4db6f2] to-[#ff8fc3] text-white" : estado === "hecho" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200" : "bg-white text-slate-600 shadow-sm dark:bg-white/10 dark:text-slate-200"}`}>
                          {estado === "hecho" ? <Icon n="check" className="!text-[19px]" /> : s.numero}
                        </span>
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block text-[13px] font-extrabold">Semestre {s.numero}</span>
                          <span className="block text-[11px] font-bold opacity-50">
                            {creditosDe(s)} créditos · {s.asignaturas.length} asig.
                          </span>
                        </span>
                        {estado === "actual" && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] px-2.5 py-0.5 text-[9.5px] font-black tracking-wider text-white shadow-md">ESTÁS AQUÍ ☁️</span>}
                      </header>
                      <div className="flex flex-col gap-1.5">
                        {s.asignaturas.map((x) => {
                          const a = AREAS[x.area];
                          const visible = coincide(x);
                          return (
                            <button
                              key={x.id}
                              type="button"
                              onClick={() => setSel(sel?.id === x.id ? null : x)}
                              data-asignatura={x.nombre}
                              className={`malla-asig group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border px-3 py-2 text-left transition hover:-translate-y-0.5 hover:shadow-md ${visible ? "" : "opacity-20 saturate-0"} ${estado === "hecho" ? "opacity-70" : ""} ${sel?.id === x.id ? "ring-2 ring-offset-1 dark:ring-offset-transparent" : ""}`}
                              style={{ minHeight: 40 + x.creditos * 7, borderColor: `${a.color}33`, ["--a-suave" as any]: a.suave, ["--a-osc" as any]: a.oscuro, ["--tw-ring-color" as any]: a.color }}
                            >
                              <span className="absolute inset-y-0 left-0 w-1" style={{ background: a.color }} />
                              <span className="text-[12.5px] font-bold leading-snug text-slate-800 dark:text-slate-100">{x.nombre}</span>
                              <span className="mt-1 flex items-center gap-1.5">
                                <span className="rounded-full px-1.5 py-px text-[10px] font-black" style={{ color: a.color, background: `${a.color}1a` }}>
                                  {x.creditos} {x.creditos === 1 ? "crédito" : "créditos"}
                                </span>
                                <span className="text-[11px] opacity-60">{a.icono}</span>
                                {estado === "hecho" && <Icon n="check_circle" className="!text-[14px] text-emerald-500" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {sel && (
        <div className="materia-card fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 !p-4 shadow-2xl md:bottom-6" role="dialog" aria-label={sel.nombre} data-detalle>
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl" style={{ background: AREAS[sel.area].suave }}>
            {AREAS[sel.area].icono}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display truncate text-[16px] font-bold">{sel.nombre}</p>
            <p className="text-[12px] font-semibold opacity-65">
              Semestre {semDe(sel)} · {sel.creditos} {sel.creditos === 1 ? "crédito" : "créditos"} · {AREAS[sel.area].nombre}
            </p>
          </div>
          <button type="button" onClick={() => setSel(null)} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Cerrar">
            <Icon n="close" className="!text-[18px]" />
          </button>
        </div>
      )}

      <p className="text-center text-[11.5px] font-semibold opacity-55">
        Fuente:{" "}
        <a href={MALLA_FUENTE.url} target="_blank" rel="noreferrer" className="underline decoration-dotted">
          plan de estudios de la UPB
        </a>{" "}
        (revisado el 26-11-2026). La página dice {MALLA_FUENTE.creditosAnunciados} créditos en total; la suma de sus asignaturas da {CREDITOS_TOTALES}.
      </p>
    </div>
  );
}
