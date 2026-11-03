// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { motion } from "motion/react";

export const HorarioHtmlView = ({ onBack }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.98 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.98 }}
    className="w-full flex flex-col space-y-3 pb-8"
  >
    <div className="flex items-center justify-between bg-[color:var(--b-white)]/90 dark:bg-[color:var(--b-slate-800)]/90 backdrop-blur-md px-5 py-3 rounded-2xl border-2 border-[color:var(--o-xbae6fd)] shadow-md">
      <button
        onClick={onBack}
        className="px-4 py-2 rounded-xl bg-gradient-to-r from-[var(--b-x0284c7)] to-[var(--b-x0369a1)] text-white font-black text-xs sm:text-sm shadow-md hover:scale-105 transition-all flex items-center gap-1.5 cursor-pointer"
      >
        <span className="material-symbols-outlined text-sm font-bold">arrow_back</span>
        <span>← Volver a Horario Escolar</span>
      </button>
      <div className="flex items-center gap-2">
        <span className="text-xs font-black text-[color:var(--t-x0369a1)] dark:text-[color:var(--t-sky-300)]">Vista: Horario Escolar (horario.html)</span>
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[color:var(--b-xf0f9ff)] text-[color:var(--t-x0284c7)] font-bold border border-[color:var(--o-xbae6fd)]">
          Original
        </span>
      </div>
    </div>
    <div className="w-full rounded-[32px] overflow-hidden border-4 border-[color:var(--o-xbae6fd)] shadow-2xl bg-[color:var(--b-xeaf6ff)] min-h-[85vh]">
      <iframe
        src="/horario.html"
        title="Horario sophh :)"
        className="w-full h-[85vh] border-0"
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
      />
    </div>
  </motion.div>
);
