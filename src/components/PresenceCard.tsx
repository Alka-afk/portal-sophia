import React from "react";
import { useApp } from "../context/AppContext";
import { toast } from "../lib/toast";

/** Interruptor visible: Sophia decide si comparte su actividad con Ale. */
export const PresenceCard: React.FC = () => {
  const { sharePresence, setSharePresence } = useApp();
  return (
    <section className="liquid-glass p-6 sm:p-8 no-print">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-500">
            <span className="material-symbols-outlined text-2xl">visibility</span>
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[color:var(--ink)]">Compartir mi actividad con Ale</h3>
            <p className="mt-1 text-xs font-semibold leading-relaxed text-[color:var(--ink)]/65">
              Está activado por defecto: Ale puede ver desde su panel <strong>cuándo estuviste conectada, en qué pestaña estás y qué dispositivo usas</strong> (tipo de equipo, navegador, tamaño de pantalla y zona horaria).
              No incluye tus apuntes ni tus notas. Es decisión tuya: puedes apagarlo cuando quieras. Mientras esté activo verás el indicador verde «Actividad compartida» arriba.
            </p>
          </div>
        </div>
        <button
          role="switch"
          aria-checked={sharePresence}
          onClick={() => {
            setSharePresence(!sharePresence);
            toast.info(!sharePresence ? "Actividad compartida: activada 💚" : "Actividad compartida: desactivada");
          }}
          className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full border transition-colors ${sharePresence ? "border-emerald-400 bg-emerald-400" : "border-black/10 bg-black/10 dark:border-white/15 dark:bg-white/10"}`}
        >
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-md transition-all ${sharePresence ? "left-[1.7rem]" : "left-0.5"}`} />
        </button>
      </div>
    </section>
  );
};
