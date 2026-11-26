/**
 * Calendario de «Mi semestre»: mes con exámenes y recordatorios, y el día elegido al lado.
 * Al agregar algo pregunta si es un examen: entonces se elige la materia (o se crea), la evaluación
 * (una que ya está en las notas, o una nueva con su %) y qué entra. Queda en las notas con su fecha,
 * y desde una semana antes Cinnabot le prepara material.
 */
import React from "react";
import { COLORES, DIAS_CORTOS, diaSemana, eventosDelDia, nuevoId, sumarDias, type Recordatorio, type Semestre } from "../../shared/semestre";
import { Icon } from "../cuaderno/Dialogos";
import { ElegirMateria, botonPrincipal, campo, etiqueta, resolverMateria } from "./Piezas";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export default function Calendario({ sem, cambiar, hoy, dia, setDia }: { sem: Semestre; cambiar: (fn: (s: Semestre) => Semestre) => void; hoy: string; dia: string; setDia: (d: string) => void }) {
  const [mes, setMes] = React.useState(dia.slice(0, 7));
  React.useEffect(() => setMes(dia.slice(0, 7)), [dia]);
  const primero = `${mes}-01`;
  const inicioGrilla = sumarDias(primero, -((diaSemana(primero) + 6) % 7));
  const celdas = Array.from({ length: 42 }, (_, i) => sumarDias(inicioGrilla, i));
  const semanas = celdas[35].slice(0, 7) !== mes ? 5 : 6;
  const moverMes = (n: number) => {
    const [y, m] = mes.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMes(d.toISOString().slice(0, 7));
  };
  const [y, m] = mes.split("-").map(Number);
  const eventos = eventosDelDia(sem, dia);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]" data-calendario>
      <div className="materia-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <h3 className="font-display flex-1 text-lg font-bold capitalize">
            {MESES[m - 1]} <span className="opacity-50">{y}</span>
          </h3>
          <button type="button" onClick={() => moverMes(-1)} className="glass-pill-btn grid h-8 w-8 cursor-pointer place-items-center rounded-full" aria-label="Mes anterior">
            <Icon name="chevron_left" className="!text-[18px]" />
          </button>
          <button type="button" onClick={() => (setMes(hoy.slice(0, 7)), setDia(hoy))} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-extrabold">
            Hoy
          </button>
          <button type="button" onClick={() => moverMes(1)} className="glass-pill-btn grid h-8 w-8 cursor-pointer place-items-center rounded-full" aria-label="Mes siguiente">
            <Icon name="chevron_right" className="!text-[18px]" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10.5px] font-black uppercase tracking-wider opacity-50">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <span key={d}>{DIAS_CORTOS[d]}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {celdas.slice(0, semanas * 7).map((f) => {
            const ev = eventosDelDia(sem, f);
            const fuera = f.slice(0, 7) !== mes;
            const sel = f === dia;
            const esHoy = f === hoy;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setDia(f)}
                data-dia-cal={f}
                className={`flex min-h-[68px] cursor-pointer flex-col items-stretch gap-0.5 rounded-xl p-1 text-left transition ${sel ? "bg-sky-100 ring-2 ring-sky-400 dark:bg-sky-500/20" : "hover:bg-slate-100/80 dark:hover:bg-white/5"} ${fuera ? "opacity-35" : ""}`}
              >
                <span className={`grid h-6 w-6 place-items-center self-start rounded-full text-[12px] font-extrabold ${esHoy ? "bg-pink-500 text-white" : ""}`}>{Number(f.slice(8))}</span>
                {ev.slice(0, 2).map((e) => {
                  const c = e.materiaId ? COLORES[sem.materias.find((x) => x.id === e.materiaId)?.color || "rosa"] : null;
                  return (
                    <span key={e.id + f} style={c ? { background: c.bg, color: c.texto } : undefined} className={`truncate rounded-md px-1 text-[10px] font-extrabold ${c ? "" : "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-200"} ${e.hecho ? "line-through opacity-60" : ""}`}>
                      {e.tipo === "examen" ? "📝 " : ""}
                      {e.texto}
                    </span>
                  );
                })}
                {ev.length > 2 && <span className="text-[10px] font-bold opacity-55">+{ev.length - 2}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="materia-card space-y-3 p-4" data-dia-panel>
        <h3 className="font-display text-lg font-bold first-letter:uppercase">{new Date(dia + "T12:00:00Z").toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</h3>
        {eventos.length ? (
          <ul className="space-y-1.5">
            {eventos.map((e) => {
              const mat = sem.materias.find((x) => x.id === e.materiaId);
              const c = mat ? COLORES[mat.color] : null;
              return (
                <li key={e.id} className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2 dark:bg-white/5" style={c ? { borderLeft: `4px solid ${c.borde}` } : undefined}>
                  {e.tipo === "recordatorio" ? (
                    <input
                      type="checkbox"
                      checked={!!e.hecho}
                      onChange={(ev) => cambiar((s) => ({ ...s, recordatorios: s.recordatorios.map((r) => (r.id === e.id ? { ...r, hecho: ev.target.checked } : r)) }))}
                      className="h-4 w-4 accent-pink-500"
                      aria-label="Hecho"
                    />
                  ) : (
                    <span>📝</span>
                  )}
                  <span className={`min-w-0 flex-1 text-[13px] font-bold ${e.hecho ? "line-through opacity-50" : ""}`}>
                    {e.hora && <span className="mr-1 tabular-nums opacity-60">{e.hora}</span>}
                    {e.texto}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      cambiar((s) =>
                        e.tipo === "recordatorio"
                          ? { ...s, recordatorios: s.recordatorios.filter((r) => r.id !== e.id) }
                          : { ...s, evaluaciones: s.evaluaciones.map((x) => (x.id === e.id ? { ...x, fecha: undefined, hora: undefined } : x)) },
                      )
                    }
                    className="grid h-7 w-7 cursor-pointer place-items-center rounded-full opacity-40 hover:text-rose-600 hover:opacity-100"
                    title={e.tipo === "examen" ? "Quitar la fecha (la evaluación sigue en las notas)" : "Borrar"}
                    aria-label="Quitar"
                  >
                    <Icon name="close" className="!text-[16px]" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-[12.5px] font-semibold opacity-55">Nada para este día.</p>
        )}
        <Agregar sem={sem} dia={dia} cambiar={cambiar} />
      </div>
    </div>
  );
}

function Agregar({ sem, dia, cambiar }: { sem: Semestre; dia: string; cambiar: (fn: (s: Semestre) => Semestre) => void }) {
  const [texto, setTexto] = React.useState("");
  const [hora, setHora] = React.useState("");
  const [repetir, setRepetir] = React.useState<Recordatorio["repetir"]>("no");
  const [examen, setExamen] = React.useState(false);
  const [materia, setMateria] = React.useState(sem.materias[0]?.id || "nueva:");
  const [evalId, setEvalId] = React.useState("nueva");
  const [titulo, setTitulo] = React.useState("Parcial");
  const [peso, setPeso] = React.useState(20);
  const [temas, setTemas] = React.useState("");
  const sinFecha = sem.evaluaciones.filter((e) => e.materiaId === materia && !e.fecha && e.nota === null);
  React.useEffect(() => setEvalId("nueva"), [materia]);

  const listo = examen ? (materia.startsWith("nueva:") ? materia.length > 6 : !!materia) && (evalId !== "nueva" || (titulo.trim() && peso >= 0)) : !!texto.trim();
  const agregar = () => {
    if (!listo) return;
    if (!examen) {
      cambiar((s) => ({ ...s, recordatorios: [...s.recordatorios, { id: nuevoId(), fecha: dia, hora: hora || undefined, texto: texto.trim(), hecho: false, repetir }] }));
      setTexto("");
      setHora("");
      return;
    }
    cambiar((s0) => {
      const r = resolverMateria(s0, materia);
      if (!r) return s0;
      const s = r.sem;
      if (evalId !== "nueva") return { ...s, evaluaciones: s.evaluaciones.map((e) => (e.id === evalId ? { ...e, fecha: dia, hora: hora || undefined, temas: temas.trim() || e.temas } : e)) };
      return { ...s, evaluaciones: [...s.evaluaciones, { id: nuevoId(), materiaId: r.id, titulo: titulo.trim(), peso, nota: null, fecha: dia, hora: hora || undefined, temas: temas.trim() || undefined }] };
    });
    setTemas("");
    setExamen(false);
  };

  return (
    <div className="space-y-3 border-t border-slate-200/70 pt-3 dark:border-white/10" data-agregar>
      <span className={etiqueta}>Agregar a este día</span>
      <div className="flex rounded-full bg-slate-100 p-1 dark:bg-white/10" role="radiogroup" aria-label="¿Es un examen?">
        {[
          [false, "🔔 Recordatorio"],
          [true, "📝 Examen o evaluación"],
        ].map(([v, t]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={examen === v} onClick={() => setExamen(v as boolean)} className={`flex-1 cursor-pointer rounded-full py-1.5 text-[12px] font-extrabold transition ${examen === v ? "bg-white shadow dark:bg-slate-700" : "opacity-60"}`} data-es-examen={String(v)}>
            {t as string}
          </button>
        ))}
      </div>
      {!examen ? (
        <>
          <input className={campo} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === "Enter" && agregar()} placeholder="Ej. Entregar informe" maxLength={200} />
          <div className="grid grid-cols-2 gap-2">
            <input type="time" className={campo} value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora (opcional)" />
            <select className={campo} value={repetir} onChange={(e) => setRepetir(e.target.value as any)} aria-label="Repetir">
              <option value="no">No se repite</option>
              <option value="diario">Todos los días</option>
              <option value="semanal">Cada semana</option>
              <option value="mensual">Cada mes</option>
            </select>
          </div>
        </>
      ) : (
        <>
          <div>
            <span className={etiqueta}>¿De qué materia?</span>
            <ElegirMateria sem={sem} valor={materia} onCambio={setMateria} />
          </div>
          {sinFecha.length > 0 && (
            <label className="block">
              <span className={etiqueta}>¿Cuál evaluación?</span>
              <select className={campo} value={evalId} onChange={(e) => setEvalId(e.target.value)} data-cual-eval>
                <option value="nueva">Una nueva…</option>
                {sinFecha.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.titulo} ({e.peso} %)
                  </option>
                ))}
              </select>
            </label>
          )}
          {evalId === "nueva" && (
            <div className="grid grid-cols-[1fr_92px] gap-2">
              <label>
                <span className={etiqueta}>Nombre</span>
                <input className={campo} value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={60} data-examen-titulo />
              </label>
              <label>
                <span className={etiqueta}>Vale</span>
                <div className="relative">
                  <input type="number" min={0} max={100} className={`${campo} pr-7`} value={peso} onChange={(e) => setPeso(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} data-examen-peso />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-black opacity-50">%</span>
                </div>
              </label>
            </div>
          )}
          <input type="time" className={campo} value={hora} onChange={(e) => setHora(e.target.value)} aria-label="Hora (opcional)" />
          <label className="block">
            <span className={etiqueta}>¿Qué entra? (opcional)</span>
            <textarea className={`${campo} min-h-[60px] resize-y`} value={temas} onChange={(e) => setTemas(e.target.value)} placeholder="Ej. Antibióticos, betalactámicos y macrólidos" maxLength={600} />
          </label>
          <p className="rounded-2xl bg-gradient-to-r from-sky-50 to-pink-50 px-3 py-2 text-[11.5px] font-bold text-slate-600 dark:from-sky-500/10 dark:to-pink-500/10 dark:text-slate-300">✨ Desde una semana antes, Cinnabot te arma preguntas con lo que subiste de esta materia (o busca información si no hay nada).</p>
        </>
      )}
      <button type="button" disabled={!listo} onClick={agregar} className={`${botonPrincipal} w-full`} data-guardar-evento>
        <Icon name="add" className="!text-[18px]" /> {examen ? "Agregar examen" : "Agregar recordatorio"}
      </button>
    </div>
  );
}
