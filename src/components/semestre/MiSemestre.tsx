/**
 * «Mi semestre»: horario, notas y calendario juntos (prueba nueva; el horario y la calculadora viejos siguen igual).
 * Todo se guarda solo en la nube (un documento). Si se marca como oficial, Cinnabot, Discord y el resumen
 * de la noche usan esto en vez de lo viejo.
 */
import React from "react";
import { AnimatePresence, motion } from "motion/react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useApp } from "../../context/AppContext";
import { toast } from "../../lib/toast";
import { importarTodo } from "../../lib/semestreImportar";
import { COLORES, DIAS, aMin, cargarSemestre, diasEntre, estadoMateria, guardarSemestre, hayClase, lunesDe, nombreClase, nuevoId, promedioGeneral, proximosExamenes, semestreVacio, type Clase, type Semestre } from "../../shared/semestre";
import { DIAS_ANTES, cargarEstudio, examenesPorPreparar, type Estudio, type EstudioExamen } from "../../shared/semestreEstudio";
import { Icon, Modal } from "../cuaderno/Dialogos";
import HorarioSemana from "./HorarioSemana";
import Estadisticas from "./Estadisticas";
import { EditorClase, botonPrincipal, botonSuave, campo, etiqueta, resolverMateria, type Borrador } from "./Piezas";

const Notas = React.lazy(() => import("./Notas"));
const Calendario = React.lazy(() => import("./Calendario"));
const ease = [0.22, 1, 0.36, 1] as const;
type Vista = "horario" | "notas" | "calendario";

/** Todo el semestre va en hora de Colombia (donde estudia Sophia), aunque el portal se abra desde Chile. */
export const ZONA = "America/Bogota";
export function horaColombia(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  const fecha = `${p.year}-${p.month}-${p.day}`;
  return { fecha, min: Number(p.hour) * 60 + Number(p.minute), seg: Number(p.second), dia: new Date(fecha + "T12:00:00Z").getUTCDay() };
}
const fechaLocal = () => horaColombia().fecha;
const minutosAhora = () => horaColombia().min;
const f2 = (x: number) => x.toFixed(2).replace(".", ",");
const fechaCorta = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("es-CL", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Pide a Cinnabot el material de un examen (NDJSON con latidos). */
async function pedirPreparacion(evalId: string, hoy: string): Promise<EstudioExamen> {
  const r = await fetch("/api/semestre/preparar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ evalId, hoy }) });
  const lineas = (await r.text())
    .split("\n")
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const fin = lineas.find((l: any) => l.done || l.error);
  if (!fin) throw new Error(r.ok ? "Cinnabot no respondió." : `Error ${r.status}`);
  if (fin.error) throw new Error(fin.error);
  return fin;
}

export function MiSemestre() {
  const { setActiveTab } = useApp() as any;
  const [sem, setSem] = React.useState<Semestre | null>(null);
  const [existe, setExiste] = React.useState(false);
  const [estudio, setEstudio] = React.useState<Estudio>({});
  const [error, setError] = React.useState("");
  const [estado, setEstado] = React.useState<"" | "guardando" | "guardado" | "error">("");
  const [vista, setVista] = React.useState<Vista>(() => (localStorage.getItem("semestre:vista") as Vista) || "horario");
  const [hoy, setHoy] = React.useState(fechaLocal);
  const [ahoraMin, setAhoraMin] = React.useState(minutosAhora);
  const [lunes, setLunes] = React.useState(() => lunesDe(fechaLocal()));
  const [diaCal, setDiaCal] = React.useState(fechaLocal);
  const [editor, setEditor] = React.useState<{ b: Borrador; nueva: boolean } | null>(null);
  const [ajustes, setAjustes] = React.useState(false);
  const [importando, setImportando] = React.useState(false);
  const [preparando, setPreparando] = React.useState<Set<string>>(new Set());
  const [guia, setGuia] = React.useState<string | null>(null);
  const pendiente = React.useRef<number | undefined>(undefined);
  const ultimo = React.useRef<Semestre | null>(null);

  React.useEffect(() => localStorage.setItem("semestre:vista", vista), [vista]);
  React.useEffect(() => {
    const t = window.setInterval(() => (setAhoraMin(minutosAhora()), setHoy(fechaLocal())), 30_000);
    return () => clearInterval(t);
  }, []);

  const cargar = React.useCallback(async () => {
    try {
      const [r, e] = await Promise.all([cargarSemestre(), cargarEstudio().catch(() => ({}))]);
      if (pendiente.current) return; // hay cambios sin subir: no los pisa
      ultimo.current = r.sem;
      setSem(r.sem);
      setExiste(r.existe);
      setEstudio(e);
      setError("");
    } catch (e: any) {
      setError(e?.message || "No pude abrir la nube.");
    }
  }, []);
  React.useEffect(() => {
    cargar();
    const f = () => document.visibilityState === "visible" && cargar();
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [cargar]);

  /** Cambia y guarda solo (espera 0,7 s por si siguen los cambios). */
  const cambiar = React.useCallback((fn: (s: Semestre) => Semestre) => {
    // sin «updater» de React: así fn corre una sola vez (los ids nuevos no cambian entre la pantalla y la nube)
    const n = fn(ultimo.current || semestreVacio());
    ultimo.current = n;
    setSem(n);
    setExiste(true);
    setEstado("guardando");
    clearTimeout(pendiente.current);
    pendiente.current = window.setTimeout(async () => {
      pendiente.current = undefined;
      try {
        if (ultimo.current) await guardarSemestre(ultimo.current);
        setEstado("guardado");
      } catch {
        setEstado("error");
        toast.error("No pude guardar en la nube. Reviso de nuevo en un rato.");
      }
    }, 700);
  }, []);
  React.useEffect(() => () => {
    if (pendiente.current && ultimo.current) {
      clearTimeout(pendiente.current);
      guardarSemestre(ultimo.current).catch(() => {});
    }
  }, []);

  /* --------- Cinnabot prepara los exámenes de la semana (una vez al día cada uno) --------- */
  const preparar = React.useCallback(
    async (evalId: string, avisar = false) => {
      setPreparando((p) => new Set(p).add(evalId));
      try {
        const r = await pedirPreparacion(evalId, hoy);
        setEstudio((e) => ({ ...e, [evalId]: r }));
        if (avisar) toast.success(`✨ Listo: ${r.preguntas} preguntas para practicar`);
      } catch (e: any) {
        if (avisar) toast.error(e?.message || "Cinnabot no pudo preparar el material.");
      } finally {
        setPreparando((p) => {
          const n = new Set(p);
          n.delete(evalId);
          return n;
        });
      }
    },
    [hoy],
  );
  const yaPidio = React.useRef(false);
  React.useEffect(() => {
    if (!sem || yaPidio.current) return;
    const toca = examenesPorPreparar(sem, estudio, hoy);
    if (!toca.length) return;
    yaPidio.current = true;
    (async () => {
      for (const e of toca.slice(0, 3)) await preparar(e.id);
    })();
  }, [sem, estudio, hoy, preparar]);

  /* --------- clases --------- */
  const guardarClase = (b: Borrador, cerrar: boolean) => {
    cambiar((s0) => {
      const r = resolverMateria(s0, b.materiaId);
      if (!r) return s0;
      const c: Clase = { ...b, materiaId: r.id };
      const s = r.sem;
      return s.clases.some((x) => x.id === c.id) ? { ...s, clases: s.clases.map((x) => (x.id === c.id ? c : x)) } : { ...s, clases: [...s.clases, c] };
    });
    if (cerrar) setEditor(null);
  };
  const editar = (id: string) => {
    const c = sem?.clases.find((x) => x.id === id);
    if (c) setEditor({ b: { ...c }, nueva: false });
  };
  const nuevaClase = (dia: number, inicio: string) => {
    const fin = Math.min(aMin(inicio) + 60, 24 * 60 - 1);
    setEditor({ b: { id: nuevoId(), materiaId: sem?.materias[0]?.id || "nueva:", dia, inicio, fin: `${String(Math.floor(fin / 60)).padStart(2, "0")}:${String(fin % 60).padStart(2, "0")}`, tipo: "clase" }, nueva: true });
  };

  const importar = async () => {
    if (!sem) return;
    setImportando(true);
    try {
      const { sem: n, resumen } = await importarTodo(sem);
      cambiar(() => n);
      toast.success(`Traje ${resumen} 🎉`);
    } catch (e: any) {
      toast.error(e?.message || "No pude traer lo de antes.");
    } finally {
      setImportando(false);
    }
  };

  if (error && !sem)
    return (
      <div className="materia-card space-y-3 p-6" role="alert">
        <p className="font-display text-lg font-bold">☁️ No pude abrir tu semestre</p>
        <p className="text-[13px] font-semibold opacity-75">{error}</p>
        <button type="button" onClick={cargar} className={botonSuave}>
          Reintentar
        </button>
      </div>
    );
  if (!sem)
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-36 rounded-3xl" />
        <div className="skeleton h-[480px] rounded-3xl" />
      </div>
    );

  /* --------- datos del encabezado --------- */
  const total = Math.max(1, diasEntre(sem.inicio, sem.fin));
  const pasados = Math.max(0, Math.min(total, diasEntre(sem.inicio, hoy)));
  const pct = Math.round((pasados / total) * 100);
  const prom = promedioGeneral(sem);
  const examenes = proximosExamenes(sem, hoy, 60);
  const vacio = !sem.materias.length && !sem.clases.length && !sem.numero; // tras archivar un semestre (queda con número) se sigue viendo, con el archivo abajo

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="space-y-5" data-semestre>
      {/* ---------- encabezado ---------- */}
      <div className="liquid-glass relative overflow-hidden px-5 py-5 sm:px-7" style={{ isolation: "isolate" }}>
        <div className="lib-aurora" aria-hidden />
        <div className="relative flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-[10.5px] font-black uppercase tracking-[.18em] opacity-50">Horario · notas · calendario</span>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              <span className="lib-gradient-text">{sem.nombre}</span> 🗓️
            </h1>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px] font-bold">
              <span className="flex items-center gap-2 rounded-full bg-white/60 px-3 py-1 dark:bg-white/10" title={`${fechaCorta(sem.inicio)} → ${fechaCorta(sem.fin)}`}>
                <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-white/15">
                  <span className="block h-full rounded-full bg-gradient-to-r from-sky-400 to-pink-400" style={{ width: `${pct}%` }} />
                </span>
                {hoy < sem.inicio ? `empieza el ${fechaCorta(sem.inicio)}` : hoy > sem.fin ? "terminado 🎉" : `${pct} % · quedan ${diasEntre(hoy, sem.fin)} días`}
              </span>
              {prom !== null && <span className="rounded-full bg-white/60 px-3 py-1 dark:bg-white/10">Promedio {f2(prom)}</span>}
              {examenes[0] && (
                <span className="rounded-full bg-pink-100/80 px-3 py-1 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200">
                  📝 {examenes[0].titulo} · {examenes[0].faltan === 0 ? "hoy" : examenes[0].faltan === 1 ? "mañana" : `en ${examenes[0].faltan} días`}
                </span>
              )}
              <span className="text-[11px] font-bold opacity-55" aria-live="polite">
                {estado === "guardando" ? "☁️ Guardando…" : estado === "guardado" ? "☁️ Guardado" : estado === "error" ? "⚠️ Sin guardar" : ""}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setAjustes(true)} className={botonSuave} data-ajustes>
              <Icon name="tune" className="!text-[17px]" /> Ajustes
            </button>
          </div>
        </div>
      </div>

      {vacio ? (
        <div className="materia-card mx-auto max-w-2xl space-y-4 p-7 text-center" data-empezar>
          <p className="text-4xl">🌸</p>
          <h2 className="font-display text-2xl font-bold">Armemos tu semestre</h2>
          <p className="mx-auto max-w-md text-[13.5px] font-semibold opacity-70">Aquí van juntos el horario, las notas y el calendario. Puedo traer lo que ya tienes en el horario y en la calculadora (sin cambiar nada de allá), o puedes empezar de cero.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={importar} disabled={importando} className={botonPrincipal} data-importar>
              <Icon name="download" className="!text-[18px]" /> {importando ? "Trayendo…" : "Traer mi horario y mis notas"}
            </button>
            <button type="button" onClick={() => nuevaClase(1, "08:00")} className={botonSuave}>
              Empezar de cero
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-4">
            {/* pestañas */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full bg-white/60 p-1 shadow-sm dark:bg-white/10" role="tablist">
                {(
                  [
                    ["horario", "calendar_view_week", "Horario"],
                    ["notas", "calculate", "Notas"],
                    ["calendario", "calendar_month", "Calendario"],
                  ] as [Vista, string, string][]
                ).map(([v, ic, t]) => (
                  <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)} className={`flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-extrabold transition ${vista === v ? "bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] text-white shadow" : "opacity-65 hover:opacity-100"}`} data-vista={v}>
                    <Icon name={ic} className="!text-[17px]" /> {t}
                  </button>
                ))}
              </div>
              <span className="flex-1" />
              {vista === "horario" && (
                <button type="button" onClick={() => nuevaClase(new Date().getDay() || 1, "08:00")} className={botonSuave}>
                  <Icon name="add" className="!text-[17px]" /> Clase
                </button>
              )}
            </div>
            <React.Suspense fallback={<div className="skeleton h-[480px] rounded-3xl" />}>
              {vista === "horario" && <HorarioSemana sem={sem} hoy={hoy} ahoraMin={ahoraMin} lunes={lunes} setLunes={setLunes} onEditar={editar} onNueva={nuevaClase} onCambiar={(id, ch) => cambiar((s) => ({ ...s, clases: s.clases.map((c) => (c.id === id ? { ...c, ...ch } : c)) }))} />}
              {vista === "notas" && <Notas sem={sem} cambiar={cambiar} hoy={hoy} />}
              {vista === "calendario" && <Calendario sem={sem} cambiar={cambiar} hoy={hoy} dia={diaCal} setDia={setDiaCal} />}
            </React.Suspense>
          </div>

          {/* ---------- costado: hoy y exámenes ---------- */}
          <aside className="space-y-4">
            <EnVivo sem={sem} />
            <div className="materia-card space-y-3 p-4" data-examenes>
              <div className="flex items-center gap-2">
                <h3 className="flex-1 text-[11px] font-black uppercase tracking-wider opacity-55">Exámenes que vienen</h3>
                <button type="button" onClick={() => (setVista("calendario"), setDiaCal(hoy))} className="cursor-pointer text-[11.5px] font-extrabold text-sky-600 dark:text-sky-300">
                  + Agregar
                </button>
              </div>
              {!examenes.length && <p className="text-[12.5px] font-semibold opacity-60">Cuando agregues un examen en el calendario, aparece aquí y Cinnabot te ayuda a prepararlo desde una semana antes.</p>}
              {examenes.slice(0, 6).map((e) => {
                const col = COLORES[e.materia?.color || "rosa"];
                const est = estudio[e.id];
                const cargando = preparando.has(e.id);
                const enVentana = e.faltan <= DIAS_ANTES;
                const st = e.materia ? estadoMateria(sem, e.materia.id) : null;
                return (
                  <div key={e.id} className="space-y-2 rounded-2xl bg-gradient-to-br from-[var(--ex-bg)] to-transparent p-3 dark:from-[var(--ex-dk)]" style={{ ["--ex-bg" as any]: col.bg, ["--ex-dk" as any]: col.oscuro }} data-examen={e.titulo}>
                    <div className="flex items-start gap-2">
                      <span className="text-xl">{e.materia?.icono || "📝"}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-extrabold">{e.titulo}</p>
                        <p className="truncate text-[11.5px] font-bold opacity-65">
                          {e.materia?.nombre} · {e.peso} % · {fechaCorta(e.fecha!)}
                        </p>
                      </div>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-black tabular-nums text-[var(--ex-tx)] dark:bg-white/10 dark:text-white" style={{ ["--ex-tx" as any]: col.texto }}>
                        {e.faltan === 0 ? "hoy" : e.faltan === 1 ? "mañana" : `${e.faltan} d`}
                      </span>
                    </div>
                    {st && st.necesita !== null && st.estado !== "aprobada" && st.estado !== "sin-notas" && st.necesita <= sem.escala.max && <p className="text-[11px] font-bold opacity-70">Para aprobar necesitas ~{f2(Math.max(sem.escala.min, st.necesita))} en lo que falta.</p>}
                    {cargando ? (
                      <p className="flex items-center gap-2 text-[12px] font-bold text-sky-700 dark:text-sky-200">
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-sky-200 border-t-sky-500" /> Cinnabot está preparando material…
                      </p>
                    ) : est?.bancoId ? (
                      <div className="space-y-1.5">
                        <p className="text-[12px] font-bold">✨ {est.preguntas} preguntas listas{est.dias.includes(hoy) ? " (con nuevas de hoy)" : ""}</p>
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" onClick={() => (sessionStorage.setItem("preguntas:abrir", est.bancoId!), setActiveTab("preguntas"))} className="cursor-pointer rounded-full bg-sky-500 px-3 py-1 text-[11.5px] font-extrabold text-white shadow-sm hover:bg-sky-600" data-practicar>
                            ▶ Practicar
                          </button>
                          {est.guia && (
                            <button type="button" onClick={() => setGuia(est.guia!)} className="cursor-pointer rounded-full bg-white/80 px-3 py-1 text-[11.5px] font-extrabold dark:bg-white/10">
                              📋 Guía
                            </button>
                          )}
                          {!est.dias.includes(hoy) && (
                            <button type="button" onClick={() => preparar(e.id, true)} className="cursor-pointer rounded-full bg-white/80 px-3 py-1 text-[11.5px] font-extrabold dark:bg-white/10">
                              ＋ Más
                            </button>
                          )}
                        </div>
                        {est.fuentes.length > 0 && <p className="truncate text-[10.5px] font-semibold opacity-50" title={est.fuentes.join("\n")}>Con: {est.fuentes.join(" · ")}</p>}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="flex-1 text-[11.5px] font-semibold opacity-65">{est?.error ? `⚠️ ${est.error}` : enVentana ? "Cinnabot lo prepara hoy." : `Cinnabot empieza el ${fechaCorta(sumar(e.fecha!, -DIAS_ANTES))}.`}</p>
                        <button type="button" onClick={() => preparar(e.id, true)} className="cursor-pointer rounded-full bg-white/80 px-3 py-1 text-[11.5px] font-extrabold dark:bg-white/10" data-preparar>
                          ✨ Preparar ahora
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <Estadisticas sem={sem} hoy={hoy} cambiar={cambiar} />
          </aside>
        </div>
      )}

      <AnimatePresence>
        {editor && (
          <EditorClase
            key={editor.b.id}
            sem={sem}
            inicial={editor.b}
            nueva={editor.nueva}
            lunes={lunes}
            onGuardar={guardarClase}
            onCerrar={() => setEditor(null)}
            onBorrar={() => (cambiar((s) => ({ ...s, clases: s.clases.filter((c) => c.id !== editor.b.id) })), setEditor(null))}
            onDuplicar={() => {
              const c = { ...editor.b, id: nuevoId(), saltar: undefined };
              setEditor({ b: c, nueva: true });
            }}
          />
        )}
        {ajustes && <Ajustes sem={sem} existe={existe} cambiar={cambiar} importar={importar} importando={importando} onCerrar={() => setAjustes(false)} />}
        {guia !== null && (
          <Modal title="📋 Guía de estudio" onClose={() => setGuia(null)} wide>
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{guia}</ReactMarkdown>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
const sumar = (s: string, n: number) => {
  const d = new Date(s + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const duracion = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`);
/** Lo que pasa ahora (hora de Colombia): reloj, clase en curso con su barra, la que viene y el día de hoy. */
/** Solo el reloj cuenta cada segundo (el resto de la tarjeta se actualiza cada 15 s). */
function Reloj() {
  const [, tic] = React.useState(0);
  React.useEffect(() => {
    let id: number;
    const sig = () => {
      tic((n) => n + 1);
      id = window.setTimeout(sig, 1000 - (Date.now() % 1000) + 5);
    };
    id = window.setTimeout(sig, 1000 - (Date.now() % 1000) + 5);
    return () => clearTimeout(id);
  }, []);
  return <>{new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).format(new Date())}</>;
}

function EnVivo({ sem }: { sem: Semestre }) {
  const [t, setT] = React.useState(() => horaColombia());
  React.useEffect(() => {
    const i = window.setInterval(() => setT(horaColombia()), 15_000);
    return () => clearInterval(i);
  }, []);
  const ahoraMin = t.min;
  const deDia = (fecha: string) => {
    const d = new Date(fecha + "T12:00:00Z").getUTCDay();
    return sem.clases.filter((c) => c.dia === d && hayClase(c, lunesDe(fecha))).sort((a, b) => aMin(a.inicio) - aMin(b.inicio));
  };
  const hoy = deDia(t.fecha);
  const ahora = hoy.find((c) => aMin(c.inicio) <= ahoraMin && ahoraMin < aMin(c.fin));
  let siguiente: { c: Clase; fecha: string } | null = null;
  const prox = hoy.find((c) => aMin(c.inicio) > ahoraMin);
  if (prox) siguiente = { c: prox, fecha: t.fecha };
  else
    for (let i = 1; i <= 14 && !siguiente; i++) {
      const f = sumar(t.fecha, i);
      const l = deDia(f);
      if (l.length) siguiente = { c: l[0], fecha: f };
    }
  const fechaTxt = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const miZona = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const otraHora = miZona !== ZONA && miZona !== "America/Bogota" ? new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()) : "";
  const colorDeClase = (c: Clase) => COLORES[c.color || sem.materias.find((m) => m.id === c.materiaId)?.color || "cielo"];
  const icono = (c: Clase) => sem.materias.find((m) => m.id === c.materiaId)?.icono || "📚";
  const cuando = (s2: { c: Clase; fecha: string }) => {
    if (s2.fecha === t.fecha) return `en ${duracion(aMin(s2.c.inicio) - ahoraMin)}`;
    if (s2.fecha === sumar(t.fecha, 1)) return `mañana a las ${s2.c.inicio}`;
    return `el ${DIAS[new Date(s2.fecha + "T12:00:00Z").getUTCDay()].toLowerCase()} a las ${s2.c.inicio}`;
  };

  return (
    <div className="materia-card grid gap-3.5 p-4 sm:grid-cols-[auto_1fr] sm:items-center xl:grid-cols-1" data-en-vivo>
      {/* reloj */}
      <div className="flex items-center gap-3 sm:border-r sm:border-slate-200/70 sm:pr-4 xl:border-r-0 xl:border-b xl:pb-3.5 xl:pr-0 dark:border-white/10">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-pink-100 text-2xl shadow-sm dark:from-sky-500/20 dark:to-pink-500/20">🇨🇴</div>
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.16em] text-pink-500">Colombia (UTC−5)</p>
          <p className="font-display text-[26px] font-bold leading-none tabular-nums" data-reloj>
            <Reloj />
          </p>
          <p className="text-[11.5px] font-bold opacity-60 first-letter:uppercase">
            {fechaTxt}
            {otraHora && <span className="normal-case"> · tu hora {otraHora}</span>}
          </p>
        </div>
      </div>

      {/* estado */}
      <div className="min-w-0">
        {ahora ? (
          (() => {
            const i = aMin(ahora.inicio),
              f = aMin(ahora.fin);
            const p = Math.min(100, Math.max(0, ((ahoraMin + t.seg / 60 - i) / (f - i)) * 100)); // se mueve cada 15 s (suave por la transición)
            const col = colorDeClase(ahora);
            return (
              <div className="space-y-1.5" data-en-clase>
                <p className="flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-[.14em] text-emerald-600 dark:text-emerald-300">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> En clase ahora
                </p>
                <p className="truncate text-[16px] font-extrabold">
                  {icono(ahora)} {nombreClase(sem, ahora)}
                  {ahora.lugar && <span className="text-[12.5px] font-bold opacity-60"> · 📍 {ahora.lugar}</span>}
                </p>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                  <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${p}%`, background: `linear-gradient(90deg, ${col.borde}, ${col.texto})` }} />
                </div>
                <p className="text-[12px] font-bold opacity-70">
                  Termina a las {ahora.fin} · quedan {duracion(f - ahoraMin)}
                  {siguiente && siguiente.c.id !== ahora.id && <> · después: {nombreClase(sem, siguiente.c)} {cuando(siguiente)}</>}
                </p>
              </div>
            );
          })()
        ) : siguiente ? (
          <div className="space-y-1" data-siguiente>
            <p className="text-[10.5px] font-black uppercase tracking-[.14em] text-sky-600 dark:text-sky-300">{hoy.length && siguiente.fecha === t.fecha ? "Próxima clase" : hoy.length ? "¡Clases de hoy terminadas! 🌸" : "Hoy no tienes clases 🌸"}</p>
            <p className="truncate text-[16px] font-extrabold">
              {icono(siguiente.c)} {nombreClase(sem, siguiente.c)}
            </p>
            <p className="text-[12px] font-bold opacity-70">
              {cuando(siguiente)} · {siguiente.c.inicio}–{siguiente.c.fin}
              {siguiente.c.lugar ? ` · 📍 ${siguiente.c.lugar}` : ""}
            </p>
          </div>
        ) : (
          <p className="text-[14px] font-bold opacity-70">Todavía no hay clases en el horario 🌸</p>
        )}
      </div>

      {/* hoy */}
      {hoy.length > 0 && (
        <div className="flex flex-wrap gap-1.5 sm:col-span-2 xl:col-span-1" aria-label="Clases de hoy">
          {hoy.map((c) => {
            const col = colorDeClase(c);
            const paso = aMin(c.fin) <= ahoraMin;
            const es = c.id === ahora?.id;
            return (
              <span key={c.id} title={`${nombreClase(sem, c)} · ${c.inicio}–${c.fin}`} style={{ background: col.bg, color: col.texto }} className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${paso ? "opacity-45 line-through" : ""} ${es ? "ring-2 ring-pink-400" : ""}`}>
                {paso ? "✓" : icono(c)} <span className="tabular-nums">{c.inicio}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Ajustes({ sem, existe, cambiar, importar, importando, onCerrar }: { sem: Semestre; existe: boolean; cambiar: (fn: (s: Semestre) => Semestre) => void; importar: () => void; importando: boolean; onCerrar: () => void }) {
  const set = (ch: Partial<Semestre>) => cambiar((s) => ({ ...s, ...ch }));
  return (
    <Modal title="Ajustes del semestre" onClose={onCerrar}>
      <div className="space-y-4" data-ajustes-panel>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <label className="block">
            <span className={etiqueta}>Nombre</span>
            <input className={campo} value={sem.nombre} onChange={(e) => set({ nombre: e.target.value })} maxLength={60} />
          </label>
          <label className="block">
            <span className={etiqueta}>N.º semestre</span>
            <input type="number" min={1} max={39} className={campo} value={sem.numero ?? ""} placeholder="ej. 4" onChange={(e) => set({ numero: Number(e.target.value) > 0 ? Math.min(39, Math.round(Number(e.target.value))) : undefined })} data-numero-semestre />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={etiqueta}>Empieza</span>
            <input type="date" className={campo} value={sem.inicio} onChange={(e) => e.target.value && set({ inicio: e.target.value })} />
          </label>
          <label>
            <span className={etiqueta}>Termina</span>
            <input type="date" className={campo} value={sem.fin} onChange={(e) => e.target.value && set({ fin: e.target.value })} />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              ["min", "Nota mínima"],
              ["aprobar", "Se aprueba con"],
              ["max", "Nota máxima"],
            ] as const
          ).map(([k, t]) => (
            <label key={k}>
              <span className={etiqueta}>{t}</span>
              <input type="number" step={0.1} className={campo} value={sem.escala[k]} onChange={(e) => set({ escala: { ...sem.escala, [k]: Number(e.target.value) || 0 } })} />
            </label>
          ))}
        </div>
        <div className="rounded-2xl bg-gradient-to-r from-sky-50 to-pink-50 p-4 dark:from-sky-500/10 dark:to-pink-500/10">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={sem.oficial} onChange={(e) => set({ oficial: e.target.checked })} className="mt-1 h-5 w-5 accent-pink-500" data-oficial />
            <span>
              <span className="block text-[13.5px] font-extrabold">Usar como mi horario y mis notas oficiales</span>
              <span className="block text-[12px] font-semibold opacity-70">Cinnabot (chat, Discord, voz) y el resumen de la noche leen esto en vez del horario y la calculadora de antes. Lo de antes no se borra.</span>
            </span>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-4 dark:border-white/10">
          <button type="button" onClick={importar} disabled={importando} className={botonSuave}>
            <Icon name="download" className="!text-[17px]" /> {importando ? "Trayendo…" : existe ? "Traer de nuevo lo de antes" : "Traer lo de antes"}
          </button>
          <span className="flex-1 text-[11px] font-semibold opacity-55">No duplica lo que ya está.</span>
          <button type="button" onClick={onCerrar} className={botonPrincipal}>
            Listo
          </button>
        </div>
      </div>
    </Modal>
  );
}
