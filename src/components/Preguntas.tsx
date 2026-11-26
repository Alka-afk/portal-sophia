/**
 * Sección Preguntas: bancos de preguntas armados con Cinnabot a partir de PDF, Word o fotos.
 * Lista de bancos → (nuevo → revisar) → jugar con la plantilla del banco de Fisiopatología.
 * Cada respuesta se guarda en la nube: «Cómo vas» muestra los temas que más cuestan (y Cinnabot lo usará).
 */
import React from "react";
import { motion } from "motion/react";
import { armarRepaso, borrarBanco, cargarBanco, cargarIndice, cargarResultados, estadoPorTema, guardarBanco, nuevoBanco, porRepasar, type Banco, type BancoMeta, type Resultados } from "../shared/preguntas";
import { Icon } from "./cuaderno/Dialogos";
import { toast } from "../lib/toast";

const Nuevo = React.lazy(() => import("./preguntas/Nuevo"));
const Revisar = React.lazy(() => import("./preguntas/Revisar"));
const Jugar = React.lazy(() => import("./preguntas/Jugar"));
const ease = [0.22, 1, 0.36, 1] as const;
type Vista = { v: "lista" } | { v: "nuevo"; inicial?: { archivo: File; titulo: string; materia: string } } | { v: "revisar"; banco: Banco } | { v: "jugar"; banco: Banco };

const pctColor = (p: number) => (p >= 0.8 ? "from-emerald-400 to-teal-400" : p >= 0.6 ? "from-sky-400 to-indigo-400" : p >= 0.4 ? "from-amber-400 to-orange-400" : "from-rose-400 to-pink-400");

function ComoVas({ r, onRepaso, armando }: { r: Resultados; onRepaso: () => void; armando: boolean }) {
  const temas = estadoPorTema(r).filter((t) => t.respondidas >= 2);
  if (!temas.length) return null;
  const flojos = temas.slice(0, 3);
  return (
    <div className="materia-card space-y-3 p-5" data-como-vas>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">📈 Cómo vas</h2>
        <span className="text-[11.5px] font-bold opacity-55">según tu última respuesta a cada pregunta</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {temas.slice(0, 10).map((t) => (
          <div key={t.tema} className="flex items-center gap-2 text-[12.5px] font-bold">
            <span className="w-28 truncate" title={t.tema}>{t.tema}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
              <span className={`block h-full rounded-full bg-gradient-to-r ${pctColor(t.dominio)}`} style={{ width: `${Math.max(4, t.dominio * 100)}%` }} />
            </span>
            <span className="w-16 text-right tabular-nums opacity-70">{Math.round(t.dominio * 100)}% · {t.respondidas}</span>
          </div>
        ))}
      </div>
      {flojos[0] && flojos[0].dominio < 0.7 && (
        <p className="rounded-2xl bg-pink-50/80 px-3.5 py-2 text-[12.5px] font-semibold text-pink-900 dark:bg-pink-500/10 dark:text-pink-100">
          💡 Lo que más te está costando: <b>{flojos.filter((t) => t.dominio < 0.7).map((t) => t.tema).join(", ")}</b>.
        </p>
      )}
      {porRepasar(r).length > 0 && (
        <button type="button" onClick={onRepaso} disabled={armando} data-repaso className="flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-500 to-pink-500 px-4 py-2 text-[12.5px] font-extrabold text-white shadow-md transition hover:brightness-105 disabled:opacity-60">
          {armando ? "⏳ Armando…" : `🧠 Repaso inteligente · ${Math.min(30, porRepasar(r).length)} preguntas que fallaste`}
        </button>
      )}
    </div>
  );
}

export function Preguntas() {
  const [vista, setVista] = React.useState<Vista>({ v: "lista" });
  const [bancos, setBancos] = React.useState<BancoMeta[] | null>(null);
  const [res, setRes] = React.useState<Resultados | null>(null);
  const [error, setError] = React.useState("");
  const [abriendo, setAbriendo] = React.useState<string | null>(null);
  const [borrarId, setBorrarId] = React.useState<string | null>(null);
  const [importables, setImportables] = React.useState<{ slug: string; titulo: string; n: number; materia: string; icono: string }[]>([]);

  const cargar = React.useCallback(async () => {
    setError("");
    try {
      const [ix, r] = await Promise.all([cargarIndice(), cargarResultados().catch(() => null)]);
      setBancos(ix.bancos);
      setRes(r);
    } catch (e: any) {
      setError(e?.message || "No pude abrir la nube.");
    }
  }, []);
  React.useEffect(() => {
    if (vista.v === "lista") cargar();
  }, [vista.v, cargar]);
  // «Convertir en banco interactivo» desde la ficha de un documento de la biblioteca
  React.useEffect(() => {
    let x: any = null;
    try {
      x = JSON.parse(sessionStorage.getItem("preguntas:desdeBiblioteca") || "null");
      sessionStorage.removeItem("preguntas:desdeBiblioteca");
    } catch {}
    if (!x?.url) return;
    const t = toast.info(`📄 Trayendo «${x.nombre}» de la biblioteca…`);
    fetch(x.url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`Error ${r.status}`))))
      .then((b) => setVista({ v: "nuevo", inicial: { archivo: new File([b], x.nombre, { type: x.tipo || b.type }), titulo: x.titulo || "", materia: x.materia || "" } }))
      .catch((e) => toast.error(`No pude traer el documento: ${e.message}`))
      .finally(() => void t);
  }, []);
  // «Practicar» desde Mi semestre (preguntas que Cinnabot armó para un examen)
  React.useEffect(() => {
    const id = sessionStorage.getItem("preguntas:abrir");
    if (!id) return;
    sessionStorage.removeItem("preguntas:abrir");
    abrir(id, "jugar");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  React.useEffect(() => {
    fetch("/preguntas/importar/index.json")
      .then((r) => (r.ok ? r.json() : []))
      .then(setImportables)
      .catch(() => {});
  }, []);

  const abrir = async (id: string, v: "jugar" | "revisar") => {
    setAbriendo(id);
    try {
      const b = await cargarBanco(id);
      if (!b) throw new Error("Ese banco ya no está en la nube.");
      setVista({ v, banco: b });
    } catch (e: any) {
      toast.error(e?.message || "No pude abrir el banco.");
    } finally {
      setAbriendo(null);
    }
  };
  const importar = async (slug: string) => {
    setAbriendo(slug);
    try {
      const d = await (await fetch(`/preguntas/importar/${slug}.json`)).json();
      const b = nuevoBanco(d.titulo, d.materia, d.icono, "importado");
      b.preguntas = d.preguntas;
      b.emojis = d.emojis;
      b.estado = "publicado";
      b.archivos = [`apps/${slug}`];
      await guardarBanco(b);
      toast.success(`Importé «${d.titulo}» 🎉`);
      cargar();
    } catch (e: any) {
      toast.error(e?.message || "No pude importarlo.");
    } finally {
      setAbriendo(null);
    }
  };

  /** Junta lo que falló en todos los bancos en una sola ronda (las respuestas cuentan para cada banco original). */
  const repasar = async () => {
    if (!res) return;
    setAbriendo("repaso");
    try {
      const ids = [...new Set(porRepasar(res).map((x) => x.b))].slice(0, 12);
      const bs = (await Promise.all(ids.map((id) => cargarBanco(id).catch(() => null)))).filter((b): b is Banco => !!b);
      const b = armarRepaso(res, bs);
      if (b) setVista({ v: "jugar", banco: b });
      else toast.info("No encontré preguntas para repasar 🎉");
    } catch (e: any) {
      toast.error(e?.message || "No pude armar el repaso.");
    } finally {
      setAbriendo(null);
    }
  };

  const fallback = <div className="materia-card h-64 animate-pulse" />;
  if (vista.v === "nuevo") return <React.Suspense fallback={fallback}><Nuevo inicial={vista.inicial} onCancelar={() => setVista({ v: "lista" })} onListo={(b) => setVista({ v: "revisar", banco: b })} /></React.Suspense>;
  if (vista.v === "revisar") return <React.Suspense fallback={fallback}><Revisar inicial={vista.banco} onSalir={() => setVista({ v: "lista" })} onJugar={(b) => setVista({ v: "jugar", banco: b })} /></React.Suspense>;
  if (vista.v === "jugar") return <React.Suspense fallback={fallback}><Jugar banco={vista.banco} onSalir={() => setVista({ v: "lista" })} onEditar={() => setVista({ v: "revisar", banco: vista.banco })} /></React.Suspense>;

  const avance = (id: string, n: number) => {
    const p = res?.porBanco[id];
    if (!p || !n) return null;
    const vals = Object.values(p);
    return { hechas: vals.length, ok: vals.filter((x) => x.ok).length, n };
  };
  const yaImportado = (slug: string) => bancos?.some((b) => b.archivos?.includes(`apps/${slug}`));
  const pendientesImportar = importables.filter((i) => !yaImportado(i.slug));

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="space-y-5" data-preguntas>
      <div className="liquid-glass relative overflow-hidden px-5 py-6 sm:px-7" style={{ isolation: "isolate" }}>
        <div className="lib-aurora" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-[10.5px] font-black uppercase tracking-[.18em] opacity-50">Practica para la prueba</span>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              <span className="lib-gradient-text">Preguntas</span> ❓
            </h1>
            <p className="max-w-xl text-[13px] font-semibold opacity-70">Sube un banco (PDF, Word o fotos) y Cinnabot lo convierte en preguntas con pistas y explicación. Cada respuesta queda guardada para saber qué te cuesta más.</p>
          </div>
          <button type="button" onClick={() => setVista({ v: "nuevo" })} className="flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#4db6f2] to-[#ff8fc3] px-5 text-[13.5px] font-extrabold text-white shadow-lg transition hover:brightness-105">
            <Icon name="add" className="!text-[19px]" /> Nuevo banco
          </button>
        </div>
      </div>

      {error && (
        <div className="materia-card space-y-3 p-6" role="alert">
          <p className="font-display text-lg font-bold">☁️ No pude abrir los bancos</p>
          <p className="text-[13px] font-semibold opacity-75">{error}</p>
          <button type="button" onClick={cargar} className="glass-pill-btn cursor-pointer rounded-full px-4 py-2 text-[12.5px] font-extrabold">Reintentar</button>
        </div>
      )}

      {res && <ComoVas r={res} onRepaso={repasar} armando={abriendo === "repaso"} />}

      {bancos === null && !error ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-3xl" />)}</div>
      ) : (
        bancos && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {bancos.map((b, i) => {
              const a = avance(b.id, b.n);
              return (
                <motion.article key={b.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 8) * 0.03, ease }} className="materia-card flex flex-col gap-3 p-4" data-banco={b.id}>
                  <button type="button" onClick={() => abrir(b.id, b.estado === "publicado" ? "jugar" : "revisar")} className="flex cursor-pointer items-start gap-3 text-left" disabled={!!abriendo}>
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-100 to-pink-100 text-2xl shadow-sm dark:from-sky-500/20 dark:to-pink-500/20">{abriendo === b.id ? "⏳" : b.icono}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-display line-clamp-2 block text-[15px] font-bold leading-snug">{b.titulo}</span>
                      <span className="block text-[11.5px] font-bold opacity-60">{[b.materia, `${b.n} preguntas`, `${b.temas.length} temas`].filter(Boolean).join(" · ")}</span>
                    </span>
                  </button>
                  {a ? (
                    <div className="space-y-1">
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                        <div className={`h-full rounded-full bg-gradient-to-r ${pctColor(a.ok / Math.max(1, a.hechas))}`} style={{ width: `${(a.hechas / a.n) * 100}%` }} />
                      </div>
                      <p className="text-[11px] font-bold opacity-60">{a.hechas} de {a.n} respondidas · {Math.round((a.ok / Math.max(1, a.hechas)) * 100)}% bien la última vez</p>
                    </div>
                  ) : (
                    <p className="text-[11px] font-bold opacity-50">Todavía sin responder</p>
                  )}
                  <div className="mt-auto flex flex-wrap items-center gap-1.5">
                    {b.estado === "borrador" ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">Borrador{b.dudosas ? ` · ${b.dudosas} por revisar` : ""}</span>
                    ) : (
                      <button type="button" onClick={() => abrir(b.id, "jugar")} className="flex cursor-pointer items-center gap-1 rounded-full bg-sky-500 px-3 py-1 text-[12px] font-extrabold text-white shadow-sm hover:bg-sky-600">
                        <Icon name="play_arrow" className="!text-[16px]" /> Jugar
                      </button>
                    )}
                    <button type="button" onClick={() => abrir(b.id, "revisar")} className="glass-pill-btn cursor-pointer rounded-full px-3 py-1 text-[12px] font-extrabold">
                      {b.estado === "borrador" ? "Revisar" : "Editar"}
                    </button>
                    <span className="flex-1" />
                    {borrarId === b.id ? (
                      <span className="flex items-center gap-1.5 text-[11.5px] font-bold">
                        ¿Borrar?
                        <button type="button" onClick={async () => (setBorrarId(null), await borrarBanco(b.id).catch(() => toast.error("No pude borrarlo.")), cargar())} className="cursor-pointer rounded-full bg-rose-500 px-2.5 py-0.5 text-white">Sí</button>
                        <button type="button" onClick={() => setBorrarId(null)} className="cursor-pointer rounded-full bg-slate-200 px-2.5 py-0.5 text-slate-700">No</button>
                      </span>
                    ) : (
                      <button type="button" onClick={() => setBorrarId(b.id)} className="grid h-7 w-7 cursor-pointer place-items-center rounded-full hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-white/10" aria-label={`Borrar ${b.titulo}`}>
                        <Icon name="delete" className="!text-[16px]" />
                      </button>
                    )}
                  </div>
                </motion.article>
              );
            })}
            {!bancos.length && (
              <div className="materia-card col-span-full space-y-2 p-8 text-center">
                <p className="text-4xl">📚</p>
                <p className="font-display text-lg font-bold">Todavía no hay bancos</p>
                <p className="text-[13px] font-semibold opacity-70">Toca «Nuevo banco» y sube el PDF o las fotos que te mandaron.</p>
              </div>
            )}
          </div>
        )
      )}

      {bancos && pendientesImportar.length > 0 && (
        <div className="materia-card space-y-2 p-4">
          <p className="text-[13px] font-extrabold">📥 Bancos que ya tenías en Apps</p>
          <p className="text-[12px] font-semibold opacity-65">Tráelos aquí para que tus respuestas también queden guardadas.</p>
          <div className="flex flex-wrap gap-2">
            {pendientesImportar.map((i) => (
              <button key={i.slug} type="button" disabled={!!abriendo} onClick={() => importar(i.slug)} className="glass-pill-btn cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-extrabold disabled:opacity-50">
                {abriendo === i.slug ? "⏳" : i.icono} {i.titulo}
              </button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
export default Preguntas;
