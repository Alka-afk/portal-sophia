/**
 * Revisar un banco antes de publicarlo (o corregirlo después): primero las dudosas (sin marca, deducidas por
 * Cinnabot, alternativas creadas, marcadas para revisar). Se puede cambiar la correcta, el texto, el tema y las explicaciones.
 */
import React from "react";
import { esDudosa, FLAGS, guardarBanco, type Banco, type Flag, type Pregunta } from "../../shared/preguntas";
import { Icon } from "../cuaderno/Dialogos";
import { toast } from "../../lib/toast";

const L = "ABCDEFGH";
type Filtro = "dudosas" | "todas";

function Area({ value, onChange, placeholder, rows = 2, className = "" }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number; className?: string }) {
  const ref = React.useRef<HTMLTextAreaElement>(null);
  React.useLayoutEffect(() => {
    const t = ref.current;
    if (t) (t.style.height = "auto"), (t.style.height = `${t.scrollHeight + 2}px`);
  }, [value]);
  return <textarea ref={ref} value={value} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`input-soft w-full resize-none px-3.5 py-2 text-[13px] font-semibold leading-snug ${className}`} />;
}

function Tarjeta({ q, idx, temas, cambiar, borrar }: { q: Pregunta; idx: number; temas: string[]; cambiar: (p: Partial<Pregunta>) => void; borrar: () => void }) {
  const [mas, setMas] = React.useState(false);
  const dudosa = esDudosa(q);
  const toggleCorrecta = (i: number) => {
    const c = q.c.includes(i) ? q.c.filter((x) => x !== i) : [...q.c, i].sort((a, b) => a - b);
    cambiar({ c, ...(q.flag === "sin" && c.length ? { flag: "ia" as Flag } : {}) });
  };
  return (
    <article className={`materia-card space-y-3 p-4 sm:p-5 ${dudosa ? "ring-2 ring-amber-300/70 dark:ring-amber-500/40" : ""}`} data-pregunta={q.n}>
      <header className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11.5px] font-black text-sky-700 dark:bg-sky-500/20 dark:text-sky-200">Pregunta {idx + 1}</span>
        <input list="temas-banco" value={q.t} onChange={(e) => cambiar({ t: e.target.value })} className="input-soft w-36 px-3 py-1 text-[12px] font-bold" aria-label="Tema" />
        {q.pag && <span className="text-[11px] font-bold opacity-50">pág. {q.pag}</span>}
        {q.flag && <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${dudosa ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200" : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"}`}>{FLAGS[q.flag]}</span>}
        <span className="flex-1" />
        {dudosa && q.c.length > 0 && (
          <button type="button" onClick={() => cambiar({ flag: undefined, nota: undefined })} className="flex cursor-pointer items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 text-[11.5px] font-extrabold text-white shadow-sm hover:bg-emerald-600">
            <Icon name="check" className="!text-[15px]" /> Está bien
          </button>
        )}
        <button type="button" onClick={borrar} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-white/10" aria-label="Borrar pregunta" title="Borrar pregunta">
          <Icon name="delete" className="!text-[17px]" />
        </button>
      </header>
      {q.nota && <p className="rounded-2xl bg-amber-50/80 px-3 py-2 text-[12px] font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-amber-100">🤖 {q.nota}</p>}
      {!q.c.length && <p className="rounded-2xl bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-200">Falta marcar la correcta: toca la letra de la alternativa.</p>}
      <Area value={q.q} onChange={(v) => cambiar({ q: v })} rows={2} className="text-[13.5px]" />
      {q.img && <img src={q.img} alt="Página con la figura" loading="lazy" className="max-h-72 rounded-2xl border border-slate-200 object-contain dark:border-white/10" />}
      <ol className="space-y-1.5">
        {q.o.map((o, i) => (
          <li key={i} className="flex items-start gap-2">
            <button
              type="button"
              onClick={() => toggleCorrecta(i)}
              aria-pressed={q.c.includes(i)}
              title={q.c.includes(i) ? "Es la correcta (toca para quitar)" : "Marcar como correcta"}
              className={`mt-0.5 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl text-[13px] font-black transition ${q.c.includes(i) ? "bg-emerald-500 text-white shadow-md" : "bg-white/70 text-slate-500 hover:bg-emerald-50 dark:bg-white/10 dark:text-slate-300"}`}
            >
              {q.c.includes(i) ? "✓" : L[i]}
            </button>
            <Area value={o} onChange={(v) => cambiar({ o: q.o.map((x, k) => (k === i ? v : x)) })} rows={1} />
            {q.o.length > 2 && (
              <button type="button" onClick={() => cambiar({ o: q.o.filter((_, k) => k !== i), c: q.c.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)) })} className="mt-1 grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full opacity-40 hover:bg-rose-50 hover:text-rose-500 hover:opacity-100 dark:hover:bg-white/10" aria-label={`Quitar alternativa ${L[i]}`}>
                <Icon name="close" className="!text-[15px]" />
              </button>
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        {q.o.length < 8 && (
          <button type="button" onClick={() => cambiar({ o: [...q.o, ""] })} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-extrabold">
            ＋ Alternativa
          </button>
        )}
        <button type="button" onClick={() => setMas(!mas)} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-extrabold">
          {mas ? "Ocultar" : "Ver"} pista y explicaciones
        </button>
        <select value={q.flag || ""} onChange={(e) => cambiar({ flag: (e.target.value || undefined) as Flag | undefined })} className="input-soft rounded-full px-3 py-1 text-[11.5px] font-bold" aria-label="Aviso">
          <option value="">Sin aviso</option>
          {(Object.keys(FLAGS) as Flag[]).map((f) => (
            <option key={f} value={f}>
              {FLAGS[f]}
            </option>
          ))}
        </select>
      </div>
      {mas && (
        <div className="grid gap-2">
          <label className="space-y-1 text-[11px] font-black uppercase tracking-wider opacity-60">💡 Pista<Area value={q.p} onChange={(v) => cambiar({ p: v })} /></label>
          <label className="space-y-1 text-[11px] font-black uppercase tracking-wider opacity-60">✨ Si responde bien<Area value={q.b} onChange={(v) => cambiar({ b: v })} /></label>
          <label className="space-y-1 text-[11px] font-black uppercase tracking-wider opacity-60">📚 Si responde mal<Area value={q.m} onChange={(v) => cambiar({ m: v })} rows={3} /></label>
        </div>
      )}
      {temas.length > 0 && <datalist id="temas-banco">{temas.map((t) => <option key={t} value={t} />)}</datalist>}
    </article>
  );
}

export default function Revisar({ inicial, onSalir, onJugar }: { inicial: Banco & { _resumen?: { clave: number; fallidos: number[]; dudosas: number } }; onSalir: () => void; onJugar: (b: Banco) => void }) {
  const [b, setB] = React.useState<Banco>(() => ({ ...inicial, preguntas: inicial.preguntas.map((q) => ({ ...q })) }));
  const [filtro, setFiltro] = React.useState<Filtro>(() => (inicial.preguntas.some(esDudosa) ? "dudosas" : "todas"));
  const [sucio, setSucio] = React.useState(false);
  const [guardando, setGuardando] = React.useState(false);
  const resumen = inicial._resumen;
  const temas = React.useMemo(() => [...new Set(b.preguntas.map((q) => q.t))], [b.preguntas]);
  const dudosas = b.preguntas.filter(esDudosa).length;
  const sinCorrecta = b.preguntas.filter((q) => !q.c.length).length;
  const lista = b.preguntas.map((q, i) => ({ q, i })).filter(({ q }) => filtro === "todas" || esDudosa(q));

  const cambiar = (i: number, p: Partial<Pregunta>) => {
    setB((x) => ({ ...x, preguntas: x.preguntas.map((q, k) => (k === i ? (Object.fromEntries(Object.entries({ ...q, ...p }).filter(([, v]) => v !== undefined)) as unknown as Pregunta) : q)) }));
    setSucio(true);
  };
  const borrar = (i: number) => {
    setB((x) => ({ ...x, preguntas: x.preguntas.filter((_, k) => k !== i) }));
    setSucio(true);
  };
  const agregar = () => {
    setB((x) => ({ ...x, preguntas: [...x.preguntas, { n: x.preguntas.length + 1, t: temas[0] || "General", q: "", o: ["", "", "", ""], c: [], p: "", b: "", m: "" }] }));
    setFiltro("todas");
    setSucio(true);
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 50);
  };
  const guardar = async (publicar?: boolean) => {
    if (publicar && sinCorrecta) return void toast.error(`Faltan ${sinCorrecta} preguntas sin la correcta marcada.`);
    setGuardando(true);
    try {
      const listo = await guardarBanco({ ...b, preguntas: b.preguntas.filter((q) => q.q.trim() && q.o.filter((o) => o.trim()).length >= 2).map((q) => ({ ...q, o: q.o.map((o) => o.trim()) })), estado: publicar ? "publicado" : b.estado });
      setB(listo);
      setSucio(false);
      toast.success(publicar ? "¡Banco publicado! 🎉" : "Cambios guardados ☁️");
      if (publicar) onJugar(listo);
    } catch (e: any) {
      toast.error(e?.message || "No pude guardar.");
    } finally {
      setGuardando(false);
    }
  };
  const salir = () => (!sucio || confirm("Tienes cambios sin guardar. ¿Salir igual?")) && onSalir();

  return (
    <div className="space-y-4 pb-24" data-revisar>
      <div className="materia-card space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={salir} className="glass-pill-btn grid h-9 w-9 cursor-pointer place-items-center rounded-full" aria-label="Volver">
            <Icon name="arrow_back" className="!text-[18px]" />
          </button>
          <span className="text-3xl">{b.icono}</span>
          <div className="min-w-0 flex-1 space-y-1">
            <input value={b.titulo} onChange={(e) => (setB({ ...b, titulo: e.target.value }), setSucio(true))} className="font-display w-full bg-transparent text-xl font-bold outline-none" aria-label="Nombre del banco" />
            <input value={b.materia} onChange={(e) => (setB({ ...b, materia: e.target.value }), setSucio(true))} placeholder="Materia" className="w-full bg-transparent text-[12.5px] font-bold opacity-60 outline-none" aria-label="Materia" />
          </div>
          <span className={`rounded-full px-3 py-1 text-[11.5px] font-black ${b.estado === "publicado" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200" : "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300"}`}>{b.estado === "publicado" ? "Publicado" : "Borrador"}</span>
        </div>
        {resumen && (
          <p className="rounded-2xl bg-sky-50/80 px-3.5 py-2.5 text-[12.5px] font-semibold text-sky-900 dark:bg-sky-500/10 dark:text-sky-100">
            🤖 Encontré <b>{b.preguntas.length}</b> preguntas.
            {resumen.clave > 0 && <> Usé la clave de respuestas del documento en {resumen.clave === 1 ? "1 pregunta" : `${resumen.clave} preguntas`}.</>}
            {resumen.dudosas > 0 ? (resumen.dudosas === 1 ? <> Revisa la que quedó marcada: no tenía la correcta señalada o yo creé las alternativas.</> : <> Revisa las <b>{resumen.dudosas}</b> marcadas: no tenían la correcta señalada o yo creé las alternativas.</>) : <> Todas venían con la correcta marcada.</>}
            {resumen.fallidos.length > 0 && <> ⚠️ No pude leer {resumen.fallidos.length} lote(s) de páginas: revisa que no falten preguntas.</>}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setFiltro("dudosas")} className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${filtro === "dudosas" ? "bg-amber-400 text-white" : "glass-pill-btn"}`}>
            Para revisar ({dudosas})
          </button>
          <button type="button" onClick={() => setFiltro("todas")} className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-extrabold ${filtro === "todas" ? "bg-sky-500 text-white" : "glass-pill-btn"}`}>
            Todas ({b.preguntas.length})
          </button>
          <span className="flex-1" />
          <button type="button" onClick={agregar} className="glass-pill-btn cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-extrabold">
            ＋ Pregunta
          </button>
        </div>
      </div>

      {!lista.length && <div className="materia-card p-8 text-center text-[14px] font-bold opacity-70">✨ No queda nada por revisar. Puedes publicar el banco.</div>}
      {lista.map(({ q, i }) => (
        <Tarjeta key={i + ":" + q.n} q={q} idx={i} temas={temas} cambiar={(p) => cambiar(i, p)} borrar={() => borrar(i)} />
      ))}

      <div className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-3 sm:bottom-5">
        <div className="liquid-glass flex flex-wrap items-center gap-2 rounded-full px-3 py-2 shadow-xl">
          <span className="px-2 text-[12px] font-bold opacity-70">{sucio ? "Cambios sin guardar" : "Todo guardado"}{sinCorrecta ? ` · ${sinCorrecta} sin correcta` : ""}</span>
          <button type="button" disabled={guardando || !sucio} onClick={() => guardar()} className="glass-pill-btn cursor-pointer rounded-full px-4 py-2 text-[12.5px] font-extrabold disabled:opacity-40">
            Guardar
          </button>
          <button type="button" disabled={guardando} onClick={() => guardar(true)} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] px-4 py-2 text-[12.5px] font-extrabold text-white shadow-md disabled:opacity-50">
            <Icon name="play_arrow" className="!text-[17px]" /> {b.estado === "publicado" ? "Guardar y jugar" : "Publicar y jugar"}
          </button>
        </div>
      </div>
    </div>
  );
}
