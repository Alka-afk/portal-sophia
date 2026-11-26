/**
 * Encabezado que se esconde solo (Portal Médico Sophia, Buscar, Pomodoro…).
 * Se ve al entrar y se desliza hacia arriba a los pocos segundos; una pestañita transparente arriba
 * lo vuelve a bajar (al tocarla o al pasar el mouse). Mientras el mouse o el foco están encima, no se esconde.
 * Se apaga en el panel de admin (pestaña «Menú»).
 */
import React from "react";
import { AnimatePresence, motion } from "motion/react";

const ESPERA = 4000;
const suave = { type: "spring", stiffness: 420, damping: 38, mass: 0.8 } as const;

export function EncabezadoAuto({ auto, avisos, children }: { auto: boolean; avisos?: React.ReactNode; children: React.ReactNode }) {
  const [visible, setVisible] = React.useState(true);
  const encima = React.useRef(false);
  const t = React.useRef<number | undefined>(undefined);
  const esconderLuego = React.useCallback(
    (ms = ESPERA) => {
      clearTimeout(t.current);
      if (!auto) return;
      t.current = window.setTimeout(() => !encima.current && setVisible(false), ms);
    },
    [auto],
  );
  React.useEffect(() => {
    if (!auto) {
      clearTimeout(t.current);
      setVisible(true);
      return;
    }
    esconderLuego(ESPERA + 1500);
    return () => clearTimeout(t.current);
  }, [auto, esconderLuego]);
  const mostrar = () => {
    setVisible(true);
    esconderLuego();
  };

  return (
    <>
      {auto && (
        <motion.button
          type="button"
          data-pestana-encabezado
          onClick={mostrar}
          onPointerEnter={(e) => e.pointerType === "mouse" && mostrar()}
          aria-label="Mostrar el encabezado"
          aria-expanded={visible}
          initial={false}
          animate={{ y: visible ? -34 : 0, opacity: visible ? 0 : 1 }}
          transition={suave}
          className="absolute left-1/2 top-0 z-[60] flex h-7 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-b-2xl border border-t-0 border-white/50 bg-white/25 px-4 text-[color:var(--ink)]/60 shadow-sm backdrop-blur-md transition-colors hover:bg-white/45 hover:text-[color:var(--accent)] dark:border-white/10 dark:bg-white/[.06] dark:hover:bg-white/15"
          style={{ pointerEvents: visible ? "none" : "auto" }}
        >
          <span className="h-1 w-7 rounded-full bg-current opacity-60" aria-hidden />
          {avisos}
        </motion.button>
      )}
      <AnimatePresence initial={false}>
        {visible && (
          <motion.div
            key="encabezado"
            data-encabezado
            initial={{ height: 0, opacity: 0, y: -28 }}
            animate={{ height: "auto", opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -28 }}
            transition={suave}
            className="-mx-2 -mt-2 overflow-hidden px-2 pt-2"
            onPointerEnter={() => ((encima.current = true), clearTimeout(t.current))}
            onPointerLeave={() => ((encima.current = false), esconderLuego(2500))}
            onFocusCapture={() => ((encima.current = true), clearTimeout(t.current))}
            onBlurCapture={() => ((encima.current = false), esconderLuego(2500))}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
