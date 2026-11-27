/**
 * Notas de «Mi semestre»: una tarjeta ancha por materia.
 * Arriba, el color de la materia con su ícono, estado y un anillo con el promedio; después, tres datos
 * (cuánto se ha evaluado, cuánto lleva hacia el 3,0 y qué necesita), una barra con cada evaluación
 * según su peso (pintada con su nota) y la lista de evaluaciones para editar. Las que tienen fecha son exámenes.
 *
 * Las materias y las evaluaciones se ordenan arrastrando el asa ⠿ (con mouse o con el dedo); una evaluación
 * también se puede soltar en otra materia. Al terminar el semestre, «Archivar semestre» lo guarda con su número.
 */
import React from "react";
import {
  COLORES,
  ICONOS,
  archivarMaterias,
  archivarSemestre,
  cargarArchivo,
  estadoMateria,
  guardarArchivo,
  iconoPara,
  moverEn,
  moverEvaluacion,
  numeroSugerido,
  nuevoId,
  restaurarSemestre,
  resumenArchivado,
  type Archivo,
  type EstadoMateria,
  type Evaluacion,
  type Materia,
  type Semestre,
} from "../../shared/semestre";
import { toast } from "../../lib/toast";
import { Icon, Modal } from "../cuaderno/Dialogos";
import { Colores, botonPrincipal, botonSuave, campo, etiqueta } from "./Piezas";

const f2 = (x: number) => x.toFixed(2).replace(".", ",");
const f1 = (x: number) => (Math.round(x * 10) / 10).toString().replace(".", ",");
const ESTADO: Record<EstadoMateria["estado"], { txt: string; cls: string }> = {
  "sin-notas": { txt: "Sin notas aún", cls: "bg-white/70 text-slate-600 dark:bg-white/10 dark:text-slate-300" },
  aprobada: { txt: "Aprobada 🎉", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200" },
  posible: { txt: "Vas bien", cls: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200" },
  dificil: { txt: "Hay que apretar", cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200" },
  imposible: { txt: "No alcanza el 3,0", cls: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200" },
  reprobada: { txt: "Reprobada", cls: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200" },
};

/** Color según la nota: verde si pasa holgado, menta si pasa, ámbar si está cerca, rosa si no. */
export function tonoNota(n: number | null, aprobar: number): { bg: string; fg: string; barra: string } {
  if (n === null) return { bg: "bg-slate-100 dark:bg-white/10", fg: "text-slate-400", barra: "#e2e8f0" };
  if (n >= aprobar + 1) return { bg: "bg-emerald-100 dark:bg-emerald-500/20", fg: "text-emerald-700 dark:text-emerald-200", barra: "#34d399" };
  if (n >= aprobar) return { bg: "bg-teal-50 dark:bg-teal-500/15", fg: "text-teal-700 dark:text-teal-200", barra: "#5eead4" };
  if (n >= aprobar - 0.5) return { bg: "bg-amber-100 dark:bg-amber-500/20", fg: "text-amber-800 dark:text-amber-200", barra: "#fbbf24" };
  return { bg: "bg-rose-100 dark:bg-rose-500/20", fg: "text-rose-700 dark:text-rose-200", barra: "#fb7185" };
}

function Anillo({ valor, max, color }: { valor: number | null; max: number; color: string }) {
  const r = 30,
    c = 2 * Math.PI * r;
  const p = valor === null ? 0 : Math.max(0, Math.min(1, valor / max));
  return (
    <div className="relative grid h-[76px] w-[76px] shrink-0 place-items-center" title={valor !== null ? `Promedio ${f2(valor)} de ${f2(max)}` : "Sin notas"}>
      <svg viewBox="0 0 76 76" className="absolute inset-0 -rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" strokeWidth="7" className="stroke-white/70 dark:stroke-white/10" />
        <circle cx="38" cy="38" r={r} fill="none" strokeWidth="7" strokeLinecap="round" stroke={color} strokeDasharray={c} strokeDashoffset={c * (1 - p)} style={{ transition: "stroke-dashoffset .6s cubic-bezier(.22,1,.36,1)" }} />
      </svg>
      <span className="relative text-center leading-none">
        <span className="font-display block text-[20px] font-bold tabular-nums" style={{ color }}>
          {valor !== null ? f2(valor) : "–"}
        </span>
        <span className="text-[9px] font-black uppercase tracking-wider opacity-50">prom.</span>
      </span>
    </div>
  );
}

export default function Notas({ sem, cambiar, hoy }: { sem: Semestre; cambiar: (fn: (s: Semestre) => Semestre) => void; hoy: string }) {
  const [editando, setEditando] = React.useState<Materia | null>(null);
  const [nueva, setNueva] = React.useState("");
  const [borrar, setBorrar] = React.useState<Materia | null>(null);
  const [conFecha, setConFecha] = React.useState<Set<string>>(new Set());
  const [orden, setOrden] = React.useState<"riesgo" | "nombre" | "propio">(() => (localStorage.getItem("semestre:orden-notas") as any) || "riesgo");
  const [archivo, setArchivo] = React.useState<Archivo | null>(null);
  const [archivar, setArchivar] = React.useState<{ materia?: Materia } | null>(null);
  const [trabajando, setTrabajando] = React.useState(false);
  React.useEffect(() => {
    cargarArchivo()
      .then(setArchivo)
      .catch(() => setArchivo({ semestres: [] }));
  }, []);
  React.useEffect(() => localStorage.setItem("semestre:orden-notas", orden), [orden]);

  const setEval = (id: string, ch: Partial<Evaluacion>) => cambiar((s) => ({ ...s, evaluaciones: s.evaluaciones.map((e) => (e.id === id ? { ...e, ...ch } : e)) }));
  const agregarEval = (materiaId: string) => cambiar((s) => ({ ...s, evaluaciones: [...s.evaluaciones, { id: nuevoId(), materiaId, titulo: "Nueva evaluación", peso: 0, nota: null }] }));
  const agregarMateria = () => {
    const n = nueva.trim();
    if (!n) return;
    cambiar((s) => {
      const usados = new Set(s.materias.map((m) => m.color));
      const color = Object.keys(COLORES).find((k) => !usados.has(k)) || "cielo";
      return { ...s, materias: [...s.materias, { id: nuevoId(), nombre: n, color, icono: iconoPara(n, s.materias.length) }] };
    });
    setNueva("");
  };
  const { aprobar, max, min } = sem.escala;
  const RIESGO: Record<EstadoMateria["estado"], number> = { imposible: 0, reprobada: 0, dificil: 1, posible: 2, "sin-notas": 3, aprobada: 4 };
  const materias = sem.materias
    .map((m) => estadoMateria(sem, m.id))
    .sort((a, b) => (orden === "propio" ? 0 : orden === "nombre" ? a.materia.nombre.localeCompare(b.materia.nombre) : RIESGO[a.estado] - RIESGO[b.estado] || (b.necesita ?? 0) - (a.necesita ?? 0)));

  /* ---------- arrastrar (mouse y dedo) ---------- */
  type Destino = { tipo: string; id: string; materiaId: string; despues: boolean };
  const [arr, setArr] = React.useState<{ tipo: "eval" | "materia"; id: string; nombre: string; x: number; y: number; sobre: Destino | null } | null>(null);
  const empezar = (tipo: "eval" | "materia", id: string, nombre: string) => (ev: React.PointerEvent) => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    setArr({ tipo, id, nombre, x: ev.clientX, y: ev.clientY, sobre: null });
  };
  const moverPuntero = (ev: React.PointerEvent) => {
    if (!arr) return;
    const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
    const t = el?.closest(arr.tipo === "materia" ? '[data-soltar="materia"]' : "[data-soltar]") as HTMLElement | null;
    let sobre: Destino | null = null;
    if (t && t.dataset.id !== arr.id) {
      const r = t.getBoundingClientRect();
      const tipo = t.dataset.soltar!;
      sobre = { tipo, id: t.dataset.id!, materiaId: t.dataset.materiaId!, despues: arr.tipo === "materia" ? ev.clientX > r.left + r.width / 2 : ev.clientY > r.top + r.height / 2 };
    }
    if (ev.clientY < 70) window.scrollBy(0, -14);
    else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
    setArr({ ...arr, x: ev.clientX, y: ev.clientY, sobre });
  };
  const soltar = () => {
    const a = arr;
    setArr(null);
    if (!a?.sobre) return;
    if (a.tipo === "materia") {
      const visibles = materias.map((x) => x.materia);
      const nuevas = moverEn(visibles, a.id, a.sobre.id, a.sobre.despues);
      cambiar((s) => ({ ...s, materias: nuevas.map((m) => s.materias.find((x) => x.id === m.id) || m) }));
      setOrden("propio");
      return;
    }
    const antes = sem.evaluaciones.find((x) => x.id === a.id)?.materiaId;
    const dest = a.sobre.tipo === "eval" ? { evalId: a.sobre.id, materiaId: a.sobre.materiaId, despues: a.sobre.despues } : { materiaId: a.sobre.materiaId };
    cambiar((s) => moverEvaluacion(s, a.id, dest));
    if (antes && antes !== dest.materiaId) toast.success(`«${a.nombre}» pasó a ${sem.materias.find((m) => m.id === dest.materiaId)?.nombre}`);
  };
  const asa = (tipo: "eval" | "materia", id: string, nombre: string) => ({
    onPointerDown: empezar(tipo, id, nombre),
    onPointerMove: moverPuntero,
    onPointerUp: soltar,
    onPointerCancel: () => setArr(null),
    style: { touchAction: "none" as const },
  });

  /* ---------- archivar ---------- */
  const hacerArchivo = async (numero: number, nombre: string, materia?: Materia) => {
    setTrabajando(true);
    try {
      const a = await cargarArchivo();
      const r = materia ? archivarMaterias(sem, a, [materia.id], numero, hoy) : archivarSemestre(sem, a, numero, hoy, nombre);
      await guardarArchivo(r.archivo);
      setArchivo(r.archivo);
      cambiar(() => r.sem);
      setArchivar(null);
      toast.success(materia ? `📦 ${materia.nombre} quedó en el semestre ${numero}` : `📦 Semestre ${numero} archivado. ¡A por el siguiente! 🌸`);
    } catch (e: any) {
      toast.error(e?.message || "No pude archivar (sin conexión). No se cambió nada.");
    } finally {
      setTrabajando(false);
    }
  };
  const restaurar = async (numero: number) => {
    if (!confirm(`¿Traer de vuelta el semestre ${numero}? Sus materias vuelven a tus notas de ahora.`)) return;
    setTrabajando(true);
    try {
      const a = await cargarArchivo();
      const r = restaurarSemestre(sem, a, numero);
      await guardarArchivo(r.archivo);
      setArchivo(r.archivo);
      cambiar(() => r.sem);
    } catch (e: any) {
      toast.error(e?.message || "No pude restaurarlo.");
    } finally {
      setTrabajando(false);
    }
  };

  return (
    <div className="space-y-4" data-notas>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-black uppercase tracking-[.14em] opacity-50">Ordenar</span>
        {(
          [
            ["riesgo", "Lo que más cuesta primero"],
            ["nombre", "Por nombre"],
            ["propio", "Mi orden"],
          ] as const
        ).map(([v, t]) => (
          <button key={v} type="button" onClick={() => setOrden(v)} className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-extrabold transition ${orden === v ? "bg-white shadow-sm dark:bg-white/15" : "opacity-60 hover:opacity-100"}`}>
            {t}
          </button>
        ))}
        <span className="hidden text-[11px] font-semibold opacity-45 md:inline">· arrastra ⠿ para ordenar a tu gusto</span>
        <div className="flex-1" />
        {sem.materias.length > 0 && (
          <button type="button" onClick={() => setArchivar({})} className={botonSuave} data-archivar-semestre title="Terminaste el semestre: guárdalo con su número y empieza el siguiente">
            <Icon name="inventory_2" className="!text-[17px]" /> Archivar semestre
          </button>
        )}
      </div>

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,440px),1fr))]">
        {materias.map((st) => {
          const m = st.materia;
          const c = COLORES[m.color] || COLORES.cielo;
          const evals = st.evals; // en el orden que Sophia elige (arrastrando)
          const falta = Math.max(0, 100 - st.pesoEvaluado);
          const examenes = evals.filter((e) => e.fecha && e.nota === null && e.fecha >= hoy).length;
          const base = Math.max(100, st.pesoTotal);
          return (
            <article
              key={m.id}
              className={`materia-card relative flex flex-col overflow-hidden !p-0 transition ${arr?.tipo === "materia" && arr.id === m.id ? "opacity-40" : ""} ${arr?.sobre?.id === m.id && arr.tipo === "materia" ? (arr.sobre.despues ? "shadow-[6px_0_0_0_#38bdf8]" : "shadow-[-6px_0_0_0_#38bdf8]") : ""} ${arr?.tipo === "eval" && arr.sobre?.materiaId === m.id && arr.sobre.tipo !== "eval" ? "ring-4 ring-sky-300/70" : ""}`}
              data-materia={m.nombre}
              data-soltar="materia"
              data-id={m.id}
              data-materia-id={m.id}
              style={{ ["--m-bg" as any]: c.bg, ["--m-dk" as any]: c.oscuro }}
            >
              <button type="button" {...asa("materia", m.id, m.nombre)} className="absolute right-2 top-2 z-10 grid h-7 w-7 cursor-grab place-items-center rounded-full opacity-35 transition hover:bg-white/70 hover:opacity-90 active:cursor-grabbing dark:hover:bg-white/10" title="Arrastra para mover la materia" aria-label={`Mover ${m.nombre}`} data-asa-materia>
                <Icon name="drag_indicator" className="!text-[18px]" />
              </button>
              {/* cabecera con el color de la materia */}
              <header className="relative flex items-center gap-3.5 bg-gradient-to-br from-[var(--m-bg)] to-transparent px-5 pb-4 pt-5 dark:from-[var(--m-dk)]">
                <button type="button" onClick={() => setEditando(m)} title="Cambiar nombre, color o ícono" style={{ borderColor: c.borde }} className="grid h-14 w-14 shrink-0 cursor-pointer place-items-center rounded-2xl border-2 bg-white/80 text-[28px] shadow-sm transition hover:-rotate-6 hover:scale-105 dark:bg-white/10">
                  {m.icono}
                </button>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display line-clamp-2 text-[18px] font-bold leading-tight" title={m.nombre}>
                    {m.nombre}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-black ${ESTADO[st.estado].cls}`}>{ESTADO[st.estado].txt}</span>
                    <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10.5px] font-bold opacity-80 dark:bg-white/10">{evals.length} evaluaciones</span>
                    {examenes > 0 && <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10.5px] font-black text-pink-700 dark:bg-pink-500/20 dark:text-pink-200">📝 {examenes} por rendir</span>}
                  </div>
                </div>
                <Anillo valor={st.promedio} max={max} color={c.texto} />
              </header>

              <div className="space-y-3.5 px-5 pb-5">
                {/* tres datos */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-white/70 px-2.5 py-2 dark:bg-white/5">
                    <p className="text-[9.5px] font-black uppercase tracking-wider opacity-50">Evaluado</p>
                    <p className="font-display text-[17px] font-bold tabular-nums">{f1(st.pesoEvaluado)} %</p>
                  </div>
                  <div className="rounded-2xl bg-white/70 px-2.5 py-2 dark:bg-white/5">
                    <p className="text-[9.5px] font-black uppercase tracking-wider opacity-50">Llevas</p>
                    <p className="font-display text-[17px] font-bold tabular-nums">
                      {f2(st.acumulado)}
                      <span className="text-[11px] opacity-50"> / {f2(aprobar)}</span>
                    </p>
                  </div>
                  <div className={`rounded-2xl px-2.5 py-2 ${st.estado === "aprobada" ? "bg-emerald-50 dark:bg-emerald-500/10" : st.estado === "dificil" ? "bg-amber-50 dark:bg-amber-500/10" : st.estado === "imposible" || st.estado === "reprobada" ? "bg-rose-50 dark:bg-rose-500/10" : "bg-white/70 dark:bg-white/5"}`}>
                    <p className="text-[9.5px] font-black uppercase tracking-wider opacity-50">{st.estado === "aprobada" ? "Asegurada" : "Necesitas"}</p>
                    <p className="font-display text-[17px] font-bold tabular-nums">
                      {st.estado === "aprobada" ? "✓" : st.necesita !== null && st.estado !== "sin-notas" ? (st.necesita > max ? `> ${f1(max)}` : f2(Math.max(min, st.necesita))) : f2(aprobar)}
                      {st.estado !== "aprobada" && falta > 0 && <span className="text-[11px] opacity-50"> en {f1(falta)} %</span>}
                    </p>
                  </div>
                </div>

                {/* barra de evaluaciones según su peso */}
                {evals.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex h-3 gap-[3px] overflow-hidden rounded-full" aria-label="Evaluaciones según su peso">
                      {evals
                        .filter((e) => e.peso > 0)
                        .map((e) => (
                          <span
                            key={e.id}
                            title={`${e.titulo}: ${e.peso} %${e.nota !== null ? ` · ${f1(e.nota)}` : " · sin nota"}`}
                            className={`h-full rounded-[3px] ${e.nota === null ? "bg-[repeating-linear-gradient(45deg,#e2e8f0_0_4px,#f1f5f9_4px_8px)] dark:bg-[repeating-linear-gradient(45deg,rgba(255,255,255,.08)_0_4px,transparent_4px_8px)]" : ""}`}
                            style={{ width: `${(e.peso / base) * 100}%`, background: e.nota !== null ? tonoNota(e.nota, aprobar).barra : undefined }}
                          />
                        ))}
                    </div>
                    {Math.round(st.pesoTotal) !== 100 && <p className="text-[11px] font-bold text-amber-600 dark:text-amber-300">⚠️ Los porcentajes suman {f1(st.pesoTotal)} % (deberían sumar 100 %).</p>}
                  </div>
                )}

                {/* evaluaciones */}
                <div className="overflow-hidden rounded-2xl border border-white/70 bg-white/55 dark:border-white/10 dark:bg-white/[.03]" data-soltar="lista" data-id={`lista-${m.id}`} data-materia-id={m.id}>
                  <div className="grid grid-cols-[18px_1fr_72px_76px_60px] gap-2 border-b border-slate-200/60 px-3 py-2 text-[9.5px] font-black uppercase tracking-wider opacity-50 dark:border-white/10">
                    <span />
                    <span>Evaluación</span>
                    <span className="text-center">Peso</span>
                    <span className="text-center">Nota</span>
                    <span />
                  </div>
                  {evals.map((e) => {
                    const pasada = e.fecha && e.fecha < hoy && e.nota === null;
                    const tono = tonoNota(e.nota, aprobar);
                    const verFecha = !!e.fecha || conFecha.has(e.id);
                    return (
                      <div
                        key={e.id}
                        className={`group border-b border-slate-200/50 px-3 py-1.5 last:border-b-0 dark:border-white/[.06] ${arr?.tipo === "eval" && arr.id === e.id ? "opacity-40" : ""} ${arr?.tipo === "eval" && arr.sobre?.id === e.id ? (arr.sobre.despues ? "shadow-[inset_0_-3px_0_#38bdf8]" : "shadow-[inset_0_3px_0_#38bdf8]") : ""}`}
                        data-eval={e.titulo}
                        data-soltar="eval"
                        data-id={e.id}
                        data-materia-id={m.id}
                      >
                        <div className="grid grid-cols-[18px_1fr_72px_76px_60px] items-center gap-2">
                          <button type="button" {...asa("eval", e.id, e.titulo)} className="grid h-7 w-[18px] cursor-grab place-items-center rounded opacity-25 transition group-hover:opacity-70 active:cursor-grabbing [@media(hover:none)]:opacity-50" title="Arrastra para mover (también a otra materia)" aria-label={`Mover ${e.titulo}`}>
                            <Icon name="drag_indicator" className="!text-[16px]" />
                          </button>
                          <div className="min-w-0">
                            <input className="w-full truncate rounded-lg bg-transparent px-1.5 py-1 text-[13px] font-bold outline-none transition hover:bg-white/80 focus:bg-white focus:ring-2 focus:ring-sky-200 dark:hover:bg-white/5 dark:focus:bg-white/10" value={e.titulo} onChange={(ev) => setEval(e.id, { titulo: ev.target.value })} aria-label="Nombre de la evaluación" title={e.titulo} />
                            {e.nota !== null && e.peso > 0 && <p className="px-1.5 text-[10px] font-semibold opacity-45">aporta {f2((e.nota * e.peso) / 100)}</p>}
                          </div>
                          <div className="relative">
                            <input className="w-full rounded-full bg-slate-100/90 py-1.5 pl-2 pr-5 text-center text-[12.5px] font-extrabold tabular-nums outline-none focus:ring-2 focus:ring-sky-200 dark:bg-white/10" type="number" min={0} max={100} value={e.peso} onChange={(ev) => setEval(e.id, { peso: Math.max(0, Math.min(100, Number(ev.target.value) || 0)) })} aria-label="Porcentaje" />
                            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-black opacity-45">%</span>
                          </div>
                          <input
                            className={`w-full rounded-full py-1.5 text-center text-[13.5px] font-black tabular-nums outline-none focus:ring-2 focus:ring-sky-200 ${tono.bg} ${tono.fg}`}
                            type="number"
                            step={0.1}
                            min={min}
                            max={max}
                            value={e.nota ?? ""}
                            placeholder="–"
                            onChange={(ev) => setEval(e.id, { nota: ev.target.value === "" ? null : Math.max(min, Math.min(max, Number(ev.target.value))) })}
                            aria-label="Nota"
                          />
                          <div className="flex justify-end gap-0.5">
                            <button type="button" onClick={() => setConFecha((p) => new Set(p).add(e.id))} className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full transition hover:bg-sky-50 dark:hover:bg-sky-500/15 ${e.fecha ? "text-pink-500" : "opacity-35 group-hover:opacity-80"}`} title={e.fecha ? `Fecha: ${e.fecha}` : "Ponerle fecha (es un examen)"} aria-label="Fecha">
                              <Icon name="event" className="!text-[16px]" />
                            </button>
                            <button type="button" onClick={() => cambiar((s) => ({ ...s, evaluaciones: s.evaluaciones.filter((x) => x.id !== e.id) }))} className="grid h-7 w-7 cursor-pointer place-items-center rounded-full opacity-25 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-70 dark:hover:bg-rose-500/15 [@media(hover:none)]:opacity-50" aria-label={`Quitar ${e.titulo}`}>
                              <Icon name="close" className="!text-[16px]" />
                            </button>
                          </div>
                        </div>
                        {verFecha && (
                          <div className="flex items-center gap-1.5 px-1.5 pb-0.5 text-[11px] font-bold">
                            <Icon name="event" className="!text-[14px] opacity-50" />
                            <input type="date" value={e.fecha || ""} onChange={(ev) => setEval(e.id, { fecha: ev.target.value || undefined })} className="cursor-pointer bg-transparent opacity-75 outline-none" aria-label="Fecha" />
                            {e.fecha && <span className={`rounded-full px-1.5 ${pasada ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200" : "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200"}`}>{pasada ? "¿ya tienes la nota?" : "📝 examen"}</span>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!evals.length && <p className="px-3 py-4 text-center text-[12px] font-semibold opacity-55">Todavía no hay evaluaciones. Agrega la primera 👇</p>}
                </div>

                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => agregarEval(m.id)} className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-full border-2 border-dashed py-2 text-[12.5px] font-extrabold transition hover:bg-white/60 dark:hover:bg-white/5" style={{ borderColor: c.borde, color: c.texto }}>
                    <Icon name="add" className="!text-[17px]" /> Evaluación
                  </button>
                  <button type="button" onClick={() => setEditando(m)} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full opacity-50 transition hover:bg-white/70 hover:opacity-100 dark:hover:bg-white/10" aria-label="Editar materia" title="Nombre, color e ícono">
                    <Icon name="palette" className="!text-[18px]" />
                  </button>
                  <button type="button" onClick={() => setArchivar({ materia: m })} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full opacity-50 transition hover:bg-white/70 hover:opacity-100 dark:hover:bg-white/10" aria-label={`Archivar ${m.nombre}`} title="Archivar materia (queda guardada en un semestre)">
                    <Icon name="inventory_2" className="!text-[18px]" />
                  </button>
                  <button type="button" onClick={() => setBorrar(m)} className="grid h-9 w-9 cursor-pointer place-items-center rounded-full opacity-40 transition hover:bg-rose-50 hover:text-rose-600 hover:opacity-100 dark:hover:bg-rose-500/15" aria-label={`Quitar ${m.nombre}`} title="Quitar materia">
                    <Icon name="delete" className="!text-[18px]" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        <div className="materia-card flex min-h-[180px] flex-col items-center justify-center gap-3 border-2 border-dashed p-6 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-pink-100 text-2xl dark:from-sky-500/20 dark:to-pink-500/20">📚</span>
          <p className="font-display text-[16px] font-bold">Nueva materia</p>
          <div className="flex w-full max-w-sm gap-2">
            <input className={campo} value={nueva} onChange={(e) => setNueva(e.target.value)} onKeyDown={(e) => e.key === "Enter" && agregarMateria()} placeholder="Ej. Farmacología" maxLength={60} />
            <button type="button" onClick={agregarMateria} disabled={!nueva.trim()} className={botonPrincipal} aria-label="Agregar materia">
              <Icon name="add" className="!text-[18px]" />
            </button>
          </div>
          <p className="text-[11.5px] font-semibold opacity-55">Cada materia tiene su color en el horario y sus notas aquí.</p>
        </div>
      </div>

      {archivo && archivo.semestres.length > 0 && <Archivados archivo={archivo} onRestaurar={restaurar} ocupado={trabajando} />}

      {arr && (
        <div className="pointer-events-none fixed z-[200] max-w-[240px] truncate rounded-full bg-sky-500 px-3 py-1.5 text-[12px] font-extrabold text-white shadow-lg" style={{ left: arr.x + 14, top: arr.y + 10 }}>
          {arr.tipo === "materia" ? "📚" : "📝"} {arr.nombre}
        </div>
      )}

      {archivar && archivo && (
        <ArchivarModal sem={sem} archivo={archivo} materia={archivar.materia} ocupado={trabajando} onConfirmar={(n, nombre) => hacerArchivo(n, nombre, archivar.materia)} onCerrar={() => setArchivar(null)} />
      )}

      {editando && (
        <Modal title="Materia" onClose={() => setEditando(null)}>
          <EditarMateria m={editando} onCambio={(ch) => (cambiar((s) => ({ ...s, materias: s.materias.map((x) => (x.id === editando.id ? { ...x, ...ch } : x)) })), setEditando({ ...editando, ...ch }))} onCerrar={() => setEditando(null)} />
        </Modal>
      )}
      {borrar && (
        <Modal title={`¿Quitar ${borrar.nombre}?`} onClose={() => setBorrar(null)}>
          <p className="text-[13.5px] font-semibold">Se quitan también sus clases del horario y sus evaluaciones. No se puede deshacer.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={botonSuave} onClick={() => setBorrar(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className={`${botonPrincipal} !from-rose-500 !to-pink-500`}
              onClick={() => {
                cambiar((s) => ({ ...s, materias: s.materias.filter((x) => x.id !== borrar.id), clases: s.clases.filter((x) => x.materiaId !== borrar.id), evaluaciones: s.evaluaciones.filter((x) => x.materiaId !== borrar.id) }));
                setBorrar(null);
              }}
            >
              Quitar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function EditarMateria({ m, onCambio, onCerrar }: { m: Materia; onCambio: (ch: Partial<Materia>) => void; onCerrar: () => void }) {
  return (
    <div className="space-y-4">
      <label className="block">
        <span className={etiqueta}>Nombre</span>
        <input className={campo} value={m.nombre} onChange={(e) => onCambio({ nombre: e.target.value })} maxLength={60} />
      </label>
      <div>
        <span className={etiqueta}>Color (también en el horario)</span>
        <Colores valor={m.color} onCambio={(c) => c && onCambio({ color: c })} />
      </div>
      <div>
        <span className={etiqueta}>Ícono</span>
        <div className="flex flex-wrap gap-1.5">
          {ICONOS.map((i) => (
            <button key={i} type="button" onClick={() => onCambio({ icono: i })} className={`grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-lg transition hover:scale-110 ${m.icono === i ? "bg-sky-100 ring-2 ring-sky-400 dark:bg-sky-500/20" : "bg-slate-100 dark:bg-white/10"}`}>
              {i}
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <button type="button" className={botonPrincipal} onClick={onCerrar}>
          Listo
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ archivar ------------------------------ */
function ArchivarModal({ sem, archivo, materia, ocupado, onConfirmar, onCerrar }: { sem: Semestre; archivo: Archivo; materia?: Materia; ocupado: boolean; onConfirmar: (numero: number, nombre: string) => void; onCerrar: () => void }) {
  const [numero, setNumero] = React.useState(numeroSugerido(sem, archivo));
  const ya = archivo.semestres.find((s) => s.numero === numero);
  const [nombre, setNombre] = React.useState(/^mi semestre$/i.test(sem.nombre) ? "" : sem.nombre);
  const evals = materia ? sem.evaluaciones.filter((e) => e.materiaId === materia.id).length : sem.evaluaciones.length;
  return (
    <Modal title={materia ? `Archivar ${materia.nombre}` : "Archivar semestre"} onClose={onCerrar}>
      <div className="space-y-4" data-archivar-modal>
        <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-sky-50 to-pink-50 p-4 dark:from-sky-500/10 dark:to-pink-500/10">
          <span className="text-3xl">📦</span>
          <p className="text-[13px] font-semibold leading-snug">
            {materia ? (
              <>
                <b>{materia.nombre}</b> se guarda con sus {evals} evaluaciones y sus clases en el semestre que elijas, y sale de tus notas y del horario de ahora.
              </>
            ) : (
              <>
                Se guardan tus <b>{sem.materias.length} materias</b>, sus {evals} evaluaciones y el horario con el número de semestre. «Mi semestre» queda vacío para el siguiente (los recordatorios que vienen se quedan).
              </>
            )}{" "}
            Puedes verlo abajo en «Semestres archivados» y traerlo de vuelta cuando quieras.
          </p>
        </div>
        <div className="grid grid-cols-[120px_1fr] gap-3">
          <label className="block">
            <span className={etiqueta}>Semestre n.º</span>
            <input type="number" min={1} max={39} className={campo} value={numero} onChange={(e) => setNumero(Math.max(1, Math.min(39, Math.round(Number(e.target.value)) || 1)))} data-numero />
          </label>
          {!materia && (
            <label className="block">
              <span className={etiqueta}>Nombre (opcional)</span>
              <input className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={`Semestre ${numero}`} maxLength={60} />
            </label>
          )}
        </div>
        {ya && <p className="text-[12px] font-bold text-amber-700 dark:text-amber-300">Ya tienes un semestre {numero} archivado ({ya.materias.length} materias): se suma a ese.</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={botonSuave} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className={botonPrincipal} disabled={ocupado} onClick={() => onConfirmar(numero, nombre.trim())} data-confirmar-archivo>
            <Icon name="inventory_2" className="!text-[17px]" /> {ocupado ? "Archivando…" : "Archivar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Archivados({ archivo, onRestaurar, ocupado }: { archivo: Archivo; onRestaurar: (n: number) => void; ocupado: boolean }) {
  const [abierto, setAbierto] = React.useState<number | null>(null);
  return (
    <section className="space-y-2.5 pt-2" data-archivados>
      <h3 className="font-display flex items-center gap-2 text-[16px] font-bold">
        <Icon name="inventory_2" className="!text-[20px] opacity-60" /> Semestres archivados
      </h3>
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]">
        {[...archivo.semestres].reverse().map((s) => {
          const r = resumenArchivado(s);
          const ver = abierto === s.numero;
          const tono = tonoNota(r.promedio, s.escala.aprobar);
          return (
            <div key={s.numero} className="materia-card !p-0 overflow-hidden" data-archivado={s.numero}>
              <button type="button" onClick={() => setAbierto(ver ? null : s.numero)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-pink-100 font-display text-[20px] font-black text-sky-700 dark:from-sky-500/20 dark:to-pink-500/20 dark:text-sky-200">{s.numero}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-extrabold">{s.nombre}</span>
                  <span className="block text-[11.5px] font-semibold opacity-55">
                    {s.materias.length} materias{s.archivado ? ` · archivado el ${new Date(s.archivado + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })}` : ""}
                  </span>
                </span>
                <span className={`rounded-full px-2.5 py-1 text-[13px] font-black tabular-nums ${tono.bg} ${tono.fg}`} title="Promedio del semestre">
                  {r.promedio !== null ? f2(r.promedio) : "–"}
                </span>
                <Icon name={ver ? "expand_less" : "expand_more"} className="!text-[20px] opacity-50" />
              </button>
              {ver && (
                <div className="space-y-1.5 border-t border-slate-200/60 px-4 py-3 dark:border-white/10">
                  {r.materias.map((st) => {
                    const final = st.pesoEvaluado >= 99.5 ? st.acumulado : st.promedio;
                    const tn = tonoNota(final, s.escala.aprobar);
                    return (
                      <div key={st.materia.id} className="flex items-center gap-2 text-[13px]">
                        <span>{st.materia.icono}</span>
                        <span className="min-w-0 flex-1 truncate font-bold">{st.materia.nombre}</span>
                        <span className="text-[10.5px] font-semibold opacity-50">{f1(st.pesoEvaluado)} % evaluado</span>
                        <span className={`w-12 rounded-full py-0.5 text-center text-[12.5px] font-black tabular-nums ${tn.bg} ${tn.fg}`}>{final !== null ? f2(final) : "–"}</span>
                      </div>
                    );
                  })}
                  <div className="flex justify-end pt-1.5">
                    <button type="button" disabled={ocupado} onClick={() => onRestaurar(s.numero)} className={botonSuave}>
                      <Icon name="unarchive" className="!text-[17px]" /> Traer de vuelta
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
