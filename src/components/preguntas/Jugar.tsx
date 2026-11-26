/**
 * Jugar un banco: la plantilla del Banco de Fisiopatología (public/preguntas/jugar.html) en un marco.
 * El portal le pasa las preguntas y guarda cada respuesta en la nube (así Cinnabot sabe cómo le va a Sophia).
 */
import React from "react";
import { guardarRespuestas, type Banco, type Respuesta } from "../../shared/preguntas";
import { Icon } from "../cuaderno/Dialogos";

export default function Jugar({ banco, onSalir, onEditar }: { banco: Banco; onSalir: () => void; onEditar: () => void }) {
  const ref = React.useRef<HTMLIFrameElement>(null);
  const cola = React.useRef<Respuesta[]>([]);
  const timer = React.useRef<number | undefined>(undefined);
  const [guardadas, setGuardadas] = React.useState(0);
  const [pantalla, setPantalla] = React.useState(false);

  const vaciar = React.useCallback(async () => {
    clearTimeout(timer.current);
    const lote = cola.current.splice(0);
    if (!lote.length) return;
    try {
      await guardarRespuestas(lote);
      setGuardadas((n) => n + lote.length);
    } catch {
      cola.current.unshift(...lote); // se reintenta en la próxima
      timer.current = window.setTimeout(vaciar, 15_000);
    }
  }, []);

  React.useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== ref.current?.contentWindow) return;
      const d = ev.data || {};
      if (d.type === "preguntas:listo") {
        ref.current?.contentWindow?.postMessage({ type: "preguntas:banco", banco: { ...banco, dark: document.documentElement.classList.contains("dark") } }, "*");
      } else if (d.type === "preguntas:respuesta" && d.banco === banco.id) {
        // en el repaso inteligente, la respuesta cuenta para la pregunta original de su banco
        const orig = banco.repaso?.[String(d.n)];
        cola.current.push({ b: orig?.b || banco.id, n: orig ? orig.n : Number(d.n), t: String(d.t || ""), ok: !!d.ok, pista: !!d.pista, f: new Date().toISOString() });
        clearTimeout(timer.current);
        timer.current = window.setTimeout(vaciar, 2500);
      } else if (d.type === "preguntas:fin") vaciar();
    };
    const onHide = () => document.visibilityState === "hidden" && vaciar();
    window.addEventListener("message", onMsg);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("message", onMsg);
      document.removeEventListener("visibilitychange", onHide);
      vaciar();
    };
  }, [banco, vaciar]);

  return (
    <div className={pantalla ? "fixed inset-0 z-[80] flex flex-col bg-[var(--page-bg,#eef3fa)] p-2 dark:bg-slate-950" : "space-y-3"} data-jugar>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onSalir} className="glass-pill-btn flex cursor-pointer items-center gap-1 rounded-full px-4 py-2 text-[12.5px] font-extrabold">
          <Icon name="arrow_back" className="!text-[17px]" /> Bancos
        </button>
        <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold opacity-70">
          {banco.icono} {banco.titulo}
          {guardadas > 0 && <span className="ml-2 text-[11.5px] font-bold text-emerald-600 dark:text-emerald-300">· ☁️ {guardadas} respuestas guardadas</span>}
        </span>
        {!banco.repaso && (
          <button type="button" onClick={onEditar} className="glass-pill-btn flex cursor-pointer items-center gap-1 rounded-full px-3.5 py-2 text-[12px] font-extrabold" title="Revisar o corregir preguntas">
            <Icon name="edit" className="!text-[16px]" /> Revisar
          </button>
        )}
        <button type="button" onClick={() => setPantalla(!pantalla)} className="glass-pill-btn grid h-9 w-9 cursor-pointer place-items-center rounded-full" aria-label={pantalla ? "Salir de pantalla completa" : "Pantalla completa"}>
          <Icon name={pantalla ? "close_fullscreen" : "open_in_full"} className="!text-[18px]" />
        </button>
      </div>
      <iframe
        ref={ref}
        src="/preguntas/jugar.html"
        title={banco.titulo}
        className={`w-full rounded-3xl border border-white/60 bg-transparent shadow-lg dark:border-white/10 ${pantalla ? "min-h-0 flex-1" : "h-[calc(100vh-190px)] min-h-[560px]"}`}
      />
    </div>
  );
}
