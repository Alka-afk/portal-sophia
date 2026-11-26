/** Panel de admin → 🧭 Menú: qué botones se ven en el menú y si el encabezado se esconde solo (para todos los dispositivos). */
import React from "react";
import { GROUPS } from "./Sidebar";
import { guardarAjustes, usePortalAjustes } from "../lib/portalAjustes";
import { toast } from "../lib/toast";
import { cambiarLiviano, prefLiviano, sinAceleracion, type ModoLiviano } from "../lib/rendimiento";

export default function MenuPanel() {
  const { ocultas, encabezadoAuto } = usePortalAjustes();
  const [guardando, setGuardando] = React.useState(false);
  const [liviano, setLiviano] = React.useState<ModoLiviano>(prefLiviano);
  const sinGpu = React.useMemo(() => sinAceleracion(), []);
  const total = GROUPS.reduce((a, g) => a + g.items.length, 0);
  const cambiar = async (ch: Parameters<typeof guardarAjustes>[0]) => {
    setGuardando(true);
    try {
      await guardarAjustes(ch);
    } catch {
      toast.error("No pude guardarlo en la nube (en este dispositivo sí quedó).");
    } finally {
      setGuardando(false);
    }
  };
  const alternar = (id: string) => {
    const nuevas = ocultas.includes(id) ? ocultas.filter((x) => x !== id) : [...ocultas, id];
    if (nuevas.length >= total) return toast.info("Tiene que quedar al menos un botón a la vista 🌸");
    cambiar({ ocultas: nuevas });
  };
  return (
    <div className="space-y-5" data-menu-panel>
      <div>
        <h3 className="text-sm font-black text-[color:var(--t-slate-700)]">Botones del menú</h3>
        <p className="text-xs font-semibold text-[color:var(--t-slate-500)]">Los que apagues no se ven en el menú, en la barra del celular ni en «Buscar» (Ctrl K). No se borra nada: se vuelven a prender aquí. Vale para todos los dispositivos.</p>
      </div>
      {GROUPS.map((g) => (
        <div key={g.title} className="space-y-1.5">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[color:var(--t-slate-400)]">{g.title}</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {g.items.map((it) => {
              const visible = !ocultas.includes(it.id);
              return (
                <label key={it.id} className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2.5 transition ${visible ? "border-sky-200 bg-white/80 dark:border-sky-500/30 dark:bg-white/5" : "border-dashed border-slate-200 opacity-60 dark:border-white/10"}`} data-menu-item={it.id}>
                  <span className="material-symbols-outlined text-[20px] text-[color:var(--t-x0284c7)]">{it.icon}</span>
                  <span className="flex-1 text-[13px] font-extrabold text-[color:var(--t-slate-700)]">{it.label}</span>
                  <input type="checkbox" role="switch" checked={visible} disabled={guardando} onChange={() => alternar(it.id)} className="h-5 w-9 cursor-pointer accent-pink-500" aria-label={`Mostrar ${it.label}`} />
                </label>
              );
            })}
          </div>
        </div>
      ))}
      <div className="space-y-2 rounded-2xl border border-slate-200/70 p-4 dark:border-white/10" data-modo-liviano>
        <span className="block text-[13px] font-extrabold text-[color:var(--t-slate-700)]">⚡ Modo liviano (solo en este dispositivo)</span>
        <span className="block text-xs font-semibold text-[color:var(--t-slate-500)]">
          Para navegadores sin aceleración gráfica: paneles sin desenfoque en vivo y animaciones decorativas a 15 cuadros por segundo. Se ve igual y gasta mucho menos procesador. Este dispositivo {sinGpu ? "no tiene" : "sí tiene"} aceleración gráfica.
        </span>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["auto", `Automático${sinGpu ? " (activo)" : " (apagado)"}`],
              ["si", "Siempre"],
              ["no", "Nunca"],
            ] as [ModoLiviano, string][]
          ).map(([v, t]) => (
            <button key={v} type="button" onClick={() => (cambiarLiviano(v), setLiviano(v))} className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-extrabold transition ${liviano === v ? "bg-sky-500 text-white shadow" : "bg-slate-100 text-[color:var(--t-slate-600)] dark:bg-white/10"}`}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl bg-gradient-to-r from-sky-50 to-pink-50 p-4 dark:from-sky-500/10 dark:to-pink-500/10">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={encabezadoAuto} disabled={guardando} onChange={(e) => cambiar({ encabezadoAuto: e.target.checked })} className="mt-0.5 h-5 w-5 accent-pink-500" data-encabezado-auto />
          <span>
            <span className="block text-[13px] font-extrabold text-[color:var(--t-slate-700)]">Esconder el encabezado solo</span>
            <span className="block text-xs font-semibold text-[color:var(--t-slate-500)]">El de arriba (Portal Médico Sophia, Buscar, Pomodoro) se sube a los pocos segundos; la pestañita de arriba lo vuelve a bajar.</span>
          </span>
        </label>
      </div>
    </div>
  );
}
