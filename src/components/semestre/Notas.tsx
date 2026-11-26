/** Notas de «Mi semestre»: una tarjeta por materia, con sus evaluaciones (las que tienen fecha son exámenes). */
import React from "react";
import {
  COLORES,
  ICONOS,
  estadoMateria,
  iconoPara,
  nuevoId,
  type Evaluacion,
  type Materia,
  type Semestre,
} from "../../shared/semestre";
import { Icon, Modal } from "../cuaderno/Dialogos";
import { Colores, botonPrincipal, botonSuave, campo, etiqueta } from "./Piezas";

const f2 = (x: number) => x.toFixed(2).replace(".", ",");
const ESTADO: Record<string, { txt: string; cls: string }> = {
  "sin-notas": {
    txt: "Sin notas aún",
    cls: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300",
  },
  aprobada: {
    txt: "Aprobada 🎉",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200",
  },
  posible: {
    txt: "Vas bien",
    cls: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200",
  },
  dificil: {
    txt: "Hay que apretar",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  },
  imposible: {
    txt: "No alcanza el 3,0",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
  },
  reprobada: {
    txt: "Reprobada",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200",
  },
};

export default function Notas({
  sem,
  cambiar,
  hoy,
}: {
  sem: Semestre;
  cambiar: (fn: (s: Semestre) => Semestre) => void;
  hoy: string;
}) {
  const [editando, setEditando] = React.useState<Materia | null>(null);
  const [nueva, setNueva] = React.useState("");
  const [borrar, setBorrar] = React.useState<Materia | null>(null);
  const [conFecha, setConFecha] = React.useState<Set<string>>(new Set());

  const setEval = (id: string, ch: Partial<Evaluacion>) =>
    cambiar((s) => ({
      ...s,
      evaluaciones: s.evaluaciones.map((e) =>
        e.id === id ? { ...e, ...ch } : e,
      ),
    }));
  const agregarEval = (materiaId: string) =>
    cambiar((s) => ({
      ...s,
      evaluaciones: [
        ...s.evaluaciones,
        {
          id: nuevoId(),
          materiaId,
          titulo: "Nueva evaluación",
          peso: 0,
          nota: null,
        },
      ],
    }));
  const agregarMateria = () => {
    const n = nueva.trim();
    if (!n) return;
    cambiar((s) => {
      const usados = new Set(s.materias.map((m) => m.color));
      const color = Object.keys(COLORES).find((k) => !usados.has(k)) || "cielo";
      return {
        ...s,
        materias: [
          ...s.materias,
          {
            id: nuevoId(),
            nombre: n,
            color,
            icono: iconoPara(n, s.materias.length),
          },
        ],
      };
    });
    setNueva("");
  };
  const { aprobar, max, min } = sem.escala;

  return (
    <div className="space-y-4" data-notas>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {sem.materias.map((m) => {
          const st = estadoMateria(sem, m.id);
          const c = COLORES[m.color] || COLORES.cielo;
          const evals = [...st.evals].sort((a, b) =>
            (a.fecha || "9999").localeCompare(b.fecha || "9999"),
          );
          return (
            <article
              key={m.id}
              className="materia-card flex flex-col gap-3 p-4"
              data-materia={m.nombre}
            >
              <header className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditando(m)}
                  title="Cambiar nombre, color o ícono"
                  style={{ background: c.bg, borderColor: c.borde }}
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl border-2 text-xl transition hover:scale-105"
                >
                  {m.icono}
                </button>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display truncate text-[16px] font-bold">
                    {m.nombre}
                  </h3>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10.5px] font-black ${ESTADO[st.estado].cls}`}
                  >
                    {ESTADO[st.estado].txt}
                  </span>
                </div>
                <div className="text-right">
                  <span
                    className="font-display block text-[26px] font-bold leading-none tabular-nums"
                    style={{ color: c.texto }}
                  >
                    {st.promedio !== null ? f2(st.promedio) : "–"}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-50">
                    promedio
                  </span>
                </div>
              </header>

              <div className="space-y-1">
                <div
                  className="h-2 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10"
                  title={`${st.pesoEvaluado} % evaluado`}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, st.pesoEvaluado)}%`,
                      background: `linear-gradient(90deg, ${c.borde}, ${c.texto})`,
                    }}
                  />
                </div>
                <p className="text-[11.5px] font-bold opacity-65">
                  {st.pesoEvaluado} % evaluado · llevas {f2(st.acumulado)} de{" "}
                  {f2(aprobar)}
                  {st.necesita !== null &&
                    st.estado !== "aprobada" &&
                    st.estado !== "sin-notas" &&
                    (st.necesita <= max
                      ? ` · necesitas ${f2(Math.max(min, st.necesita))} en el ${100 - st.pesoEvaluado} % que falta`
                      : "")}
                </p>
                {Math.round(st.pesoTotal) !== 100 && st.evals.length > 0 && (
                  <p className="text-[11px] font-bold text-amber-600 dark:text-amber-300">
                    ⚠️ Los porcentajes suman {st.pesoTotal} % (deberían sumar
                    100 %).
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="grid grid-cols-[1fr_52px_58px_28px_28px] gap-1.5 px-1 text-[10px] font-black uppercase tracking-wider opacity-45">
                  <span>Evaluación</span>
                  <span className="text-center">%</span>
                  <span className="text-center">Nota</span>
                  <span />
                  <span />
                </div>
                {evals.map((e) => {
                  const pasada = e.fecha && e.fecha < hoy && e.nota === null;
                  return (
                    <div
                      key={e.id}
                      className="space-y-0.5"
                      data-eval={e.titulo}
                    >
                      <div className="grid grid-cols-[1fr_52px_58px_28px_28px] items-center gap-1.5">
                        <input
                          className={`${campo} !py-1.5 !text-[12.5px]`}
                          value={e.titulo}
                          onChange={(ev) =>
                            setEval(e.id, { titulo: ev.target.value })
                          }
                          aria-label="Nombre de la evaluación"
                        />
                        <input
                          className={`${campo} !px-1.5 !py-1.5 text-center !text-[12.5px]`}
                          type="number"
                          min={0}
                          max={100}
                          value={e.peso}
                          onChange={(ev) =>
                            setEval(e.id, {
                              peso: Math.max(
                                0,
                                Math.min(100, Number(ev.target.value) || 0),
                              ),
                            })
                          }
                          aria-label="Porcentaje"
                        />
                        <input
                          className={`${campo} !px-1.5 !py-1.5 text-center !text-[12.5px] ${e.nota !== null && e.nota < aprobar ? "!text-rose-600" : e.nota !== null ? "!text-emerald-600" : ""}`}
                          type="number"
                          step={0.1}
                          min={min}
                          max={max}
                          value={e.nota ?? ""}
                          placeholder="–"
                          onChange={(ev) =>
                            setEval(e.id, {
                              nota:
                                ev.target.value === ""
                                  ? null
                                  : Math.max(
                                      min,
                                      Math.min(max, Number(ev.target.value)),
                                    ),
                            })
                          }
                          aria-label="Nota"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setConFecha((p) => new Set(p).add(e.id))
                          }
                          className={`grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-sky-50 dark:hover:bg-sky-500/15 ${e.fecha ? "text-pink-500" : "opacity-40 hover:opacity-100"}`}
                          title={
                            e.fecha
                              ? `Fecha: ${e.fecha}`
                              : "Ponerle fecha (es un examen)"
                          }
                          aria-label="Fecha"
                        >
                          <Icon name="event" className="!text-[16px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            cambiar((s) => ({
                              ...s,
                              evaluaciones: s.evaluaciones.filter(
                                (x) => x.id !== e.id,
                              ),
                            }))
                          }
                          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full opacity-40 hover:bg-rose-50 hover:text-rose-600 hover:opacity-100 dark:hover:bg-rose-500/15"
                          aria-label={`Quitar ${e.titulo}`}
                        >
                          <Icon name="close" className="!text-[16px]" />
                        </button>
                      </div>
                      {(e.fecha || conFecha.has(e.id)) && (
                        <div className="flex items-center gap-1.5 pl-1 text-[11px] font-bold opacity-70">
                          <Icon name="event" className="!text-[14px]" />
                          <input
                            type="date"
                            value={e.fecha || ""}
                            onChange={(ev) =>
                              setEval(e.id, {
                                fecha: ev.target.value || undefined,
                              })
                            }
                            className="cursor-pointer bg-transparent outline-none"
                            aria-label="Fecha"
                          />
                          {e.fecha && (
                            <span
                              className={`rounded-full px-1.5 ${pasada ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200" : "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-200"}`}
                            >
                              {pasada ? "¿ya tienes la nota?" : "📝 examen"}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => agregarEval(m.id)}
                  className="mt-1 flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-200 py-1.5 text-[12px] font-extrabold opacity-70 hover:opacity-100 dark:border-white/15"
                >
                  <Icon name="add" className="!text-[16px]" /> Evaluación
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBorrar(m)}
                className="self-end text-[11px] font-bold opacity-40 hover:text-rose-600 hover:opacity-100"
              >
                Quitar materia
              </button>
            </article>
          );
        })}
        <div className="materia-card flex flex-col justify-center gap-2 border-2 border-dashed p-4">
          <span className={etiqueta}>Nueva materia</span>
          <div className="flex gap-2">
            <input
              className={campo}
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && agregarMateria()}
              placeholder="Ej. Farmacología"
              maxLength={60}
            />
            <button
              type="button"
              onClick={agregarMateria}
              disabled={!nueva.trim()}
              className={botonPrincipal}
              aria-label="Agregar materia"
            >
              <Icon name="add" className="!text-[18px]" />
            </button>
          </div>
          <p className="text-[11.5px] font-semibold opacity-55">
            Cada materia tiene su color en el horario y sus notas aquí.
          </p>
        </div>
      </div>

      {editando && (
        <Modal title="Materia" onClose={() => setEditando(null)}>
          <EditarMateria
            m={editando}
            onCambio={(ch) => (
              cambiar((s) => ({
                ...s,
                materias: s.materias.map((x) =>
                  x.id === editando.id ? { ...x, ...ch } : x,
                ),
              })),
              setEditando({ ...editando, ...ch })
            )}
            onCerrar={() => setEditando(null)}
          />
        </Modal>
      )}
      {borrar && (
        <Modal
          title={`¿Quitar ${borrar.nombre}?`}
          onClose={() => setBorrar(null)}
        >
          <p className="text-[13.5px] font-semibold">
            Se quitan también sus clases del horario y sus evaluaciones. No se
            puede deshacer.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              className={botonSuave}
              onClick={() => setBorrar(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={`${botonPrincipal} !from-rose-500 !to-pink-500`}
              onClick={() => {
                cambiar((s) => ({
                  ...s,
                  materias: s.materias.filter((x) => x.id !== borrar.id),
                  clases: s.clases.filter((x) => x.materiaId !== borrar.id),
                  evaluaciones: s.evaluaciones.filter(
                    (x) => x.materiaId !== borrar.id,
                  ),
                }));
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

export function EditarMateria({
  m,
  onCambio,
  onCerrar,
}: {
  m: Materia;
  onCambio: (ch: Partial<Materia>) => void;
  onCerrar: () => void;
}) {
  return (
    <div className="space-y-4">
      <label className="block">
        <span className={etiqueta}>Nombre</span>
        <input
          className={campo}
          value={m.nombre}
          onChange={(e) => onCambio({ nombre: e.target.value })}
          maxLength={60}
        />
      </label>
      <div>
        <span className={etiqueta}>Color (también en el horario)</span>
        <Colores
          valor={m.color}
          onCambio={(c) => c && onCambio({ color: c })}
        />
      </div>
      <div>
        <span className={etiqueta}>Ícono</span>
        <div className="flex flex-wrap gap-1.5">
          {ICONOS.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => onCambio({ icono: i })}
              className={`grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-lg transition hover:scale-110 ${m.icono === i ? "bg-sky-100 ring-2 ring-sky-400 dark:bg-sky-500/20" : "bg-slate-100 dark:bg-white/10"}`}
            >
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
