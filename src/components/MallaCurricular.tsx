/**
 * Malla curricular de Medicina (UPB Medellín) con el avance de Sophia.
 *
 * - Arriba: anillo con el % de la carrera, créditos, promedio y lo que se viene; un «camino» con los 13 semestres.
 * - Cada semestre es una tarjeta con sus asignaturas. Tocar el círculo de una asignatura la pasa de
 *   pendiente → cursando → aprobada; tocar su nombre abre el detalle (estado, nota, preguntar a Cinnabot).
 * - «Llevar a Mi semestre» pone las asignaturas de un semestre en la calculadora de notas y el horario.
 * - «Sincronizar» marca como aprobadas las de semestres archivados y como cursando las de Mi semestre.
 * El avance se guarda en la nube (`sophia-malla-v1`) y Cinnabot lo lee.
 */
import React from "react";
import {
  AREAS,
  CREDITOS_TOTALES,
  ETAPAS,
  MALLA,
  MALLA_FUENTE,
  cargarProgreso,
  estadoDe,
  guardarProgreso,
  limpiarProgreso,
  llevarAMiSemestre,
  marcarHasta,
  progresoVacio,
  resumenCarrera,
  sincronizarConNotas,
  type Area,
  type Asignatura,
  type EstadoAsig,
  type Progreso,
} from "../shared/malla";
import { cargarArchivo, cargarSemestre, guardarSemestre } from "../shared/semestre";
import { useApp } from "../context/AppContext";
import { toast } from "../lib/toast";

const Icon = ({ n, className = "" }: { n: string; className?: string }) => <span className={`material-symbols-outlined ${className}`}>{n}</span>;
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const f2 = (x: number) => x.toFixed(2).replace(".", ",");
const LOCAL = "malla:progreso";
const ETAPA_COLOR = ["from-sky-400 to-cyan-300", "from-pink-400 to-rose-300", "from-indigo-400 to-violet-300"];

/* ------------------------------ guardar (local al tiro, nube con calma) ------------------------------ */
function useProgreso() {
  const [p, setP] = React.useState<Progreso>(() => {
    try {
      const l = JSON.parse(localStorage.getItem(LOCAL) || "null");
      if (l) return limpiarProgreso(l);
      const viejo = Number(localStorage.getItem("malla:actual")); // versión anterior de la sección
      return viejo ? marcarHasta(progresoVacio(), viejo) : progresoVacio();
    } catch {
      return progresoVacio();
    }
  });
  const [estado, setEstado] = React.useState<"cargando" | "listo" | "guardando" | "sin-red">("cargando");
  const ultimo = React.useRef(p);
  const t = React.useRef<any>(null);
  React.useEffect(() => {
    cargarProgreso()
      .then((nube) => {
        // gana la nube si tiene algo; si no, se sube lo que había en el dispositivo
        if (nube.actual || Object.keys(nube.estados).length) (ultimo.current = nube), setP(nube);
        else if (ultimo.current.actual || Object.keys(ultimo.current.estados).length) guardarProgreso(ultimo.current).catch(() => {});
        setEstado("listo");
      })
      .catch(() => setEstado("sin-red"));
  }, []);
  const cambiar = React.useCallback((fn: (x: Progreso) => Progreso) => {
    const n = fn(ultimo.current);
    ultimo.current = n;
    setP(n);
    try {
      localStorage.setItem(LOCAL, JSON.stringify(n));
    } catch {}
    setEstado("guardando");
    clearTimeout(t.current);
    t.current = setTimeout(() => {
      guardarProgreso(ultimo.current)
        .then(() => setEstado("listo"))
        .catch(() => setEstado("sin-red"));
    }, 700);
  }, []);
  return { p, cambiar, estado };
}

/* ------------------------------ anillo ------------------------------ */
function Anillo({ pct, children }: { pct: number; children: React.ReactNode }) {
  const r = 58,
    c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-[150px] w-[150px] shrink-0 place-items-center">
      <svg viewBox="0 0 140 140" className="absolute inset-0 -rotate-90">
        <defs>
          <linearGradient id="malla-anillo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4db6f2" />
            <stop offset="100%" stopColor="#ff8fc3" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="70" r={r} fill="none" strokeWidth="12" className="stroke-white/80 dark:stroke-white/10" />
        <circle cx="70" cy="70" r={r} fill="none" strokeWidth="12" strokeLinecap="round" stroke="url(#malla-anillo)" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, pct))} style={{ transition: "stroke-dashoffset .9s cubic-bezier(.22,1,.36,1)" }} />
      </svg>
      <div className="relative text-center leading-none">{children}</div>
    </div>
  );
}

/* ------------------------------ sección ------------------------------ */
export function MallaCurricular() {
  const app: any = useApp();
  const { p, cambiar, estado } = useProgreso();
  const r = resumenCarrera(p);
  const [area, setArea] = React.useState<Area | null>(null);
  const [busca, setBusca] = React.useState("");
  const [soloFalta, setSoloFalta] = React.useState(false);
  const [sel, setSel] = React.useState<Asignatura | null>(null);
  const [llevar, setLlevar] = React.useState<number | null>(null);
  const [sincronizando, setSincronizando] = React.useState(false);

  const q = norm(busca.trim());
  const visible = (x: Asignatura) => (!area || x.area === area) && (!q || norm(x.nombre).includes(q)) && (!soloFalta || estadoDe(p, x.id) !== "aprobada");
  const ir = (n: number) => document.querySelector(`[data-semestre-malla="${n}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const siguiente = MALLA.find((s) => s.numero === (p.actual || 0) + 1);
  const rotar = (a: Asignatura) =>
    cambiar((x) => {
      const e = estadoDe(x, a.id);
      const estados = { ...x.estados };
      if (e === "pendiente") estados[a.id] = { e: "cursando" };
      else if (e === "cursando") estados[a.id] = { e: "aprobada" };
      else delete estados[a.id];
      return { ...x, estados };
    });
  const ponerEstado = (a: Asignatura, e: EstadoAsig | "pendiente", nota?: number) =>
    cambiar((x) => {
      const estados = { ...x.estados };
      if (e === "pendiente") delete estados[a.id];
      else estados[a.id] = e === "aprobada" && nota !== undefined && Number.isFinite(nota) ? { e, nota } : { e };
      return { ...x, estados };
    });

  const sincronizar = async () => {
    setSincronizando(true);
    try {
      const [arch, { sem }] = await Promise.all([cargarArchivo(), cargarSemestre()]);
      const res = sincronizarConNotas(p, arch.semestres, sem.materias);
      if (!res.cambios.length) toast.info("Ya estaba todo al día con tus notas ✨");
      else {
        cambiar(() => res.p);
        toast.success(`Listo: ${res.cambios.length} asignatura(s) actualizadas desde tus notas`);
      }
    } catch {
      toast.error("No pude leer tus notas (¿sin conexión?).");
    } finally {
      setSincronizando(false);
    }
  };
  const preguntar = (a: Asignatura, n: number) => {
    try {
      localStorage.setItem("cinnabot:borrador", `Cuéntame de qué se trata ${a.nombre} (semestre ${n} de mi carrera): qué temas entran, cómo prepararme y con qué materias anteriores se conecta.`);
    } catch {}
    app.setActiveTab?.("cinnabot");
  };
  const todoAprobado = (n: number) =>
    cambiar((x) => {
      const s = MALLA.find((y) => y.numero === n)!;
      const estados = { ...x.estados };
      for (const a of s.asignaturas) if (estados[a.id]?.e !== "aprobada") estados[a.id] = { e: "aprobada" };
      return { ...x, estados };
    });

  return (
    <div className="space-y-6" data-malla>
      {/* ---------- portada ---------- */}
      <section className="malla-portada relative overflow-hidden rounded-[32px] p-5 sm:p-7">
        <div className="pointer-events-none absolute -top-20 -left-16 h-64 w-64 rounded-full bg-sky-300/30 blur-3xl dark:bg-sky-500/10" aria-hidden />
        <div className="pointer-events-none absolute -right-10 -bottom-24 h-72 w-72 rounded-full bg-pink-300/30 blur-3xl dark:bg-pink-500/10" aria-hidden />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto_1fr]">
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[.18em] text-sky-600/80 dark:text-sky-300/80">🎓 Mi carrera</p>
            <h1 className="font-display mt-1 text-[clamp(26px,3.4vw,38px)] font-bold leading-[1.05]">
              Medicina
              <br />
              <span className="bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] bg-clip-text text-transparent">UPB Medellín</span>
            </h1>
            <p className="mt-2 text-[13px] font-semibold opacity-65">
              13 semestres · {CREDITOS_TOTALES} créditos · {MALLA.reduce((a, s) => a + s.asignaturas.length, 0)} asignaturas
            </p>
            <div className="mt-4 inline-flex items-center gap-1 rounded-full bg-white/80 p-1 shadow-sm dark:bg-white/10">
              <span className="px-3 text-[12.5px] font-extrabold">Voy en el semestre</span>
              <button type="button" onClick={() => cambiar((x) => marcarHasta(x, Math.max(1, (x.actual || 1) - 1)))} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-sky-50 dark:hover:bg-white/10" aria-label="Semestre anterior">
                <Icon n="remove" className="!text-[18px]" />
              </button>
              <span className="font-display grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#4db6f2] to-[#ff8fc3] text-[17px] font-bold text-white shadow" data-actual>
                {p.actual || "?"}
              </span>
              <button type="button" onClick={() => cambiar((x) => marcarHasta(x, Math.min(13, (x.actual || 0) + 1)))} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-sky-50 dark:hover:bg-white/10" aria-label="Semestre siguiente">
                <Icon n="add" className="!text-[18px]" />
              </button>
            </div>
            <p className="mt-1.5 pl-2 text-[11px] font-semibold opacity-50">Lo anterior queda aprobado y ese semestre, cursando. Después ajustas lo que quieras.</p>
          </div>

          <div className="flex justify-center">
            <Anillo pct={r.aprobados / r.total}>
              <span className="font-display block text-[34px] font-bold tabular-nums">{Math.round((r.aprobados / r.total) * 100)}%</span>
              <span className="mt-1 block text-[11px] font-black uppercase tracking-wider opacity-55">de la carrera</span>
              <span className="mt-1 block text-[12px] font-bold text-sky-600 tabular-nums dark:text-sky-300">
                {r.aprobados}/{r.total} créditos
              </span>
            </Anillo>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <Dato icono="verified" color="#10b981" valor={r.asigAprobadas} texto="aprobadas" extra={`${r.aprobados} créditos`} />
            <Dato icono="pending" color="#0ea5e9" valor={r.asigCursando} texto="cursando" extra={`${r.cursando} créditos`} />
            <Dato icono="grade" color="#ec4899" valor={r.promedio !== null ? f2(r.promedio) : "–"} texto="promedio" extra="de carrera" />
            {siguiente && (
              <button type="button" onClick={() => ir(siguiente.numero)} className="col-span-3 cursor-pointer rounded-2xl bg-white/80 px-3.5 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 dark:bg-white/[.07]">
                <span className="block text-[10.5px] font-black uppercase tracking-wider text-pink-500">✨ Se te viene · semestre {siguiente.numero}</span>
                <span className="mt-0.5 line-clamp-2 block text-[12.5px] font-bold">{siguiente.asignaturas.map((a) => a.nombre).join(" · ")}</span>
              </button>
            )}
          </div>
        </div>

        {/* camino de 13 semestres */}
        <div className="relative mt-7 overflow-x-auto pb-1">
          <div className="relative flex min-w-[720px] items-start justify-between px-2">
            <div className="absolute top-[19px] right-6 left-6 h-1.5 rounded-full bg-white/80 dark:bg-white/10" aria-hidden />
            <div className="absolute top-[19px] left-6 h-1.5 rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] transition-all duration-700" style={{ width: `calc((100% - 48px) * ${Math.max(0, (p.actual || 1) - 1) / 12})` }} aria-hidden />
            {MALLA.map((s) => {
              const ps = r.porSemestre[s.numero - 1];
              const hecho = ps.aprobados >= ps.total;
              const actual = s.numero === p.actual;
              return (
                <button key={s.numero} type="button" onClick={() => ir(s.numero)} className="group relative z-[1] flex w-12 cursor-pointer flex-col items-center gap-1" title={`Semestre ${s.numero}: ${ps.aprobados}/${ps.total} créditos`} data-paso={s.numero}>
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-full text-[14px] font-black transition group-hover:scale-110 ${
                      actual ? "malla-latido bg-gradient-to-br from-[#4db6f2] to-[#ff8fc3] text-white shadow-lg" : hecho ? "bg-emerald-400 text-white shadow" : ps.aprobados ? "bg-white text-sky-600 ring-2 ring-sky-300 dark:bg-[#15263f]" : "bg-white text-slate-400 shadow-sm dark:bg-[#15263f] dark:text-slate-400"
                    }`}
                  >
                    {hecho && !actual ? <Icon n="check" className="!text-[20px]" /> : s.numero}
                  </span>
                  <span className={`text-[10px] font-extrabold ${actual ? "text-pink-500" : "opacity-45"}`}>{actual ? "aquí ☁️" : `${ps.total} cr`}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- herramientas ---------- */}
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(AREAS) as Area[]).map((k) => {
          const a = AREAS[k];
          const on = area === k;
          return (
            <button key={k} type="button" onClick={() => setArea(on ? null : k)} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-extrabold transition ${on ? "shadow-md" : "border-transparent bg-white/70 hover:bg-white dark:bg-white/[.06] dark:hover:bg-white/10"}`} style={on ? { background: a.suave, borderColor: a.color, color: a.color } : undefined} data-area={k}>
              {a.icono} {a.nombre}
            </button>
          );
        })}
        <button type="button" onClick={() => setSoloFalta((v) => !v)} className={`flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-extrabold transition ${soloFalta ? "bg-slate-800 text-white dark:bg-white dark:text-slate-800" : "bg-white/70 hover:bg-white dark:bg-white/[.06]"}`}>
          <Icon n="filter_alt" className="!text-[16px]" /> Lo que me falta
        </button>
        <div className="flex-1" />
        <label className="flex min-w-[190px] items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 shadow-sm dark:bg-white/[.06]">
          <Icon n="search" className="!text-[18px] opacity-50" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar asignatura" className="w-full bg-transparent text-[13px] font-semibold outline-none placeholder:opacity-50" />
        </label>
        <button type="button" onClick={sincronizar} disabled={sincronizando} className="glass-pill-btn flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-extrabold disabled:opacity-50" title="Marca aprobadas las materias de tus semestres archivados (con su nota) y cursando las de Mi semestre" data-sincronizar>
          <Icon n="sync" className={`!text-[17px] ${sincronizando ? "animate-spin" : ""}`} /> Sincronizar con mis notas
        </button>
        <span className="text-[11px] font-bold opacity-45" title="Se guarda en la nube y Cinnabot lo lee">
          {estado === "guardando" ? "Guardando…" : estado === "sin-red" ? "⚠️ Sin conexión" : estado === "cargando" ? "…" : "☁️ Guardado"}
        </span>
      </div>

      {/* ---------- semestres ---------- */}
      {ETAPAS.map((et, ie) => (
        <section key={et.nombre} className="space-y-3">
          <div className="flex items-center gap-3">
            <span className={`h-2.5 w-10 rounded-full bg-gradient-to-r ${ETAPA_COLOR[ie]}`} />
            <h2 className="font-display text-[18px] font-bold">{et.nombre}</h2>
            <span className="text-[12px] font-bold opacity-45">
              semestres {et.desde}–{et.hasta}
            </span>
          </div>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
            {MALLA.filter((s) => s.numero >= et.desde && s.numero <= et.hasta).map((s) => {
              const ps = r.porSemestre[s.numero - 1];
              const actual = s.numero === p.actual;
              const hecho = ps.aprobados >= ps.total;
              const lista = s.asignaturas.filter(visible);
              return (
                <article key={s.numero} data-semestre-malla={s.numero} className={`malla-semestre relative flex scroll-mt-24 flex-col overflow-hidden rounded-[26px] ${actual ? "malla-actual" : ""} ${!lista.length ? "opacity-50" : ""}`}>
                  <header className="flex items-center gap-3 px-4 pt-4 pb-3">
                    <span className={`font-display grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-[18px] font-bold ${actual ? "bg-gradient-to-br from-[#4db6f2] to-[#ff8fc3] text-white shadow-md" : hecho ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-200" : "bg-white text-slate-500 shadow-sm dark:bg-white/10 dark:text-slate-300"}`}>
                      {hecho && !actual ? <Icon n="check" className="!text-[22px]" /> : s.numero}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-extrabold leading-tight">
                        Semestre {s.numero}
                        {actual && <span className="ml-1.5 rounded-full bg-pink-100 px-2 py-0.5 align-middle text-[9.5px] font-black tracking-wider text-pink-600 dark:bg-pink-500/20 dark:text-pink-200">ESTÁS AQUÍ</span>}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-500" style={{ width: `${(ps.aprobados / ps.total) * 100}%` }} />
                        </div>
                        <span className="text-[11px] font-bold tabular-nums opacity-55">
                          {ps.aprobados}/{ps.total} cr
                        </span>
                      </div>
                    </div>
                  </header>
                  <ul className="flex-1 space-y-1 px-2.5 pb-2">
                    {lista.map((a) => {
                      const ar = AREAS[a.area];
                      const e = estadoDe(p, a.id);
                      const nota = p.estados[a.id]?.nota;
                      return (
                        <li key={a.id} className={`malla-fila flex items-center gap-2 rounded-2xl px-2 py-1.5 ${e === "aprobada" ? "malla-aprobada" : e === "cursando" ? "malla-cursando" : ""}`} data-asignatura={a.nombre} data-estado={e}>
                          <button
                            type="button"
                            onClick={() => rotar(a)}
                            className={`grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border-2 transition hover:scale-110 ${e === "aprobada" ? "border-emerald-400 bg-emerald-400 text-white" : e === "cursando" ? "border-sky-400 bg-sky-50 text-sky-500 dark:bg-sky-500/15" : "border-slate-300 bg-white text-transparent hover:text-slate-300 dark:border-white/20 dark:bg-white/5"}`}
                            title={e === "pendiente" ? "Marcar: la estoy cursando" : e === "cursando" ? "Marcar: aprobada" : "Quitar (pendiente)"}
                            aria-label={`${a.nombre}: ${e}. Cambiar estado`}
                            data-rotar
                          >
                            <Icon n={e === "cursando" ? "more_horiz" : "check"} className="!text-[16px]" />
                          </button>
                          <button type="button" onClick={() => setSel(a)} className="min-w-0 flex-1 cursor-pointer text-left">
                            <span className={`block truncate text-[13px] font-bold ${e === "aprobada" ? "opacity-70" : ""}`} title={a.nombre}>
                              {a.nombre}
                            </span>
                            <span className="flex items-center gap-1.5 text-[10.5px] font-bold">
                              <span className="h-1.5 w-1.5 rounded-full" style={{ background: ar.color }} />
                              <span style={{ color: ar.color }}>{ar.nombre}</span>
                              <span className="opacity-45">· {a.creditos} cr</span>
                            </span>
                          </button>
                          {e === "aprobada" && nota !== undefined && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11.5px] font-black tabular-nums text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">{f2(nota)}</span>}
                          {e === "cursando" && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-black text-sky-700 dark:bg-sky-500/20 dark:text-sky-200">cursando</span>}
                        </li>
                      );
                    })}
                    {!lista.length && <li className="px-2 py-3 text-center text-[12px] font-semibold opacity-50">Nada con ese filtro</li>}
                  </ul>
                  <footer className="flex items-center gap-1.5 border-t border-white/60 px-3 py-2 dark:border-white/5">
                    <button type="button" onClick={() => setLlevar(s.numero)} className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-extrabold text-sky-700 transition hover:bg-sky-50 dark:text-sky-200 dark:hover:bg-white/10" title="Agrega estas asignaturas a Mi semestre para poner notas y horario" data-llevar={s.numero}>
                      <Icon n="move_to_inbox" className="!text-[16px]" /> Llevar a Mi semestre
                    </button>
                    <span className="flex-1" />
                    {!hecho && (
                      <button type="button" onClick={() => todoAprobado(s.numero)} className="cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-extrabold text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-200 dark:hover:bg-white/10" title="Marcar todo el semestre como aprobado">
                        ✓ Todo aprobado
                      </button>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      <p className="text-center text-[11.5px] font-semibold opacity-55">
        Fuente:{" "}
        <a href={MALLA_FUENTE.url} target="_blank" rel="noreferrer" className="underline decoration-dotted">
          plan de estudios de la UPB
        </a>{" "}
        (revisado el 26-11-2026). La página dice {MALLA_FUENTE.creditosAnunciados} créditos en total; la suma de sus asignaturas da {CREDITOS_TOTALES}.
      </p>

      {sel && <Detalle a={sel} p={p} onCerrar={() => setSel(null)} onEstado={(e, n) => ponerEstado(sel, e, n)} onPreguntar={() => preguntar(sel, MALLA.find((s) => s.asignaturas.includes(sel))!.numero)} />}
      {llevar !== null && <Llevar numero={llevar} onCerrar={() => setLlevar(null)} onIr={() => app.setActiveTab?.("semestre")} />}
    </div>
  );
}

function Dato({ icono, color, valor, texto, extra }: { icono: string; color: string; valor: React.ReactNode; texto: string; extra: string }) {
  return (
    <div className="rounded-2xl bg-white/80 px-3 py-2.5 shadow-sm dark:bg-white/[.07]">
      <div className="flex items-center gap-1.5" style={{ color }}>
        <Icon n={icono} className="!text-[17px]" />
        <span className="font-display text-[22px] font-bold tabular-nums">{valor}</span>
      </div>
      <p className="text-[11px] font-extrabold leading-tight">{texto}</p>
      <p className="text-[10.5px] font-semibold opacity-50">{extra}</p>
    </div>
  );
}

/* ------------------------------ detalle de una asignatura ------------------------------ */
function Detalle({ a, p, onCerrar, onEstado, onPreguntar }: { a: Asignatura; p: Progreso; onCerrar: () => void; onEstado: (e: EstadoAsig | "pendiente", nota?: number) => void; onPreguntar: () => void }) {
  const ar = AREAS[a.area];
  const e = estadoDe(p, a.id);
  const sem = MALLA.find((s) => s.asignaturas.includes(a))!;
  const [nota, setNota] = React.useState(p.estados[a.id]?.nota?.toString() || "");
  const valor = () => (nota.trim() === "" ? undefined : Number(nota.replace(",", ".")));
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/25 p-3 sm:items-center" onClick={onCerrar} role="dialog" aria-label={a.nombre} data-detalle>
      <div className="w-full max-w-md overflow-hidden rounded-[28px] bg-white shadow-2xl dark:bg-[#13233b]" onClick={(ev) => ev.stopPropagation()}>
        <div className="flex items-center gap-3 px-5 pt-5 pb-4" style={{ background: `linear-gradient(135deg, ${ar.suave}, transparent)` }}>
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-[28px] shadow-sm dark:bg-white/10">{ar.icono}</span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[19px] font-bold leading-tight">{a.nombre}</p>
            <p className="mt-0.5 text-[12px] font-bold" style={{ color: ar.color }}>
              {ar.nombre} · semestre {sem.numero} · {a.creditos} {a.creditos === 1 ? "crédito" : "créditos"}
            </p>
          </div>
          <button type="button" onClick={onCerrar} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full hover:bg-white/70 dark:hover:bg-white/10" aria-label="Cerrar">
            <Icon n="close" />
          </button>
        </div>
        <div className="space-y-4 px-5 pt-2 pb-5">
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1 dark:bg-white/5">
            {(
              [
                ["pendiente", "Pendiente", "radio_button_unchecked"],
                ["cursando", "Cursando", "pending"],
                ["aprobada", "Aprobada", "verified"],
              ] as const
            ).map(([k, t, ic]) => (
              <button key={k} type="button" onClick={() => onEstado(k, k === "aprobada" ? valor() : undefined)} className={`flex cursor-pointer items-center justify-center gap-1 rounded-xl py-2 text-[12.5px] font-extrabold transition ${e === k ? (k === "aprobada" ? "bg-emerald-400 text-white shadow" : k === "cursando" ? "bg-sky-400 text-white shadow" : "bg-white shadow dark:bg-white/15") : "opacity-60 hover:opacity-100"}`} data-estado-boton={k}>
                <Icon n={ic} className="!text-[16px]" /> {t}
              </button>
            ))}
          </div>
          {e === "aprobada" && (
            <label className="flex flex-wrap items-center gap-3">
              <span className="text-[12.5px] font-extrabold">Nota final</span>
              <input type="number" step={0.01} min={0} max={5} value={nota} onChange={(ev) => setNota(ev.target.value)} onBlur={() => onEstado("aprobada", valor())} placeholder="ej. 4,2" className="w-28 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[14px] font-bold outline-none focus:ring-2 focus:ring-emerald-200 dark:border-white/10 dark:bg-white/5" data-nota />
              <span className="text-[11px] font-semibold opacity-50">opcional, para tu promedio de carrera</span>
            </label>
          )}
          <button type="button" onClick={onPreguntar} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#6a9fe3] to-[#38c6e8] py-3 text-[13.5px] font-extrabold text-white shadow-md transition hover:brightness-105">
            <Icon n="smart_toy" className="!text-[19px]" /> Preguntarle a Cinnabot por esta materia
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ llevar un semestre a «Mi semestre» ------------------------------ */
function Llevar({ numero, onCerrar, onIr }: { numero: number; onCerrar: () => void; onIr: () => void }) {
  const s = MALLA.find((x) => x.numero === numero)!;
  const [conHum, setConHum] = React.useState(true);
  const [actuales, setActuales] = React.useState<string[] | null>(null);
  const [trabajando, setTrabajando] = React.useState(false);
  React.useEffect(() => {
    cargarSemestre()
      .then(({ sem }) => setActuales(sem.materias.map((m) => m.nombre)))
      .catch(() => setActuales([]));
  }, []);
  const ya = new Set((actuales || []).map((n) => n.toLowerCase()));
  const otras = (actuales || []).filter((n) => !s.asignaturas.some((a) => a.nombre.toLowerCase() === n.toLowerCase()));
  const hacer = async () => {
    setTrabajando(true);
    try {
      const { sem } = await cargarSemestre();
      const r = llevarAMiSemestre(sem, numero, conHum);
      if (r.agregadas.length) await guardarSemestre(r.sem);
      toast.success(r.agregadas.length ? `📥 ${r.agregadas.length} materias del semestre ${numero} quedaron en Mi semestre` : "Esas materias ya estaban en Mi semestre");
      onCerrar();
      if (r.agregadas.length) onIr();
    } catch {
      toast.error("No pude guardarlo (¿sin conexión?).");
    } finally {
      setTrabajando(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/25 p-3 sm:items-center" onClick={onCerrar} role="dialog" aria-label="Llevar a Mi semestre" data-llevar-modal>
      <div className="w-full max-w-md space-y-4 rounded-[28px] bg-white p-5 shadow-2xl dark:bg-[#13233b]" onClick={(ev) => ev.stopPropagation()}>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-pink-100 text-2xl dark:from-sky-500/20 dark:to-pink-500/20">📥</span>
          <div>
            <p className="font-display text-[18px] font-bold">Semestre {numero} → Mi semestre</p>
            <p className="text-[12px] font-semibold opacity-60">Para poner sus notas, exámenes y horario</p>
          </div>
        </div>
        <ul className="space-y-1">
          {s.asignaturas.map((a) => {
            const fuera = !conHum && a.area === "humanidades";
            const esta = ya.has(a.nombre.toLowerCase());
            return (
              <li key={a.id} className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] font-bold ${fuera ? "line-through opacity-35" : ""}`} style={{ background: `${AREAS[a.area].color}10` }}>
                <span>{AREAS[a.area].icono}</span>
                <span className="flex-1">{a.nombre}</span>
                <span className="text-[11px] opacity-50">{esta ? "ya está" : `${a.creditos} cr`}</span>
              </li>
            );
          })}
        </ul>
        <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-bold">
          <input type="checkbox" checked={conHum} onChange={(e) => setConHum(e.target.checked)} className="h-4 w-4 accent-pink-500" />
          Incluir humanidades y ética
        </label>
        {otras.length > 0 && (
          <p className="rounded-2xl bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            Mi semestre ya tiene otras materias ({otras.slice(0, 4).join(", ")}
            {otras.length > 4 ? "…" : ""}). Si son de un semestre que terminó, archívalo primero en Notas → «Archivar semestre».
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCerrar} className="glass-pill-btn cursor-pointer rounded-full px-4 py-2 text-[12.5px] font-extrabold">
            Cancelar
          </button>
          <button type="button" onClick={hacer} disabled={trabajando || actuales === null} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] px-5 py-2 text-[13px] font-extrabold text-white shadow-md disabled:opacity-50" data-confirmar-llevar>
            {trabajando ? "Agregando…" : "Agregar"}
          </button>
        </div>
      </div>
    </div>
  );
}
