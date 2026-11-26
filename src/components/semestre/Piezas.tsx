/** Piezas chicas de «Mi semestre»: elegir materia (o crear una), colores, campos y el editor de una clase. */
import React from "react";
import { COLORES, CLAVES_COLOR, DIAS_CORTOS, TIPOS, iconoPara, aMin, choques, nombreClase, nuevoId, type Clase, type Materia, type Semestre, type TipoClase } from "../../shared/semestre";
import { Icon, Modal } from "../cuaderno/Dialogos";

export const campo = "w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-[13.5px] font-semibold outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-200 dark:border-white/10 dark:bg-white/5 dark:focus:ring-sky-500/30";
export const etiqueta = "mb-1 block text-[11px] font-black uppercase tracking-wider opacity-55";
export const botonPrincipal = "flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] px-5 py-2.5 text-[13px] font-extrabold text-white shadow-md transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50";
export const botonSuave = "glass-pill-btn flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[12.5px] font-extrabold";

export function Colores({ valor, onCambio, conNinguno }: { valor?: string; onCambio: (c: string | undefined) => void; conNinguno?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Color">
      {conNinguno && (
        <button type="button" role="radio" aria-checked={!valor} onClick={() => onCambio(undefined)} className={`h-8 cursor-pointer rounded-full border px-3 text-[11.5px] font-bold ${!valor ? "border-sky-400 ring-2 ring-sky-200 dark:ring-sky-500/40" : "border-slate-200 dark:border-white/15"}`}>
          {conNinguno}
        </button>
      )}
      {CLAVES_COLOR.map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={valor === k}
          title={COLORES[k].nombre}
          aria-label={COLORES[k].nombre}
          onClick={() => onCambio(k)}
          style={{ background: COLORES[k].bg, borderColor: COLORES[k].borde }}
          className={`h-8 w-8 cursor-pointer rounded-full border-2 transition hover:scale-110 ${valor === k ? "ring-2 ring-offset-2 ring-slate-400 dark:ring-offset-slate-900" : ""}`}
        />
      ))}
    </div>
  );
}

/** Elegir una materia que ya existe o escribir una nueva. Devuelve el id (o "nueva:<nombre>"). */
export function ElegirMateria({ sem, valor, onCambio }: { sem: Semestre; valor: string; onCambio: (v: string) => void }) {
  const [nueva, setNueva] = React.useState(valor.startsWith("nueva:") || !sem.materias.length);
  const [nombre, setNombre] = React.useState(valor.startsWith("nueva:") ? valor.slice(6) : "");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {sem.materias.map((m) => {
          const c = COLORES[m.color] || COLORES.cielo;
          const sel = !nueva && valor === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => (setNueva(false), onCambio(m.id))}
              style={{ background: sel ? c.borde : c.bg, color: c.texto }}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-[12.5px] font-extrabold transition ${sel ? "shadow-md ring-2 ring-white/70" : "opacity-85 hover:opacity-100"}`}
            >
              {m.icono} {m.nombre}
            </button>
          );
        })}
        <button type="button" onClick={() => (setNueva(true), onCambio(`nueva:${nombre}`))} className={`cursor-pointer rounded-full border-2 border-dashed px-3 py-1.5 text-[12.5px] font-extrabold ${nueva ? "border-pink-400 text-pink-600 dark:text-pink-300" : "border-slate-300 opacity-70 dark:border-white/20"}`}>
          ＋ Nueva materia
        </button>
      </div>
      {nueva && (
        <input
          autoFocus
          className={campo}
          placeholder="Nombre de la materia (ej. Farmacología)"
          value={nombre}
          onChange={(e) => (setNombre(e.target.value), onCambio(`nueva:${e.target.value}`))}
          maxLength={60}
        />
      )}
    </div>
  );
}

/** Convierte lo elegido en ElegirMateria en una materia real (la crea si es nueva). */
export function resolverMateria(sem: Semestre, v: string): { sem: Semestre; id: string } | null {
  if (!v.startsWith("nueva:")) return sem.materias.some((m) => m.id === v) ? { sem, id: v } : null;
  const nombre = v.slice(6).trim();
  if (!nombre) return null;
  const ya = sem.materias.find((m) => m.nombre.toLowerCase() === nombre.toLowerCase());
  if (ya) return { sem, id: ya.id };
  const usados = new Set(sem.materias.map((m) => m.color));
  const m: Materia = { id: nuevoId(), nombre, color: CLAVES_COLOR.find((k) => !usados.has(k)) || CLAVES_COLOR[sem.materias.length % CLAVES_COLOR.length], icono: iconoPara(nombre, sem.materias.length) };
  return { sem: { ...sem, materias: [...sem.materias, m] }, id: m.id };
}

export type Borrador = Omit<Clase, "materiaId"> & { materiaId: string };

/** Editor de una clase (nueva o existente). Las existentes se guardan al tiro; las nuevas, con «Agregar». */
export function EditorClase({
  sem,
  inicial,
  nueva,
  lunes,
  onGuardar,
  onBorrar,
  onDuplicar,
  onCerrar,
}: {
  sem: Semestre;
  inicial: Borrador;
  nueva: boolean;
  lunes: string;
  onGuardar: (b: Borrador, cerrar: boolean) => void;
  onBorrar: () => void;
  onDuplicar: () => void;
  onCerrar: () => void;
}) {
  const [b, setB] = React.useState<Borrador>(inicial);
  const cambiar = (ch: Partial<Borrador>) => {
    const n = { ...b, ...ch };
    setB(n);
    if (!nueva && aMin(n.fin) > aMin(n.inicio) && !n.materiaId.startsWith("nueva:")) onGuardar(n, false);
  };
  const valida = aMin(b.fin) > aMin(b.inicio) && (b.materiaId.startsWith("nueva:") ? b.materiaId.length > 6 : !!b.materiaId);
  const salta = !!b.saltar?.includes(lunes);
  const choca = choques(sem, b as Clase);
  const titulo = nueva ? "Nueva clase" : nombreClase(sem, b as Clase);
  return (
    <Modal title={titulo} onClose={onCerrar}>
      <div className="space-y-4" data-editor-clase>
        <div>
          <span className={etiqueta}>Materia</span>
          <ElegirMateria sem={sem} valor={b.materiaId} onCambio={(v) => (v.startsWith("nueva:") ? setB({ ...b, materiaId: v }) : cambiar({ materiaId: v }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={etiqueta}>Detalle (opcional)</span>
            <input className={campo} value={b.titulo || ""} placeholder="Teoría, Práctica…" onChange={(e) => cambiar({ titulo: e.target.value || undefined })} maxLength={50} />
          </label>
          <label>
            <span className={etiqueta}>Lugar</span>
            <input className={campo} value={b.lugar || ""} placeholder="Sala, hospital…" onChange={(e) => cambiar({ lugar: e.target.value || undefined })} maxLength={60} />
          </label>
        </div>
        <div>
          <span className={etiqueta}>Día</span>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button key={d} type="button" onClick={() => cambiar({ dia: d })} className={`h-9 min-w-11 cursor-pointer rounded-full px-2 text-[12.5px] font-extrabold transition ${b.dia === d ? "bg-sky-500 text-white shadow" : "bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15"}`}>
                {DIAS_CORTOS[d]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={etiqueta}>Empieza</span>
            <input type="time" step={300} className={campo} value={b.inicio} onChange={(e) => e.target.value && cambiar({ inicio: e.target.value })} />
          </label>
          <label>
            <span className={etiqueta}>Termina</span>
            <input type="time" step={300} className={campo} value={b.fin} onChange={(e) => e.target.value && cambiar({ fin: e.target.value })} />
          </label>
        </div>
        {aMin(b.fin) <= aMin(b.inicio) && <p className="text-[12px] font-bold text-rose-600">La hora de término tiene que ser después del inicio.</p>}
        {choca.length > 0 && <p className="rounded-xl bg-amber-50 px-3 py-2 text-[12px] font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">⚠️ Choca con {choca.map((c) => nombreClase(sem, c)).join(", ")}.</p>}
        <div>
          <span className={etiqueta}>Tipo</span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(TIPOS) as TipoClase[]).map((t) => (
              <button key={t} type="button" onClick={() => cambiar({ tipo: t })} className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-extrabold transition ${b.tipo === t ? "bg-pink-500 text-white shadow" : "bg-slate-100 hover:bg-slate-200 dark:bg-white/10"}`}>
                {TIPOS[t]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className={etiqueta}>Color del bloque</span>
          <Colores valor={b.color} onCambio={(c) => cambiar({ color: c })} conNinguno="Como la materia" />
        </div>

        {!nueva && (
          <div className="flex flex-wrap gap-2 border-t border-slate-200/70 pt-4 dark:border-white/10">
            <button type="button" onClick={() => cambiar({ saltar: salta ? (b.saltar || []).filter((x) => x !== lunes) : [...(b.saltar || []), lunes] })} className={`${botonSuave} ${salta ? "!bg-amber-100 text-amber-800 dark:!bg-amber-500/20 dark:text-amber-200" : ""}`} data-saltar>
              <Icon name={salta ? "event_available" : "event_busy"} className="!text-[17px]" /> {salta ? "Sí hay esta semana" : "No hay esta semana"}
            </button>
            <button type="button" onClick={onDuplicar} className={botonSuave}>
              <Icon name="content_copy" className="!text-[17px]" /> Duplicar
            </button>
            <span className="flex-1" />
            <button type="button" onClick={onBorrar} className={`${botonSuave} text-rose-600 dark:text-rose-300`} data-borrar-clase>
              <Icon name="delete" className="!text-[17px]" /> Quitar
            </button>
          </div>
        )}
        {(b.saltar?.length || 0) > (salta ? 1 : 0) && !nueva && (
          <p className="text-[11.5px] font-semibold opacity-60">
            Tampoco hay las semanas del {(b.saltar || []).filter((x) => x !== lunes).map((x) => new Date(x + "T12:00:00Z").toLocaleDateString("es-CL", { day: "numeric", month: "short", timeZone: "UTC" })).join(", ")}.
          </p>
        )}
        <div className="flex justify-end gap-2">
          {nueva ? (
            <>
              <button type="button" onClick={onCerrar} className={botonSuave}>
                Cancelar
              </button>
              <button type="button" disabled={!valida} onClick={() => onGuardar(b, true)} className={botonPrincipal} data-agregar-clase>
                <Icon name="add" className="!text-[18px]" /> Agregar
              </button>
            </>
          ) : (
            <button type="button" onClick={() => (b.materiaId.startsWith("nueva:") && valida ? onGuardar(b, true) : onCerrar())} className={botonPrincipal}>
              Listo
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
