import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { loadCatalog } from "../lib/apps";
import { resetPagesCache } from "../lib/fuentes";
import { chunkBlocks, extractFromHtml, slugify, withStorageShim, ensureCharset, withCinnabotGuide, type Fragmento } from "../lib/appExtract";
import {
  DEFAULT_REPO,
  PROD_APPS_ORIGIN,
  deleteApp,
  forgetConnection,
  getRepo,
  getToken,
  loadRemoteState,
  publishApp,
  saveConnection,
  setHidden,
  verifyConnection,
  waitForCloudflare,
  type CatalogApp,
  type FuentesIndex,
} from "../lib/appPublisher";

/* Panel para publicar páginas de estudio en «Apps de estudio» y conectarlas con Cinnabot (@). */

const ICONOS = ["📘", "🧠", "💊", "🫀", "🫁", "🧬", "🦠", "🩺", "🧪", "❓", "🗺️", "📝", "🧫", "🦴", "👶"];
const COLORES = ["#7cc8ff", "#ff9ac7", "#b69cff", "#7ee0b5", "#ffc36b", "#ff8f8f", "#8fd3e8", "#c7b8ff"];
const RESERVADOS = new Set(["fuentes", "a", "apps", "index", "assets", "api"]);
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,31}$/;

const card = "rounded-3xl border border-[color:var(--o-slate-200)] bg-[color:var(--b-white)]/80 p-4 sm:p-5";
const label = "block text-[11px] font-black uppercase tracking-wide text-[color:var(--t-slate-500)] mb-1";
const input =
  "w-full rounded-2xl border border-[color:var(--o-slate-200)] bg-[color:var(--b-white)] px-3.5 py-2.5 text-sm font-semibold text-[color:var(--t-slate-800)] outline-none focus:border-[color:var(--o-sky-400)] focus:ring-4 focus:ring-sky-300/25 transition";
const btn = "inline-flex items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-black transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
const btnMain = `${btn} text-white bg-gradient-to-r from-[var(--b-x38bdf8)] to-[var(--b-xa855f7)] shadow-md shadow-sky-400/25 hover:brightness-105`;
const btnSoft = `${btn} bg-[color:var(--b-slate-100)] text-[color:var(--t-slate-700)] hover:bg-[color:var(--b-slate-200)]`;
const Icon = ({ n, c = "" }: { n: string; c?: string }) => <span aria-hidden className={`material-symbols-outlined text-[18px] ${c}`}>{n}</span>;
const today = () => new Date().toISOString().slice(0, 10);

/* ------------------------------ conexión con GitHub ------------------------------ */

function Connect({ onDone }: { onDone: () => void }) {
  const [token, setToken] = React.useState("");
  const [repo, setRepo] = React.useState(getRepo());
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await verifyConnection(token.trim(), repo.trim() || DEFAULT_REPO);
      saveConnection(token, repo);
      onDone();
    } catch (x: any) {
      setErr(x.message || String(x));
    } finally {
      setBusy(false);
    }
  };
  const pasos = [
    <>
      Abre{" "}
      <a className="font-black text-[color:var(--t-x0284c7)] underline" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
        GitHub → nueva llave
      </a>{" "}
      (inicia sesión con tu cuenta).
    </>,
    <>
      Nombre: <b>Panel Sophia</b>. Vencimiento (<i>Expiration</i>): <b>1 año</b> o <b>No expiration</b>.
    </>,
    <>
      <i>Repository access</i> → <b>Only select repositories</b> → elige <b>{repo.split("/")[1] || "portal-sophia"}</b>.
    </>,
    <>
      <i>Permissions</i> → <i>Repository permissions</i> → <b>Contents</b> → <b>Read and write</b>.
    </>,
    <>
      Presiona <b>Generate token</b>, copia la llave (empieza con <code>github_pat_</code>) y pégala abajo.
    </>,
  ];
  return (
    <form onSubmit={go} className={`${card} space-y-4`}>
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[color:var(--b-slate-800)] text-white">
          <Icon n="key" />
        </div>
        <div>
          <h3 className="font-display text-base font-bold text-[color:var(--t-slate-800)]">Conectar con GitHub (solo una vez)</h3>
          <p className="text-xs font-semibold text-[color:var(--t-slate-500)]">
            El panel sube las páginas a tu repositorio y Cloudflare las publica solo. La llave se guarda únicamente en este navegador.
          </p>
        </div>
      </div>
      <ol className="space-y-1.5 text-[13px] font-semibold text-[color:var(--t-slate-600)]">
        {pasos.map((p, i) => (
          <li key={i} className="flex gap-2">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[color:var(--b-sky-100)] text-[11px] font-black text-[color:var(--t-x0284c7)]">{i + 1}</span>
            <span>{p}</span>
          </li>
        ))}
      </ol>
      <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
        <div>
          <label className={label} htmlFor="gh-token">
            Llave de GitHub
          </label>
          <input id="gh-token" className={input} type="password" autoComplete="off" placeholder="github_pat_…" value={token} onChange={(e) => setToken(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="gh-repo">
            Repositorio
          </label>
          <input id="gh-repo" className={input} value={repo} onChange={(e) => setRepo(e.target.value)} />
        </div>
      </div>
      {err && <p className="rounded-2xl bg-[color:var(--b-red-50)] px-3 py-2 text-xs font-bold text-[color:var(--t-red-600)]">{err}</p>}
      <button className={btnMain} disabled={busy || token.trim().length < 20}>
        <Icon n={busy ? "progress_activity" : "link"} c={busy ? "animate-spin" : ""} /> {busy ? "Comprobando…" : "Conectar"}
      </button>
    </form>
  );
}

/* ------------------------------ progreso de publicación ------------------------------ */

type Phase = { step: "github" | "cloudflare" | "done" | "slow" | "error"; msg: string; slug?: string };

function Progress({ phase, onOpen, onReset }: { phase: Phase; onOpen: (slug: string) => void; onReset: () => void }) {
  const steps = [
    { k: "github", t: "Subir a GitHub" },
    { k: "cloudflare", t: "Cloudflare publica" },
    { k: "done", t: "Lista en Apps y en Cinnabot" },
  ];
  const at = phase.step === "slow" ? 1 : phase.step === "error" ? -1 : steps.findIndex((s) => s.k === phase.step);
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`${card} space-y-3`} role="status" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        {steps.map((s, i) => {
          const done = at > i || phase.step === "done";
          const now = at === i && phase.step !== "done";
          return (
            <React.Fragment key={s.k}>
              {i > 0 && <span className={`h-0.5 w-6 rounded-full ${done || now ? "bg-[color:var(--b-sky-400)]" : "bg-[color:var(--b-slate-200)]"}`} />}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black ${
                  done ? "bg-[color:var(--b-emerald-50)] text-[color:var(--t-emerald-700)]" : now ? "bg-[color:var(--b-sky-100)] text-[color:var(--t-x0284c7)]" : "bg-[color:var(--b-slate-100)] text-[color:var(--t-slate-400)]"
                }`}
              >
                <Icon n={done ? "check_circle" : now ? "progress_activity" : "radio_button_unchecked"} c={`!text-[15px] ${now ? "animate-spin" : ""}`} />
                {s.t}
              </span>
            </React.Fragment>
          );
        })}
      </div>
      <p className={`text-sm font-semibold ${phase.step === "error" ? "text-[color:var(--t-red-600)]" : "text-[color:var(--t-slate-600)]"}`}>{phase.msg}</p>
      {(phase.step === "done" || phase.step === "slow" || phase.step === "error") && (
        <div className="flex flex-wrap gap-2">
          {phase.step === "done" && phase.slug && (
            <button type="button" className={btnMain} onClick={() => onOpen(phase.slug!)}>
              <Icon n="open_in_new" /> Abrir en Apps
            </button>
          )}
          <button type="button" className={btnSoft} onClick={onReset}>
            {phase.step === "error" ? "Volver al formulario" : "Listo"}
          </button>
        </div>
      )}
    </motion.div>
  );
}

/* ------------------------------ panel ------------------------------ */

interface FormState {
  nombre: string;
  slug: string;
  icono: string;
  color: string;
  materia: string;
  descripcion: string;
  alias: string;
}
const EMPTY: FormState = { nombre: "", slug: "", icono: "📘", color: COLORES[0], materia: "", descripcion: "", alias: "" };

export default function AppPublisher({ onClose }: { onClose?: () => void }) {
  const { openApp } = useApp() as any;
  const [connected, setConnected] = React.useState(() => !!getToken());
  const [tab, setTab] = React.useState<"nueva" | "mis">("nueva");
  const [state, setState] = React.useState<{ apps: CatalogApp[]; index: FuentesIndex } | null>(null);
  const [loadErr, setLoadErr] = React.useState("");
  const [editing, setEditing] = React.useState<CatalogApp | null>(null);
  const [f, setF] = React.useState<FormState>(EMPTY);
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [html, setHtml] = React.useState<{ name: string; text: string } | null>(null);
  const [extras, setExtras] = React.useState<File[]>([]);
  const [analysis, setAnalysis] = React.useState<{ status: "idle" | "reading" | "ok"; frags: Fragmento[]; modo?: string; title?: string }>({ status: "idle", frags: [] });
  const [showAllFrags, setShowAllFrags] = React.useState(false);
  const [showPage, setShowPage] = React.useState(false);
  const [phase, setPhase] = React.useState<Phase | null>(null);
  const [rowBusy, setRowBusy] = React.useState<string>("");
  const [confirmDel, setConfirmDel] = React.useState<string>("");
  const [drag, setDrag] = React.useState(false);
  const abort = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => abort.current?.abort(), []);

  const refresh = React.useCallback(async () => {
    setLoadErr("");
    try {
      const r = await loadRemoteState();
      setState({ apps: r.catalog.apps, index: r.index });
    } catch (e: any) {
      setLoadErr(e.message || String(e));
    }
  }, []);
  React.useEffect(() => {
    if (connected) refresh();
  }, [connected, refresh]);

  const set = (k: keyof FormState, v: string) =>
    setF((p) => {
      const n = { ...p, [k]: v };
      if (k === "nombre" && !slugTouched && !editing) n.slug = slugify(v);
      return n;
    });

  const reset = () => {
    setEditing(null);
    setF(EMPTY);
    setSlugTouched(false);
    setHtml(null);
    setExtras([]);
    setAnalysis({ status: "idle", frags: [] });
    setShowAllFrags(false);
    setShowPage(false);
    setPhase(null);
  };

  const pickHtml = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.html?$/i.test(file.name)) return alert("Elige un archivo .html");
    const text = await file.text();
    setHtml({ name: file.name, text });
    setAnalysis({ status: "reading", frags: [] });
    setShowAllFrags(false);
    const r = await extractFromHtml(text);
    const title = r.title || file.name.replace(/\.html?$/i, "");
    setF((p) => {
      const n = { ...p };
      if (!n.nombre) n.nombre = title;
      if (!n.slug && !editing) n.slug = slugify(title);
      return n;
    });
    setAnalysis({ status: "ok", frags: chunkBlocks(r.blocks, "tmp", title), modo: r.modo, title });
  };

  const startEdit = (a: CatalogApp) => {
    reset();
    setEditing(a);
    setF({
      nombre: a.nombre,
      slug: a.slug,
      icono: a.icono,
      color: a.color,
      materia: a.materia || "",
      descripcion: a.descripcion || "",
      alias: (a.alias || []).join(", "),
    });
    setTab("nueva");
  };

  const taken = !editing && !!state?.apps.some((a) => a.slug === f.slug);
  const slugOk = SLUG_RE.test(f.slug) && !RESERVADOS.has(f.slug) && !taken;
  const canPublish = !!f.nombre.trim() && slugOk && (editing ? true : !!html) && analysis.status !== "reading" && !phase;
  const aliasList = f.alias
    .split(/[,\s]+/)
    .map((x) => slugify(x.replace(/^@/, "")))
    .filter((x) => x && x !== f.slug);

  const publish = async () => {
    const rev = Math.random().toString(36).slice(2, 10);
    const fuenteId = editing?.fuente || f.slug;
    const app: CatalogApp & { rev: string } = {
      ...(editing || {}),
      slug: f.slug,
      nombre: f.nombre.trim(),
      icono: f.icono || "📘",
      color: f.color,
      descripcion: f.descripcion.trim() || `Página de estudio${f.materia ? ` de ${f.materia}` : ""}.`,
      materia: f.materia.trim() || undefined,
      fuente: fuenteId,
      alias: aliasList,
      rev,
    };
    setPhase({ step: "github", msg: "Preparando…" });
    try {
      const fragmentos = html ? analysis.frags.map((x, i) => ({ ...x, id: `${fuenteId}-${i}` })) : undefined;
      const ex = await Promise.all(extras.map(async (x) => ({ name: x.name, bytes: new Uint8Array(await x.arrayBuffer()) })));
      await publishApp({ app, html: html ? withCinnabotGuide(ensureCharset(html.text)) : undefined, extras: ex, fragmentos, isNew: !editing }, (m) => setPhase({ step: "github", msg: m }));
      setPhase({ step: "cloudflare", msg: "GitHub ya tiene la app. Esperando a que Cloudflare la publique (suele tardar 30–60 s)…" });
      abort.current = new AbortController();
      const ok = await waitForCloudflare((apps) => apps.some((a: any) => a.slug === app.slug && a.rev === rev), 240000, abort.current.signal);
      loadCatalog(true).catch(() => {});
      resetPagesCache();
      refresh();
      setPhase(
        ok
          ? { step: "done", slug: app.slug, msg: `¡Listo! «${app.nombre}» ya está en Apps de estudio y Cinnabot la reconoce con @${app.slug}.` }
          : {
              step: "slow",
              slug: app.slug,
              msg: "La app ya está guardada en GitHub, pero Cloudflare todavía no la publica. Si en unos minutos no aparece, revisa en Cloudflare que el proyecto «hubsophh» esté conectado al repositorio (guía en APPS.md).",
            },
      );
    } catch (e: any) {
      setPhase({ step: "error", msg: e.message || String(e) });
    }
  };

  const rowAction = async (slug: string, kind: "hide" | "show" | "delete") => {
    setRowBusy(slug);
    try {
      if (kind === "delete") await deleteApp(slug);
      else await setHidden(slug, kind === "hide");
      setConfirmDel("");
      await refresh();
      loadCatalog(true).catch(() => {});
      resetPagesCache();
    } catch (e: any) {
      alert(e.message || String(e));
    } finally {
      setRowBusy("");
    }
  };

  if (!connected) return <Connect onDone={() => setConnected(true)} />;

  const fragsShown = showAllFrags ? analysis.frags : analysis.frags.slice(0, 4);
  const totalChars = analysis.frags.reduce((n, x) => n + x.texto.length, 0);

  return (
    <div className="space-y-4 text-left">
      {/* cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-2xl border border-[color:var(--o-slate-200)]/60 bg-[color:var(--b-slate-100)] p-1">
          {(
            [
              ["nueva", editing ? "Editar app" : "Nueva app", editing ? "edit" : "add_circle"],
              ["mis", `Mis apps${state ? ` (${state.apps.length})` : ""}`, "apps"],
            ] as const
          ).map(([k, t, ic]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`relative flex cursor-pointer items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-black transition ${tab === k ? "text-[color:var(--t-x0284c7)]" : "text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-800)]"}`}
            >
              {tab === k && <motion.span layoutId="pub-tab" className="absolute inset-0 rounded-xl bg-[color:var(--b-white)] shadow-xs" />}
              <span className="relative flex items-center gap-1">
                <Icon n={ic} c="!text-[16px]" /> {t}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-[color:var(--t-slate-500)]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--b-emerald-50)] px-2.5 py-1 text-[color:var(--t-emerald-700)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--b-emerald-500)]" /> {getRepo()}
          </span>
          <button
            type="button"
            className="cursor-pointer underline hover:text-[color:var(--t-red-600)]"
            onClick={() => {
              if (confirm("¿Quitar la llave de GitHub de este navegador?")) {
                forgetConnection();
                setConnected(false);
              }
            }}
          >
            Desconectar
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {tab === "nueva" ? (
          <motion.div key="nueva" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.2 }} className="space-y-4">
            {phase ? (
              <Progress
                phase={phase}
                onReset={() => (phase.step === "error" ? setPhase(null) : reset())}
                onOpen={(slug) => {
                  reset();
                  onClose?.();
                  openApp(slug);
                }}
              />
            ) : null}

            {!phase && (
              <>
                {editing && (
                  <div className="flex items-center justify-between rounded-2xl bg-[color:var(--b-amber-50)] px-3.5 py-2 text-xs font-bold text-[color:var(--t-amber-700)]">
                    <span>
                      Editando «{editing.nombre}». Si no eliges un archivo nuevo, la página y lo que lee Cinnabot se mantienen.
                    </span>
                    <button type="button" className="cursor-pointer underline" onClick={reset}>
                      Cancelar
                    </button>
                  </div>
                )}

                {/* 1. archivo */}
                <div className={card}>
                  <p className={label}>1 · La página</p>
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDrag(true);
                    }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDrag(false);
                      const files = Array.from(e.dataTransfer.files);
                      const h = files.find((x) => /\.html?$/i.test(x.name));
                      if (h) pickHtml(h);
                      const rest = files.filter((x) => x !== h);
                      if (rest.length) setExtras((p) => [...p, ...rest]);
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
                      drag ? "border-[color:var(--o-sky-400)] bg-[color:var(--b-sky-50)] scale-[1.01]" : "border-[color:var(--o-slate-200)] hover:border-[color:var(--o-sky-300)] hover:bg-[color:var(--b-sky-50)]/60"
                    }`}
                  >
                    <input type="file" accept=".html,.htm,text/html" className="sr-only" onChange={(e) => pickHtml(e.target.files?.[0])} aria-label="Elegir archivo HTML" />
                    <Icon n={html ? "description" : "upload_file"} c="!text-[30px] text-[color:var(--t-sky-600)]" />
                    <span className="text-sm font-black text-[color:var(--t-slate-700)]">{html ? html.name : editing ? "Reemplazar la página (opcional)" : "Arrastra aquí el archivo .html o haz clic"}</span>
                    <span className="text-[11px] font-semibold text-[color:var(--t-slate-400)]">
                      {html ? `${(html.text.length / 1024).toFixed(0)} KB · haz clic para cambiarlo` : "Por ejemplo, una página que descargaste de Claude"}
                    </span>
                  </label>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[color:var(--t-slate-500)]">
                    <label className="cursor-pointer rounded-full bg-[color:var(--b-slate-100)] px-2.5 py-1 font-black hover:bg-[color:var(--b-slate-200)]">
                      <input type="file" multiple className="sr-only" onChange={(e) => setExtras((p) => [...p, ...Array.from(e.target.files || [])])} />+ Archivos extra (imágenes, PDF)
                    </label>
                    {extras.map((x, i) => (
                      <span key={i} className="inline-flex items-center gap-1 rounded-full bg-[color:var(--b-sky-50)] px-2 py-0.5">
                        {x.name}
                        <button type="button" aria-label={`Quitar ${x.name}`} className="cursor-pointer" onClick={() => setExtras((p) => p.filter((_, j) => j !== i))}>
                          ×
                        </button>
                      </span>
                    ))}
                    {extras.some((x) => x.size > 25 * 1024 * 1024) && <span className="text-[color:var(--t-red-600)]">Cloudflare no acepta archivos de más de 25 MB.</span>}
                  </div>
                </div>

                {/* 2. datos */}
                <div className={`${card} grid gap-3 sm:grid-cols-2`}>
                  <p className={`${label} sm:col-span-2`}>2 · Cómo se verá</p>
                  <div>
                    <label className={label} htmlFor="ap-nombre">
                      Nombre
                    </label>
                    <input id="ap-nombre" className={input} value={f.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Farmacología pediátrica" />
                  </div>
                  <div>
                    <label className={label} htmlFor="ap-slug">
                      Dirección y @ de Cinnabot
                    </label>
                    <div className="flex items-center rounded-2xl border border-[color:var(--o-slate-200)] bg-[color:var(--b-white)] pl-3 focus-within:border-[color:var(--o-sky-400)]">
                      <span className="text-sm font-black text-[color:var(--t-sky-600)]">@</span>
                      <input
                        id="ap-slug"
                        className="w-full bg-transparent px-1.5 py-2.5 text-sm font-semibold text-[color:var(--t-slate-800)] outline-none read-only:opacity-60"
                        value={f.slug}
                        readOnly={!!editing}
                        onChange={(e) => {
                          setSlugTouched(true);
                          set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                        }}
                        placeholder="farmaco"
                      />
                    </div>
                    <p className={`mt-1 text-[11px] font-semibold ${f.slug && !slugOk ? "text-[color:var(--t-red-600)]" : "text-[color:var(--t-slate-400)]"}`}>
                      {!f.slug
                        ? "Solo minúsculas, números y guiones."
                        : taken
                          ? "Ya hay una app con ese nombre."
                          : !slugOk
                            ? "Usa 2–32 letras minúsculas, números o guiones."
                            : editing
                              ? "La dirección no se puede cambiar al editar."
                              : `Quedará en /apps/${f.slug}`}
                    </p>
                  </div>
                  <div>
                    <label className={label} htmlFor="ap-materia">
                      Materia
                    </label>
                    <input id="ap-materia" className={input} value={f.materia} onChange={(e) => set("materia", e.target.value)} placeholder="Farmacología" />
                  </div>
                  <div>
                    <label className={label} htmlFor="ap-alias">
                      Otros @ (opcional)
                    </label>
                    <input id="ap-alias" className={input} value={f.alias} onChange={(e) => set("alias", e.target.value)} placeholder="farmacos, dosis" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={label} htmlFor="ap-desc">
                      Descripción corta
                    </label>
                    <input id="ap-desc" className={input} value={f.descripcion} onChange={(e) => set("descripcion", e.target.value)} placeholder="Resumen de fármacos con dosis y mecanismos." />
                  </div>
                  <div>
                    <p className={label}>Ícono</p>
                    <div className="flex flex-wrap gap-1">
                      {ICONOS.map((x) => (
                        <button
                          key={x}
                          type="button"
                          onClick={() => set("icono", x)}
                          className={`grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-lg transition hover:scale-110 ${f.icono === x ? "bg-[color:var(--b-sky-100)] ring-2 ring-[color:var(--o-sky-400)]" : "bg-[color:var(--b-slate-100)]"}`}
                          aria-label={`Ícono ${x}`}
                        >
                          {x}
                        </button>
                      ))}
                      <input className={`${input} !w-14 !px-2 text-center`} value={f.icono} onChange={(e) => set("icono", e.target.value.slice(0, 4))} aria-label="Otro ícono" />
                    </div>
                  </div>
                  <div>
                    <p className={label}>Color</p>
                    <div className="flex flex-wrap gap-1.5">
                      {COLORES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => set("color", c)}
                          className={`h-9 w-9 cursor-pointer rounded-xl transition hover:scale-110 ${f.color === c ? "ring-2 ring-offset-2 ring-[color:var(--o-slate-300)]" : ""}`}
                          style={{ background: c }}
                          aria-label={`Color ${c}`}
                        />
                      ))}
                    </div>
                  </div>
                  {/* vista previa de la tarjeta */}
                  <div className="sm:col-span-2">
                    <p className={label}>Vista previa</p>
                    <div className="flex items-center gap-3 rounded-3xl border border-[color:var(--o-white)] p-3 shadow-sm" style={{ background: `linear-gradient(120deg, ${f.color}33, transparent 70%)` }}>
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl" style={{ background: `${f.color}55` }}>
                        {f.icono || "📘"}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-[color:var(--t-slate-800)]">{f.nombre || "Nombre de la app"}</p>
                        <p className="truncate text-xs font-semibold text-[color:var(--t-slate-500)]">{f.descripcion || "Descripción corta"}</p>
                        <p className="mt-0.5 text-[11px] font-black text-[color:var(--t-sky-600)]">
                          {[f.slug, ...aliasList].filter(Boolean).map((x) => `@${x}`).join("  ")}
                          {f.materia ? <span className="ml-2 font-bold text-[color:var(--t-slate-400)]">{f.materia}</span> : null}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. lo que lee Cinnabot */}
                {(html || analysis.status !== "idle") && (
                  <div className={`${card} space-y-2`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={`${label} !mb-0`}>3 · Lo que leerá Cinnabot</p>
                      {html && (
                        <button type="button" className="cursor-pointer text-[11px] font-black text-[color:var(--t-x0284c7)] underline" onClick={() => setShowPage((v) => !v)}>
                          {showPage ? "Ocultar la página" : "Ver la página"}
                        </button>
                      )}
                    </div>
                    {analysis.status === "reading" ? (
                      <p className="flex items-center gap-2 text-sm font-semibold text-[color:var(--t-slate-500)]">
                        <Icon n="progress_activity" c="animate-spin" /> Leyendo la página…
                      </p>
                    ) : analysis.frags.length === 0 ? (
                      <p className="rounded-2xl bg-[color:var(--b-amber-50)] px-3 py-2 text-xs font-bold text-[color:var(--t-amber-700)]">
                        No encontré texto en esta página. Se puede publicar igual, pero Cinnabot no tendrá nada que leer de ella.
                      </p>
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-[color:var(--t-slate-500)]">
                          <b className="text-[color:var(--t-emerald-700)]">{analysis.frags.length} pedacitos</b> · {(totalChars / 1000).toFixed(1)} mil caracteres
                          {analysis.modo === "sin-js" ? " · leída sin su código (puede faltar texto que la página dibuja al abrirse)" : ""}
                        </p>
                        <div className={`space-y-1.5 ${showAllFrags ? "max-h-72 overflow-y-auto pr-1" : ""}`}>
                          {fragsShown.map((x) => (
                            <div key={x.id} className="rounded-2xl bg-[color:var(--b-slate-50)] px-3 py-2">
                              <p className="truncate text-xs font-black text-[color:var(--t-slate-700)]">{x.titulo}</p>
                              <p className="truncate text-[10px] font-bold text-[color:var(--t-slate-400)]">{x.seccion}</p>
                              <p className="line-clamp-2 text-xs font-medium text-[color:var(--t-slate-600)]">{x.texto}</p>
                            </div>
                          ))}
                        </div>
                        {analysis.frags.length > 4 && (
                          <button type="button" className="cursor-pointer text-[11px] font-black text-[color:var(--t-x0284c7)] underline" onClick={() => setShowAllFrags((v) => !v)}>
                            {showAllFrags ? "Ver menos" : `Ver los ${analysis.frags.length}`}
                          </button>
                        )}
                      </>
                    )}
                    {showPage && html && (
                      <iframe title="Vista previa de la página" sandbox="allow-scripts" srcDoc={withStorageShim(html.text)} className="mt-2 h-80 w-full rounded-2xl border border-[color:var(--o-slate-200)] bg-white" />
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className={btnMain} disabled={!canPublish} onClick={publish}>
                    <Icon n="rocket_launch" /> {editing ? "Guardar cambios" : "Publicar"}
                  </button>
                  <p className="text-[11px] font-semibold text-[color:var(--t-slate-400)]">
                    {!editing && !html ? "Falta elegir la página." : !f.nombre.trim() ? "Falta el nombre." : `Se publicará en ${PROD_APPS_ORIGIN.replace(/^https:\/\//, "")}/${f.slug || "…"}`}
                  </p>
                </div>
              </>
            )}
          </motion.div>
        ) : (
          <motion.div key="mis" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.2 }} className="space-y-2">
            {loadErr && <p className="rounded-2xl bg-[color:var(--b-red-50)] px-3 py-2 text-xs font-bold text-[color:var(--t-red-600)]">{loadErr}</p>}
            {!state && !loadErr && (
              <p className="flex items-center gap-2 text-sm font-semibold text-[color:var(--t-slate-500)]">
                <Icon n="progress_activity" c="animate-spin" /> Cargando tus apps…
              </p>
            )}
            {state?.apps.map((a) => {
              const fu = state.index.fuentes.find((x) => x.app === a.slug || x.id === a.fuente);
              const busy = rowBusy === a.slug;
              return (
                <motion.div layout key={a.slug} className={`flex flex-wrap items-center gap-3 rounded-3xl border border-[color:var(--o-slate-200)] bg-[color:var(--b-white)]/80 p-3 ${a.oculto ? "opacity-60" : ""}`}>
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-xl" style={{ background: `${a.color}55` }}>
                    {a.icono}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-[color:var(--t-slate-800)]">
                      {a.nombre} {a.oculto && <span className="ml-1 rounded-full bg-[color:var(--b-slate-100)] px-2 py-0.5 text-[10px] text-[color:var(--t-slate-500)]">oculta</span>}
                    </p>
                    <p className="truncate text-[11px] font-bold text-[color:var(--t-slate-400)]">
                      <span className="text-[color:var(--t-sky-600)]">@{a.slug}</span>
                      {a.materia ? ` · ${a.materia}` : ""}
                      {fu ? ` · ${fu.total} pedacitos para Cinnabot` : " · sin texto para Cinnabot"}
                      {a.actualizado ? ` · ${a.actualizado === today() ? "hoy" : a.actualizado}` : ""}
                    </p>
                  </div>
                  {confirmDel === a.slug ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[color:var(--t-red-600)]">¿Borrar para siempre?</span>
                      <button type="button" disabled={busy} className={`${btn} !px-3 !py-1.5 bg-[color:var(--b-red-500)] text-white`} onClick={() => rowAction(a.slug, "delete")}>
                        {busy ? "Borrando…" : "Sí, borrar"}
                      </button>
                      <button type="button" className={`${btnSoft} !px-3 !py-1.5`} onClick={() => setConfirmDel("")}>
                        No
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      {[
                        ["edit", "Editar", () => startEdit(a)],
                        [a.oculto ? "visibility" : "visibility_off", a.oculto ? "Mostrar" : "Ocultar", () => rowAction(a.slug, a.oculto ? "show" : "hide")],
                        ["delete", "Eliminar", () => setConfirmDel(a.slug)],
                      ].map(([ic, t, fn]) => (
                        <button
                          key={t as string}
                          type="button"
                          disabled={busy}
                          onClick={fn as () => void}
                          title={t as string}
                          aria-label={`${t} ${a.nombre}`}
                          className={`grid h-9 w-9 cursor-pointer place-items-center rounded-xl bg-[color:var(--b-slate-100)] text-[color:var(--t-slate-600)] transition hover:scale-105 disabled:opacity-50 ${ic === "delete" ? "hover:text-[color:var(--t-red-600)]" : "hover:text-[color:var(--t-x0284c7)]"}`}
                        >
                          <Icon n={busy && ic !== "edit" ? "progress_activity" : (ic as string)} c={busy && ic !== "edit" ? "animate-spin" : ""} />
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
            {state && (
              <p className="pt-1 text-[11px] font-semibold text-[color:var(--t-slate-400)]">
                Ocultar la saca de Apps y de Cinnabot sin borrarla. Los cambios tardan ~1 minuto en verse (Cloudflare).
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
