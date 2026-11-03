import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "../lib/theme";

/** Interruptor claro/oscuro con animación de giro. */
export const ThemeToggle: React.FC = () => {
  const { resolved, toggle } = useTheme();
  const dark = resolved === "dark";
  return (
    <button
      onClick={toggle}
      className="w-9 h-9 rounded-full glass-pill-btn flex items-center justify-center cursor-pointer overflow-hidden"
      title={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      aria-label={dark ? "Activar modo claro" : "Activar modo oscuro"}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? "moon" : "sun"}
          initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="material-symbols-outlined text-lg text-[color:var(--accent)]"
        >
          {dark ? "dark_mode" : "light_mode"}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};
