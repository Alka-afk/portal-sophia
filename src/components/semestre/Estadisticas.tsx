/**
 * Tarjeta «Tus notas» del costado de Mi semestre: la mascota con un mensaje según cómo va el semestre,
 * y los números: promedio, materias aprobadas, notas que faltan y lo que necesita cada materia para pasar.
 * La imagen de la mascota se cambia tocándola (se sube a la biblioteca de imágenes).
 */
import React from "react";
import { ImagenAnimada } from "../ImagenAnimada";
import { COLORES, estadisticas, type Semestre } from "../../shared/semestre";
import { toast } from "../../lib/toast";

const f2 = (x: number) => x.toFixed(2).replace(".", ",");
const MASCOTA = "/cinna.gif";

export function mensajeDe(st: ReturnType<typeof estadisticas>, aprobar: number): string {
  if (!st.materias.length) return "¡Agrega tus materias y te cuento cómo vas! 🌸";
  if (!st.evaluadas) return "Todavía no hay notas… ¡tú puedes con todo! ☁️";
  if (st.aprobadas === st.materias.length) return "¡Todas aprobadas! Eres increíble 🎉";
  if (st.enRiesgo.length) return `Ánimo: ${st.enRiesgo.map((m) => m.materia.nombre).join(", ")} necesita${st.enRiesgo.length > 1 ? "n" : ""} un empujoncito 💪`;
  if ((st.promedio ?? 0) >= aprobar + 1) return "¡Vas volando! Sigue así ✨";
  return "Vas bien, paso a paso 🌸";
}

export default function Estadisticas({ sem, hoy, cambiar }: { sem: Semestre; hoy: string; cambiar: (fn: (s: Semestre) => Semestre) => void }) {
  const st = estadisticas(sem, hoy);
  const { aprobar, max } = sem.escala;
  const input = React.useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = React.useState(false);
  const subir = async (f?: File) => {
    if (!f) return;
    if (f.size > 3_000_000) return toast.error("La imagen pesa más de 3 MB.");
    setSubiendo(true);
    try {
      const r = await fetch("/api/biblioteca/imagen", { method: "POST", headers: { "content-type": "application/octet-stream" }, body: f });
      const j = await r.json();
      if (!r.ok || !j.url) throw new Error(j.error || `Error ${r.status}`);
      cambiar((s) => ({ ...s, mascota: j.url }));
      toast.success("¡Nueva compañera para tus notas! 🌸");
    } catch (e: any) {
      toast.error(e?.message || "No pude subir la imagen.");
    } finally {
      setSubiendo(false);
    }
  };
  const orden = [...st.materias].sort((a, b) => {
    const p = (x: typeof a) => (x.estado === "imposible" || x.estado === "reprobada" ? 0 : x.estado === "dificil" ? 1 : x.estado === "posible" ? 2 : x.estado === "sin-notas" ? 3 : 4);
    return p(a) - p(b) || (b.necesita ?? 0) - (a.necesita ?? 0);
  });

  return (
    <div className="materia-card space-y-4 p-4" data-estadisticas>
      {/* mascota y mensaje */}
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} title="Toca para cambiar la imagen" className="group relative h-20 w-20 shrink-0 cursor-pointer rounded-3xl bg-gradient-to-br from-sky-100 to-pink-100 p-1 shadow-sm transition hover:scale-105 dark:from-sky-500/20 dark:to-pink-500/20" data-mascota>
          <ImagenAnimada src={sem.mascota || MASCOTA} alt="Mascota" className="h-full w-full object-contain [image-rendering:auto]" onError={(e) => ((e.target as HTMLImageElement).src = MASCOTA)} />
          <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-white text-[11px] opacity-0 shadow transition group-hover:opacity-100 dark:bg-slate-700">{subiendo ? "⏳" : "✏️"}</span>
        </button>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => (subir(e.target.files?.[0]), (e.target.value = ""))} />
        <div className="relative min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-white/80 px-3 py-2 text-[12.5px] font-bold leading-snug shadow-sm dark:bg-white/10" data-mensaje>
          {mensajeDe(st, aprobar)}
        </div>
      </div>

      {/* números grandes */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-sky-50/90 px-1 py-2 dark:bg-sky-500/10">
          <p className="font-display text-[22px] font-bold leading-none text-sky-600 tabular-nums dark:text-sky-300">{st.promedio !== null ? f2(st.promedio) : "–"}</p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wider opacity-55">Promedio</p>
        </div>
        <div className="rounded-2xl bg-emerald-50/90 px-1 py-2 dark:bg-emerald-500/10">
          <p className="font-display text-[22px] font-bold leading-none text-emerald-600 tabular-nums dark:text-emerald-300">
            {st.aprobadas}
            <span className="text-[14px] opacity-60">/{st.materias.length}</span>
          </p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wider opacity-55">Aprobadas</p>
        </div>
        <div className="rounded-2xl bg-pink-50/90 px-1 py-2 dark:bg-pink-500/10">
          <p className="font-display text-[22px] font-bold leading-none text-pink-600 tabular-nums dark:text-pink-300">{st.faltantes}</p>
          <p className="mt-1 text-[10px] font-black uppercase tracking-wider opacity-55">Notas por venir</p>
        </div>
      </div>

      {/* cada materia */}
      {orden.length > 0 && (
        <div className="space-y-1.5" data-por-materia>
          <p className="text-[10.5px] font-black uppercase tracking-[.14em] opacity-50">Para pasar ({f2(aprobar)})</p>
          {orden.map((m) => {
            const c = COLORES[m.materia.color] || COLORES.cielo;
            const falta = Math.max(0, 100 - m.pesoEvaluado);
            let txt: React.ReactNode;
            let tono = "";
            if (m.estado === "aprobada") (txt = "✓ ya aprobada"), (tono = "text-emerald-600 dark:text-emerald-300");
            else if (m.estado === "sin-notas") (txt = `sin notas · necesitas ${f2(aprobar)} de promedio`), (tono = "opacity-60");
            else if (m.estado === "reprobada") (txt = "no alcanza el mínimo"), (tono = "text-rose-600 dark:text-rose-300");
            else if (m.estado === "imposible") (txt = `necesitarías ${f2(m.necesita!)} (más de ${f2(max)})`), (tono = "text-rose-600 dark:text-rose-300");
            else (txt = <>necesitas <b className="tabular-nums">{f2(Math.max(sem.escala.min, m.necesita!))}</b> en el {falta} % que falta</>), (tono = m.estado === "dificil" ? "text-amber-700 dark:text-amber-300" : "");
            return (
              <div key={m.materia.id} className="space-y-1 rounded-xl px-2 py-1.5 transition hover:bg-white/60 dark:hover:bg-white/5">
                <div className="flex items-center gap-2 text-[12.5px] font-extrabold">
                  <span className="text-[14px]">{m.materia.icono}</span>
                  <span className="min-w-0 flex-1 truncate">{m.materia.nombre}</span>
                  <span className="tabular-nums" style={{ color: c.texto }}>
                    {m.promedio !== null ? f2(m.promedio) : "–"}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10" title={`${m.pesoEvaluado} % evaluado · llevas ${f2(m.acumulado)}`}>
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (m.acumulado / aprobar) * 100)}%`, background: `linear-gradient(90deg, ${c.borde}, ${c.texto})` }} />
                </div>
                <p className={`text-[11px] font-semibold ${tono}`}>{txt}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* datos curiosos */}
      {st.evaluadas > 0 && (
        <div className="grid gap-1.5 border-t border-slate-200/70 pt-3 text-[11.5px] font-bold dark:border-white/10">
          {st.mejor && (
            <p>
              🏆 Mejor nota: <b className="tabular-nums">{f2(st.mejor.nota!)}</b> en {st.mejor.titulo} · {st.nombreDe(st.mejor.materiaId)}
            </p>
          )}
          {st.peor && st.peor.nota! < aprobar && (
            <p className="opacity-80">
              🌧️ Para levantar: {f2(st.peor.nota!)} en {st.peor.titulo} · {st.nombreDe(st.peor.materiaId)}
            </p>
          )}
          <p className="opacity-70">
            📊 {st.evaluadas} notas puestas{st.rojas ? ` · ${st.rojas} bajo ${f2(aprobar)}` : ""}
            {st.sinEmpezar ? ` · ${st.sinEmpezar} materia${st.sinEmpezar > 1 ? "s" : ""} sin notas` : ""}
          </p>
          {st.vencidas.length > 0 && (
            <p className="text-amber-700 dark:text-amber-300">
              ⏰ {st.vencidas.length} examen{st.vencidas.length > 1 ? "es" : ""} ya pasó y falta la nota: {st.vencidas.slice(0, 2).map((e) => e.titulo).join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
