// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { motion } from "motion/react";

export const SemestreHtmlView = ({ onBack }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.98 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.98 }}
    className="w-full flex flex-col space-y-3 pb-8"
  >
    <div className="flex items-center justify-between bg-[color:var(--b-white)]/90 backdrop-blur-md px-5 py-3 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] shadow-md">
      <button
        onClick={onBack}
        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[var(--b-x0284c7)] to-[var(--b-x0369a1)] text-white font-black text-xs sm:text-sm shadow-md hover:scale-105 transition-all flex items-center gap-1.5 cursor-pointer"
      >
        <span className="material-symbols-outlined text-sm font-bold">arrow_back</span>
        <span>← Volver a Calculadora de Notas</span>
      </button>
      <div className="flex items-center gap-2">
        <span className="text-xs font-black text-[color:var(--t-x0369a1)]">Vista: Semestre Sophiaa (semestre.html)</span>
        <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[color:var(--b-xfdf2f8)] text-[color:var(--t-xdb2777)] font-extrabold border border-[color:var(--o-xfbcfe8)]">
          semestre.html 🌸
        </span>
      </div>
    </div>
    <div className="w-full rounded-[32px] overflow-hidden border-4 border-[color:var(--o-xbae6fd)] shadow-2xl bg-[color:var(--b-xe0f2fe)] min-h-[88vh]">
      <iframe
        src="/semestre.html"
        title="Semestre Sophiaa - Notas"
        className="w-full h-[88vh] border-0"
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
      />
    </div>
  </motion.div>
);
