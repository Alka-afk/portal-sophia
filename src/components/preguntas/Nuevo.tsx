/**
 * Nuevo banco: subir PDF, Word o fotos → Cinnabot lee cada página y arma las preguntas → pasa a la revisión.
 */
import React from "react";
import { archivosAPaginas, extraerBanco, ACEPTA, type Avance } from "../../lib/preguntasLeer";
import { esDudosa, guardarBanco, nuevoBanco, type Banco } from "../../shared/preguntas";
import { Icon } from "../cuaderno/Dialogos";

const ICONOS = ["❓", "🧠", "🩺", "🫀", "🫁", "🫘", "🧪", "💊", "🦠", "🛡️", "🩸", "🧬", "📏", "🍽️"];

export default function Nuevo({ onListo, onCancelar, inicial }: { onListo: (b: Banco) => void; onCancelar: () => void; inicial?: { archivo: File; titulo: string; materia: string } }) {
  const [archivos, setArchivos] = React.useState<File[]>(inicial ? [inicial.archivo] : []);
  const [titulo, setTitulo] = React.useState(inicial?.titulo || "");
  const [materia, setMateria] = React.useState(inicial?.materia || "");
  const [icono, setIcono] = React.useState("❓");
  const [arrastrando, setArrastrando] = React.useState(false);
  const [avance, setAvance] = React.useState<Avance | null>(null);
  const [preparando, setPreparando] = React.useState("");
  const [error, setError] = React.useState("");
  const ctl = React.useRef<AbortController | null>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const ocupado = !!avance || !!preparando;

  const agregar = (fs: FileList | File[] | null) => {
    if (!fs) return;
    const nuevos = Array.from(fs);
    setArchivos((a) => [...a, ...nuevos.filter((f) => !a.some((x) => x.name === f.name && x.size === f.size))]);
    if (!titulo && nuevos[0]) setTitulo(nuevos[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim());
    setError("");
  };

  const empezar = async () => {
    setError("");
    ctl.current = new AbortController();
    try {
      setPreparando("Preparando las páginas…");
      const paginas = await archivosAPaginas(archivos, setPreparando);
      if (!paginas.length) throw new Error("No encontré páginas en esos archivos.");
      setPreparando("");
      const r = await extraerBanco(paginas, materia, setAvance, ctl.current.signal);
      if (!r.preguntas.length) throw new Error(r.fallidos.length ? "Las IAs no pudieron leer el banco ahora (sin cuota o muy ocupadas). Prueba de nuevo en unos minutos." : "No encontré preguntas de alternativas en esos archivos.");
      const b = nuevoBanco(titulo || "Banco nuevo", materia, icono, "ia");
      b.preguntas = r.preguntas;
      b.archivos = archivos.map((f) => f.name);
      setAvance({ lote: r.lotes, lotes: r.lotes, encontradas: r.preguntas.length, msg: "Guardando el borrador en la nube…" });
      await guardarBanco(b);
      onListo(Object.assign(b, { _resumen: { clave: r.claveAplicada, fallidos: r.fallidos, dudosas: b.preguntas.filter(esDudosa).length } }));
    } catch (e: any) {
      if (e?.name !== "AbortError") setError(e?.message || "Algo falló al leer el banco.");
    } finally {
      setAvance(null);
      setPreparando("");
    }
  };

  const pct = avance ? Math.round(((avance.lote - 1) / Math.max(1, avance.lotes)) * 100) : 0;
  return (
    <div className="materia-card space-y-5 p-5 sm:p-7" data-nuevo-banco>
      <div className="flex items-center gap-3">
        <button type="button" onClick={onCancelar} disabled={ocupado} className="glass-pill-btn grid h-9 w-9 cursor-pointer place-items-center rounded-full disabled:opacity-40" aria-label="Volver">
          <Icon name="arrow_back" className="!text-[18px]" />
        </button>
        <div>
          <h2 className="font-display text-xl font-bold">Nuevo banco de preguntas</h2>
          <p className="text-[12.5px] font-semibold opacity-65">Sube el banco tal como te lo mandaron. Cinnabot lee cada página (también capturas y letra a mano), saca las preguntas y marca las dudosas para que las revises.</p>
        </div>
      </div>

      <div
        onDragOver={(e) => (e.preventDefault(), setArrastrando(true))}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => (e.preventDefault(), setArrastrando(false), !ocupado && agregar(e.dataTransfer.files))}
        onClick={() => !ocupado && input.current?.click()}
        className={`grid cursor-pointer place-items-center rounded-3xl border-2 border-dashed px-4 py-9 text-center transition ${arrastrando ? "border-sky-400 bg-sky-50/70 dark:bg-sky-500/10" : "border-slate-300/80 hover:border-sky-300 hover:bg-white/50 dark:border-white/15 dark:hover:bg-white/5"}`}
      >
        <Icon name="upload_file" className="!text-[38px] text-sky-500" />
        <p className="mt-2 text-[14px] font-extrabold">Arrastra aquí el banco o toca para elegir</p>
        <p className="text-[12px] font-semibold opacity-60">PDF, Word (.docx), fotos o capturas · puedes subir varios archivos</p>
        <input ref={input} type="file" multiple accept={ACEPTA} className="hidden" onChange={(e) => (agregar(e.target.files), (e.target.value = ""))} />
      </div>

      {archivos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {archivos.map((f) => (
            <li key={f.name + f.size} className="flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-[12px] font-bold shadow-sm dark:bg-white/10">
              <Icon name={/pdf$/i.test(f.name) ? "picture_as_pdf" : /docx$/i.test(f.name) ? "description" : "image"} className="!text-[16px] opacity-60" />
              <span className="max-w-[220px] truncate">{f.name}</span>
              {!ocupado && (
                <button type="button" onClick={() => setArchivos((a) => a.filter((x) => x !== f))} className="cursor-pointer opacity-50 hover:opacity-100" aria-label={`Quitar ${f.name}`}>
                  <Icon name="close" className="!text-[15px]" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-3 sm:grid-cols-[1fr_1fr]">
        <label className="space-y-1">
          <span className="text-[11.5px] font-black uppercase tracking-wider opacity-55">Nombre del banco</span>
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} disabled={ocupado} placeholder="Banco de Farmacología · Parcial 2" className="input-soft w-full px-4 py-2.5 text-[13.5px] font-semibold" />
        </label>
        <label className="space-y-1">
          <span className="text-[11.5px] font-black uppercase tracking-wider opacity-55">Materia</span>
          <input value={materia} onChange={(e) => setMateria(e.target.value)} disabled={ocupado} placeholder="Farmacología" className="input-soft w-full px-4 py-2.5 text-[13.5px] font-semibold" />
        </label>
      </div>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Ícono">
        {ICONOS.map((ic) => (
          <button key={ic} type="button" onClick={() => setIcono(ic)} disabled={ocupado} aria-pressed={icono === ic} className={`grid h-10 w-10 cursor-pointer place-items-center rounded-2xl text-xl transition ${icono === ic ? "bg-gradient-to-br from-sky-200 to-pink-200 shadow-md dark:from-sky-500/40 dark:to-pink-500/40" : "bg-white/60 hover:bg-white dark:bg-white/5"}`}>
            {ic}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-[12.5px] font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200" role="alert">
          {error}
        </div>
      )}

      {ocupado ? (
        <div className="space-y-2 rounded-3xl bg-white/60 p-4 dark:bg-white/5" aria-live="polite">
          <div className="flex items-center gap-3">
            <span className="text-2xl" style={{ animation: "float 2.4s ease-in-out infinite" }}>🤖</span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold">{preparando || avance?.msg}</p>
              {avance && <p className="text-[12px] font-bold opacity-60">Lote {avance.lote} de {avance.lotes} · {avance.encontradas} preguntas encontradas hasta ahora</p>}
            </div>
            <button type="button" onClick={() => ctl.current?.abort()} className="glass-pill-btn cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-extrabold">
              Cancelar
            </button>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-pink-400 transition-all duration-700" style={{ width: `${preparando ? 4 : Math.max(6, pct)}%` }} />
          </div>
          <p className="text-[11.5px] font-semibold opacity-55">Cada lote tarda unos 20–60 s. Puedes dejar esta pestaña abierta y seguir en otra cosa.</p>
        </div>
      ) : (
        <button type="button" onClick={empezar} disabled={!archivos.length} className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] text-[14.5px] font-extrabold text-white shadow-lg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50">
          <Icon name="auto_awesome" className="!text-[20px]" /> Que Cinnabot arme las preguntas
        </button>
      )}
    </div>
  );
}
