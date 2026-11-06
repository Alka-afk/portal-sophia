import React from "react";
import { AnimatePresence, motion } from "motion/react";

/**
 * Avisa cuando se publicó una versión nueva del portal (Netlify) mientras la página está abierta.
 * Compara el archivo principal (/assets/index-XXXX.js) de la página abierta con el publicado.
 */
const mainScript = (html: string) => /\/assets\/index-[\w-]+\.js/.exec(html)?.[0] || "";

export default function UpdateBanner() {
  const [nueva, setNueva] = React.useState(false);
  React.useEffect(() => {
    const actual = mainScript(document.documentElement.outerHTML);
    if (!actual) return; // modo desarrollo (npm run dev)
    let stop = false;
    const check = async () => {
      if (stop || document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/?v=${Date.now()}`, { cache: "no-store" });
        const publicado = mainScript(await r.text());
        if (publicado && publicado !== actual) setNueva(true);
      } catch {
        /* sin internet: se revisa después */
      }
    };
    const iv = setInterval(check, 180000);
    document.addEventListener("visibilitychange", check);
    const t = setTimeout(check, 15000);
    return () => {
      stop = true;
      clearInterval(iv);
      clearTimeout(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return (
    <AnimatePresence>
      {nueva && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className="fixed left-1/2 top-3 z-[90] -translate-x-1/2 liquid-glass flex items-center gap-3 rounded-full px-4 py-2 shadow-xl"
          role="status"
        >
          <span className="text-sm font-bold text-[color:var(--ink)]">✨ Hay una versión nueva del portal</span>
          <button
            type="button"
            onClick={() => location.reload()}
            className="cursor-pointer rounded-full bg-gradient-to-r from-sky-400 to-violet-400 px-3.5 py-1.5 text-xs font-black text-white shadow"
          >
            Actualizar
          </button>
          <button type="button" onClick={() => setNueva(false)} className="cursor-pointer text-xs font-bold text-[color:var(--ink)]/50" aria-label="Cerrar aviso">
            ✕
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
