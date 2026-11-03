import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { dismissToast, subscribeToasts, type ToastItem } from "../lib/toast";
import { notify } from "../lib/toast";

const ICON: Record<string, string> = { success: "check_circle", error: "error", info: "info" };
const TONE: Record<string, string> = {
  success: "text-[color:var(--t-emerald-600)]",
  error: "text-[color:var(--t-rose-500)]",
  info: "text-[color:var(--t-sky-600)]",
};

/** Notificaciones flotantes con estilo liquid glass (reemplazan a notify()). */
export const Toaster: React.FC = () => {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribeToasts(setItems), []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 lg:bottom-6 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence initial={false}>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto liquid-glass flex max-w-md items-start gap-3 px-4 py-3 !rounded-2xl"
            role={t.type === "error" ? "alert" : "status"}
          >
            <span className={`material-symbols-outlined text-xl ${TONE[t.type]}`}>{ICON[t.type]}</span>
            <p className="text-sm font-bold text-[color:var(--t-slate-700)] leading-snug">{t.message}</p>
            <button onClick={() => dismissToast(t.id)} className="ml-1 text-[color:var(--t-slate-400)] hover:text-[color:var(--t-slate-600)] cursor-pointer" aria-label="Cerrar">
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
