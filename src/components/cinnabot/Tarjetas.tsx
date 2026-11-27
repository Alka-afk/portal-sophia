/**
 * Tarjetas del chat de Cinnabot: lo que hizo cada acción (apunte creado, preguntas para responder ahí mismo,
 * flashcards que se giran, archivos de la biblioteca, examen anotado, conversión lista para descargar…).
 */
import React from "react";
import { MarkdownMensaje } from "../ChatMessage";
import { ImageSearchCard } from "../ImageSearchCard";
import { pesoLegible, urlArchivo } from "../../lib/convertir";

export type Tarjeta = { tipo: string; [k: string]: any };
export interface Paso {
  id: string;
  texto: string;
  estado: "haciendo" | "listo" | "error" | "falta";
  detalle?: string;
}
export interface AccionesTarjeta {
  enviar: (texto: string, herramienta?: string) => void;
  /** escribe en el cuadro (sin enviar) */
  escribir: (texto: string) => void;
  abrir: (seccion: string, extra?: { cuaderno?: string }) => void;
}

const Icono = ({ n, className = "" }: { n: string; className?: string }) => <span className={`material-symbols-outlined ${className}`}>{n}</span>;

/** Marco común: borde suave celeste, encabezado con icono. */
export function Marco({ icono, titulo, sub, color = "#6a9fe3", children, acciones }: { icono: string; titulo: React.ReactNode; sub?: React.ReactNode; color?: string; children?: React.ReactNode; acciones?: React.ReactNode }) {
  return (
    <div className="cb-tarjeta overflow-hidden rounded-2xl border border-sky-100 bg-white/90 shadow-[0_6px_24px_-12px_rgba(56,120,200,0.35)] dark:border-sky-400/15 dark:bg-[#12223a]/90">
      <div className="flex items-center gap-2.5 px-3.5 pt-3 pb-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg" style={{ background: `${color}22`, color }}>
          {icono.length <= 2 ? icono : <Icono n={icono} className="text-[20px]" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-extrabold text-slate-800 dark:text-sky-50">{titulo}</div>
          {sub && <div className="truncate text-[11.5px] font-semibold text-slate-500 dark:text-sky-200/60">{sub}</div>}
        </div>
      </div>
      {children && <div className="px-3.5 pb-3">{children}</div>}
      {acciones && <div className="flex flex-wrap gap-1.5 border-t border-sky-50 bg-sky-50/50 px-3 py-2 dark:border-white/5 dark:bg-white/[0.03]">{acciones}</div>}
    </div>
  );
}
export function Boton({ icono, children, onClick, href, fuerte = false, descargar }: { icono?: string; children: React.ReactNode; onClick?: () => void; href?: string; fuerte?: boolean; descargar?: string }) {
  const cls = `inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-bold transition-colors ${
    fuerte ? "bg-gradient-to-r from-[#6a9fe3] to-[#4f8ad6] text-white shadow-sm hover:brightness-105" : "border border-sky-200 bg-white text-sky-700 hover:bg-sky-50 dark:border-sky-400/25 dark:bg-white/5 dark:text-sky-100 dark:hover:bg-white/10"
  }`;
  const inner = (
    <>
      {icono && <Icono n={icono} className="text-[16px]" />}
      {children}
    </>
  );
  return href ? (
    <a className={cls} href={href} target={descargar === undefined ? "_blank" : undefined} rel="noreferrer" download={descargar}>
      {inner}
    </a>
  ) : (
    <button type="button" className={cls} onClick={onClick}>
      {inner}
    </button>
  );
}

/* ------------------------------ pasos ------------------------------ */
export function Pasos({ pasos }: { pasos: Paso[] }) {
  if (!pasos?.length) return null;
  return (
    <div className="mb-2 flex flex-wrap gap-1.5">
      {pasos.map((p) => (
        <span
          key={p.id}
          title={p.detalle}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-bold ${
            p.estado === "haciendo"
              ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-100"
              : p.estado === "listo"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200"
                : p.estado === "falta"
                  ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200"
                  : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/10 dark:text-rose-200"
          }`}
        >
          {p.estado === "haciendo" ? <span className="cb-girando inline-block h-3 w-3 rounded-full border-2 border-sky-300 border-t-sky-600" /> : <Icono n={p.estado === "listo" ? "check_circle" : p.estado === "falta" ? "help" : "error"} className="text-[14px]" />}
          {p.texto}
          {p.estado === "falta" ? " · falta un dato" : p.estado === "error" ? " · no se pudo" : ""}
        </span>
      ))}
    </div>
  );
}

/* ------------------------------ preguntas ------------------------------ */
function Quiz({ preguntas }: { preguntas: { q: string; o: string[]; c: number[]; m?: string; p?: string; t?: string }[] }) {
  const [i, setI] = React.useState(0);
  const [elegida, setElegida] = React.useState<Record<number, number>>({});
  const [pista, setPista] = React.useState(false);
  const q = preguntas[i];
  if (!q) return null;
  const resp = elegida[i];
  const vista = resp !== undefined;
  const buenas = Object.entries(elegida).filter(([k, v]) => preguntas[+k]?.c.includes(v)).length;
  const hechas = Object.keys(elegida).length;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-slate-500 dark:text-sky-200/60">
        <span>
          Pregunta {i + 1} de {preguntas.length}
          {q.t ? ` · ${q.t}` : ""}
        </span>
        {hechas > 0 && (
          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-sky-700 dark:bg-white/5 dark:text-sky-100">
            {buenas}/{hechas} ✓
          </span>
        )}
      </div>
      <div className="mb-2.5 text-[13.5px] font-bold leading-snug text-slate-800 dark:text-sky-50">{q.q}</div>
      <div className="space-y-1.5">
        {q.o.map((op, k) => {
          const ok = q.c.includes(k);
          const cls = !vista
            ? "border-sky-100 bg-white hover:border-sky-300 hover:bg-sky-50 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
            : ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-400/10 dark:text-emerald-100"
              : resp === k
                ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-400/40 dark:bg-rose-400/10 dark:text-rose-100"
                : "border-slate-100 opacity-60 dark:border-white/5";
          return (
            <button key={k} type="button" disabled={vista} onClick={() => setElegida((e) => ({ ...e, [i]: k }))} className={`flex w-full cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-left text-[12.5px] font-semibold text-slate-700 transition-colors disabled:cursor-default dark:text-sky-100 ${cls}`}>
              <span className="mt-px font-black text-sky-500">{String.fromCharCode(65 + k)}</span>
              <span className="flex-1">{op.replace(/^\s*[A-H][).]\s*/, "")}</span>
              {vista && ok && <Icono n="check" className="text-[16px] text-emerald-600" />}
            </button>
          );
        })}
      </div>
      {!vista && q.p && (
        <button type="button" onClick={() => setPista((x) => !x)} className="mt-2 cursor-pointer text-[11.5px] font-bold text-sky-600 hover:underline dark:text-sky-300">
          {pista ? `💡 ${q.p}` : "💡 Ver pista"}
        </button>
      )}
      {vista && q.m && <div className="mt-2.5 rounded-xl bg-sky-50 px-3 py-2 text-[12px] font-medium leading-relaxed text-slate-700 dark:bg-white/5 dark:text-sky-100/90">{q.m}</div>}
      <div className="mt-2.5 flex justify-between">
        <button type="button" disabled={i === 0} onClick={() => (setI(i - 1), setPista(false))} className="cursor-pointer rounded-full px-3 py-1 text-[12px] font-bold text-sky-700 disabled:opacity-30 dark:text-sky-200">
          ← Anterior
        </button>
        <button type="button" disabled={i === preguntas.length - 1} onClick={() => (setI(i + 1), setPista(false))} className="cursor-pointer rounded-full bg-sky-100 px-3 py-1 text-[12px] font-bold text-sky-800 disabled:opacity-30 dark:bg-white/10 dark:text-sky-100">
          Siguiente →
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ flashcards ------------------------------ */
function Flashcards({ items }: { items: { f: string; a: string; m?: string }[] }) {
  const [i, setI] = React.useState(0);
  const [vuelta, setVuelta] = React.useState(false);
  const c = items[i];
  if (!c) return null;
  const ir = (n: number) => (setVuelta(false), setI((n + items.length) % items.length));
  return (
    <div>
      <button
        type="button"
        onClick={() => setVuelta((v) => !v)}
        className={`relative flex min-h-[150px] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 px-5 py-6 text-center transition-colors ${
          vuelta ? "border-pink-200 bg-gradient-to-br from-pink-50 to-white dark:border-pink-300/25 dark:from-pink-400/10 dark:to-transparent" : "border-sky-200 bg-gradient-to-br from-sky-50 to-white dark:border-sky-400/25 dark:from-sky-400/10 dark:to-transparent"
        }`}
      >
        <span className="absolute top-2 left-3 text-[10px] font-black tracking-wider text-slate-400 uppercase">{vuelta ? "Respuesta" : "Pregunta"}</span>
        <span className="absolute top-2 right-3 text-[10px] font-black text-slate-400">
          {i + 1}/{items.length}
        </span>
        <span className={`text-[14.5px] leading-snug font-bold ${vuelta ? "text-pink-900 dark:text-pink-100" : "text-sky-900 dark:text-sky-50"}`}>{vuelta ? c.a : c.f}</span>
        {vuelta && c.m && <span className="mt-2 rounded-full bg-white/80 px-2.5 py-0.5 text-[11.5px] font-bold text-pink-600 dark:bg-white/10 dark:text-pink-200">💡 {c.m}</span>}
        <span className="mt-3 text-[10.5px] font-semibold text-slate-400">toca para girar</span>
      </button>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={() => ir(i - 1)} className="cursor-pointer rounded-full px-3 py-1 text-[12px] font-bold text-sky-700 dark:text-sky-200">
          ← Anterior
        </button>
        <div className="flex gap-1">
          {items.slice(0, 20).map((_, k) => (
            <span key={k} className={`h-1.5 rounded-full transition-all ${k === i ? "w-4 bg-sky-400" : "w-1.5 bg-sky-200 dark:bg-white/15"}`} />
          ))}
        </div>
        <button type="button" onClick={() => ir(i + 1)} className="cursor-pointer rounded-full bg-sky-100 px-3 py-1 text-[12px] font-bold text-sky-800 dark:bg-white/10 dark:text-sky-100">
          Siguiente →
        </button>
      </div>
    </div>
  );
}

const iconoArchivo = (tipo = "", nombre = "") => (/pdf/.test(tipo) || /\.pdf$/i.test(nombre) ? "📕" : /word|docx/.test(tipo) || /\.docx?$/i.test(nombre) ? "📘" : /^image/.test(tipo) ? "🖼️" : /zip/.test(tipo) || /\.zip$/i.test(nombre) ? "🗜️" : /text/.test(tipo) ? "📄" : "📎");
const fechaCorta = (s: string) => {
  const d = new Date(s.length === 10 ? s + "T12:00:00" : s);
  return isNaN(+d) ? s : d.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });
};
const nota = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toFixed(1).replace(".", ","));
const ESTADO: Record<string, [string, string]> = {
  aprobada: ["Aprobada", "#10b981"],
  posible: ["Vas bien", "#0ea5e9"],
  dificil: ["Difícil", "#f59e0b"],
  imposible: ["No alcanza", "#f43f5e"],
  reprobada: ["Reprobada", "#f43f5e"],
  "sin-notas": ["Sin notas", "#94a3b8"],
};

/* ------------------------------ cada tipo ------------------------------ */
export function TarjetaChat({ t, acc }: { t: Tarjeta; acc: AccionesTarjeta }) {
  switch (t.tipo) {
    case "apunte":
      return (
        <Marco icono={t.icono || "📓"} color={t.color || "#6a9fe3"} titulo={t.titulo} sub={`${t.creado === false ? "Agregado al apunte" : "Apunte nuevo"} · ${t.cuaderno}${t.nuevoCuaderno ? " (cuaderno nuevo ✨)" : ""} · ${t.paginas} pág.`}
          acciones={
            <>
              <Boton fuerte icono="draw" onClick={() => acc.abrir("cuadernos", { cuaderno: t.id })}>
                Abrir en Cuadernos
              </Boton>
              <Boton icono="quiz" onClick={() => acc.enviar(`Hazme preguntas del apunte «${t.titulo}»`, "crear_preguntas")}>
                Preguntas de esto
              </Boton>
            </>
          }
        >
          {t.vista && (
            <div className="cb-desvanecer relative max-h-40 overflow-hidden rounded-xl border border-sky-50 bg-[#fbfdff] px-3 py-1 dark:border-white/5 dark:bg-white/[0.03]">
              <MarkdownMensaje content={t.vista} className="text-[12px] [&_*]:!text-[12px]" />
            </div>
          )}
        </Marco>
      );
    case "apunte_medico":
      return (
        <Marco icono="📝" color="#ec4899" titulo={t.titulo} sub={`Guardado en Apuntes Médicos · ${t.materia}`}
          acciones={
            <Boton fuerte icono="edit_note" onClick={() => acc.abrir("apuntes")}>
              Ver en Apuntes Médicos
            </Boton>
          }
        >
          {t.contenido && (
            <div className="cb-desvanecer relative max-h-40 overflow-hidden rounded-xl border border-pink-50 bg-[#fffbfd] px-3 py-1 dark:border-white/5 dark:bg-white/[0.03]">
              <MarkdownMensaje content={String(t.contenido).slice(0, 900)} className="text-[12px] [&_*]:!text-[12px]" />
            </div>
          )}
        </Marco>
      );
    case "cuaderno":
      return (
        <Marco icono={t.icono || "📓"} color={t.color} titulo={t.nombre} sub={t.nuevo ? "Cuaderno nuevo creado ✨" : "Ese cuaderno ya existía"}
          acciones={
            <>
              <Boton fuerte icono="draw" onClick={() => acc.abrir("cuadernos")}>
                Ir a Cuadernos
              </Boton>
              <Boton icono="add" onClick={() => acc.escribir(`Crea un apunte en el cuaderno ${t.nombre} sobre `)}>
                Primer apunte
              </Boton>
            </>
          }
        />
      );
    case "elegir":
      return (
        <Marco icono="help" titulo={t.pregunta} color="#f59e0b">
          <div className="flex flex-wrap gap-1.5">
            {(t.opciones || []).map((o: any, k: number) => (
              <Boton key={k} onClick={() => (o.enviar.startsWith("/") ? acc.escribir(o.enviar) : acc.enviar(o.enviar))}>
                {o.etiqueta}
              </Boton>
            ))}
          </div>
        </Marco>
      );
    case "apuntes":
      return (
        <Marco icono="📚" titulo={t.items?.length ? `${t.items.length} apunte(s)` : "No encontré apuntes"} sub={t.consulta && `«${t.consulta}»`}>
          <div className="space-y-1">
            {(t.items || []).map((x: any) => (
              <button key={x.id} type="button" onClick={() => acc.abrir("cuadernos", { cuaderno: x.id })} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-sky-50 dark:hover:bg-white/5">
                <span>{x.icono}</span>
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-slate-700 dark:text-sky-50">{x.titulo}</span>
                <span className="shrink-0 text-[11px] font-semibold text-slate-400">
                  {x.cuaderno} · {fechaCorta(x.fecha)}
                </span>
              </button>
            ))}
          </div>
        </Marco>
      );
    case "archivos":
      return (
        <Marco icono="📁" color="#8b5cf6" titulo={t.items?.length ? `${t.items.length} archivo(s) en tu biblioteca` : "No encontré archivos"} sub={t.consulta && `«${t.consulta}»`} acciones={<Boton icono="book_5" onClick={() => acc.abrir("biblioteca")}>Ir a la Biblioteca</Boton>}>
          <div className="space-y-1.5">
            {(t.items || []).map((d: any) => (
              <div key={d.id} className="flex items-center gap-2.5 rounded-xl border border-violet-50 bg-violet-50/40 px-2.5 py-2 dark:border-white/5 dark:bg-white/[0.03]">
                <span className="text-xl">{iconoArchivo(d.tipo, d.nombre)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-bold text-slate-700 dark:text-sky-50">{d.nombre}</div>
                  <div className="truncate text-[11px] font-semibold text-slate-400">
                    {d.materia}
                    {d.size ? ` · ${pesoLegible(d.size)}` : ""}
                    {d.resumen ? ` · ${d.resumen}` : ""}
                  </div>
                </div>
                <a href={urlArchivo(d.pdf ? { id: d.pdf, nombre: d.nombre.replace(/\.docx?$/i, ".pdf") } : d)} target="_blank" rel="noreferrer" className="rounded-full p-1.5 text-violet-600 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-white/10" title="Abrir">
                  <Icono n="open_in_new" className="text-[18px]" />
                </a>
                <a href={urlArchivo(d, true)} className="rounded-full p-1.5 text-violet-600 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-white/10" title="Descargar">
                  <Icono n="download" className="text-[18px]" />
                </a>
              </div>
            ))}
          </div>
        </Marco>
      );
    case "banco":
      return (
        <Marco icono="❓" color="#0ea5e9" titulo={t.titulo} sub={`${t.n} preguntas · guardadas en Preguntas`}
          acciones={
            <Boton fuerte icono="play_arrow" onClick={() => acc.abrir("preguntas")}>
              Jugar el banco completo
            </Boton>
          }
        >
          {t.preguntas?.length ? <Quiz preguntas={t.preguntas} /> : null}
        </Marco>
      );
    case "flashcards":
      return (
        <Marco icono="🃏" color="#ec4899" titulo={`Flashcards · ${t.tema}`} sub={`${t.items?.length || 0} tarjetas`}
          acciones={
            <Boton icono="quiz" onClick={() => acc.enviar(`Ahora hazme preguntas de ${t.tema}`, "crear_preguntas")}>
              Probarme con preguntas
            </Boton>
          }
        >
          <Flashcards items={t.items || []} />
        </Marco>
      );
    case "horario":
      return (
        <Marco icono="📅" color="#6a9fe3" titulo={t.cuando === "semana" ? "Tu semana" : t.cuando === "manana" ? "Mañana" : "Hoy"} acciones={<Boton icono="event_note" onClick={() => acc.abrir("semestre")}>Abrir Mi semestre</Boton>}>
          {t.dias?.length ? (
            <div className={`grid gap-2 ${t.dias.length > 1 ? "sm:grid-cols-2" : ""}`}>
              {t.dias.map((d: any) => (
                <div key={d.fecha} className="rounded-xl border border-sky-50 bg-sky-50/40 p-2.5 dark:border-white/5 dark:bg-white/[0.03]">
                  <div className="mb-1 text-[11px] font-black tracking-wide text-sky-600 uppercase dark:text-sky-300">{d.etiqueta}</div>
                  {d.eventos.length ? (
                    d.eventos.map((e: any, k: number) => (
                      <div key={k} className="flex items-baseline gap-2 py-0.5 text-[12px]">
                        <span className="w-[74px] shrink-0 font-mono text-[11px] font-bold text-slate-400">{e.hora ? `${e.hora}${e.fin ? `–${e.fin}` : ""}` : "todo el día"}</span>
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: e.color }} />
                        <span className={`font-semibold ${e.tipo === "examen" ? "text-rose-600 dark:text-rose-300" : "text-slate-700 dark:text-sky-50"}`}>
                          {e.tipo === "examen" ? "📝 " : e.tipo === "recordatorio" ? "🔔 " : ""}
                          {e.texto}
                          {e.lugar ? <span className="text-slate-400"> · {e.lugar}</span> : null}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-[12px] font-semibold text-slate-400">Libre ☁️</div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[12.5px] whitespace-pre-line text-slate-600 dark:text-sky-100/80">{t.texto || "No hay horario cargado."}</div>
          )}
        </Marco>
      );
    case "notas":
      return (
        <Marco icono="📊" color="#10b981" titulo="Tus notas" acciones={<Boton icono="calculate" onClick={() => acc.abrir("semestre")}>Ver todo en Mi semestre</Boton>}>
          <div className="space-y-1.5">
            {(t.items || []).map((m: any) => {
              const [lbl, col] = ESTADO[m.estado] || ESTADO["sin-notas"];
              return (
                <div key={m.materia} className="flex items-center gap-2.5 rounded-xl px-1 py-1">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-black" style={{ background: `${col}1f`, color: col }}>
                    {nota(m.promedio)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12.5px] font-bold text-slate-700 dark:text-sky-50">{m.materia}</div>
                    <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, m.pesoEvaluado)}%`, background: col }} />
                    </div>
                  </div>
                  <div className="w-28 shrink-0 text-right text-[11px] leading-tight font-bold" style={{ color: col }}>
                    {lbl}
                    {m.necesita !== null && m.estado !== "aprobada" && m.estado !== "sin-notas" && <div className="font-semibold text-slate-400">necesitas {nota(Math.max(0, m.necesita))}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </Marco>
      );
    case "examen":
      return (
        <Marco icono={t.icono || "📝"} color={t.color || "#e11d48"} titulo={`${t.titulo} · ${t.materia}`} sub={`${t.materiaNueva ? "Materia nueva · " : ""}anotado en Mi semestre`}
          acciones={
            <>
              <Boton fuerte icono="auto_awesome" onClick={() => acc.enviar(`Prepárame material para el ${t.titulo} de ${t.materia}`, "preparar_examen")}>
                Prepárame material
              </Boton>
              <Boton icono="event_note" onClick={() => acc.abrir("semestre")}>
                Ver en Mi semestre
              </Boton>
            </>
          }
        >
          <div className="flex items-center gap-3">
            <div className="flex w-16 shrink-0 flex-col items-center rounded-xl bg-rose-50 py-1.5 dark:bg-rose-400/10">
              <span className="text-[10px] font-black text-rose-500 uppercase">{fechaCorta(t.fecha).split(" ")[0]}</span>
              <span className="text-xl leading-none font-black text-rose-600 dark:text-rose-200">{Number(String(t.fecha).slice(8))}</span>
            </div>
            <div className="text-[12.5px] font-semibold text-slate-600 dark:text-sky-100/85">
              <div>
                {t.faltan === 0 ? "¡Es hoy!" : t.faltan === 1 ? "Es mañana" : `Faltan ${t.faltan} días`}
                {t.hora ? ` · ${t.hora}` : ""} · vale <b>{t.peso} %</b>
              </div>
              {t.temas && <div className="text-slate-500 dark:text-sky-200/60">Entra: {t.temas}</div>}
              <div className="text-[11px] text-slate-400">Desde 7 días antes te preparo preguntas solita ☁️</div>
            </div>
          </div>
        </Marco>
      );
    case "recordatorio":
      return <Marco icono="🔔" color="#8b5cf6" titulo={t.texto} sub={`${fechaCorta(t.fecha)}${t.hora ? ` · ${t.hora}` : ""} · en Mi semestre`} />;
    case "prep":
      return (
        <Marco icono="📅" color="#6a9fe3" titulo={`Prep: ${t.examen} · ${t.materia}`} sub={`${t.preguntas} preguntas · faltan ${t.faltan} días`}
          acciones={
            <Boton fuerte icono="play_arrow" onClick={() => acc.abrir("preguntas")}>
              Practicar
            </Boton>
          }
        >
          {t.guia && (
            <details className="rounded-xl border border-sky-50 bg-sky-50/40 px-3 py-1.5 dark:border-white/5 dark:bg-white/[0.03]">
              <summary className="cursor-pointer text-[12px] font-bold text-sky-700 dark:text-sky-200">Ver la guía de estudio</summary>
              <MarkdownMensaje content={t.guia} className="text-[12px]" />
            </details>
          )}
          {t.fuentes?.length ? <div className="mt-1.5 text-[11px] font-semibold text-slate-400">Fuentes: {t.fuentes.join(" · ")}</div> : null}
        </Marco>
      );
    case "articulos":
      return (
        <Marco icono="🔬" color="#0d9488" titulo={t.items?.length ? `Artículos sobre «${t.consulta}»` : "No encontré artículos"} sub="Europe PMC · PubMed">
          <div className="space-y-2">
            {(t.items || []).map((x: any, k: number) => (
              <details key={k} className="group rounded-xl border border-teal-50 bg-teal-50/30 px-3 py-2 dark:border-white/5 dark:bg-white/[0.03]">
                <summary className="cursor-pointer list-none">
                  <div className="text-[12.5px] leading-snug font-bold text-slate-700 dark:text-sky-50">{x.title}</div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    {x.journal} · {x.year}
                    {x.abierto ? " · 🔓 acceso abierto" : ""}
                  </div>
                </summary>
                {x.abstract && <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600 dark:text-sky-100/80">{x.abstract}</p>}
                <div className="mt-1.5 flex gap-1.5">
                  {x.url && (
                    <Boton icono="open_in_new" href={x.url}>
                      Ver
                    </Boton>
                  )}
                  {x.pdf && (
                    <Boton icono="picture_as_pdf" href={x.pdf}>
                      PDF
                    </Boton>
                  )}
                </div>
              </details>
            ))}
          </div>
        </Marco>
      );
    case "imagen":
      return (
        <Marco icono="🎨" color="#ec4899" titulo="Ilustración de Cinnabot" sub={t.prompt} acciones={<><Boton icono="open_in_new" href={t.url}>Ver grande</Boton><Boton icono="refresh" onClick={() => acc.enviar(`Genera otra ilustración de ${t.prompt}`, "generar_imagen")}>Otra versión</Boton></>}>
          <img src={t.url} alt={t.prompt} loading="lazy" className="max-h-80 w-full rounded-xl bg-sky-50 object-contain dark:bg-white/5" />
          <div className="mt-1 text-[10.5px] font-semibold text-slate-400">Hecha con IA: puede tener detalles anatómicos imprecisos.</div>
        </Marco>
      );
    case "imagenes":
      return (
        <div className="cb-tarjeta overflow-hidden rounded-2xl">
          <ImageSearchCard query={t.consulta} caption={t.consulta} />
        </div>
      );
    case "memoria":
      return (
        <Marco icono="🧠" color="#8b5cf6" titulo="Lo que sé de ti" sub="Solo guardo cosas de tu estudio">
          <MarkdownMensaje content={t.texto} className="text-[12.5px]" />
        </Marco>
      );
    case "conversion":
      return (
        <Marco
          icono="🔄"
          color="#0ea5e9"
          titulo={t.estado === "listo" ? t.salida : t.estado === "error" ? "No pude convertirlo" : `Convirtiendo a ${String(t.formato).toUpperCase()}…`}
          sub={`${t.entrada}${t.size ? ` · ${pesoLegible(t.size)}` : ""}`}
          acciones={
            t.estado === "listo" ? (
              <>
                {t.url ? (
                  <Boton fuerte icono="download" href={t.url} descargar={t.salida}>
                    Descargar
                  </Boton>
                ) : (
                  <span className="px-2 text-[11.5px] font-semibold text-slate-400">Ya se descargó en tu dispositivo</span>
                )}
                {t.docId && (
                  <Boton icono="book_5" onClick={() => acc.abrir("biblioteca")}>
                    También quedó en la Biblioteca
                  </Boton>
                )}
              </>
            ) : undefined
          }
        >
          {t.estado === "haciendo" && (
            <div className="h-1.5 overflow-hidden rounded-full bg-sky-100 dark:bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#6a9fe3] to-[#93ecfb] transition-all" style={{ width: `${Math.max(8, (t.progreso || 0) * 100)}%` }} />
            </div>
          )}
          {t.estado === "error" && <div className="text-[12px] font-semibold text-rose-600 dark:text-rose-300">{t.error}</div>}
        </Marco>
      );
    case "guardado":
      return (
        <Marco icono="📥" color="#8b5cf6" titulo={t.estado === "listo" ? `${t.nombre} quedó en tu biblioteca` : t.estado === "error" ? "No pude guardarlo" : `Subiendo ${t.nombre}…`} sub={t.materia ? `Materia: ${t.materia}` : undefined}
          acciones={t.estado === "listo" ? <><Boton fuerte icono="book_5" onClick={() => acc.abrir("biblioteca")}>Ver en la Biblioteca</Boton>{t.id && <Boton icono="open_in_new" href={urlArchivo(t as any)}>Abrir</Boton>}</> : undefined}
        >
          {t.estado === "haciendo" && (
            <div className="h-1.5 overflow-hidden rounded-full bg-violet-100 dark:bg-white/10">
              <div className="h-full rounded-full bg-violet-400 transition-all" style={{ width: `${Math.max(8, (t.progreso || 0) * 100)}%` }} />
            </div>
          )}
          {t.estado === "error" && <div className="text-[12px] font-semibold text-rose-600 dark:text-rose-300">{t.error}</div>}
        </Marco>
      );
    case "malla":
      return (
        <Marco icono="🎓" color="#4f8ad6" titulo={`Semestre ${t.numero}${t.actual === t.numero ? " · el tuyo" : t.actual && t.numero === t.actual + 1 ? " · el que viene" : ""}`} sub={`${t.creditos} créditos · llevas ${t.aprobados} de ${t.total} en la carrera`}
          acciones={<Boton fuerte icono="school" onClick={() => acc.abrir("malla")}>Ver mi malla</Boton>}
        >
          <div className="space-y-1">
            {(t.items || []).map((x: any, k: number) => (
              <div key={k} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12.5px]" style={{ background: `${x.color}12` }}>
                <span>{x.icono}</span>
                <span className="min-w-0 flex-1 truncate font-bold text-slate-700 dark:text-sky-50">{x.nombre}</span>
                <span className="text-[11px] font-semibold text-slate-400">{x.creditos} cr</span>
                <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-black ${x.estado === "aprobada" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-200" : x.estado === "cursando" ? "bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200" : "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300"}`}>
                  {x.estado === "aprobada" ? `✓${x.nota !== undefined ? ` ${String(x.nota).replace(".", ",")}` : ""}` : x.estado === "cursando" ? "cursando" : "pendiente"}
                </span>
              </div>
            ))}
          </div>
        </Marco>
      );
    case "abrir":
      return null;
    default:
      return null;
  }
}

/* ------------------------------ lo que se guarda en la conversación (sin archivos ni enlaces temporales) ------------------------------ */
export function compactar(t: Tarjeta): Tarjeta | null {
  switch (t.tipo) {
    case "banco":
      return { ...t, preguntas: (t.preguntas || []).slice(0, 8) };
    case "flashcards":
      return { ...t, items: (t.items || []).slice(0, 20) };
    case "apunte":
      return { ...t, vista: String(t.vista || "").slice(0, 320) };
    case "apunte_medico":
      return { ...t, contenido: String(t.contenido || "").slice(0, 600) };
    case "prep":
      return { ...t, guia: String(t.guia || "").slice(0, 1800) };
    case "articulos":
      return { ...t, items: (t.items || []).map((x: any) => ({ ...x, abstract: String(x.abstract || "").slice(0, 260) })) };
    case "conversion":
      return t.estado === "haciendo" ? null : { ...t, url: undefined };
    case "guardado":
      return t.estado === "haciendo" ? null : t;
    case "abrir":
      return null;
    default:
      return t;
  }
}
