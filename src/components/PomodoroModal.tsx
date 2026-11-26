// @ts-nocheck
/* Reconstruido desde la versión publicada del Portal Sophia. */
import { AnimatePresence } from "motion/react";
import { motion } from "motion/react";
import { useApp, usePomodoroTiempo } from "../context/AppContext";

export const PomodoroModal = () => {
  const {
    isPomodoroModalOpen,
    setIsPomodoroModalOpen,
    pomodoroMinutes,
    pomodoroSeconds,
    pomodoroTimeLeft,
    pomodoroDuration,
    adjustPomodoroMinutes,
    pomodoroIsRunning,
    pomodoroPhase,
    pomodoroSubject,
    setPomodoroSubject,
    startPomodoro,
    pausePomodoro,
    resetPomodoro,
    skipPomodoro,
    completedPomodoros,
    subjects,
  } = { ...useApp(), ...usePomodoroTiempo() };
  if (!isPomodoroModalOpen) return null;
  const B = String(pomodoroMinutes).padStart(2, "0"),
    w = String(pomodoroSeconds).padStart(2, "0"),
    T = pomodoroDuration > 0 ? Math.max(0, Math.min(100, ((pomodoroDuration - pomodoroTimeLeft) / pomodoroDuration) * 100)) : 0;
  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="liquid-glass max-w-md w-full p-6 sm:p-8 space-y-6 text-center relative rounded-[32px] bg-[color:var(--b-white)]/90 backdrop-blur-3xl shadow-2xl border border-[color:var(--o-white)]/90"
        >
          <button
            onClick={() => setIsPomodoroModalOpen(false)}
            className="absolute top-5 right-5 w-8 h-8 rounded-full bg-[color:var(--b-white)]/80 text-[color:var(--t-slate-700)] hover:bg-[color:var(--b-white)] flex items-center justify-center transition-all cursor-pointer shadow-2xs border border-[color:var(--o-white)]"
          >
            <span className="material-symbols-outlined text-sm font-bold">close</span>
          </button>
          <div>
            <span className="text-xs font-extrabold uppercase text-[color:var(--t-slate-400)] block">Sesión de Concentración</span>
            <h3 className="font-display text-2xl font-bold text-[color:var(--t-slate-700)] mt-0.5">Pomodoro Clínico 🌸</h3>
            <span className="mt-2 inline-block px-3 py-1 bg-[color:var(--b-pink-50)] text-[color:var(--t-xec4899)] rounded-full text-xs font-extrabold border border-[color:var(--o-pink-200)]/60 shadow-2xs">
              {"Fase Actual: "}
              {pomodoroPhase}
            </span>
          </div>
          <div>
            <label className="text-xs font-bold text-[color:var(--t-slate-400)] block mb-1">Materia de Estudio</label>
            <select
              value={pomodoroSubject}
              onChange={(k) => setPomodoroSubject(k.target.value)}
              className="w-full liquid-glass-input px-3 py-2 rounded-xl text-xs font-bold text-center text-[color:var(--t-slate-700)]"
            >
              {subjects.map((k) => (
                <option value={k.name} key={k.id}>
                  {k.name}
                </option>
              ))}
              <option value="Repaso General">Repaso General</option>
            </select>
          </div>
          <div className="flex items-center justify-center gap-3 sm:gap-4 my-1">
            <button
              type="button"
              onClick={() => adjustPomodoroMinutes(-1)}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full glass-pill-btn text-[color:var(--t-rose-500)] hover:text-[color:var(--t-rose-600)] flex items-center justify-center cursor-pointer shadow-sm hover:scale-110 active:scale-95 transition-all border border-[color:var(--o-white)] select-none"
              title="Disminuir 1 minuto"
            >
              <span className="material-symbols-outlined text-xl font-black">remove</span>
            </button>
            <div className="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center flex-shrink-0">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="42" fill="transparent" stroke="var(--ring-track)" strokeWidth="8" />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="transparent"
                  stroke="#0284c7"
                  strokeWidth="8"
                  strokeDasharray="264"
                  strokeDashoffset={264 - (264 * T) / 100}
                  strokeLinecap="round"
                  className="transition-none"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-display text-4xl font-black text-[color:var(--t-slate-700)] tracking-tight">
                  {B}:{w}
                </span>
                <span className="text-[11px] font-semibold text-[color:var(--t-slate-400)] mt-1">
                  {pomodoroIsRunning ? "En progreso..." : "Pausado"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => adjustPomodoroMinutes(1)}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full glass-pill-btn text-[color:var(--t-sky-600)] hover:text-[color:var(--t-sky-700)] flex items-center justify-center cursor-pointer shadow-sm hover:scale-110 active:scale-95 transition-all border border-[color:var(--o-white)] select-none"
              title="Aumentar 1 minuto"
            >
              <span className="material-symbols-outlined text-xl font-black">add</span>
            </button>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => resetPomodoro()}
              className="w-12 h-12 rounded-full glass-pill-btn text-[color:var(--t-x0284c7)] flex items-center justify-center cursor-pointer"
              title="Reiniciar"
            >
              <span className="material-symbols-outlined text-lg">refresh</span>
            </button>
            <button
              onClick={pomodoroIsRunning ? pausePomodoro : startPomodoro}
              className="px-8 py-3 rounded-full bg-gradient-to-r from-[var(--b-sky-400)] to-[var(--b-indigo-400)] hover:from-[var(--b-sky-500)] hover:to-[var(--b-indigo-500)] text-white font-black text-sm shadow-md shadow-sky-400/25 hover:scale-103 transition-all flex items-center gap-2 cursor-pointer border border-[color:var(--o-white)]/60"
            >
              <span className="material-symbols-outlined text-xl">{pomodoroIsRunning ? "pause" : "play_arrow"}</span>
              <span>{pomodoroIsRunning ? "Pausar" : "Comenzar"}</span>
            </button>
            <button
              onClick={skipPomodoro}
              className="w-12 h-12 rounded-full glass-pill-btn text-[color:var(--t-xec4899)] flex items-center justify-center cursor-pointer"
              title="Saltar Fase"
            >
              <span className="material-symbols-outlined text-lg">skip_next</span>
            </button>
          </div>
          <div className="text-[11px] font-bold text-[color:var(--t-slate-400)]">
            {completedPomodoros}
            {" bloques completados hoy ✨"}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
