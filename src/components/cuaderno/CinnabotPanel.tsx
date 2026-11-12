/** Cinnabot dentro del apunte: lee lo que escribiste (texto y letra a mano) y responde tus preguntas. */
import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { chatWithCinnabotStream } from "../../lib/geminiClient";
import { Icon } from "./Dialogos";

export interface NoteContext {
  titulo: string;
  materia: string;
  texto: string; // texto escrito, página por página
  tinta: string; // PNG (data URL) con lo escrito a mano, o ""
}
interface Msg {
  role: "user" | "model";
  content: string;
}
const SUGERENCIAS = ["Resúmeme este apunte", "Hazme 5 preguntas para estudiarlo", "¿Qué me falta o está incompleto?", "Explícame la parte más difícil"];
const clean = (t: string) => t.replace(/```mermaid[\s\S]*?```/g, "").replace(/^\s*(IMAGEN|DIAGRAMA)\s*:.*$/gim, "").trim();

export function CinnabotPanel({ ctx, onClose, onPegar }: { ctx: () => NoteContext; onClose: () => void; onPegar: (texto: string) => void }) {
  const [msgs, setMsgs] = React.useState<Msg[]>([]);
  const [live, setLive] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [error, setError] = React.useState("");
  const list = React.useRef<HTMLDivElement>(null);
  const snap = React.useRef<NoteContext | null>(null);

  React.useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, live]);

  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setQ("");
    setError("");
    // el apunte se lee al hacer la primera pregunta (y se vuelve a leer si después lo cambiaste)
    const c = ctx();
    const changed = !snap.current || snap.current.texto !== c.texto || snap.current.tinta !== c.tinta;
    snap.current = c;
    const next: Msg[] = [...msgs, { role: "user", content: t }];
    setMsgs(next);
    setBusy(true);
    setLive("");
    const intro = `Te muestro mi apunte «${c.titulo}» de ${c.materia}.${c.tinta ? " La imagen adjunta es lo que escribí a mano con lápiz (léela con cuidado)." : ""} Responde basándote en mi apunte; si algo no está en él, dilo y complétalo con conocimiento médico.`;
    try {
      const full = await chatWithCinnabotStream(
        {
          topic: `Apunte «${c.titulo}» (${c.materia})`,
          reference: c.texto ? `[TEXTO ESCRITO EN EL APUNTE]\n${c.texto}` : undefined,
          messages: next.map((m, i) => {
            const last = i === next.length - 1;
            const base: any = { role: m.role, content: last && changed ? `${intro}\n\n${m.content}` : m.content };
            if (last && changed && c.tinta) {
              base.imageBase64 = c.tinta;
              base.imageMime = "image/png";
            }
            return base;
          }),
        },
        (s) => setLive(s),
      );
      setMsgs([...next, { role: "model", content: clean(full) }]);
    } catch (e: any) {
      setError(e?.message || "Cinnabot no pudo responder ahora.");
      setMsgs(msgs);
      setQ(t);
    } finally {
      setBusy(false);
      setLive("");
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-100" data-cinnabot-panel>
      <div className="flex items-center gap-2 border-b border-slate-200/70 px-3 py-2.5 dark:border-white/10">
        <span className="text-xl" aria-hidden>
          🐾
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[15px] font-bold leading-tight">Pregúntale a Cinnabot</p>
          <p className="text-[11px] font-semibold opacity-55">Lee lo que escribiste en este apunte (también tu letra a mano)</p>
        </div>
        {msgs.length > 0 && (
          <button type="button" onClick={() => (setMsgs([]), (snap.current = null))} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10" title="Empezar de nuevo" aria-label="Empezar de nuevo">
            <Icon name="restart_alt" className="!text-[18px]" />
          </button>
        )}
        <button type="button" onClick={onClose} className="grid h-8 w-8 cursor-pointer place-items-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Cerrar Cinnabot">
          <Icon name="close" className="!text-[19px]" />
        </button>
      </div>
      <div ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
        {!msgs.length && (
          <div className="space-y-2 pt-2">
            <p className="text-[12.5px] font-semibold opacity-70">¿Qué quieres saber de este apunte?</p>
            {SUGERENCIAS.map((s) => (
              <button key={s} type="button" onClick={() => ask(s)} className="block w-full cursor-pointer rounded-2xl bg-sky-50 px-3.5 py-2.5 text-left text-[13px] font-bold text-sky-800 hover:bg-sky-100 dark:bg-sky-400/10 dark:text-sky-100">
                {s}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-8 rounded-2xl rounded-br-md bg-gradient-to-r from-sky-400 to-pink-400 px-3.5 py-2 text-[13px] font-bold text-white">
              {m.content}
            </div>
          ) : (
            <div key={i} className="group" data-respuesta>
              <div className="prose prose-sm prose-slate max-w-none rounded-2xl rounded-bl-md bg-slate-50 px-3.5 py-2.5 text-[13px] dark:prose-invert dark:bg-white/5">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
              </div>
              <button type="button" onClick={() => onPegar(m.content)} className="mt-1 flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-extrabold text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-white/10">
                <Icon name="note_add" className="!text-[15px]" /> Pegar en el apunte
              </button>
            </div>
          ),
        )}
        {busy && (
          <div className="prose prose-sm prose-slate max-w-none rounded-2xl rounded-bl-md bg-slate-50 px-3.5 py-2.5 text-[13px] dark:prose-invert dark:bg-white/5">
            {live ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{clean(live)}</ReactMarkdown> : <span className="animate-pulse font-bold opacity-60">Cinnabot está leyendo tu apunte…</span>}
          </div>
        )}
        {error && <p className="rounded-2xl bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-bold text-rose-600">{error}</p>}
      </div>
      <form
        className="flex gap-2 border-t border-slate-200/70 p-2.5 dark:border-white/10"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pregunta sobre tu apunte…" className="input-soft min-w-0 flex-1 px-3.5 py-2.5 text-[13.5px] font-semibold" aria-label="Pregunta para Cinnabot" />
        <button disabled={busy || !q.trim()} className="grid h-11 w-11 cursor-pointer place-items-center rounded-2xl bg-sky-500 text-white disabled:opacity-40" aria-label="Preguntar">
          <Icon name="send" className="!text-[19px]" />
        </button>
      </form>
    </div>
  );
}

export default CinnabotPanel;
