import React, { useEffect, useState } from "react";
import {
  getGeminiKey,
  getGroqKey,
  getOpenRouterKey,
  resetServerProbe,
  serverAvailable,
  setGeminiKey,
  setGroqKey,
  setOpenRouterKey,
  verifyBrowserKeys,
} from "../lib/geminiClient";
import { toast } from "../lib/toast";
import { useApp } from "../context/AppContext";

const FIELDS = [
  {
    id: "groq",
    label: "Groq (recomendada)",
    badge: "Rápida · sin tarjeta",
    placeholder: "gsk_...",
    link: "https://console.groq.com/keys",
    linkText: "Obtener key gratis en Groq",
    help: "Se usa primero para chat, flashcards, quiz y traducciones. No entrena con tus datos.",
    get: getGroqKey,
    set: setGroqKey,
  },
  {
    id: "gemini",
    label: "Google Gemini",
    badge: "PDFs e imágenes grandes",
    placeholder: "AIzaSy...",
    link: "https://aistudio.google.com/app/apikey",
    linkText: "Obtener key gratis en Google AI Studio",
    help: "Lee PDFs, documentos largos e imágenes grandes. En el plan gratis Google puede usar los datos para mejorar sus productos.",
    get: getGeminiKey,
    set: setGeminiKey,
  },
  {
    id: "openrouter",
    label: "OpenRouter (respaldo)",
    badge: "Último recurso",
    placeholder: "sk-or-...",
    link: "https://openrouter.ai/keys",
    linkText: "Obtener key gratis en OpenRouter",
    help: "Modelos gratuitos de respaldo (~50 pedidos al día).",
    get: getOpenRouterKey,
    set: setOpenRouterKey,
  },
];

/** Tarjeta de Mi Perfil: configura tus IAs gratuitas (se guardan solo en este navegador). */
export const AiSettingsCard: React.FC = () => {
  const { triggerCelebration } = useApp();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(FIELDS.map((f) => [f.id, f.get()])));
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<{ provider: string; ok: boolean; message: string }[]>([]);
  const [server, setServer] = useState<boolean | null>(null);

  useEffect(() => {
    serverAvailable().then(setServer);
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    FIELDS.forEach((f) => f.set(values[f.id] || ""));
    resetServerProbe();
    setBusy(true);
    setResults([]);
    const res = await verifyBrowserKeys();
    setResults(res);
    setBusy(false);
    if (!res.length) toast.info("Guardado. Agrega al menos una key para usar la IA sin servidor.");
    else if (res.every((r) => r.ok)) {
      toast.success("¡Keys guardadas y funcionando! ✨");
      triggerCelebration();
    } else toast.error("Alguna key no funcionó. Revisa los detalles debajo.");
  };

  return (
    <section className="liquid-glass p-6 sm:p-8 no-print">
      <div className="flex flex-col gap-3 border-b border-black/5 dark:border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-pink-400/15 text-pink-500">
            <span className="material-symbols-outlined text-2xl">psychology</span>
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase text-[color:var(--ink)]/50">Inteligencia Artificial</span>
            <h3 className="font-display text-xl font-bold text-[color:var(--accent)]">IAs gratuitas de bajo consumo</h3>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-black ${
            server ? "border-emerald-300/60 bg-emerald-400/10 text-emerald-600 dark:text-emerald-300" : "border-amber-300/60 bg-amber-400/10 text-amber-600 dark:text-amber-300"
          }`}
          title={server ? "El servidor del portal responde: usa las keys del servidor." : "Sin servidor: la IA funcionará con las keys de este navegador."}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${server ? "bg-emerald-500" : "bg-amber-500"}`} />
          {server === null ? "Comprobando…" : server ? "Servidor del portal conectado" : "Sin servidor · modo navegador"}
        </span>
      </div>

      <p className="mt-3 text-xs font-semibold leading-relaxed text-[color:var(--ink)]/65">
        Cinnabot, los apuntes con IA, flashcards y exámenes usan primero <strong>Groq</strong>, luego <strong>Gemini</strong> y por último <strong>OpenRouter</strong>. Si una se queda sin cuota, pasa sola a la
        siguiente. Tus keys se guardan <strong>solo en este navegador</strong>; nunca se publican con el sitio.
      </p>

      <form onSubmit={save} className="mt-4 space-y-4">
        {FIELDS.map((f) => (
          <div key={f.id}>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <label htmlFor={`key-${f.id}`} className="text-xs font-black text-[color:var(--accent)]">
                {f.label}
              </label>
              <span className="rounded-full bg-[color:var(--accent)]/12 px-2 py-0.5 text-[10px] font-extrabold text-[color:var(--accent)]">{f.badge}</span>
              {results.find((r) => r.provider.toLowerCase() === f.id) && (
                <span className={`text-[11px] font-black ${results.find((r) => r.provider.toLowerCase() === f.id)!.ok ? "text-emerald-500" : "text-rose-500"}`}>
                  {results.find((r) => r.provider.toLowerCase() === f.id)!.message}
                </span>
              )}
            </div>
            <input
              id={`key-${f.id}`}
              type={show ? "text" : "password"}
              autoComplete="off"
              spellCheck={false}
              value={values[f.id]}
              onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
              placeholder={f.placeholder}
              className="input-soft w-full px-4 py-2.5 text-xs font-bold"
            />
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[color:var(--ink)]/55">{f.help}</span>
              <a href={f.link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[11px] font-extrabold text-[color:var(--accent)] hover:underline">
                🔑 {f.linkText}
                <span className="material-symbols-outlined text-xs">open_in_new</span>
              </a>
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[color:var(--ink)]/70">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-sky-500" />
            Mostrar keys
          </label>
          <button
            type="submit"
            disabled={busy}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-sky-500/25 transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-60"
          >
            <span className={`material-symbols-outlined text-base ${busy ? "animate-spin" : ""}`}>{busy ? "sync" : "save"}</span>
            {busy ? "Verificando…" : "Guardar y probar"}
          </button>
        </div>
      </form>
    </section>
  );
};
