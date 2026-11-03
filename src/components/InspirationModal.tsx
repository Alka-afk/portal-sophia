// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { useApp } from "../context/AppContext";

export const InspirationModal = () => {
  const {
    isInspirationOpen,
    setIsInspirationOpen,
    currentInspiration,
    getRandomInspiration,
    triggerCelebration,
  } = useApp();
  return isInspirationOpen ? (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="liquid-glass max-w-md w-full p-6 sm:p-8 space-y-6 text-center relative rounded-[32px] bg-[color:var(--b-white)]/90 backdrop-blur-3xl shadow-2xl border border-[color:var(--o-white)]/90"
        >
          <button
            onClick={() => setIsInspirationOpen(false)}
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-[color:var(--b-white)]/80 text-[color:var(--t-slate-700)] hover:bg-[color:var(--b-white)] flex items-center justify-center transition-all cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
          >
            <span className="material-symbols-outlined text-sm font-bold">close</span>
          </button>
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-[var(--b-pink-200)] to-[var(--b-sky-200)] mx-auto flex items-center justify-center text-2xl shadow-md float-animation border border-[color:var(--o-white)]">
            🌸
          </div>
          <div>
            <span className="text-xs font-black uppercase text-[color:var(--t-xec4899)] tracking-wider block" />
            <h3 className="font-display text-xl font-bold text-[color:var(--t-slate-700)] mt-1">:)</h3>
          </div>
          <div className="p-5 rounded-2xl bg-[color:var(--b-white)]/60 backdrop-blur-sm border border-[color:var(--o-white)] shadow-2xs">
            <p className="text-sm sm:text-base font-semibold text-[color:var(--t-slate-700)] leading-relaxed italic">{currentInspiration}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => {
                (getRandomInspiration(), triggerCelebration());
              }}
              className="w-1/2 py-2.5 rounded-full glass-pill-btn text-[color:var(--t-x0284c7)] font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">cached</span>
              <span>no te amo!</span>
            </button>
            <button
              onClick={() => setIsInspirationOpen(false)}
              className="w-1/2 py-2.5 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white font-black text-xs shadow-md shadow-sky-400/25 cursor-pointer border border-[color:var(--o-white)]/60"
            >
              ¡A darlo todo! ✨
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  ) : null;
};
