// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */

import { useApp, usePomodoroTiempo } from "../context/AppContext";

export const PomodoroMini = ({ compact: compact = false }) => {
  const {
      pomodoroMinutes,
      pomodoroSeconds,
      pomodoroTimeLeft,
      pomodoroDuration,
      pomodoroIsRunning,
      pomodoroPhase,
      startPomodoro,
      pausePomodoro,
      resetPomodoro,
      setIsPomodoroModalOpen,
    } = { ...useApp(), ...usePomodoroTiempo() },
    d = String(pomodoroMinutes).padStart(2, "0"),
    p = String(pomodoroSeconds).padStart(2, "0"),
    g = pomodoroDuration > 0 ? Math.max(0, Math.min(100, ((pomodoroDuration - pomodoroTimeLeft) / pomodoroDuration) * 100)) : 0;
  return compact ? (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color:var(--b-white)]/80 backdrop-blur-md border border-[color:var(--o-white)]/90 shadow-sm text-xs">
      <span className={`w-2 h-2 rounded-full ${pomodoroIsRunning ? "bg-[color:var(--b-xec4899)] animate-ping" : "bg-[color:var(--b-slate-300)]"}`} />
      <span className="font-display font-black text-[color:var(--t-slate-700)]">
        {d}:{p}
      </span>
      <span className="text-[10px] font-bold text-[color:var(--t-xec4899)] bg-[color:var(--b-pink-50)] px-2 py-0.5 rounded-full border border-[color:var(--o-pink-200)]/60">
        {pomodoroPhase === "Foco" ? "\u{1F338} Foco" : "\u2615 Descanso"}
      </span>
      <button
        type="button"
        onClick={(y) => {
          (y.stopPropagation(), pomodoroIsRunning ? pausePomodoro() : startPomodoro());
        }}
        className="w-6 h-6 rounded-full glass-pill-btn text-[color:var(--t-slate-700)] flex items-center justify-center cursor-pointer hover:text-[color:var(--t-x0284c7)]"
        title={pomodoroIsRunning ? "Pausar" : "Iniciar"}
      >
        <span className="material-symbols-outlined text-sm">{pomodoroIsRunning ? "pause" : "play_arrow"}</span>
      </button>
    </div>
  ) : (
    <div className="mx-2 mb-2 p-2.5 rounded-2xl bg-[color:var(--b-white)]/80 backdrop-blur-md border border-[color:var(--o-white)]/90 shadow-xs space-y-1.5 transition-all text-left">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${pomodoroIsRunning ? "bg-[color:var(--b-xec4899)] animate-pulse" : "bg-[color:var(--b-slate-300)]"}`} />
          <span className="text-[10px] font-black uppercase text-[color:var(--t-x0284c7)] tracking-wider">
            {pomodoroPhase === "Foco" ? "\u{1F338} Foco" : "\u2615 Descanso"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsPomodoroModalOpen(true)}
          className="text-[color:var(--t-slate-400)] hover:text-[color:var(--t-x0284c7)] p-0.5 rounded-md hover:bg-[color:var(--b-white)] transition-all cursor-pointer flex items-center"
          title="Hacer más grande"
        >
          <span className="material-symbols-outlined text-sm font-bold">open_in_full</span>
        </button>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div
          onClick={() => setIsPomodoroModalOpen(true)}
          className="font-display text-xl font-black text-[color:var(--t-slate-700)] tracking-tight cursor-pointer hover:text-[color:var(--t-x0284c7)] transition-colors"
          title="Clic para expandir"
        >
          {d}:{p}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => resetPomodoro()}
            className="w-6 h-6 rounded-full glass-pill-btn text-[color:var(--t-slate-400)] hover:text-[color:var(--t-slate-700)] flex items-center justify-center cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
            title="Reiniciar a 25 min"
          >
            <span className="material-symbols-outlined text-xs">refresh</span>
          </button>
          <button
            type="button"
            onClick={pomodoroIsRunning ? pausePomodoro : startPomodoro}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-sm ${pomodoroIsRunning ? "bg-gradient-to-r from-[var(--b-pink-400)] to-[var(--b-rose-400)] text-white shadow-pink-400/25" : "bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] text-white shadow-sky-400/25"} hover:scale-105 border border-[color:var(--o-white)]/60`}
            title={pomodoroIsRunning ? "Pausar" : "Reanudar"}
          >
            <span className="material-symbols-outlined text-xs font-black">{pomodoroIsRunning ? "pause" : "play_arrow"}</span>
          </button>
        </div>
      </div>
      <div className="w-full bg-[color:var(--b-slate-200)]/50 h-1 rounded-full overflow-hidden">
        <div
          className="bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-xec4899)] h-full rounded-full transition-none"
          style={{ width: `${g}%` }}
        />
      </div>
    </div>
  );
};
