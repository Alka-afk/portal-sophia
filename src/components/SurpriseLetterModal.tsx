// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import React from "react";
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { markLetterRead } from "../lib/cartas";
import { celebrateWithHearts } from "../lib/effects";

export const SurpriseLetterModal = ({ message, isOpen, onClose }) => {
  const r = React.useRef(null),
    [i, a] = React.useState(true);
  return (
    React.useEffect(() => {
      if (isOpen && message) {
        a(true);
        const s = setTimeout(() => {
          a(false);
        }, 700);
        return (
          r.current !== message.id &&
            ((r.current = message.id), celebrateWithHearts(message.celebrationType), message.read || markLetterRead(message.id)),
          () => clearTimeout(s)
        );
      }
    }, [isOpen, message == null ? void 0 : message.id]),
    !isOpen || !message ? null : (
      <AnimatePresence>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md overflow-hidden">
          <div className="absolute w-96 h-96 bg-gradient-to-tr from-[var(--b-pink-400)]/30 via-[var(--b-rose-300)]/20 to-[var(--b-sky-300)]/30 rounded-full blur-3xl pointer-events-none animate-pulse" />
          <motion.div
            initial={{ scale: 0.2, opacity: 0, y: 60, rotate: -6 }}
            animate={{ scale: 1, opacity: 1, y: 0, rotate: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 40 }}
            transition={{ type: "spring", damping: 20, stiffness: 260 }}
            className="liquid-glass max-w-lg w-full p-6 sm:p-8 space-y-5 text-center relative rounded-[36px] bg-[color:var(--b-white)]/95 backdrop-blur-3xl shadow-[0_25px_70px_rgba(244,63,94,0.25)] border-2 border-[color:var(--o-pink-200)]/90 z-10"
          >
            <button
              onClick={onClose}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-[color:var(--b-white)]/80 text-[color:var(--t-slate-500)] hover:text-[color:var(--t-slate-800)] hover:bg-[color:var(--b-white)] flex items-center justify-center transition-all cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
              title="Cerrar carta"
            >
              <span className="material-symbols-outlined text-sm font-bold">close</span>
            </button>
            <motion.div
              initial={{ scale: 0.5, y: -20 }}
              animate={{ scale: [0.5, 1.2, 1], y: 0 }}
              transition={{ delay: 0.15, duration: 0.6, type: "spring" }}
              className="relative mx-auto w-22 h-22"
            >
              <div className="w-22 h-22 rounded-3xl bg-gradient-to-tr from-[var(--b-pink-300)] via-[var(--b-rose-200)] to-[var(--b-sky-200)] mx-auto flex items-center justify-center text-4xl shadow-lg shadow-pink-300/40 float-animation border-2 border-[color:var(--o-white)]">
                {message.emoji || "\u{1F48C}"}
              </div>
              <span className="absolute -top-1 -right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[color:var(--b-rose-400)] opacity-75" />
                <span className="relative inline-flex rounded-full h-4 w-4 bg-[color:var(--b-rose-500)]" />
              </span>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="space-y-1"
            >
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[color:var(--b-pink-100)]/80 text-[color:var(--t-xec4899)] text-xs font-black border border-[color:var(--o-pink-200)]/80 shadow-2xs">
                <span>📅 Mensaje Especial</span>
                <span>•</span>
                <span>
                  {message.startDate && message.endDate && message.startDate !== message.endDate
                    ? `${message.startDate} al ${message.endDate}`
                    : message.startDate || message.targetDate}
                </span>
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[color:var(--t-slate-800)] tracking-tight pt-1">{message.title}</h2>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.35, duration: 0.4 }}
              className="p-5 sm:p-6 rounded-3xl bg-gradient-to-b from-[var(--b-white)]/95 to-[var(--b-pink-50)]/60 backdrop-blur-sm border border-[color:var(--o-pink-100)]/90 shadow-inner text-left max-h-72 overflow-y-auto"
            >
              <p className="text-sm sm:text-base font-semibold text-[color:var(--t-slate-700)] leading-relaxed whitespace-pre-wrap">
                {message.message}
              </p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
              className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2"
            >
              <div className="text-left">
                <span className="text-[11px] font-bold text-[color:var(--t-slate-400)] block">Con todo mi amor:</span>
                <span className="font-display text-sm sm:text-base font-extrabold text-[color:var(--t-xec4899)]">
                  {message.author || "Ale \u2764\uFE0F"}
                </span>
              </div>
              <button
                onClick={onClose}
                className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-[color:var(--b-slate-100)] hover:bg-[color:var(--b-slate-200)] text-[color:var(--t-slate-700)] font-extrabold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-[color:var(--o-slate-200)] shadow-2xs"
              >
                <span>Cerrar</span>
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </motion.div>
          </motion.div>
        </div>
      </AnimatePresence>
    )
  );
};
