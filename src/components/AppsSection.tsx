/**
 * Sección "Apps": catálogo de páginas de estudio y visor en /apps/<slug>,
 * con el botón de Cinnabot encima de cada app (pregunta solo sobre esa app).
 */
import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useApp } from "../context/AppContext";
import { appUrl, loadCatalog, APPS_ORIGIN, type StudyApp } from "../lib/apps";
import { chatWithCinnabotStream } from "../lib/geminiClient";
import { CinnabotAvatar, CinnabotLogo } from "./CinnabotLogo";
import { ChatMessage as ChatMessageRaw } from "./ChatMessage";
const ChatMessage = ChatMessageRaw as unknown as React.ComponentType<any>;
import { useFuentes } from "./FuentesPanel";
import { ColorBurst } from "./VoiceMode";
const VoiceMode = React.lazy(() => import("./VoiceMode"));
const BibliotecaDocs = React.lazy(() => import("./BibliotecaDocs"));
/** La biblioteca de documentos vive en el portal (no en Cloudflare): /apps/documentos */
export const DOCS_SLUG = "documentos";

const ease = [0.22, 1, 0.36, 1] as const;
const Icon = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden="true" className={`material-symbols-outlined ${className}`}>
    {name}
  </span>
);
const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

function useCatalog() {
  const [apps, setApps] = React.useState<StudyApp[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const load = React.useCallback((force = false) => {
    setError(null);
    loadCatalog(force)
      .then(setApps)
      .catch((e) => setError(e?.message || "No se pudieron cargar las apps."));
  }, []);
  React.useEffect(() => {
    load();
    const iv = setInterval(() => load(), 60000);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);
  return { apps, error, reload: () => load(true) };
}

/* ------------------------------ ancho ajustable del chat ------------------------------ */
const CHAT_W_KEY = "sophia_chat_w";
const clampChatW = (w: number) => Math.round(Math.min(Math.max(w, 360), window.innerWidth * 0.7));
const applyChatW = (w: number | null) => {
  if (w) document.documentElement.style.setProperty("--chat-w-user", `${clampChatW(w)}px`);
  else document.documentElement.style.removeProperty("--chat-w-user");
};
try {
  const saved = Number(localStorage.getItem(CHAT_W_KEY));
  if (saved && typeof window !== "undefined") applyChatW(saved);
} catch {}

/** Borde izquierdo del chat: se arrastra para cambiar el ancho (doble clic = tamaño automático). */
function ChatResizeHandle() {
  const start = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const root = document.documentElement;
    root.classList.add("chat-resizing");
    let w = 0;
    const move = (ev: PointerEvent) => {
      w = clampChatW(window.innerWidth - ev.clientX - 12);
      applyChatW(w);
    };
    const up = () => {
      root.classList.remove("chat-resizing");
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (w)
        try {
          localStorage.setItem(CHAT_W_KEY, String(w));
        } catch {}
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  const reset = () => {
    applyChatW(null);
    try {
      localStorage.removeItem(CHAT_W_KEY);
    } catch {}
  };
  const nudge = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const cur = (document.querySelector("aside[role=dialog]") as HTMLElement | null)?.getBoundingClientRect().width || 600;
    const w = clampChatW(cur + (e.key === "ArrowLeft" ? 40 : -40));
    applyChatW(w);
    try {
      localStorage.setItem(CHAT_W_KEY, String(w));
    } catch {}
  };
  return (
    <div
      data-chat-resize
      role="separator"
      aria-orientation="vertical"
      aria-label="Cambiar el ancho del chat (arrastra, o usa las flechas; doble clic para volver al tamaño automático)"
      title="Arrastra para cambiar el ancho · doble clic: tamaño automático"
      tabIndex={0}
      onPointerDown={start}
      onDoubleClick={reset}
      onKeyDown={nudge}
      className="group absolute left-0 top-0 bottom-0 z-[45] hidden w-3 cursor-col-resize touch-none lg:block focus:outline-none"
    >
      <span className="absolute left-1 top-1/2 h-16 w-1.5 -translate-y-1/2 rounded-full bg-sky-400/0 transition group-hover:bg-sky-400/70 group-focus-visible:bg-sky-400/70 group-active:bg-sky-500" />
    </div>
  );
}

/* ------------------------------ cajón de Cinnabot ------------------------------ */
export function CinnabotDrawer({ app, open, onClose }: { app: StudyApp; open: boolean; onClose: () => void }) {
  const { saveStudySession, setActiveSessionId, setActiveTab } = useApp() as any;
  const fuentes = useFuentes();
  const key = `sophia_app_chat_${app.slug}`;
  const [messages, setMessages] = React.useState<any[]>(() => {
    try {
      // si se cerró a mitad de una respuesta, queda como terminada
      return JSON.parse(localStorage.getItem(key) || "[]").map((m: any) => (m?.streaming ? { ...m, streaming: false } : m));
    } catch {
      return [];
    }
  });
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [voice, setVoice] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const only = [app.fuente, ...(app.fuentesExtra || [])].filter(Boolean) as string[];

  React.useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(messages.slice(-40)));
    } catch {}
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, key]);
  React.useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 250);
  }, [open]);

  const send = async (text = input) => {
    const q = text.trim();
    if (!q || busy) return;
    const userMsg = { id: "m-" + Date.now(), role: "user", content: q, timestamp: now() };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setBusy(true);
    try {
      const rf = fuentes.retrieve(q, { only });
      // Pregunta amplia o búsqueda pobre → Claude lee la app completa (cabe entera en su memoria)
      const reference = rf.broad ? fuentes.fullText(only) || undefined : undefined;
      // La respuesta aparece mientras Cinnabot la escribe
      const liveId = "m-" + (Date.now() + 1);
      let shown = false;
      let provider: string | undefined;
      const showLive = (content: string, extra: any = {}) => {
        if (!shown) {
          shown = true;
          setMessages((prev) => [...prev, { id: liveId, role: "assistant", content, timestamp: now(), streaming: true, ...extra }]);
        } else setMessages((prev) => prev.map((m) => (m.id === liveId ? { ...m, content, ...extra } : m)));
      };
      const reply = await chatWithCinnabotStream(
        {
          messages: history.map((m, i) => ({ role: m.role, content: m.content, sourcesContext: i === history.length - 1 && rf.context ? rf.context : undefined })),
          topic: `${app.nombre} (${app.materia || "Medicina"})`,
          reference,
        },
        (full) => full && showLive(full),
        (meta) => (provider = meta.provider),
      );
      showLive(reply || "No pude responder ahora.", { streaming: false, provider, citations: rf.citations.length ? rf.citations : undefined, searched: rf.searched });
    } catch (e: any) {
      setMessages((prev) => [...prev.filter((m: any) => !m.streaming), { id: "m-err-" + Date.now(), role: "assistant", content: `⚠️ ${e?.message || "No se pudo consultar a Cinnabot."}`, timestamp: now() }]);
    } finally {
      setBusy(false);
    }
  };

  const continueInCinnabot = () => {
    const id = `session-app-${app.slug}-${Date.now()}`;
    saveStudySession({ id, topic: app.nombre, date: "Hoy", messages: messages.length ? messages : [{ id: "m-w", role: "assistant", content: `Sesión sobre **${app.nombre}** 🌸`, timestamp: now() }] });
    setActiveSessionId(id);
    setActiveTab("cinnabot");
  };

  React.useEffect(() => {
    document.documentElement.classList.toggle("app-chat-open", open);
    return () => document.documentElement.classList.remove("app-chat-open");
  }, [open]);
  const suggestions = ["Resúmeme lo más importante de esta app", "Hazme 3 preguntas de repaso con su respuesta", "Explícame lo más difícil con una analogía"];

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] bg-slate-900/25 backdrop-blur-[2px] md:hidden" onClick={onClose} />
          <motion.aside
            initial={{ x: "105%", opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "105%", opacity: 0.6 }}
            transition={{ duration: 0.38, ease }}
            className="fixed z-[61] right-2 left-2 bottom-2 top-[18vh] md:left-auto md:top-3 md:bottom-3 md:right-3 md:w-[var(--chat-w)] transition-[width] duration-500 ease-[cubic-bezier(.22,1,.36,1)] liquid-glass flex flex-col overflow-hidden"
            role="dialog"
            aria-label={`Cinnabot sobre ${app.nombre}`}
          >
            <ChatResizeHandle />
            {voice ? (
              <React.Suspense fallback={<ColorBurst onDone={() => {}} />}>
                <VoiceMode
                  topic={`${app.nombre} (${app.materia || "Medicina"})`}
                  focusEl={() => document.querySelector("[data-app-frame]")}
                  getContext={(q) => fuentes.retrieve(q, { only }).context || ""}
                  onExit={(turns) => {
                    setVoice(false);
                    if (turns.length)
                      setMessages((prev) => [
                        ...prev,
                        ...turns.map((t, i) => ({
                          id: `v-${Date.now()}-${i}`,
                          role: t.role,
                          content: t.role === "user" ? `🎙️ ${t.content}${t.sawScreen ? " _(viendo tu pantalla)_" : ""}` : t.content,
                          timestamp: now(),
                        })),
                      ]);
                  }}
                />
              </React.Suspense>
            ) : (
            <>
            <header className="flex items-center gap-3 px-4 py-3 border-b border-[color:var(--ink)]/10">
              <CinnabotAvatar size={42} mood={busy ? "thinking" : "idle"} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-[15px] font-bold leading-tight">Cinnabot</p>
                <p className="text-[11px] font-semibold opacity-65 truncate">
                  Preguntando sobre {app.icono} {app.nombre}
                </p>
              </div>
              <motion.button
                type="button"
                onClick={() => setVoice(true)}
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                className="relative h-9 px-3 rounded-full text-[11px] font-extrabold cursor-pointer text-white shadow-md shadow-pink-400/30 bg-[linear-gradient(120deg,#4db6f2,#b69cff,#ff8fc3)] bg-[length:200%_100%] hover:bg-right transition-[background-position] duration-500"
                title="Hablar con Cinnabot (modo voz)"
                aria-label="Hablar con Cinnabot"
              >
                <Icon name="graphic_eq" className="!text-[16px] align-middle" /> <span className="hidden sm:inline">Hablar</span>
              </motion.button>
              <button type="button" onClick={continueInCinnabot} className="glass-pill-btn h-9 px-3 rounded-full text-[11px] font-extrabold cursor-pointer" title="Abrir esta conversación en la página de Cinnabot">
                <Icon name="open_in_full" className="!text-[16px] align-middle" /> <span className="hidden sm:inline">Continuar</span>
              </button>
              <button type="button" onClick={onClose} className="glass-pill-btn w-9 h-9 rounded-full grid place-items-center cursor-pointer" aria-label="Cerrar">
                <Icon name="close" className="!text-[18px]" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
              {!messages.length && (
                <div className="text-center px-3 pt-4 space-y-4">
                  <CinnabotLogo className="w-40 mx-auto cb-float" mood="happy" />
                  <p className="font-display text-lg font-bold">¿Qué quieres saber de esta app?</p>
                  <p className="text-[12px] font-semibold opacity-65">Respondo usando su contenido y te digo de dónde saqué cada cosa.</p>
                  <div className="flex flex-col gap-2">
                    {suggestions.map((s) => (
                      <button key={s} type="button" onClick={() => send(s)} className="glass-pill-btn rounded-2xl px-3.5 py-2.5 text-[12.5px] font-bold text-left cursor-pointer">
                        ✨ {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m) => (
                <ChatMessage key={m.id} msg={m} activeQuizAnswer={{}} setActiveQuizAnswer={() => {}} revealedQuiz={{}} setRevealedQuiz={() => {}} />
              ))}
              {busy && !messages.some((m: any) => m.streaming) && (
                <div className="flex items-center gap-2 text-[12px] font-bold opacity-75 pl-1">
                  <CinnabotAvatar size={30} mood="thinking" /> Cinnabot está pensando…
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="p-3 border-t border-[color:var(--ink)]/10 flex items-end gap-2"
            >
              <textarea
                ref={inputRef}
                value={input}
                rows={1}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={`Pregunta sobre ${app.nombre}…`}
                aria-label="Pregunta para Cinnabot"
                className="input-soft flex-1 resize-none px-3.5 py-3 text-[13px] font-semibold max-h-32"
              />
              <button type="submit" disabled={!input.trim() || busy} className="h-11 w-11 shrink-0 rounded-2xl grid place-items-center text-white bg-gradient-to-br from-[#4db6f2] to-[#ff8fc3] disabled:opacity-45 cursor-pointer shadow-md" aria-label="Enviar">
                <Icon name="send" className="!text-[20px]" />
              </button>
            </form>
            </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------ visor de una app ------------------------------ */
function AppViewer({ app }: { app: StudyApp }) {
  const { openApp } = useApp() as any;
  const [loaded, setLoaded] = React.useState(false);
  const [drawer, setDrawer] = React.useState(() => {
    try {
      const want = sessionStorage.getItem("sophia_open_cinnabot_app") === app.slug;
      sessionStorage.removeItem("sophia_open_cinnabot_app");
      return want;
    } catch {
      return false;
    }
  });
  const [full, setFull] = React.useState(false);
  const frameRef = React.useRef<HTMLIFrameElement>(null);
  // Enlaces de Cinnabot (por ejemplo desde Discord): /apps/<app>?ir=Sección|Capítulo abre la app justo en esa parte
  React.useEffect(() => {
    if (!loaded) return;
    const params = new URLSearchParams(location.search);
    const ir = params.get("ir");
    if (!ir) return;
    const partes = ir.split("|").map((x) => x.trim()).filter(Boolean).slice(0, 4);
    const id = `ir-${Date.now()}`;
    let acked = false,
      n = 0;
    const onMsg = (e: MessageEvent) => {
      if (e.source === frameRef.current?.contentWindow && e.data?.type === "cinnabot:ir:ok" && e.data.id === id) acked = true;
    };
    window.addEventListener("message", onMsg);
    const send = () => {
      if (acked || n++ > 12) return window.removeEventListener("message", onMsg);
      frameRef.current?.contentWindow?.postMessage({ type: "cinnabot:ir", partes, resumen: params.get("resumen") === "1", id }, "*");
      setTimeout(send, 800);
    };
    const t = setTimeout(send, 600);
    params.delete("ir");
    params.delete("resumen");
    try {
      history.replaceState(history.state, "", location.pathname + (params.toString() ? `?${params}` : ""));
    } catch {}
    return () => {
      clearTimeout(t);
      window.removeEventListener("message", onMsg);
    };
  }, [loaded]);
  React.useEffect(() => {
    document.documentElement.classList.toggle("focus-mode", full);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    if (full) window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("focus-mode");
    };
  }, [full]);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className={full ? "space-y-2" : "space-y-3"}>
      <motion.div layout className={`liquid-glass flex items-center gap-2.5 ${full ? "px-2.5 py-1.5" : "px-3 py-2.5"}`}>
        <button type="button" onClick={() => openApp(null)} className="glass-pill-btn h-10 px-3.5 rounded-full text-[12px] font-extrabold flex items-center gap-1.5 cursor-pointer" aria-label="Volver a Apps">
          <Icon name="arrow_back" className="!text-[18px]" /> <span className="hidden sm:inline">Apps</span>
        </button>
        <span className="w-10 h-10 rounded-2xl grid place-items-center text-xl shrink-0" style={{ background: `color-mix(in srgb, ${app.color} 26%, transparent)` }} aria-hidden>
          {app.icono}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[15px] sm:text-base font-bold leading-tight truncate">{app.nombre}</h2>
          <p className="text-[11px] font-semibold opacity-60 truncate">{app.materia || "Estudio"} · /apps/{app.slug}</p>
        </div>
        <button type="button" onClick={() => setFull((f) => !f)} className="glass-pill-btn w-10 h-10 rounded-full grid place-items-center cursor-pointer" title={full ? "Salir de pantalla completa" : "Pantalla completa"} aria-pressed={full}>
          <Icon name={full ? "close_fullscreen" : "open_in_full"} className="!text-[18px]" />
        </button>
        <a href={appUrl(app.slug)} target="_blank" rel="noreferrer" className="glass-pill-btn w-10 h-10 rounded-full grid place-items-center" title="Abrir en una pestaña nueva">
          <Icon name="open_in_new" className="!text-[18px]" />
        </a>
      </motion.div>

      <motion.div
        layout
        transition={{ duration: 0.5, ease }}
        className="relative liquid-glass overflow-hidden p-0"
        style={{ height: full ? "calc(100dvh - 88px)" : "calc(100dvh - 190px)", minHeight: 420 }}
      >
        {!loaded && (
          <div className="absolute inset-0 grid place-items-center z-[1]">
            <div className="text-center space-y-3">
              <CinnabotLogo className="w-36 mx-auto cb-float" mood="thinking" />
              <p className="text-[13px] font-bold opacity-70">Abriendo {app.nombre}…</p>
            </div>
          </div>
        )}
        <iframe
          data-app-frame
          ref={frameRef}
          key={app.slug}
          src={appUrl(app.slug)}
          title={app.nombre}
          onLoad={() => setLoaded(true)}
          className={`w-full h-full border-0 rounded-[inherit] bg-white transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
          allow="fullscreen; clipboard-write"
          allowFullScreen
        />
      </motion.div>

      {/* Botón de Cinnabot encima de cada app */}
      <motion.button
        type="button"
        onClick={() => setDrawer(true)}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        className={`fixed z-[55] right-4 bottom-24 md:bottom-6 flex items-center gap-2 rounded-full liquid-glass shadow-xl cursor-pointer ${full ? "p-1.5" : "pl-1.5 pr-4 py-1.5"}`}
        title="Preguntar a Cinnabot"
        aria-label={`Preguntar a Cinnabot sobre ${app.nombre}`}
      >
        <CinnabotAvatar size={44} mood="happy" />
        {!full && <span className="text-[12.5px] font-extrabold">Preguntar a Cinnabot</span>}
      </motion.button>
      <CinnabotDrawer app={app} open={drawer} onClose={() => setDrawer(false)} />
    </motion.div>
  );
}

/* ------------------------------ catálogo ------------------------------ */
export const AppsSection = () => {
  const { appSlug, openApp } = useApp() as any;
  const { apps, error, reload } = useCatalog();
  const [q, setQ] = React.useState("");

  if (appSlug === DOCS_SLUG)
    return (
      <React.Suspense fallback={<div className="skeleton h-[60vh] w-full" aria-busy="true" />}>
        <BibliotecaDocs onBack={() => openApp(null)} />
      </React.Suspense>
    );
  if (appSlug) {
    const app = apps?.find((a) => a.slug === appSlug);
    if (app) return <AppViewer app={app} />;
    if (!apps && !error) return <div className="skeleton h-[60vh] w-full" aria-busy="true" />;
  }

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const list = (apps || []).filter((a) => !q || norm(`${a.nombre} ${a.materia} ${a.descripcion}`).includes(norm(q)));

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="space-y-6">
      <div className="liquid-glass relative overflow-hidden px-5 py-6 sm:px-7" style={{ isolation: "isolate" }}>
        <div className="lib-aurora" aria-hidden />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-5 justify-between">
          <div className="max-w-xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] opacity-60">Tus páginas de estudio</p>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              <span className="lib-gradient-text">Apps</span> ✨
            </h1>
            <p className="text-[13px] font-semibold opacity-70 mt-1">
              Ábrelas aquí mismo y, en cada una, pregúntale a Cinnabot sobre lo que estás viendo. En el chat también puedes escribir <b>@</b> y elegir una app.
            </p>
          </div>
          <CinnabotLogo className="w-44 sm:w-52 shrink-0 cb-float self-center" mood="happy" />
        </div>
        <div className="relative mt-5 max-w-md">
          <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 opacity-50" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar una app…" aria-label="Buscar una app" className="input-soft w-full pl-12 pr-4 py-3 min-h-[48px] text-[14px] font-semibold" />
        </div>
      </div>

      {error && (
        <div className="materia-card p-6 space-y-3" role="alert">
          <p className="font-display text-lg font-bold">☁️ Las apps todavía no están publicadas</p>
          <p className="text-[13px] font-semibold opacity-75">
            El portal las busca en <code className="font-bold">{APPS_ORIGIN}</code> y no respondió ({error}). Falta crear el proyecto en Cloudflare Pages (gratis): los pasos están en <code>APPS.md</code>, dentro del proyecto.
          </p>
          <button type="button" onClick={reload} className="glass-pill-btn rounded-full px-4 py-2 text-[12.5px] font-extrabold cursor-pointer">
            Reintentar
          </button>
        </div>
      )}

      {!apps && !error && (
        <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="materia-card p-5 space-y-3">
              <div className="skeleton h-14 w-14 rounded-2xl" />
              <div className="skeleton h-5 w-3/4" />
              <div className="skeleton h-3 w-full" />
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))]">
        {(!q || norm("biblioteca documentos pdf archivos").includes(norm(q))) && (
          <motion.article
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease }}
            className="materia-card p-5 flex flex-col gap-3 cursor-pointer group"
            onClick={() => openApp(DOCS_SLUG)}
            role="link"
            tabIndex={0}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), openApp(DOCS_SLUG))}
            aria-label="Abrir la Biblioteca de documentos"
          >
            <div className="flex items-start gap-3">
              <span className="w-14 h-14 rounded-2xl grid place-items-center text-3xl shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" style={{ background: "linear-gradient(140deg, #fde2f0, #dbeefe)" }} aria-hidden>
                📚
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[16px] font-bold leading-snug">Biblioteca de documentos</h3>
                <span className="inline-block mt-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold border border-pink-300/60 bg-pink-100/50 dark:bg-pink-400/10">PDF · Discord</span>
              </div>
            </div>
            <p className="text-[12.5px] font-medium opacity-75 leading-relaxed flex-1">Tus PDF, imágenes y resúmenes en un solo lugar. Se llena también desde Discord con /guardar, y Cinnabot te los manda con /archivo.</p>
            <div className="flex items-center gap-2 pt-2 border-t border-[color:var(--ink)]/10">
              <span className="text-[12px] font-extrabold text-sky-700 dark:text-sky-200 flex items-center gap-1">
                Abrir <Icon name="arrow_forward" className="!text-[16px] transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </motion.article>
        )}
        {list.map((a, i) => (
          <motion.article
            key={a.slug}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: Math.min(i, 8) * 0.05, ease }}
            className="materia-card p-5 flex flex-col gap-3 cursor-pointer group"
            onClick={() => openApp(a.slug)}
            role="link"
            tabIndex={0}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), openApp(a.slug))}
            aria-label={`Abrir ${a.nombre}`}
          >
            <div className="flex items-start gap-3">
              <span
                className="w-14 h-14 rounded-2xl grid place-items-center text-3xl shrink-0 shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
                style={{ background: `linear-gradient(140deg, color-mix(in srgb, ${a.color} 40%, white), color-mix(in srgb, ${a.color} 14%, transparent))` }}
                aria-hidden
              >
                {a.icono}
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[16px] font-bold leading-snug">{a.nombre}</h3>
                {a.materia && (
                  <span className="inline-block mt-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold border" style={{ borderColor: `color-mix(in srgb, ${a.color} 55%, transparent)`, background: `color-mix(in srgb, ${a.color} 14%, transparent)` }}>
                    {a.materia}
                  </span>
                )}
              </div>
            </div>
            <p className="text-[12.5px] font-medium opacity-75 leading-relaxed flex-1">{a.descripcion}</p>
            <div className="flex items-center gap-2 pt-2 border-t border-[color:var(--ink)]/10">
              <span className="text-[12px] font-extrabold text-sky-700 dark:text-sky-200 flex items-center gap-1">
                Abrir <Icon name="arrow_forward" className="!text-[16px] transition-transform group-hover:translate-x-1" />
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  try {
                    sessionStorage.setItem("sophia_open_cinnabot_app", a.slug);
                  } catch {}
                  openApp(a.slug);
                }}
                className="ml-auto glass-pill-btn rounded-full pl-1 pr-3 py-1 text-[11.5px] font-extrabold flex items-center gap-1.5 cursor-pointer"
                title={`Preguntar a Cinnabot sobre ${a.nombre}`}
              >
                <CinnabotAvatar size={26} /> Preguntar
              </button>
            </div>
          </motion.article>
        ))}
      </div>
      {apps && !list.length && <p className="text-center text-[13px] font-semibold opacity-60">No encontré apps con «{q}».</p>}
    </motion.div>
  );
};

export default AppsSection;
